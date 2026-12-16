import { NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2/promise";
import { getCurrentUser } from "@/lib/auth";
import { dbExecute, dbQuery } from "@/lib/db";
import { cleanColor } from "@/lib/taxonomy";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const admin = await getCurrentUser();
    if (!admin || admin.role !== "admin") {
      return NextResponse.json({ error: "Admin access required." }, { status: 403 });
    }

    const body = (await req.json()) as Record<string, unknown>;
    const existingRows = await dbQuery<RowDataPacket[]>(
      "SELECT id, parent_id FROM categories WHERE id = ? LIMIT 1",
      [id]
    );
    if (existingRows.length === 0) {
      return NextResponse.json({ error: "Category not found." }, { status: 404 });
    }
    const updates: string[] = [];
    const params: unknown[] = [];

    if (body.parentId !== undefined) {
      const targetParent = body.parentId == null ? "" : String(body.parentId).trim();
      if (targetParent === id) {
        return NextResponse.json({ error: "A category cannot be its own parent." }, { status: 400 });
      }
      if (targetParent) {
        const parentRows = await dbQuery<RowDataPacket[]>(
          "SELECT id, parent_id FROM categories WHERE id = ? LIMIT 1",
          [targetParent]
        );
        if (parentRows.length === 0 || parentRows[0].parent_id) {
          return NextResponse.json({ error: "Parent category not found." }, { status: 400 });
        }
        const children = await dbQuery<RowDataPacket[]>(
          "SELECT id FROM categories WHERE parent_id = ? LIMIT 1",
          [id]
        );
        if (children.length > 0) {
          return NextResponse.json(
            { error: "Cannot move a category that has its own subcategories." },
            { status: 400 }
          );
        }
      }
      updates.push("parent_id = ?");
      params.push(targetParent || null);
    }

    if (typeof body.name === "string") {
      const name = body.name.trim().slice(0, 100);
      if (name.length < 2) {
        return NextResponse.json({ error: "Category name must be at least 2 characters." }, { status: 400 });
      }
      updates.push("name = ?");
      params.push(name);
    }
    if (typeof body.shortName === "string") {
      const shortName = body.shortName.trim().slice(0, 60);
      if (!shortName) {
        return NextResponse.json({ error: "Short name is required." }, { status: 400 });
      }
      updates.push("short_name = ?");
      params.push(shortName);
    }
    if (body.description !== undefined) {
      updates.push("description = ?");
      params.push(String(body.description ?? "").trim().slice(0, 255) || null);
    }
    if (body.gradientFrom !== undefined) {
      updates.push("gradient_from = ?");
      params.push(cleanColor(body.gradientFrom, "#0f8a5f"));
    }
    if (body.gradientTo !== undefined) {
      updates.push("gradient_to = ?");
      params.push(cleanColor(body.gradientTo, "#0b1a33"));
    }
    if (body.sortOrder !== undefined && Number.isFinite(Number(body.sortOrder))) {
      updates.push("sort_order = ?");
      params.push(Math.trunc(Number(body.sortOrder)));
    }
    if (typeof body.isActive === "boolean") {
      updates.push("is_active = ?");
      params.push(body.isActive ? 1 : 0);
    }

    if (updates.length === 0) {
      return NextResponse.json({ error: "No valid fields to update." }, { status: 400 });
    }

    params.push(id);
    await dbExecute(`UPDATE categories SET ${updates.join(", ")} WHERE id = ?`, params);
    return NextResponse.json({ ok: true, message: "Category updated." });
  } catch (error) {
    console.error("PATCH /api/admin/categories/[id] error:", error);
    return NextResponse.json({ error: "Could not update category." }, { status: 500 });
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const admin = await getCurrentUser();
    if (!admin || admin.role !== "admin") {
      return NextResponse.json({ error: "Admin access required." }, { status: 403 });
    }

    const childRows = await dbQuery<RowDataPacket[]>(
      "SELECT id FROM categories WHERE parent_id = ?",
      [id]
    );
    const idsToDelete = [id, ...childRows.map((row) => String(row.id))];
    const placeholders = idsToDelete.map(() => "?").join(", ");
    const used = await dbQuery<RowDataPacket[]>(
      `SELECT COUNT(*) AS cnt FROM listings
       WHERE category IN (${placeholders}) OR subcategory IN (${placeholders})`,
      [...idsToDelete, ...idsToDelete]
    );
    const count = Number(used[0]?.cnt ?? 0);
    if (count > 0) {
      return NextResponse.json(
        {
          error: `Cannot delete: ${count} listing${count === 1 ? "" : "s"} use this category or its subcategories. Deactivate it instead.`,
        },
        { status: 409 }
      );
    }

    const result = await dbExecute("DELETE FROM categories WHERE id = ? OR parent_id = ?", [id, id]);
    if (result.affectedRows === 0) {
      return NextResponse.json({ error: "Category not found." }, { status: 404 });
    }
    return NextResponse.json({
      ok: true,
      message: childRows.length > 0 ? "Category and its subcategories deleted." : "Category deleted.",
    });
  } catch (error) {
    console.error("DELETE /api/admin/categories/[id] error:", error);
    return NextResponse.json({ error: "Could not delete category." }, { status: 500 });
  }
}
