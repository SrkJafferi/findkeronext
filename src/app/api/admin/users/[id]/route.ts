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

    if (body.requestId && (body.requestAction === "approved" || body.requestAction === "rejected")) {
      const reqStatus = body.requestAction;
      await dbExecute(
        "UPDATE package_requests SET status = ?, reviewed_at = NOW() WHERE id = ? AND user_id = ?",
        [reqStatus, body.requestId, id]
      );
      if (reqStatus === "rejected") {
        await dbExecute(
          "UPDATE users SET package_status = 'active', requested_package = NULL WHERE id = ?",
          [id]
        );
        return NextResponse.json({ ok: true });
      }
    }

    const updates: string[] = [];
    const params: unknown[] = [];

    if (typeof body.name === "string" && body.name.trim().length >= 2) {
      updates.push("name = ?");
      params.push(body.name.trim().slice(0, 120));
    }
    if (typeof body.email === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email.trim())) {
      updates.push("email = ?");
      params.push(body.email.trim().toLowerCase());
    }
    if (typeof body.phone === "string" && body.phone.trim()) {
      updates.push("phone = ?");
      params.push(body.phone.trim().slice(0, 30));
    }
    if (typeof body.city === "string" && body.city.trim()) {
      updates.push("city = ?");
      params.push(body.city.trim().slice(0, 80));
    }
    if (body.businessName !== undefined) {
      updates.push("business_name = ?");
      params.push(
        typeof body.businessName === "string" && body.businessName.trim()
          ? body.businessName.trim().slice(0, 160)
          : null
      );
    }
    if (body.packageTier && ["basic", "featured", "premium"].includes(body.packageTier)) {
      updates.push("package_tier = ?", "package_status = 'active'", "requested_package = NULL");
      params.push(body.packageTier);
    }
    if (typeof body.verified === "boolean") {
      updates.push("verified = ?");
      params.push(body.verified ? 1 : 0);
    }
    if (body.role && ["buyer", "seller", "admin"].includes(body.role)) {
      updates.push("role = ?");
      params.push(body.role);
    }

    if (updates.length > 0) {
      params.push(id);
      await dbExecute(`UPDATE users SET ${updates.join(", ")} WHERE id = ?`, params);
    }

    // Sync package tier and verified badge to seller's listings when package changes
    if (body.packageTier && ["basic", "featured", "premium"].includes(body.packageTier)) {
      await dbExecute(
        `UPDATE listings
         SET package_tier = ?, verified = CASE WHEN ? != 'basic' THEN 1 ELSE verified END
         WHERE seller_id = ?`,
        [body.packageTier, body.packageTier, id]
      );
    }
    if (typeof body.verified === "boolean") {
      await dbExecute("UPDATE listings SET verified = ? WHERE seller_id = ?", [
        body.verified ? 1 : 0,
        id,
      ]);
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("PATCH /api/admin/users/[id] error:", error);
    return NextResponse.json({ error: "Could not update user." }, { status: 500 });
  }
}
