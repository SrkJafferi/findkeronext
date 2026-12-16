import { NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2/promise";
import { getCurrentUser } from "@/lib/auth";
import { dbExecute, dbQuery } from "@/lib/db";
import { checkRateLimit, tooManyRequests } from "@/lib/rate-limit";
import { generateUniqueStoreSlug, slugifyStore } from "@/lib/store";

export async function PATCH(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (user.role === "buyer") {
      return NextResponse.json(
        { error: "Only sellers can manage a store profile." },
        { status: 403 }
      );
    }

    const limit = checkRateLimit(`store-profile:user:${user.id}`, 30, 60 * 60 * 1000);
    if (!limit.allowed) {
      return tooManyRequests(limit.retryAfterSeconds, "Too many store profile updates.");
    }

    const body = (await req.json()) as Record<string, unknown>;
    const businessName = String(body.businessName ?? "").trim().slice(0, 160);
    if (businessName.length < 2) {
      return NextResponse.json(
        { error: "Please enter your business or store name." },
        { status: 400 }
      );
    }

    const about = String(body.about ?? "").trim().slice(0, 1500) || null;
    const address = String(body.address ?? "").trim().slice(0, 250) || null;
    const openingHours = String(body.openingHours ?? "").trim().slice(0, 160) || null;

    const rawMapUrl = String(body.mapUrl ?? "").trim().slice(0, 500);
    let mapUrl: string | null = null;
    if (rawMapUrl) {
      if (!/^https?:\/\//i.test(rawMapUrl)) {
        return NextResponse.json(
          { error: "Map link must start with http:// or https://" },
          { status: 400 }
        );
      }
      mapUrl = rawMapUrl;
    }

    const rawLogoUrl = String(body.logoUrl ?? "").trim().slice(0, 500);
    let logoUrl: string | null = null;
    if (rawLogoUrl) {
      if (
        !rawLogoUrl.startsWith("/api/uploads/logos/") &&
        !rawLogoUrl.startsWith("/amanat-shield/") &&
        !rawLogoUrl.startsWith("/al-mistar/")
      ) {
        return NextResponse.json({ error: "Invalid logo image." }, { status: 400 });
      }
      logoUrl = rawLogoUrl;
    }

    let storeSlug = user.storeSlug || "";
    if (typeof body.storeSlug === "string" && body.storeSlug.trim()) {
      const desired = slugifyStore(body.storeSlug);
      if (desired.length < 3) {
        return NextResponse.json(
          { error: "Store link must be at least 3 characters (letters, numbers, hyphens)." },
          { status: 400 }
        );
      }
      if (desired !== storeSlug) {
        const taken = await dbQuery<RowDataPacket[]>(
          "SELECT id FROM users WHERE store_slug = ? AND id <> ? LIMIT 1",
          [desired, user.id]
        );
        if (taken.length > 0) {
          return NextResponse.json(
            { error: "That store link is already taken. Please choose another." },
            { status: 409 }
          );
        }
        storeSlug = desired;
      }
    }
    if (!storeSlug) {
      storeSlug = await generateUniqueStoreSlug(businessName);
    }

    await dbExecute(
      `UPDATE users
       SET business_name = ?, about = ?, address = ?, opening_hours = ?, map_url = ?, logo_url = ?, store_slug = ?
       WHERE id = ?`,
      [businessName, about, address, openingHours, mapUrl, logoUrl, storeSlug, user.id]
    );

    return NextResponse.json({
      ok: true,
      message: "Store profile updated.",
      storeSlug,
    });
  } catch (error) {
    console.error("PATCH /api/account/store error:", error);
    return NextResponse.json({ error: "Could not update store profile." }, { status: 500 });
  }
}
