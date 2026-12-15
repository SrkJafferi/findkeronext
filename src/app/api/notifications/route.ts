import { NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2/promise";
import { getCurrentUser } from "@/lib/auth";
import { dbQuery } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const rows = await dbQuery<RowDataPacket[]>(
      `SELECT id, type, title, message, link, is_read, created_at
       FROM notifications
       WHERE user_id = ?
       ORDER BY created_at DESC
       LIMIT 40`,
      [user.id]
    );
    const countRows = await dbQuery<RowDataPacket[]>(
      "SELECT COUNT(*) AS cnt FROM notifications WHERE user_id = ? AND is_read = 0",
      [user.id]
    );

    return NextResponse.json({
      notifications: rows.map((r) => ({
        id: String(r.id),
        type: String(r.type),
        title: String(r.title),
        message: String(r.message),
        link: r.link ? String(r.link) : null,
        isRead: Boolean(r.is_read),
        createdAt: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at),
      })),
      unreadCount: Number(countRows[0]?.cnt ?? 0),
    });
  } catch (error) {
    console.error("GET /api/notifications error:", error);
    return NextResponse.json({ error: "Could not load notifications." }, { status: 500 });
  }
}
