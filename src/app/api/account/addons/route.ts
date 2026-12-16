import crypto from "node:crypto";
import { NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2/promise";
import { getCurrentUser } from "@/lib/auth";
import { ADDONS, PAYMENT_ACCOUNTS, getAddon } from "@/lib/constants";
import { dbExecute, dbQuery } from "@/lib/db";
import { notifyAdmins } from "@/lib/notifications";
import { checkRateLimit, tooManyRequests } from "@/lib/rate-limit";

const VALID_METHODS = new Set(PAYMENT_ACCOUNTS.map((account) => account.bankName));

export async function POST(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (user.role === "buyer") {
      return NextResponse.json(
        { error: "Only sellers can purchase listing add-ons." },
        { status: 403 }
      );
    }

    const limit = checkRateLimit(`addon:user:${user.id}`, 10, 60 * 60 * 1000);
    if (!limit.allowed) {
      return tooManyRequests(limit.retryAfterSeconds, "Too many add-on requests.");
    }

    const body = (await req.json()) as Record<string, unknown>;
    const listingId = String(body.listingId ?? "").trim();
    const addonId = String(body.addonId ?? "").trim();
    const paymentMethod = String(body.paymentMethod ?? "").trim();
    const paymentReference = String(body.paymentReference ?? "").trim().slice(0, 160) || null;
    const receiptUrl = String(body.receiptUrl ?? "").trim();
    const notes = String(body.notes ?? "").trim().slice(0, 400) || null;

    const addon = getAddon(addonId);
    if (!addon || !ADDONS.some((item) => item.id === addon.id)) {
      return NextResponse.json({ error: "Please select a valid add-on." }, { status: 400 });
    }
    if (!VALID_METHODS.has(paymentMethod)) {
      return NextResponse.json(
        { error: "Please select the bank/wallet you paid to." },
        { status: 400 }
      );
    }
    if (!receiptUrl.startsWith("/api/uploads/receipts/")) {
      return NextResponse.json(
        { error: "Please upload your payment receipt screenshot." },
        { status: 400 }
      );
    }

    const listingRows = await dbQuery<
      (RowDataPacket & { id: string; seller_id: string; status: string; title: string })[]
    >("SELECT id, seller_id, status, title FROM listings WHERE id = ? LIMIT 1", [listingId]);
    const listing = listingRows[0];
    if (!listing) {
      return NextResponse.json({ error: "Listing not found." }, { status: 404 });
    }
    if (listing.seller_id !== user.id && user.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    if (listing.status !== "approved") {
      return NextResponse.json(
        { error: "Only live approved listings can be promoted." },
        { status: 400 }
      );
    }

    await dbExecute(
      `INSERT INTO addon_orders
        (id, user_id, listing_id, addon_id, amount, payment_method, payment_reference, receipt_url, notes, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')`,
      [
        crypto.randomUUID(),
        user.id,
        listing.id,
        addon.id,
        addon.price,
        paymentMethod,
        paymentReference,
        receiptUrl,
        notes,
      ]
    );

    await notifyAdmins({
      type: "package",
      title: "New add-on order",
      message: `${user.businessName || user.name} ordered ${addon.name} (${addon.priceLabel}) for "${listing.title}".`,
      link: "/admin",
    });

    return NextResponse.json({
      ok: true,
      message: `Your ${addon.name} order & receipt have been submitted for Admin verification.`,
    });
  } catch (error) {
    console.error("POST /api/account/addons error:", error);
    return NextResponse.json({ error: "Could not process add-on order." }, { status: 500 });
  }
}
