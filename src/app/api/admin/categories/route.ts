import { NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2/promise";
import { getCurrentUser } from "@/lib/auth";
import { dbExecute, dbQuery } from "@/lib/db";
import { cleanColor, slugifyTaxonomy } from "@/lib/taxonomy";

export async function GET() {
  try {
    const admin = await getCurrentUser();
    if (!admin || admin.role !== "admin") {
      return NextResponse.json({ error: "Admin access required." }, { status: 403 });
    }
    const rows = await dbQuery<RowDataPacket[]>(
      `SELECT c.*, (SELECT COUNT(*) FROM listings l WHERE l.category = c.id) AS listings_count
       FROM categories c ORDER BY c.sort_order ASC, c.name ASC`
    );
    return NextResponse.json({ ok: true, count: rows.length });
  } catch (error) {
    console.error("GET /api/admin/categories error:", error);
    return NextResponse.json({ error: "Could not load categories." }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const admin = await getCurrentUser();
    if (!admin || admin.role !== "admin") {
      return NextResponse.json({ error: "Admin access required." }, { status: 403 });
    }

    const body = (await req.json()) as Record<string, unknown>;
    const name = String(body.name ?? "").trim().slice(0, 100);
    if (name.length < 2) {
      return NextResponse.json({ error: "Category name must be at least 2 characters." }, { status: 400 });
    }
    const shortName = String(body.shortName ?? "").trim().slice(0, 60) || name.slice(0, 60);
    const description = String(body.description ?? "").trim().slice(0, 255) || null;

    // Optional parent category (only 2 levels: major -> subcategory).
    const rawParentId = body.parentId == null ? "" : String(body.parentId).trim();
    let parentId: string | null = null;
    let parentGradientFrom = "#0f8a5f";
    let parentGradientTo = "#0b1a33";
    if (rawParentId) {
      const parentRows = await dbQuery<RowDataPacket[]>(
        "SELECT id, parent_id, gradient_from, gradient_to FROM categories WHERE id = ? LIMIT 1",
        [rawParentId]
      );
      const parent = parentRows[0];
      if (!parent) {
        return NextResponse.json({ error: "Parent category not found." }, { status: 400 });
      }
      if (parent.parent_id) {
        return NextResponse.json(
          { error: "Subcategories cannot have their own subcategories." },
          { status: 400 }
        );
      }
      parentId = String(parent.id);
      parentGradientFrom = String(parent.gradient_from || parentGradientFrom);
      parentGradientTo = String(parent.gradient_to || parentGradientTo);
    }

    const gradientFrom = cleanColor(body.gradientFrom, parentGradientFrom);
    const gradientTo = cleanColor(body.gradientTo, parentGradientTo);
    let sortOrder = Number.isFinite(Number(body.sortOrder)) ? Math.trunc(Number(body.sortOrder)) : 500;
    if (parentId && (body.sortOrder === undefined || body.sortOrder === null || body.sortOrder === "")) {
      const orderRows = await dbQuery<RowDataPacket[]>(
        "SELECT COALESCE(MAX(sort_order), 0) + 1 AS next_order FROM categories WHERE parent_id = ?",
        [parentId]
      );
      sortOrder = Number(orderRows[0]?.next_order ?? 1);
    }
    const isActive = body.isActive !== false;

    const baseId = slugifyTaxonomy(
      String(body.id ?? "").trim() || (parentId ? `${parentId}-${name}` : name)
    );
    if (!baseId) {
      return NextResponse.json({ error: "Category name must contain letters or numbers." }, { status: 400 });
    }

    const existing = await dbQuery<RowDataPacket[]>(
      "SELECT id FROM categories WHERE id = ? LIMIT 1",
      [baseId]
    );
    if (existing.length > 0) {
      return NextResponse.json({ error: `Category "${baseId}" already exists.` }, { status: 409 });
    }

    await dbExecute(
      `INSERT INTO categories
        (id, parent_id, name, short_name, description, gradient_from, gradient_to, sort_order, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [baseId, parentId, name, shortName, description, gradientFrom, gradientTo, sortOrder, isActive ? 1 : 0]
    );

    return NextResponse.json(
      { ok: true, id: baseId, message: parentId ? "Subcategory created." : "Category created." },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/admin/categories error:", error);
    return NextResponse.json({ error: "Could not create category." }, { status: 500 });
  }
}
