import { NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2/promise";
import { getCurrentUser } from "@/lib/auth";
import { dbExecute, dbQuery } from "@/lib/db";
import { createNotification } from "@/lib/notifications";

interface ReviewRow extends RowDataPacket {
  id: string;
  listing_id: string;
  user_id: string | null;
  status: string;
  listing_title: string;
}

export async function PATCH(req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const admin = await getCurrentUser();
    if (!admin || admin.role !== "admin") {
      return NextResponse.json({ error: "Admin access required." }, { status: 403 });
    }

    let body: Record<string, unknown> = {};
    try {
      body = (await req.json()) as Record<string, unknown>;
    } catch {
      body = {};
    }
    const status = String(body.status ?? "");
    if (status !== "approved" && status !== "rejected") {
      return NextResponse.json({ error: "Invalid review status." }, { status: 400 });
    }

    const rows = await dbQuery<ReviewRow[]>(
      `SELECT r.id, r.listing_id, r.user_id, r.status, l.title AS listing_title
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

    await dbExecute("UPDATE listing_reviews SET status = ? WHERE id = ?", [status, id]);

    const [stats] = await dbQuery<RowDataPacket[]>(
      `SELECT COALESCE(AVG(rating), 0) AS avg_rating, COUNT(*) AS total
       FROM listing_reviews WHERE listing_id = ? AND status = 'approved'`,
      [review.listing_id]
    );
    await dbExecute("UPDATE listings SET rating = ?, reviews_count = ? WHERE id = ?", [
      Number(Number(stats?.avg_rating ?? 0).toFixed(2)),
      Number(stats?.total ?? 0),
      review.listing_id,
    ]);

    if (review.user_id) {
      await createNotification({
        userId: review.user_id,
        type: "listing",
        title: status === "approved" ? "Your review is now live" : "Your review was not approved",
        message:
          status === "approved"
            ? `Your review on "${review.listing_title}" passed moderation and is now visible.`
            : `Your review on "${review.listing_title}" was not approved by our moderation team.`,
        link: `/listings/${review.listing_id}#reviews`,
      });
    }

    return NextResponse.json({
      ok: true,
      message: status === "approved" ? "Review approved and published." : "Review rejected.",
    });
  } catch (error) {
    console.error("PATCH /api/admin/reviews/[id] error:", error);
    return NextResponse.json({ error: "Could not moderate review." }, { status: 500 });
  }
}
