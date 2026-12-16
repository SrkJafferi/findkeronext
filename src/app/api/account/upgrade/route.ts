import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { PAYMENT_ACCOUNTS, type BillingCycle, type PackageTier } from "@/lib/constants";
import { dbExecute } from "@/lib/db";
import { notifyAdmins } from "@/lib/notifications";
import { generateUniqueStoreSlug } from "@/lib/store";
import { checkRateLimit, tooManyRequests } from "@/lib/rate-limit";

const VALID_METHODS = new Set(PAYMENT_ACCOUNTS.map((a) => a.bankName));

export async function POST(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const limit = checkRateLimit(`upgrade:user:${user.id}`, 10, 60 * 60 * 1000);
    if (!limit.allowed) {
      return tooManyRequests(limit.retryAfterSeconds, "Too many package requests.");
    }

    const body = await req.json();

    // Buyer -> Seller activation
    if (body.action === "become_seller") {
      const businessName = String(body.businessName ?? "").trim().slice(0, 160) || user.name;
      if (user.role === "buyer") {
        const storeSlug = user.storeSlug || (await generateUniqueStoreSlug(businessName));
        await dbExecute(
          "UPDATE users SET role = 'seller', business_name = ?, store_slug = ? WHERE id = ?",
          [businessName, storeSlug, user.id]
        );
      }
      return NextResponse.json({ ok: true, message: "Seller mode activated on Basic (Free) package." });
    }

    const requestedTier: PackageTier =
      body.packageTier === "featured" || body.packageTier === "premium"
        ? body.packageTier
        : "basic";
    const paymentMethod = String(body.paymentMethod ?? "").trim();
    const paymentReference = String(body.paymentReference ?? "").trim().slice(0, 160) || null;
    const receiptUrl = String(body.receiptUrl ?? "").trim();
    const notes = String(body.notes ?? "").trim().slice(0, 400) || null;
    const billingCycle: BillingCycle = body.billingCycle === "annual" ? "annual" : "monthly";

    if (requestedTier === "basic") {
      return NextResponse.json({ error: "You are already on or above the Basic plan." }, { status: 400 });
    }
    if (!VALID_METHODS.has(paymentMethod)) {
      return NextResponse.json({ error: "Please select the bank/wallet you paid to." }, { status: 400 });
    }
    if (!receiptUrl.startsWith("/api/uploads/receipts/")) {
      return NextResponse.json(
        { error: "Please upload your payment receipt screenshot." },
        { status: 400 }
      );
    }

    await dbExecute(
      `INSERT INTO package_requests
        (id, user_id, requested_tier, billing_cycle, payment_method, payment_reference, receipt_url, notes, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending')`,
      [
        crypto.randomUUID(),
        user.id,
        requestedTier,
        billingCycle,
        paymentMethod,
        paymentReference,
        receiptUrl,
        notes,
      ]
    );

    await dbExecute(
      `UPDATE users SET package_status = 'pending_upgrade', requested_package = ? WHERE id = ?`,
      [requestedTier, user.id]
    );

    await notifyAdmins({
      type: "package",
      title: "New package request",
      message: `${user.businessName || user.name} requested ${requestedTier.toUpperCase()} (${billingCycle}) via ${paymentMethod}.`,
      link: "/admin",
    });

    return NextResponse.json({
      ok: true,
      message: `Your ${requestedTier.toUpperCase()} (${billingCycle}) request & receipt have been submitted for Admin verification.`,
    });
  } catch (error) {
    console.error("POST /api/account/upgrade error:", error);
    return NextResponse.json({ error: "Could not process request." }, { status: 500 });
  }
}
