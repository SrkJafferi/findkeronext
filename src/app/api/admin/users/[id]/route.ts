import { NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2/promise";
import { getCurrentUser, hashPassword } from "@/lib/auth";
import { PACKAGES, type BillingCycle, type PackageTier } from "@/lib/constants";
import { dbExecute, dbQuery } from "@/lib/db";
import { createNotification } from "@/lib/notifications";
import { applyPackagePurchase } from "@/lib/packages";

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

    const userRows = await dbQuery<(RowDataPacket & { package_tier: PackageTier })[]>(
      "SELECT package_tier FROM users WHERE id = ? LIMIT 1",
      [id]
    );
    const existingUser = userRows[0];
    if (!existingUser) {
      return NextResponse.json({ error: "User not found." }, { status: 404 });
    }

    const body = await req.json();
    let packageHandled = false;

    if (body.requestId && (body.requestAction === "approved" || body.requestAction === "rejected")) {
      const reqStatus = body.requestAction;
      const reqRows = await dbQuery<
        (RowDataPacket & {
          requested_tier: PackageTier;
          billing_cycle: BillingCycle;
          payment_method: string | null;
          payment_reference: string | null;
          status: string;
        })[]
      >(
        "SELECT requested_tier, billing_cycle, payment_method, payment_reference, status FROM package_requests WHERE id = ? AND user_id = ? LIMIT 1",
        [body.requestId, id]
      );
      const pkgReq = reqRows[0];
      if (!pkgReq) {
        return NextResponse.json({ error: "Package request not found." }, { status: 404 });
      }

      await dbExecute(
        "UPDATE package_requests SET status = ?, reviewed_at = NOW() WHERE id = ? AND user_id = ?",
        [reqStatus, body.requestId, id]
      );

      if (reqStatus === "rejected") {
        await dbExecute(
          "UPDATE users SET package_status = 'active', requested_package = NULL WHERE id = ?",
          [id]
        );
        await createNotification({
          userId: id,
          type: "package",
          title: "Package request rejected",
          message: `Your request for the ${PACKAGES[pkgReq.requested_tier]?.name ?? pkgReq.requested_tier.toUpperCase()} package could not be verified. Please submit a new request with a valid payment receipt.`,
          link: "/account?tab=packages",
        });
        return NextResponse.json({ ok: true });
      }

      const tier: PackageTier =
        body.packageTier === "featured" || body.packageTier === "premium"
          ? body.packageTier
          : pkgReq.requested_tier;

      if (tier !== "basic" && pkgReq.status !== "approved") {
        const purchase = await applyPackagePurchase({
          userId: id,
          tier,
          billingCycle: pkgReq.billing_cycle === "annual" ? "annual" : "monthly",
          requestId: String(body.requestId),
          paymentMethod: pkgReq.payment_method,
          paymentReference: pkgReq.payment_reference,
        });
        const expiryLabel = purchase.periodEnd.toLocaleDateString("en-GB", {
          day: "numeric",
          month: "short",
          year: "numeric",
        });
        await createNotification({
          userId: id,
          type: "package",
          title: `${PACKAGES[tier].name} package activated`,
          message: `Your ${PACKAGES[tier].name} package is active until ${expiryLabel}. Invoice ${purchase.invoiceNo} is available in your account.`,
          link: "/account?tab=packages",
        });
      }
      packageHandled = true;
    }

    const updates: string[] = [];
    const params: unknown[] = [];

    if (typeof body.name === "string" && body.name.trim().length >= 2) {
      updates.push("name = ?");
      params.push(body.name.trim().slice(0, 120));
    }
    if (typeof body.email === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email.trim())) {
      const nextEmail = body.email.trim().toLowerCase();
      const emailTaken = await dbQuery<RowDataPacket[]>(
        "SELECT id FROM users WHERE email = ? AND id <> ? LIMIT 1",
        [nextEmail, id]
      );
      if (emailTaken.length > 0) {
        return NextResponse.json(
          { error: "Another user already uses this email address." },
          { status: 409 }
        );
      }
      updates.push("email = ?");
      params.push(nextEmail);
    }
    if (typeof body.password === "string" && body.password.length > 0) {
      if (body.password.length < 8) {
        return NextResponse.json(
          { error: "Password must be at least 8 characters long." },
          { status: 400 }
        );
      }
      updates.push("password_hash = ?");
      params.push(hashPassword(body.password));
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
    const manualTierChange =
      !packageHandled &&
      typeof body.packageTier === "string" &&
      ["basic", "featured", "premium"].includes(body.packageTier) &&
      body.packageTier !== existingUser.package_tier;
    if (manualTierChange) {
      updates.push("package_tier = ?", "package_status = 'active'", "requested_package = NULL");
      params.push(body.packageTier);
      if (body.packageTier === "basic") {
        updates.push("package_started_at = NULL", "package_expires_at = NULL");
      } else {
        updates.push(
          "package_started_at = NOW()",
          "package_expires_at = DATE_ADD(NOW(), INTERVAL 30 DAY)"
        );
      }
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
    if (manualTierChange) {
      await dbExecute(
        `UPDATE listings
         SET package_tier = ?, verified = CASE WHEN ? != 'basic' THEN 1 ELSE verified END
         WHERE seller_id = ?`,
        [body.packageTier, body.packageTier, id]
      );
      const tier = body.packageTier as PackageTier;
      await createNotification({
        userId: id,
        type: "package",
        title:
          tier === "basic"
            ? "Package changed to Basic"
            : `${PACKAGES[tier].name} package activated`,
        message:
          tier === "basic"
            ? "Your seller account has been moved to the Basic package."
            : `Your account now has the ${PACKAGES[tier].name} package for 30 days.`,
        link: "/account?tab=packages",
      });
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
