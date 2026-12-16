import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { dbExecute } from "@/lib/db";
import { checkRateLimit, tooManyRequests } from "@/lib/rate-limit";

export async function PATCH(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const limit = checkRateLimit(`profile:user:${user.id}`, 20, 60 * 60 * 1000);
    if (!limit.allowed) {
      return tooManyRequests(limit.retryAfterSeconds, "Too many profile updates.");
    }

    let body: Record<string, unknown> = {};
    try {
      body = (await req.json()) as Record<string, unknown>;
    } catch {
      body = {};
    }

    const name = String(body.name ?? "").trim().slice(0, 120);
    const phone = String(body.phone ?? "").trim().slice(0, 25);
    const city = String(body.city ?? "").trim().slice(0, 80);

    if (name.length < 2) {
      return NextResponse.json({ error: "Please enter your full name." }, { status: 400 });
    }
    if (phone.replace(/\D/g, "").length < 10) {
      return NextResponse.json(
        { error: "Please enter a valid Pakistani mobile number (e.g. 0300-1234567)." },
        { status: 400 }
      );
    }
    if (city.length < 2) {
      return NextResponse.json({ error: "Please enter your city." }, { status: 400 });
    }

    await dbExecute("UPDATE users SET name = ?, phone = ?, city = ? WHERE id = ?", [
      name,
      phone,
      city,
      user.id,
    ]);

    return NextResponse.json({
      ok: true,
      message: "Profile updated successfully.",
      user: { name, phone, city },
    });
  } catch (error) {
    console.error("PATCH /api/account/profile error:", error);
    return NextResponse.json({ error: "Could not update profile." }, { status: 500 });
  }
}
