import crypto from "node:crypto";
import { cookies, headers } from "next/headers";
import type { RowDataPacket } from "mysql2/promise";
import { dbExecute, dbQuery } from "@/lib/db";
import type { PackageTier } from "@/lib/constants";

export const SESSION_COOKIE_NAME = "fk_session";
const SESSION_TTL_DAYS = 14;

export type UserRole = "buyer" | "seller" | "admin";

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  phone: string;
  city: string;
  role: UserRole;
  packageTier: PackageTier;
  packageStatus: "active" | "pending_upgrade";
  requestedPackage: PackageTier | null;
  businessName: string | null;
  verified: boolean;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `scrypt$${salt}$${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split("$");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;
  const [, salt, hex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(hex, "hex");
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function hashSessionToken(token: string): string {
  const secret = process.env.SESSION_SECRET || "findkero-dev-session-secret";
  return crypto.createHmac("sha256", secret).update(token).digest("hex");
}

async function shouldUseSecureCookie(): Promise<boolean> {
  if (process.env.SITE_URL?.startsWith("https://")) return true;
  try {
    const hdrs = await headers();
    const proto = hdrs.get("x-forwarded-proto");
    if (proto === "https") return true;
  } catch {
    // ignore outside request scope
  }
  return false;
}

export async function createUserSession(userId: string, previousToken?: string): Promise<void> {
  if (previousToken) {
    await dbExecute("DELETE FROM sessions WHERE id = ?", [hashSessionToken(previousToken)]);
  }

  const rawToken = crypto.randomBytes(32).toString("hex");
  const tokenHash = hashSessionToken(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_TTL_DAYS * 24 * 60 * 60 * 1000);

  await dbExecute("INSERT INTO sessions (id, user_id, expires_at) VALUES (?, ?, ?)", [
    tokenHash,
    userId,
    expiresAt,
  ]);

  const cookieStore = await cookies();
  const secure = await shouldUseSecureCookie();
  cookieStore.set(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: "lax",
    secure,
    path: "/",
    expires: expiresAt,
  });
}

export async function clearUserSession(): Promise<void> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (token) {
    await dbExecute("DELETE FROM sessions WHERE id = ?", [hashSessionToken(token)]);
  }
  cookieStore.delete(SESSION_COOKIE_NAME);
}

interface UserRow extends RowDataPacket {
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
}

export async function getCurrentUser(): Promise<SessionUser | null> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (!token) return null;

    const tokenHash = hashSessionToken(token);
    const rows = await dbQuery<UserRow[]>(
      `SELECT u.id, u.name, u.email, u.phone, u.city, u.role, u.package_tier,
              u.package_status, u.requested_package, u.business_name, u.verified
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.id = ? AND s.expires_at > NOW()
       LIMIT 1`,
      [tokenHash]
    );

    const row = rows[0];
    if (!row) return null;

    return {
      id: row.id,
      name: row.name,
      email: row.email,
      phone: row.phone,
      city: row.city,
      role: row.role,
      packageTier: row.package_tier,
      packageStatus: row.package_status,
      requestedPackage: row.requested_package,
      businessName: row.business_name,
      verified: Boolean(row.verified),
    };
  } catch {
    return null;
  }
}
