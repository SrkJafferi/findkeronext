import { NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2/promise";
import { createUserSession, getCurrentUser, hashPassword, verifyPassword } from "@/lib/auth";
import { dbExecute, dbQuery } from "@/lib/db";
import { checkRateLimit, tooManyRequests } from "@/lib/rate-limit";

export async function POST(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const limit = checkRateLimit(`password:user:${user.id}`, 10, 60 * 60 * 1000);
    if (!limit.allowed) {
      return tooManyRequests(limit.retryAfterSeconds, "Too many password change attempts.");
    }

    let body: Record<string, unknown> = {};
    try {
      body = (await req.json()) as Record<string, unknown>;
    } catch {
      body = {};
    }

    const currentPassword = String(body.currentPassword ?? "");
    const newPassword = String(body.newPassword ?? "");

    if (!currentPassword) {
      return NextResponse.json({ error: "Please enter your current password." }, { status: 400 });
    }
    if (newPassword.length < 8) {
      return NextResponse.json(
        { error: "New password must be at least 8 characters long." },
        { status: 400 }
      );
    }
    if (newPassword === currentPassword) {
      return NextResponse.json(
        { error: "New password must be different from your current password." },
        { status: 400 }
      );
    }

    const rows = await dbQuery<(RowDataPacket & { password_hash: string })[]>(
      "SELECT password_hash FROM users WHERE id = ? LIMIT 1",
      [user.id]
    );
    const stored = rows[0]?.password_hash;
    if (!stored || !verifyPassword(currentPassword, stored)) {
      return NextResponse.json({ error: "Current password is incorrect." }, { status: 400 });
    }

    await dbExecute("UPDATE users SET password_hash = ? WHERE id = ?", [
      hashPassword(newPassword),
      user.id,
    ]);
    // Sign out other sessions, then issue a fresh session for this device.
    await dbExecute("DELETE FROM sessions WHERE user_id = ?", [user.id]);
    await createUserSession(user.id);

    return NextResponse.json({
      ok: true,
      message: "Password updated. Other devices have been signed out.",
    });
  } catch (error) {
    console.error("POST /api/account/password error:", error);
    return NextResponse.json({ error: "Could not change password." }, { status: 500 });
  }
}
