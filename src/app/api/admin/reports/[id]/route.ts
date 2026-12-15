import { NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2/promise";
import { getCurrentUser } from "@/lib/auth";
import { dbExecute, dbQuery } from "@/lib/db";
import { createNotification } from "@/lib/notifications";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const user = await getCurrentUser();
    if (!user || user.role !== "admin") {
      return NextResponse.json({ error: "Admin access required." }, { status: 403 });
    }

    let body: Record<string, unknown> = {};
    try {
      body = (await req.json()) as Record<string, unknown>;
    } catch {
      body = {};
    }

    const removeListing = body.removeListing === true;
    const status = body.status === "reviewed" || body.status === "dismissed" || body.status === "open"
      ? body.status
      : removeListing
        ? "reviewed"
        : null;

    if (!status) {
      return NextResponse.json({ error: "Invalid report status." }, { status: 400 });
    }

    const reportRows = await dbQuery<RowDataPacket[]>(
      "SELECT id, listing_id FROM listing_reports WHERE id = ? LIMIT 1",
      [id]
    );
    const report = reportRows[0];
    if (!report) {
      return NextResponse.json({ error: "Report not found." }, { status: 404 });
    }

    if (removeListing) {
      const listingRows = await dbQuery<
        (RowDataPacket & { seller_id: string; title: string })[]
      >("SELECT seller_id, title FROM listings WHERE id = ? LIMIT 1", [report.listing_id]);
      await dbExecute("UPDATE listings SET status = 'rejected' WHERE id = ?", [report.listing_id]);
      if (listingRows[0]) {
        await createNotification({
          userId: listingRows[0].seller_id,
          type: "listing",
          title: "Listing removed by moderation",
          message: `Your listing "${listingRows[0].title}" was removed after a buyer report was reviewed.`,
          link: "/account",
        });
      }
    }

    await dbExecute(
      `UPDATE listing_reports
       SET status = ?, resolved_at = ${status === "open" ? "NULL" : "NOW()"}
       WHERE id = ?`,
      [status, id]
    );

    return NextResponse.json({
      ok: true,
      message: removeListing
        ? "Report reviewed and listing removed from the marketplace."
        : status === "dismissed"
          ? "Report dismissed."
          : status === "reviewed"
            ? "Report marked as reviewed."
            : "Report reopened.",
    });
  } catch (error) {
    console.error("PATCH /api/admin/reports/[id] error:", error);
    return NextResponse.json({ error: "Could not update report." }, { status: 500 });
  }
}
