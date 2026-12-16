import crypto from "node:crypto";
import { NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2/promise";
import { getCurrentUser } from "@/lib/auth";
import { formatRs } from "@/lib/constants";
import { dbExecute, dbQuery } from "@/lib/db";
import { escapeHtml, sendEmail } from "@/lib/mail";
import { createNotification, notifyAdmins } from "@/lib/notifications";
import { checkRateLimit, tooManyRequests } from "@/lib/rate-limit";

interface ListingRow extends RowDataPacket {
  id: string;
  seller_id: string;
  title: string;
  price: number | null;
  unit: string | null;
  status: string;
  city: string;
}

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "Please sign in to contact the seller.", requiresAuth: true },
        { status: 401 }
      );
    }

    const limit = checkRateLimit(`inquiry:user:${user.id}`, 20, 60 * 60 * 1000);
    if (!limit.allowed) {
      return tooManyRequests(limit.retryAfterSeconds, "You are sending too many inquiries.");
    }

    const listingRows = await dbQuery<ListingRow[]>(
      "SELECT id, seller_id, title, price, unit, status, city FROM listings WHERE id = ? LIMIT 1",
      [id]
    );
    const listing = listingRows[0];
    if (!listing || listing.status !== "approved") {
      return NextResponse.json({ error: "Listing not found." }, { status: 404 });
    }
    if (listing.seller_id === user.id) {
      return NextResponse.json(
        { error: "You cannot send an inquiry on your own listing." },
        { status: 400 }
      );
    }

    let body: Record<string, unknown> = {};
    try {
      body = (await req.json()) as Record<string, unknown>;
    } catch {
      body = {};
    }

    const type = body.type === "offer" ? "offer" : "inquiry";
    const message = typeof body.message === "string" ? body.message.trim().slice(0, 500) : "";
    let offerAmount: number | null = null;

    if (type === "offer") {
      const parsed = Math.round(Number(body.amount));
      if (!Number.isFinite(parsed) || parsed <= 0) {
        return NextResponse.json({ error: "Please enter a valid offer amount in Rs." }, { status: 400 });
      }
      if (parsed > 9_999_999_999) {
        return NextResponse.json({ error: "Offer amount is too large." }, { status: 400 });
      }
      offerAmount = parsed;
    } else if (message.length < 3) {
      return NextResponse.json(
        { error: "Please write your question (at least 3 characters)." },
        { status: 400 }
      );
    }

    const existing = await dbQuery<RowDataPacket[]>(
      "SELECT id FROM contact_leads WHERE buyer_id = ? AND listing_id = ? LIMIT 1",
      [user.id, listing.id]
    );

    if (existing.length === 0) {
      await dbExecute(
        `INSERT INTO contact_leads
          (id, listing_id, seller_id, buyer_id, action_type, buyer_note, offer_amount, offer_status, lead_status, reveal_count)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'new', 0)`,
        [
          crypto.randomUUID(),
          listing.id,
          listing.seller_id,
          user.id,
          type,
          message || null,
          offerAmount,
          type === "offer" ? "pending" : "none",
        ]
      );
    } else if (type === "offer") {
      await dbExecute(
        `UPDATE contact_leads
         SET action_type = 'offer', buyer_note = COALESCE(?, buyer_note), offer_amount = ?,
             offer_status = 'pending', counter_amount = NULL, offer_responded_at = NULL,
             lead_status = 'new', last_interaction_at = NOW()
         WHERE id = ?`,
        [message || null, offerAmount, existing[0].id]
      );
    } else {
      await dbExecute(
        `UPDATE contact_leads
         SET action_type = 'inquiry', buyer_note = COALESCE(?, buyer_note),
             lead_status = 'new', last_interaction_at = NOW()
         WHERE id = ?`,
        [message || null, existing[0].id]
      );
    }

    await createNotification({
      userId: user.id,
      type,
      title: type === "offer" ? `Offer sent for "${listing.title}"` : `Inquiry sent for "${listing.title}"`,
      message:
        type === "offer"
          ? `Your offer of ${formatRs(offerAmount ?? 0)} was sent to the seller. You will be notified when they respond.`
          : `Your inquiry for "${listing.title}" was sent to the seller.`,
      link: "/account?tab=contacted",
    });

    await createNotification({
      userId: listing.seller_id,
      type,
      title:
        type === "offer"
          ? `New offer on "${listing.title}"`
          : `New inquiry on "${listing.title}"`,
      message:
        type === "offer"
          ? `${user.name} offered ${formatRs(offerAmount ?? 0)}${message ? `: ${message}` : ""}`
          : `${user.name}: ${message}`,
      link: "/account?tab=leads",
    });

    await notifyAdmins({
      type,
      title: type === "offer" ? "New buyer offer" : "New buyer inquiry",
      message: `${user.name} sent ${type === "offer" ? `an offer of ${formatRs(offerAmount ?? 0)}` : "an inquiry"} on "${listing.title}".`,
      link: "/admin",
    });

    const sellerRows = await dbQuery<
      (RowDataPacket & { email: string; name: string; business_name: string | null })[]
    >("SELECT email, name, business_name FROM users WHERE id = ? LIMIT 1", [listing.seller_id]);
    const seller = sellerRows[0];

    if (seller?.email) {
      const siteUrl = (process.env.SITE_URL || "http://localhost:3000").replace(/\/$/, "");
      const safeTitle = escapeHtml(listing.title);
      const safeBuyer = escapeHtml(user.name);
      const safeMessage = message ? escapeHtml(message) : "";
      const heading = type === "offer" ? "New Offer Received" : "New Buyer Inquiry";
      const offerBlock =
        offerAmount != null
          ? `<p style="margin:12px 0;font-size:15px">Offer amount: <strong>${escapeHtml(
              formatRs(offerAmount)
            )}</strong>${
              listing.price != null
                ? ` <span style="color:#6c7791">(listed at ${escapeHtml(formatRs(listing.price))})</span>`
                : ""
            }</p>`
          : "";
      const noteBlock = safeMessage
        ? `<div style="margin:12px 0;padding:12px 14px;background:#f7f8fb;border:1px solid #e6e8ee;border-radius:12px;font-size:14px;color:#3b4863">&ldquo;${safeMessage}&rdquo;</div>`
        : "";

      void sendEmail({
        to: seller.email,
        subject: `${type === "offer" ? "New Offer" : "New Inquiry"}: ${listing.title} - FindKero`,
        html: `<div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;color:#0f1d36">
          <div style="background:#0b1a33;color:#ffffff;padding:18px 22px;border-radius:14px 14px 0 0">
            <span style="font-size:18px;font-weight:800">Find<span style="color:#3fd69a">Kero</span></span>
          </div>
          <div style="border:1px solid #e6e8ee;border-top:0;border-radius:0 0 14px 14px;padding:22px">
            <h2 style="margin:0 0 8px;font-size:18px">${heading}</h2>
            <p style="margin:0 0 4px;font-size:14px;color:#3b4863"><strong>${safeBuyer}</strong> sent you ${
              type === "offer" ? "an offer" : "an inquiry"
            } for <strong>${safeTitle}</strong>.</p>
            ${offerBlock}
            ${noteBlock}
            <p style="margin:18px 0 0">
              <a href="${siteUrl}/account?tab=leads" style="display:inline-block;background:#0f8a5f;color:#ffffff;text-decoration:none;font-weight:700;padding:10px 18px;border-radius:10px;font-size:14px">View in Seller Panel</a>
            </p>
          </div>
        </div>`,
        text: `${heading}\n\n${user.name} sent you ${type === "offer" ? "an offer" : "an inquiry"} for "${listing.title}".${
          offerAmount != null ? `\nOffer: ${formatRs(offerAmount)}` : ""
        }${message ? `\n\n${message}` : ""}\n\nView in your panel: ${siteUrl}/account?tab=leads`,
      });
    }

    return NextResponse.json(
      {
        ok: true,
        message:
          type === "offer"
            ? "Your offer has been sent to the seller."
            : "Your inquiry has been sent to the seller.",
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/listings/[id]/inquiry error:", error);
    return NextResponse.json({ error: "Could not send your message." }, { status: 500 });
  }
}
