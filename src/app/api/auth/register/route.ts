import crypto from "node:crypto";
import { NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2/promise";
import { dbExecute, dbQuery } from "@/lib/db";
import { createUserSession, hashPassword } from "@/lib/auth";
import { generateUniqueStoreSlug } from "@/lib/store";
import { checkRateLimit, getClientIp, tooManyRequests } from "@/lib/rate-limit";
import type { PackageTier } from "@/lib/constants";

export async function POST(req: Request) {
  try {
    const ipLimit = checkRateLimit(`register:ip:${getClientIp(req)}`, 5, 60 * 60 * 1000);
    if (!ipLimit.allowed) {
      return tooManyRequests(ipLimit.retryAfterSeconds, "Too many sign-up attempts.");
    }

    const body = await req.json();
    const name = String(body.name ?? "").trim();
    const email = String(body.email ?? "").trim().toLowerCase();
    const phone = String(body.phone ?? "").trim();
    const city = String(body.city ?? "Karachi").trim() || "Karachi";
    const password = String(body.password ?? "");
    const role = body.role === "seller" ? "seller" : "buyer";
    const businessName = role === "seller" ? String(body.businessName ?? "").trim() || null : null;
    const desiredPackage: PackageTier =
      role === "seller" && ["basic", "featured", "premium"].includes(body.desiredPackage)
        ? body.desiredPackage
        : "basic";

    if (name.length < 2) {
      return NextResponse.json({ error: "Please enter your full name." }, { status: 400 });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: "Please enter a valid email address." }, { status: 400 });
    }
    if (phone.replace(/\D/g, "").length < 10) {
      return NextResponse.json(
        { error: "Please enter a valid Pakistani mobile number (e.g. 0300-1234567)." },
        { status: 400 }
      );
    }
    if (password.length < 8) {
      return NextResponse.json(
        { error: "Password must be at least 8 characters long." },
        { status: 400 }
      );
    }

    const existing = await dbQuery<RowDataPacket[]>(
      "SELECT id FROM users WHERE email = ? LIMIT 1",
      [email]
    );
    if (existing.length > 0) {
      return NextResponse.json(
        { error: "An account with this email already exists. Please sign in." },
        { status: 409 }
      );
    }

    const userId = crypto.randomUUID();
    const passwordHash = hashPassword(password);
    // New sellers start on Basic (free) immediately; if they chose Featured/Premium, create a package request for Admin approval.
    const pendingUpgrade = role === "seller" && desiredPackage !== "basic";
    const storeSlug =
      role === "seller" ? await generateUniqueStoreSlug(businessName || name) : null;

    await dbExecute(
      `INSERT INTO users
        (id, name, email, phone, city, role, package_tier, package_status, requested_package, business_name, store_slug, verified, password_hash)
       VALUES (?, ?, ?, ?, ?, ?, 'basic', ?, ?, ?, ?, 0, ?)`,
      [
        userId,
        name,
        email,
        phone,
        city,
        role,
        pendingUpgrade ? "pending_upgrade" : "active",
        pendingUpgrade ? desiredPackage : null,
        businessName,
        storeSlug,
        passwordHash,
      ]
    );

    if (pendingUpgrade) {
      await dbExecute(
        `INSERT INTO package_requests (id, user_id, requested_tier, notes, status)
         VALUES (?, ?, ?, 'Selected during seller registration', 'pending')`,
        [crypto.randomUUID(), userId, desiredPackage]
      );
    }

    await createUserSession(userId);

    return NextResponse.json(
      {
        user: {
          id: userId,
          name,
          email,
          phone,
          city,
          role,
          packageTier: "basic",
          packageStatus: pendingUpgrade ? "pending_upgrade" : "active",
          requestedPackage: pendingUpgrade ? desiredPackage : null,
          businessName,
          verified: false,
          storeSlug,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Register error:", error);
    return NextResponse.json({ error: "Registration failed. Please try again." }, { status: 500 });
  }
}
