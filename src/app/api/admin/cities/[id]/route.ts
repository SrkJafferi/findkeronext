import { NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2/promise";
import { getCurrentUser } from "@/lib/auth";
import { dbExecute, dbQuery } from "@/lib/db";
import { cleanColor } from "@/lib/taxonomy";

function cleanImage(value: unknown): string | null {
  const raw = String(value ?? "").trim().slice(0, 500);
  if (!raw) return null;
  if (raw.startsWith("/") || /^https?:\/\//i.test(raw)) return raw;
  return null;
}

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

    const rows = await dbQuery<RowDataPacket[]>(
      "SELECT id, name FROM cities WHERE id = ? LIMIT 1",
      [id]
    );
    if (rows.length === 0) {
      return NextResponse.json({ error: "City not found." }, { status: 404 });
    }
    const oldName = String(rows[0].name);

    const body = (await req.json()) as Record<string, unknown>;
    const updates: string[] = [];
    const params: unknown[] = [];

    if (typeof body.name === "string") {
      const name = body.name.trim().slice(0, 100);
      if (name.length < 2) {
        return NextResponse.json({ error: "City name must be at least 2 characters." }, { status: 400 });
      }
      if (name.toLowerCase() !== oldName.toLowerCase()) {
        const dup = await dbQuery<RowDataPacket[]>(
          "SELECT id FROM cities WHERE LOWER(name) = LOWER(?) AND id <> ? LIMIT 1",
          [name, id]
        );
        if (dup.length > 0) {
          return NextResponse.json({ error: `City "${name}" already exists.` }, { status: 409 });
        }
      }
      updates.push("name = ?");
      params.push(name);
    }
    if (body.image !== undefined) {
      const raw = String(body.image ?? "").trim();
      if (raw && !cleanImage(raw)) {
        return NextResponse.json(
          { error: "Image URL must start with / or http:// or https://" },
          { status: 400 }
        );
      }
      updates.push("image = ?");
      params.push(cleanImage(body.image));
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
    await dbExecute(`UPDATE cities SET ${updates.join(", ")} WHERE id = ?`, params);
    return NextResponse.json({ ok: true, message: "City updated." });
  } catch (error) {
    console.error("PATCH /api/admin/cities/[id] error:", error);
    return NextResponse.json({ error: "Could not update city." }, { status: 500 });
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

    const rows = await dbQuery<RowDataPacket[]>(
      "SELECT id, name FROM cities WHERE id = ? LIMIT 1",
      [id]
    );
    if (rows.length === 0) {
      return NextResponse.json({ error: "City not found." }, { status: 404 });
    }
    const cityName = String(rows[0].name);

    const usedListings = await dbQuery<RowDataPacket[]>(
      "SELECT COUNT(*) AS cnt FROM listings WHERE city = ?",
      [cityName]
    );
    const count = Number(usedListings[0]?.cnt ?? 0);
    if (count > 0) {
      return NextResponse.json(
        { error: `Cannot delete: ${count} listing${count === 1 ? "" : "s"} use this city. Deactivate it instead.` },
        { status: 409 }
      );
    }

    const usedUsers = await dbQuery<RowDataPacket[]>(
      "SELECT COUNT(*) AS cnt FROM users WHERE city = ?",
      [cityName]
    );
    const userCount = Number(usedUsers[0]?.cnt ?? 0);
    if (userCount > 0) {
      return NextResponse.json(
        { error: `Cannot delete: ${userCount} user account${userCount === 1 ? "" : "s"} use this city. Deactivate it instead.` },
        { status: 409 }
      );
    }

    await dbExecute("DELETE FROM cities WHERE id = ?", [id]);
    return NextResponse.json({ ok: true, message: "City deleted." });
  } catch (error) {
    console.error("DELETE /api/admin/cities/[id] error:", error);
    return NextResponse.json({ error: "Could not delete city." }, { status: 500 });
  }
}
