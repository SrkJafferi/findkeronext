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
    const gradientFrom = cleanColor(body.gradientFrom, "#0f8a5f");
    const gradientTo = cleanColor(body.gradientTo, "#0b1a33");
    const sortOrder = Number.isFinite(Number(body.sortOrder)) ? Math.trunc(Number(body.sortOrder)) : 500;
    const isActive = body.isActive !== false;

    const baseId = slugifyTaxonomy(String(body.id ?? "").trim() || name);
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
        (id, name, short_name, description, gradient_from, gradient_to, sort_order, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [baseId, name, shortName, description, gradientFrom, gradientTo, sortOrder, isActive ? 1 : 0]
    );

    return NextResponse.json({ ok: true, id: baseId, message: "Category created." }, { status: 201 });
  } catch (error) {
    console.error("POST /api/admin/categories error:", error);
    return NextResponse.json({ error: "Could not create category." }, { status: 500 });
  }
}
