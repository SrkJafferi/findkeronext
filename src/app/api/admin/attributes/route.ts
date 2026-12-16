import crypto from "node:crypto";
import { NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2/promise";
import { getCurrentUser } from "@/lib/auth";
import { dbExecute, dbQuery } from "@/lib/db";
import { cleanOptions } from "@/lib/taxonomy";

const KEY_PATTERN = /^[a-z][a-z0-9_]{1,59}$/;

export async function GET() {
  try {
    const admin = await getCurrentUser();
    if (!admin || admin.role !== "admin") {
      return NextResponse.json({ error: "Admin access required." }, { status: 403 });
    }
    const rows = await dbQuery<RowDataPacket[]>(
      "SELECT * FROM category_attributes ORDER BY category_id ASC, sort_order ASC, label ASC"
    );
    return NextResponse.json({ ok: true, count: rows.length });
  } catch (error) {
    console.error("GET /api/admin/attributes error:", error);
    return NextResponse.json({ error: "Could not load attributes." }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const admin = await getCurrentUser();
    if (!admin || admin.role !== "admin") {
      return NextResponse.json({ error: "Admin access required." }, { status: 403 });
    }

    const body = (await req.json()) as Record<string, unknown>;
    const categoryId = String(body.categoryId ?? "").trim().slice(0, 60);
    if (!categoryId) {
      return NextResponse.json({ error: "Please select a category." }, { status: 400 });
    }
    const catRows = await dbQuery<RowDataPacket[]>(
      "SELECT id FROM categories WHERE id = ? LIMIT 1",
      [categoryId]
    );
    if (catRows.length === 0) {
      return NextResponse.json({ error: "Selected category does not exist." }, { status: 400 });
    }

    const label = String(body.label ?? "").trim().slice(0, 120);
    if (label.length < 2) {
      return NextResponse.json({ error: "Attribute label must be at least 2 characters." }, { status: 400 });
    }

    const key = String(body.key ?? "")
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_]+/g, "_")
      .replace(/^_+|_+$/g, "")
      .slice(0, 60);
    if (!KEY_PATTERN.test(key)) {
      return NextResponse.json(
        { error: "Attribute key must start with a letter and use only a-z, 0-9 and _." },
        { status: 400 }
      );
    }

    const dup = await dbQuery<RowDataPacket[]>(
      "SELECT id FROM category_attributes WHERE category_id = ? AND attr_key = ? LIMIT 1",
      [categoryId, key]
    );
    if (dup.length > 0) {
      return NextResponse.json(
        { error: `Attribute "${key}" already exists in this category.` },
        { status: 409 }
      );
    }

    const placeholder = String(body.placeholder ?? "").trim().slice(0, 200) || label;
    const options = cleanOptions(body.options);
    const inputType = options.length > 0 || body.inputType === "select" ? "select" : "text";
    const sortOrder = Number.isFinite(Number(body.sortOrder)) ? Math.trunc(Number(body.sortOrder)) : 500;
    const isActive = body.isActive !== false;

    const id = crypto.randomUUID();
    await dbExecute(
      `INSERT INTO category_attributes
        (id, category_id, attr_key, label, placeholder, input_type, options_json, sort_order, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        categoryId,
        key,
        label,
        placeholder,
        inputType,
        inputType === "select" && options.length > 0 ? JSON.stringify(options) : null,
        sortOrder,
        isActive ? 1 : 0,
      ]
    );

    return NextResponse.json({ ok: true, id, message: "Attribute created." }, { status: 201 });
  } catch (error) {
    console.error("POST /api/admin/attributes error:", error);
    return NextResponse.json({ error: "Could not create attribute." }, { status: 500 });
  }
}
