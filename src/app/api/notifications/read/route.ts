import { NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2/promise";
import { getCurrentUser } from "@/lib/auth";
import { dbExecute, dbQuery } from "@/lib/db";

export async function POST(req: Request) {
  try {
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

    if (body.all === true) {
      await dbExecute("UPDATE notifications SET is_read = 1 WHERE user_id = ? AND is_read = 0", [
        user.id,
      ]);
    } else if (typeof body.id === "string" && body.id) {
      await dbExecute("UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?", [
        body.id,
        user.id,
      ]);
    } else {
      return NextResponse.json({ error: "Invalid request." }, { status: 400 });
    }

    const countRows = await dbQuery<RowDataPacket[]>(
      "SELECT COUNT(*) AS cnt FROM notifications WHERE user_id = ? AND is_read = 0",
      [user.id]
    );
    return NextResponse.json({ ok: true, unreadCount: Number(countRows[0]?.cnt ?? 0) });
  } catch (error) {
    console.error("POST /api/notifications/read error:", error);
    return NextResponse.json({ error: "Could not update notifications." }, { status: 500 });
  }
}
