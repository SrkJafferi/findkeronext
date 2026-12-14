import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2/promise";
import { dbQuery } from "@/lib/db";
import {
  SESSION_COOKIE_NAME,
  createUserSession,
  verifyPassword,
  type UserRole,
} from "@/lib/auth";
import { checkRateLimit, getClientIp, tooManyRequests } from "@/lib/rate-limit";
import type { PackageTier } from "@/lib/constants";

interface LoginUserRow extends RowDataPacket {
  id: string;
  name: string;
  email: string;
  phone: string;
  city: string;
  role: UserRole;
  package_tier: PackageTier;
  package_status: "active" | "pending_upgrade";
  requested_package: PackageTier | null;
  business_name: string | null;
  verified: number;
  password_hash: string;
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const email = String(body.email ?? "").trim().toLowerCase();
    const password = String(body.password ?? "");

    if (!email || !password) {
      return NextResponse.json({ error: "Email and password are required." }, { status: 400 });
    }

    const ipLimit = checkRateLimit(`login:ip:${getClientIp(req)}`, 20, 15 * 60 * 1000);
    const emailLimit = checkRateLimit(`login:email:${email}`, 8, 15 * 60 * 1000);
    if (!ipLimit.allowed || !emailLimit.allowed) {
      return tooManyRequests(
        Math.max(ipLimit.retryAfterSeconds, emailLimit.retryAfterSeconds),
        "Too many sign-in attempts."
      );
    }

    const rows = await dbQuery<LoginUserRow[]>(
      `SELECT id, name, email, phone, city, role, package_tier, package_status,
              requested_package, business_name, verified, password_hash
       FROM users WHERE email = ? LIMIT 1`,
      [email]
    );

    const user = rows[0];
    if (!user || !verifyPassword(password, user.password_hash)) {
      return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
    }

    const cookieStore = await cookies();
    const prevToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    await createUserSession(user.id, prevToken);

    return NextResponse.json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        city: user.city,
        role: user.role,
        packageTier: user.package_tier,
        packageStatus: user.package_status,
        requestedPackage: user.requested_package,
        businessName: user.business_name,
        verified: Boolean(user.verified),
      },
    });
  } catch (error) {
    console.error("Login error:", error);
    return NextResponse.json({ error: "Sign in failed. Please try again." }, { status: 500 });
  }
}
