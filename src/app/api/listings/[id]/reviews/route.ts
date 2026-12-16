import crypto from "node:crypto";
import { NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2/promise";
import { getCurrentUser } from "@/lib/auth";
import { dbExecute, dbQuery } from "@/lib/db";
import { checkRateLimit, tooManyRequests } from "@/lib/rate-limit";

export interface ListingReview {
  id: string;
  listingId: string;
  userId: string | null;
  reviewerName: string;
  rating: number;
  comment: string;
  verifiedBuyer: boolean;
  sellerReply?: string | null;
  sellerRepliedAt?: string | null;
  createdAt: string;
}

interface ReviewRow extends RowDataPacket {
  id: string;
  listing_id: string;
  user_id: string | null;
  reviewer_name: string;
  rating: number;
  comment: string;
  seller_reply: string | null;
  seller_replied_at: Date | string | null;
  created_at: Date | string;
}

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const rows = await dbQuery<ReviewRow[]>(
    `SELECT id, listing_id, user_id, reviewer_name, rating, comment,
            seller_reply, seller_replied_at, created_at
     FROM listing_reviews
     WHERE listing_id = ? AND status = 'approved'
     ORDER BY created_at DESC
     LIMIT 100`,
    [id]
  );

  const reviews: ListingReview[] = rows.map((r) => ({
    id: r.id,
    listingId: r.listing_id,
    userId: r.user_id,
    reviewerName: r.reviewer_name,
    rating: Number(r.rating),
    comment: r.comment,
    verifiedBuyer: false,
    sellerReply: r.seller_reply,
    sellerRepliedAt:
      r.seller_replied_at instanceof Date
        ? r.seller_replied_at.toISOString()
        : r.seller_replied_at
          ? String(r.seller_replied_at)
          : null,
    createdAt: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at),
  }));

  return NextResponse.json({ reviews });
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
        { error: "Please sign in to post a review or comment.", requiresAuth: true },
        { status: 401 }
      );
    }

    const limit = checkRateLimit(`review:user:${user.id}`, 10, 60 * 60 * 1000);
    if (!limit.allowed) {
      return tooManyRequests(limit.retryAfterSeconds, "You are posting reviews too frequently.");
    }

    const body = await req.json();
    const ratingRaw = Number(body.rating ?? 5);
    const rating = Math.round(ratingRaw);
    const comment = String(body.comment ?? "").trim().slice(0, 1000);

    if (!Number.isFinite(ratingRaw) || rating < 1 || rating > 5) {
      return NextResponse.json(
        { error: "Please select a valid rating between 1 and 5 stars." },
        { status: 400 }
      );
    }
    if (comment.length < 3) {
      return NextResponse.json(
        { error: "Please write a comment (at least 3 characters)." },
        { status: 400 }
      );
    }

    const listingRows = await dbQuery<
      (RowDataPacket & { id: string; seller_id: string; status: string })[]
    >("SELECT id, seller_id, status FROM listings WHERE id = ? LIMIT 1", [id]);
    const listing = listingRows[0];
    if (!listing || listing.status !== "approved") {
      return NextResponse.json({ error: "Listing not found." }, { status: 404 });
    }
    if (listing.seller_id === user.id) {
      return NextResponse.json(
        { error: "You cannot review your own listing." },
        { status: 403 }
      );
    }

    const leadRows = await dbQuery<RowDataPacket[]>(
      "SELECT id FROM contact_leads WHERE listing_id = ? AND buyer_id = ? LIMIT 1",
      [id, user.id]
    );
    if (leadRows.length === 0) {
      return NextResponse.json(
        {
          error:
            "Only buyers who have contacted the seller on this listing can leave a review.",
        },
        { status: 403 }
      );
    }

    const existingReview = await dbQuery<RowDataPacket[]>(
      "SELECT id FROM listing_reviews WHERE listing_id = ? AND user_id = ? LIMIT 1",
      [id, user.id]
    );
    if (existingReview.length > 0) {
      return NextResponse.json(
        { error: "You have already reviewed this listing." },
        { status: 409 }
      );
    }

    const reviewId = crypto.randomUUID();
    try {
      await dbExecute(
        `INSERT INTO listing_reviews (id, listing_id, user_id, reviewer_name, rating, comment, status)
         VALUES (?, ?, ?, ?, ?, ?, 'pending')`,
        [reviewId, id, user.id, user.name, rating, comment]
      );
    } catch (error) {
      if ((error as { code?: string })?.code === "ER_DUP_ENTRY") {
        return NextResponse.json(
          { error: "You have already reviewed this listing." },
          { status: 409 }
        );
      }
      throw error;
    }

    const [stats] = await dbQuery<RowDataPacket[]>(
      `SELECT COALESCE(AVG(rating), 0) AS avg_rating, COUNT(*) AS total
       FROM listing_reviews WHERE listing_id = ? AND status = 'approved'`,
      [id]
    );
    const avg = Number(stats?.avg_rating ?? 0);
    const total = Number(stats?.total ?? 0);

    await dbExecute(
      "UPDATE listings SET rating = ?, reviews_count = ? WHERE id = ?",
      [Number(avg.toFixed(2)), total, id]
    );

    return NextResponse.json(
      {
        review: {
          id: reviewId,
          listingId: id,
          userId: user.id,
          reviewerName: user.name,
          rating,
          comment,
          verifiedBuyer: true,
          sellerReply: null,
          sellerRepliedAt: null,
          createdAt: new Date().toISOString(),
        },
        pending: true,
        rating: Number(avg.toFixed(2)),
        reviewsCount: total,
        message: "Thanks! Your review was submitted and is waiting for moderation.",
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/listings/[id]/reviews error:", error);
    return NextResponse.json({ error: "Could not post review." }, { status: 500 });
  }
}
