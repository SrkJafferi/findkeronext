import crypto from "node:crypto";
import { NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2/promise";
import { dbExecute, dbQuery } from "@/lib/db";
import { escapeHtml, sendEmail } from "@/lib/mail";
import { checkRateLimit, getClientIp, tooManyRequests } from "@/lib/rate-limit";

const GENERIC_MESSAGE =
  "If an account exists with this email, a password reset link has been sent. Please check your inbox.";

export async function POST(req: Request) {
  try {
    const ip = getClientIp(req);
    const ipLimit = checkRateLimit(`forgot:ip:${ip}`, 5, 15 * 60 * 1000);
    if (!ipLimit.allowed) {
      return tooManyRequests(ipLimit.retryAfterSeconds, "Too many password reset requests.");
    }

    let body: Record<string, unknown> = {};
    try {
      body = (await req.json()) as Record<string, unknown>;
    } catch {
      body = {};
    }
    const email = String(body.email ?? "").trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: "Please enter a valid email address." }, { status: 400 });
    }

    const emailLimit = checkRateLimit(`forgot:email:${email}`, 3, 60 * 60 * 1000);
    if (!emailLimit.allowed) {
      return tooManyRequests(emailLimit.retryAfterSeconds, "Too many password reset requests.");
    }

    const users = await dbQuery<(RowDataPacket & { id: string; name: string; email: string })[]>(
      "SELECT id, name, email FROM users WHERE email = ? LIMIT 1",
      [email]
    );
    const user = users[0];
    if (!user) {
      return NextResponse.json({ ok: true, message: GENERIC_MESSAGE });
    }

    await dbExecute(
      "UPDATE password_resets SET used_at = NOW() WHERE user_id = ? AND used_at IS NULL",
      [user.id]
    );

    const rawToken = crypto.randomBytes(32).toString("hex");
    const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000);

    await dbExecute(
      "INSERT INTO password_resets (id, user_id, token_hash, expires_at) VALUES (?, ?, ?, ?)",
      [crypto.randomUUID(), user.id, tokenHash, expiresAt]
    );

    const siteUrl = (process.env.SITE_URL || "http://localhost:3000").replace(/\/$/, "");
    const resetUrl = `${siteUrl}/reset-password?token=${rawToken}`;
    const safeName = escapeHtml(user.name);

    void sendEmail({
      to: user.email,
      subject: "Reset your FindKero password",
      html: `<div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;color:#0f1d36">
        <div style="background:#0b1a33;color:#ffffff;padding:18px 22px;border-radius:14px 14px 0 0">
          <span style="font-size:18px;font-weight:800">Find<span style="color:#3fd69a">Kero</span></span>
        </div>
        <div style="border:1px solid #e6e8ee;border-top:0;border-radius:0 0 14px 14px;padding:24px">
          <h2 style="margin:0 0 10px;font-size:18px">Reset your password</h2>
          <p style="margin:0 0 8px;font-size:14px;color:#3b4863">Hi ${safeName},</p>
          <p style="margin:0 0 18px;font-size:14px;color:#3b4863">
            We received a request to reset your FindKero account password. Click the button below to choose a new password. This link is valid for 1 hour.
          </p>
          <p style="margin:0 0 18px">
            <a href="${resetUrl}" style="display:inline-block;background:#0f8a5f;color:#ffffff;text-decoration:none;font-weight:700;padding:12px 20px;border-radius:10px;font-size:14px">Reset Password</a>
          </p>
          <p style="margin:0 0 6px;font-size:12px;color:#6c7791">Or copy this link into your browser:</p>
          <p style="margin:0 0 16px;font-size:12px;color:#0f8a5f;word-break:break-all">${resetUrl}</p>
          <p style="margin:0;font-size:12px;color:#6c7791">If you did not request a password reset, you can safely ignore this email.</p>
        </div>
      </div>`,
      text: `Hi ${user.name},\n\nReset your FindKero password using this link (valid for 1 hour):\n${resetUrl}\n\nIf you did not request this, you can ignore this email.`,
    });

    return NextResponse.json({ ok: true, message: GENERIC_MESSAGE });
  } catch (error) {
    console.error("POST /api/auth/forgot-password error:", error);
    return NextResponse.json({ error: "Could not process password reset." }, { status: 500 });
  }
}
