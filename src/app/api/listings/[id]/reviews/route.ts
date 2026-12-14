import crypto from "node:crypto";
import { NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2/promise";
import { getCurrentUser } from "@/lib/auth";
import { dbExecute, dbQuery } from "@/lib/db";

export interface ListingReview {
  id: string;
  listingId: string;
  userId: string | null;
  reviewerName: string;
  rating: number;
  comment: string;
  createdAt: string;
}

interface ReviewRow extends RowDataPacket {
  id: string;
  listing_id: string;
  user_id: string | null;
  reviewer_name: string;
  rating: number;
  comment: string;
  created_at: Date | string;
}

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const rows = await dbQuery<ReviewRow[]>(
    `SELECT id, listing_id, user_id, reviewer_name, rating, comment, created_at
     FROM listing_reviews
     WHERE listing_id = ?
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

    const body = await req.json();
    const rating = Math.min(5, Math.max(1, Math.round(Number(body.rating ?? 5))));
    const comment = String(body.comment ?? "").trim().slice(0, 1000);

    if (comment.length < 3) {
      return NextResponse.json(
        { error: "Please write a comment (at least 3 characters)." },
        { status: 400 }
      );
    }

    const exists = await dbQuery<RowDataPacket[]>(
      "SELECT id FROM listings WHERE id = ? LIMIT 1",
      [id]
    );
    if (!exists.length) {
      return NextResponse.json({ error: "Listing not found." }, { status: 404 });
    }

    const reviewId = crypto.randomUUID();
    await dbExecute(
      `INSERT INTO listing_reviews (id, listing_id, user_id, reviewer_name, rating, comment)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [reviewId, id, user.id, user.name, rating, comment]
    );

    const [stats] = await dbQuery<RowDataPacket[]>(
      "SELECT AVG(rating) AS avg_rating, COUNT(*) AS total FROM listing_reviews WHERE listing_id = ?",
      [id]
    );
    const avg = Number(stats?.avg_rating ?? rating);
    const total = Number(stats?.total ?? 1);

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
          createdAt: new Date().toISOString(),
        },
        rating: Number(avg.toFixed(2)),
        reviewsCount: total,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/listings/[id]/reviews error:", error);
    return NextResponse.json({ error: "Could not post review." }, { status: 500 });
  }
}
