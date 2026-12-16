import crypto from "node:crypto";
import { NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2/promise";
import { getCurrentUser, hashPassword, type UserRole } from "@/lib/auth";
import { dbExecute, dbQuery } from "@/lib/db";
import { createNotification } from "@/lib/notifications";
import { generateUniqueStoreSlug } from "@/lib/store";
import type { PackageTier } from "@/lib/constants";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(req: Request) {
  try {
    const admin = await getCurrentUser();
    if (!admin || admin.role !== "admin") {
      return NextResponse.json({ error: "Admin access required." }, { status: 403 });
    }

    const body = await req.json();
    const name = String(body.name ?? "").trim().slice(0, 120);
    const email = String(body.email ?? "").trim().toLowerCase();
    const phone = String(body.phone ?? "").trim().slice(0, 30);
    const city = String(body.city ?? "Karachi").trim().slice(0, 80) || "Karachi";
    const password = String(body.password ?? "");
    const role: UserRole =
      body.role === "seller" || body.role === "admin" || body.role === "buyer"
        ? body.role
        : "seller";
    const businessName =
      role === "buyer" ? null : String(body.businessName ?? "").trim().slice(0, 160) || null;
    const packageTier: PackageTier =
      role !== "buyer" && ["basic", "featured", "premium"].includes(body.packageTier)
        ? body.packageTier
        : "basic";
    // Admin-created accounts are verified immediately (no email verification step).
    const verified = body.verified === false ? 0 : 1;

    if (name.length < 2) {
      return NextResponse.json({ error: "Please enter the user's full name." }, { status: 400 });
    }
    if (!EMAIL_RE.test(email)) {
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
        { error: "A user with this email already exists." },
        { status: 409 }
      );
    }

    const userId = crypto.randomUUID();
    const passwordHash = hashPassword(password);
    const storeSlug =
      role === "seller" ? await generateUniqueStoreSlug(businessName || name) : null;
    const paidTier = role !== "buyer" && packageTier !== "basic";

    await dbExecute(
      `INSERT INTO users
        (id, name, email, phone, city, role, package_tier, package_status, requested_package,
         business_name, store_slug, verified, password_hash, package_started_at, package_expires_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'active', NULL, ?, ?, ?, ?, ?, ?)`,
      [
        userId,
        name,
        email,
        phone,
        city,
        role,
        packageTier,
        businessName,
        storeSlug,
        verified,
        passwordHash,
        paidTier ? new Date() : null,
        paidTier ? new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) : null,
      ]
    );

    await createNotification({
      userId,
      type: "system",
      title: "Welcome to FindKero",
      message: `Your ${role} account was created by the FindKero team. You can sign in anytime with ${email}.`,
      link: "/account",
    });

    return NextResponse.json(
      {
        user: {
          id: userId,
          name,
          email,
          phone,
          city,
          role,
          packageTier,
          packageStatus: "active",
          requestedPackage: null,
          businessName,
          verified: Boolean(verified),
          listingsCount: 0,
          buyerRevealsCount: 0,
          sellerLeadsCount: 0,
          createdAt: new Date().toISOString(),
        },
        message: `${role === "seller" ? "Seller" : role === "admin" ? "Admin" : "Buyer"} account created${verified ? " and verified" : ""}.`,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/admin/users error:", error);
    return NextResponse.json({ error: "Could not create user." }, { status: 500 });
  }
}
