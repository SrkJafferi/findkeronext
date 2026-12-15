import crypto from "node:crypto";
import { NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2/promise";
import { getCurrentUser } from "@/lib/auth";
import { toWhatsAppNumber } from "@/lib/constants";
import { dbExecute, dbQuery } from "@/lib/db";
import { createNotification, notifyAdmins } from "@/lib/notifications";
import { checkRateLimit, tooManyRequests } from "@/lib/rate-limit";

interface ListingContactRow extends RowDataPacket {
  id: string;
  seller_id: string;
  title: string;
  phone: string;
  status: string;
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
        { error: "Please sign in as a buyer to reveal the seller's contact number.", requiresAuth: true },
        { status: 401 }
      );
    }

    const limit = checkRateLimit(`reveal:user:${user.id}`, 30, 10 * 60 * 1000);
    if (!limit.allowed) {
      return tooManyRequests(limit.retryAfterSeconds, "Too many contact reveal requests.");
    }

    const rows = await dbQuery<ListingContactRow[]>(
      "SELECT id, seller_id, title, phone, status FROM listings WHERE id = ? LIMIT 1",
      [id]
    );
    const listing = rows[0];
    if (!listing || (listing.status !== "approved" && user.role !== "admin" && user.id !== listing.seller_id)) {
      return NextResponse.json({ error: "Listing not found." }, { status: 404 });
    }

    let buyerNote: string | null = null;
    try {
      const body = await req.json();
      if (typeof body?.note === "string" && body.note.trim()) {
        buyerNote = body.note.trim().slice(0, 500);
      }
    } catch {
      // body optional
    }

    // Record buyer interest for Admin visibility whenever a buyer reveals a seller's contact!
    if (user.id !== listing.seller_id) {
      const existingLead = await dbQuery<RowDataPacket[]>(
        "SELECT id FROM contact_leads WHERE buyer_id = ? AND listing_id = ? LIMIT 1",
        [user.id, listing.id]
      );

      if (existingLead.length === 0) {
        await dbExecute(
          `INSERT INTO contact_leads
            (id, listing_id, seller_id, buyer_id, action_type, buyer_note, lead_status, reveal_count)
           VALUES (?, ?, ?, ?, 'reveal', ?, 'new', 1)`,
          [crypto.randomUUID(), listing.id, listing.seller_id, user.id, buyerNote]
        );
        await createNotification({
          userId: listing.seller_id,
          type: "lead",
          title: `New buyer lead on "${listing.title}"`,
          message: `${user.name} revealed your contact number${buyerNote ? `: ${buyerNote}` : ""}`,
          link: "/account?tab=leads",
        });
        await notifyAdmins({
          type: "lead",
          title: "New buyer lead",
          message: `${user.name} revealed seller contact on "${listing.title}".`,
          link: "/admin",
        });
      } else {
        await dbExecute(
          `UPDATE contact_leads
           SET reveal_count = reveal_count + 1,
               buyer_note = COALESCE(?, buyer_note),
               last_interaction_at = NOW()
           WHERE id = ?`,
          [buyerNote, existingLead[0].id]
        );
      }
    }

    const waNumber = toWhatsAppNumber(listing.phone);
    const waText = encodeURIComponent(
      `Hi, I found "${listing.title}" on FindKero and would like to know more.`
    );

    return NextResponse.json({
      phone: listing.phone,
      telUrl: `tel:+${waNumber}`,
      whatsappUrl: `https://wa.me/${waNumber}?text=${waText}`,
      tracked: user.id !== listing.seller_id,
    });
  } catch (error) {
    console.error("POST /api/listings/[id]/reveal error:", error);
    return NextResponse.json({ error: "Could not reveal contact." }, { status: 500 });
  }
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const actionType =
      body.actionType === "call_click" ||
      body.actionType === "whatsapp_click" ||
      body.actionType === "inquiry"
        ? body.actionType
        : "reveal";
    const buyerNote =
      typeof body.note === "string" && body.note.trim() ? body.note.trim().slice(0, 500) : null;

    await dbExecute(
      `UPDATE contact_leads
       SET action_type = ?,
           buyer_note = COALESCE(?, buyer_note),
           last_interaction_at = NOW()
       WHERE buyer_id = ? AND listing_id = ?`,
      [actionType, buyerNote, user.id, id]
    );

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
