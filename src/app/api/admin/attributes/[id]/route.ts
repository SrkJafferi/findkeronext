import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { dbExecute } from "@/lib/db";
import { cleanOptions } from "@/lib/taxonomy";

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
    const updates: string[] = [];
    const params: unknown[] = [];

    if (typeof body.label === "string") {
      const label = body.label.trim().slice(0, 120);
      if (label.length < 2) {
        return NextResponse.json({ error: "Attribute label must be at least 2 characters." }, { status: 400 });
      }
      updates.push("label = ?");
      params.push(label);
    }
    if (body.placeholder !== undefined) {
      updates.push("placeholder = ?");
      params.push(String(body.placeholder ?? "").trim().slice(0, 200) || null);
    }
    if (body.options !== undefined || body.inputType !== undefined) {
      const options = cleanOptions(body.options);
      const inputType = options.length > 0 || body.inputType === "select" ? "select" : "text";
      updates.push("input_type = ?");
      params.push(inputType);
      updates.push("options_json = ?");
      params.push(inputType === "select" && options.length > 0 ? JSON.stringify(options) : null);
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
    const result = await dbExecute(
      `UPDATE category_attributes SET ${updates.join(", ")} WHERE id = ?`,
      params
    );
    if (result.affectedRows === 0) {
      return NextResponse.json({ error: "Attribute not found." }, { status: 404 });
    }
    return NextResponse.json({ ok: true, message: "Attribute updated." });
  } catch (error) {
    console.error("PATCH /api/admin/attributes/[id] error:", error);
    return NextResponse.json({ error: "Could not update attribute." }, { status: 500 });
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
    const result = await dbExecute("DELETE FROM category_attributes WHERE id = ?", [id]);
    if (result.affectedRows === 0) {
      return NextResponse.json({ error: "Attribute not found." }, { status: 404 });
    }
    return NextResponse.json({ ok: true, message: "Attribute deleted." });
  } catch (error) {
    console.error("DELETE /api/admin/attributes/[id] error:", error);
    return NextResponse.json({ error: "Could not delete attribute." }, { status: 500 });
  }
}
