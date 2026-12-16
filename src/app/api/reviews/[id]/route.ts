import { NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2/promise";
import { getCurrentUser } from "@/lib/auth";
import { dbExecute, dbQuery } from "@/lib/db";
import { createNotification } from "@/lib/notifications";

interface ReviewRow extends RowDataPacket {
  id: string;
  listing_id: string;
  user_id: string | null;
  seller_id: string;
  listing_title: string;
}

export async function PATCH(req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    let body: Record<string, unknown> = {};
    try {
      body = (await req.json()) as Record<string, unknown>;
    } catch {
      body = {};
    }
    const reply = String(body.reply ?? "").trim().slice(0, 1000);
    if (reply.length < 2) {
      return NextResponse.json(
        { error: "Please write a reply (at least 2 characters)." },
        { status: 400 }
      );
    }

    const rows = await dbQuery<ReviewRow[]>(
      `SELECT r.id, r.listing_id, r.user_id, l.seller_id, l.title AS listing_title
       FROM listing_reviews r
       JOIN listings l ON l.id = r.listing_id
       WHERE r.id = ?
       LIMIT 1`,
      [id]
    );
    const review = rows[0];
    if (!review) {
      return NextResponse.json({ error: "Review not found." }, { status: 404 });
    }
    if (review.seller_id !== user.id && user.role !== "admin") {
      return NextResponse.json({ error: "Only the listing seller can reply to this review." }, { status: 403 });
    }

    await dbExecute(
      "UPDATE listing_reviews SET seller_reply = ?, seller_replied_at = NOW() WHERE id = ?",
      [reply, id]
    );

    if (review.user_id && review.user_id !== user.id) {
      await createNotification({
        userId: review.user_id,
        type: "listing",
        title: `Seller replied to your review`,
        message: `The seller replied on "${review.listing_title}": ${reply.slice(0, 160)}`,
        link: `/listings/${review.listing_id}#reviews`,
      });
    }

    return NextResponse.json({
      ok: true,
      message: "Reply posted.",
      sellerReply: reply,
      sellerRepliedAt: new Date().toISOString(),
    });
  } catch (error) {
    console.error("PATCH /api/reviews/[id] error:", error);
    return NextResponse.json({ error: "Could not post reply." }, { status: 500 });
  }
}
