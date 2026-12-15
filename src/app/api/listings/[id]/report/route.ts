import crypto from "node:crypto";
import { NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2/promise";
import { getCurrentUser } from "@/lib/auth";
import { REPORT_REASONS } from "@/lib/constants";
import { dbExecute, dbQuery } from "@/lib/db";
import { notifyAdmins } from "@/lib/notifications";
import { checkRateLimit, tooManyRequests } from "@/lib/rate-limit";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "Please sign in to report a listing.", requiresAuth: true },
        { status: 401 }
      );
    }

    const limit = checkRateLimit(`report:user:${user.id}`, 10, 60 * 60 * 1000);
    if (!limit.allowed) {
      return tooManyRequests(limit.retryAfterSeconds, "You are submitting reports too frequently.");
    }

    let body: Record<string, unknown> = {};
    try {
      body = (await req.json()) as Record<string, unknown>;
    } catch {
      body = {};
    }

    const reason = String(body.reason ?? "").trim();
    const details = String(body.details ?? "").trim().slice(0, 500) || null;

    if (!REPORT_REASONS.includes(reason)) {
      return NextResponse.json({ error: "Please select a valid reason." }, { status: 400 });
    }

    const listingRows = await dbQuery<(RowDataPacket & { id: string; title: string })[]>(
      "SELECT id, title FROM listings WHERE id = ? LIMIT 1",
      [id]
    );
    const listing = listingRows[0];
    if (!listing) {
      return NextResponse.json({ error: "Listing not found." }, { status: 404 });
    }

    const existing = await dbQuery<RowDataPacket[]>(
      "SELECT id FROM listing_reports WHERE listing_id = ? AND reporter_id = ? AND status = 'open' LIMIT 1",
      [id, user.id]
    );
    if (existing.length > 0) {
      return NextResponse.json(
        { error: "You have already reported this listing. Our team is reviewing it." },
        { status: 409 }
      );
    }

    await dbExecute(
      `INSERT INTO listing_reports (id, listing_id, reporter_id, reason, details)
       VALUES (?, ?, ?, ?, ?)`,
      [crypto.randomUUID(), id, user.id, reason, details]
    );

    await notifyAdmins({
      type: "listing",
      title: "New listing reported",
      message: `${user.name} reported "${listing.title}" for ${reason}.`,
      link: "/admin",
    });

    return NextResponse.json(
      { ok: true, message: "Report submitted. Our moderation team will review this listing." },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/listings/[id]/report error:", error);
    return NextResponse.json({ error: "Could not submit report." }, { status: 500 });
  }
}
