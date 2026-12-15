import { NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2/promise";
import { getCurrentUser } from "@/lib/auth";
import { PACKAGES } from "@/lib/constants";
import { dbExecute, dbQuery } from "@/lib/db";
import { checkRateLimit, tooManyRequests } from "@/lib/rate-limit";

interface ExistingListingRow extends RowDataPacket {
  id: string;
  seller_id: string;
  status: string;
  title: string;
}

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const limit = checkRateLimit(`listing-status:user:${user.id}`, 60, 60 * 60 * 1000);
    if (!limit.allowed) {
      return tooManyRequests(limit.retryAfterSeconds, "Too many listing updates.");
    }

    let body: Record<string, unknown> = {};
    try {
      body = (await req.json()) as Record<string, unknown>;
    } catch {
      body = {};
    }
    const action = body.action;
    if (action !== "mark_sold" && action !== "renew") {
      return NextResponse.json({ error: "Invalid action." }, { status: 400 });
    }

    const rows = await dbQuery<ExistingListingRow[]>(
      "SELECT id, seller_id, status, title FROM listings WHERE id = ? LIMIT 1",
      [id]
    );
    const listing = rows[0];
    if (!listing) {
      return NextResponse.json({ error: "Listing not found." }, { status: 404 });
    }
    if (listing.seller_id !== user.id && user.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    if (action === "mark_sold") {
      if (listing.status !== "approved") {
        return NextResponse.json(
          { error: "Only live listings can be marked as sold." },
          { status: 400 }
        );
      }
      await dbExecute("UPDATE listings SET status = 'sold', sold_at = NOW() WHERE id = ?", [id]);
      return NextResponse.json({
        ok: true,
        status: "sold",
        message: "Listing marked as sold and hidden from buyers.",
      });
    }

    if (listing.status !== "sold" && listing.status !== "rejected") {
      return NextResponse.json(
        { error: "Only sold or rejected listings can be renewed." },
        { status: 400 }
      );
    }

    const pkg = PACKAGES[user.packageTier];
    if (user.role !== "admin" && pkg.maxListings !== null) {
      const countRows = await dbQuery<RowDataPacket[]>(
        "SELECT COUNT(*) AS cnt FROM listings WHERE seller_id = ? AND status IN ('approved', 'pending') AND id <> ?",
        [user.id, id]
      );
      if (Number(countRows[0]?.cnt ?? 0) >= pkg.maxListings) {
        return NextResponse.json(
          {
            error: `Your ${pkg.name} package allows ${pkg.maxListings} active listing${pkg.maxListings === 1 ? "" : "s"}. Upgrade your package or mark another listing as sold to renew this one.`,
            code: "PACKAGE_LIMIT_REACHED",
          },
          { status: 403 }
        );
      }
    }

    if (listing.status === "sold") {
      await dbExecute(
        "UPDATE listings SET status = 'approved', sold_at = NULL, created_at = NOW() WHERE id = ?",
        [id]
      );
      return NextResponse.json({
        ok: true,
        status: "approved",
        message: "Listing renewed and live again.",
      });
    }

    await dbExecute("UPDATE listings SET status = 'pending', sold_at = NULL WHERE id = ?", [id]);
    return NextResponse.json({
      ok: true,
      status: "pending",
      message: "Listing resubmitted for admin review.",
    });
  } catch (error) {
    console.error("POST /api/listings/[id]/status error:", error);
    return NextResponse.json({ error: "Could not update listing status." }, { status: 500 });
  }
}
