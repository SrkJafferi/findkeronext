import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { dbExecute } from "@/lib/db";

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

    const body = await req.json();
    const updates: string[] = [];
    const params: unknown[] = [];

    if (body.leadStatus && ["new", "contacted", "closed"].includes(body.leadStatus)) {
      updates.push("lead_status = ?");
      params.push(body.leadStatus);
    }
    if (typeof body.adminNote === "string") {
      updates.push("admin_note = ?");
      params.push(body.adminNote.trim().slice(0, 500) || null);
    }

    if (updates.length === 0) {
      return NextResponse.json({ error: "No fields to update." }, { status: 400 });
    }

    params.push(id);
    await dbExecute(`UPDATE contact_leads SET ${updates.join(", ")} WHERE id = ?`, params);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("PATCH /api/admin/leads/[id] error:", error);
    return NextResponse.json({ error: "Could not update lead." }, { status: 500 });
  }
}
