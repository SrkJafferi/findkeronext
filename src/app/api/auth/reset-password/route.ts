import crypto from "node:crypto";
import { NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2/promise";
import { hashPassword } from "@/lib/auth";
import { dbExecute, dbQuery } from "@/lib/db";
import { checkRateLimit, getClientIp, tooManyRequests } from "@/lib/rate-limit";

export async function POST(req: Request) {
  try {
    const ip = getClientIp(req);
    const ipLimit = checkRateLimit(`reset:ip:${ip}`, 10, 15 * 60 * 1000);
    if (!ipLimit.allowed) {
      return tooManyRequests(ipLimit.retryAfterSeconds, "Too many password reset attempts.");
    }

    let body: Record<string, unknown> = {};
    try {
      body = (await req.json()) as Record<string, unknown>;
    } catch {
      body = {};
    }
    const token = String(body.token ?? "").trim();
    const password = String(body.password ?? "");

    if (!token || token.length < 32) {
      return NextResponse.json(
        { error: "This reset link is invalid or has expired. Please request a new one." },
        { status: 400 }
      );
    }
    if (password.length < 8) {
      return NextResponse.json(
        { error: "Password must be at least 8 characters long." },
        { status: 400 }
      );
    }

    const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
    const rows = await dbQuery<(RowDataPacket & { id: string; user_id: string })[]>(
      `SELECT id, user_id FROM password_resets
       WHERE token_hash = ? AND used_at IS NULL AND expires_at > NOW()
       LIMIT 1`,
      [tokenHash]
    );
    const reset = rows[0];
    if (!reset) {
      return NextResponse.json(
        { error: "This reset link is invalid or has expired. Please request a new one." },
        { status: 400 }
      );
    }

    const passwordHash = hashPassword(password);
    await dbExecute("UPDATE users SET password_hash = ? WHERE id = ?", [passwordHash, reset.user_id]);
    await dbExecute("UPDATE password_resets SET used_at = NOW() WHERE id = ?", [reset.id]);
    await dbExecute("DELETE FROM sessions WHERE user_id = ?", [reset.user_id]);

    return NextResponse.json({
      ok: true,
      message: "Password updated successfully. You can now sign in with your new password.",
    });
  } catch (error) {
    console.error("POST /api/auth/reset-password error:", error);
    return NextResponse.json({ error: "Could not reset password." }, { status: 500 });
  }
}
