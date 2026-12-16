import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { dbExecute } from "@/lib/db";
import { checkRateLimit, getClientIp, tooManyRequests } from "@/lib/rate-limit";

export async function POST(req: Request) {
  try {
    const ip = getClientIp(req);
    const limit = checkRateLimit(`newsletter:ip:${ip}`, 10, 60 * 60 * 1000);
    if (!limit.allowed) {
      return tooManyRequests(limit.retryAfterSeconds, "Too many subscription attempts.");
    }

    let body: Record<string, unknown> = {};
    try {
      body = (await req.json()) as Record<string, unknown>;
    } catch {
      body = {};
    }
    const email = String(body.email ?? "").trim().toLowerCase().slice(0, 190);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: "Please enter a valid email address." }, { status: 400 });
    }

    await dbExecute(
      `INSERT INTO newsletter_subscribers (id, email, is_active)
       VALUES (?, ?, 1)
       ON DUPLICATE KEY UPDATE is_active = 1`,
      [crypto.randomUUID(), email]
    );

    return NextResponse.json({
      ok: true,
      message: "Thanks! You're subscribed for weekly FindKero deals.",
    });
  } catch (error) {
    console.error("POST /api/newsletter error:", error);
    return NextResponse.json({ error: "Could not subscribe right now." }, { status: 500 });
  }
}
