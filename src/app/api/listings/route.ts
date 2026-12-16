import crypto from "node:crypto";
import { NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2/promise";
import { getCurrentUser } from "@/lib/auth";
import { sanitizeAttributes } from "@/lib/attributes";
import { PACKAGES } from "@/lib/constants";
import { dbExecute, dbQuery } from "@/lib/db";
import { getActiveCategoryIds, isValidActiveSubcategory } from "@/lib/taxonomy";
import {
  queryApprovedListings,
  queryApprovedListingsPage,
  type ListingFilters,
} from "@/lib/listings";
import { notifyAdmins } from "@/lib/notifications";
import { checkRateLimit, tooManyRequests } from "@/lib/rate-limit";

export async function GET(req: Request) {
  try {
    const user = await getCurrentUser();
    const { searchParams } = new URL(req.url);
    const sortParam = searchParams.get("sort");
    const sort =
      sortParam === "newest" ||
      sortParam === "price_asc" ||
      sortParam === "price_desc" ||
      sortParam === "rating"
        ? sortParam
        : "recommended";

    const filters: ListingFilters = {
      q: searchParams.get("q") || undefined,
      category: searchParams.get("category") || undefined,
      city: searchParams.get("city") || undefined,
      tier: searchParams.get("tier") || undefined,
      verifiedOnly: searchParams.get("verified") === "1",
      minPrice: searchParams.get("minPrice") ? Number(searchParams.get("minPrice")) : undefined,
      maxPrice: searchParams.get("maxPrice") ? Number(searchParams.get("maxPrice")) : undefined,
      minRating: searchParams.get("minRating") ? Number(searchParams.get("minRating")) : undefined,
      savedOnly: searchParams.get("saved") === "1",
      sort,
      limit: searchParams.get("limit") ? Number(searchParams.get("limit")) : 100,
    };

    const attrs: Record<string, string> = {};
    for (const [key, value] of searchParams.entries()) {
      if (key.startsWith("attr_") && value.trim()) {
        attrs[key.slice(5)] = value.trim();
      }
    }
    filters.attributeFilters = attrs;

    const hasPaging = searchParams.has("page") || searchParams.has("pageSize");
    if (hasPaging) {
      const page = Number(searchParams.get("page") || 1);
      const pageSize = Number(searchParams.get("pageSize") || 12);
      const result = await queryApprovedListingsPage(filters, user, page, pageSize);
      return NextResponse.json({
        listings: result.items,
        total: result.total,
        page: result.page,
        pageSize: result.pageSize,
        totalPages: result.totalPages,
      });
    }

    const listings = await queryApprovedListings(filters, user);
    return NextResponse.json({ listings, total: listings.length });
  } catch (error) {
    console.error("GET /api/listings error:", error);
    return NextResponse.json({ error: "Could not load listings." }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Please sign in to post a listing." }, { status: 401 });
    }
    if (user.role === "buyer") {
      return NextResponse.json(
        { error: "Switch your account to Seller mode in Account Settings to publish listings." },
        { status: 403 }
      );
    }

    const limit = checkRateLimit(`listing-create:user:${user.id}`, 20, 60 * 60 * 1000);
    if (!limit.allowed) {
      return tooManyRequests(limit.retryAfterSeconds, "You are creating listings too quickly.");
    }

    const pkg = PACKAGES[user.packageTier];
    const body = await req.json();
    const title = String(body.title ?? "").trim().slice(0, 140);
    const category = String(body.category ?? "").trim();
    const subcategory = String(body.subcategory ?? "").trim();
    const city = String(body.city ?? "").trim();
    const area = String(body.area ?? "").trim().slice(0, 120) || null;
    const phone = String(body.phone ?? user.phone).trim().slice(0, 30);
    const price =
      body.price === "" || body.price == null ? null : Math.max(0, Math.round(Number(body.price)));
    const unit = String(body.unit ?? "").trim().slice(0, 60) || null;
    const itemCondition =
      body.itemCondition === "used" || body.itemCondition === "service"
        ? body.itemCondition
        : "new";
    const description = String(body.description ?? "").trim().slice(0, 2000) || null;
    const images: string[] = Array.isArray(body.images)
      ? body.images
          .filter(
            (u: unknown): u is string =>
              typeof u === "string" &&
              (u.startsWith("/api/uploads/listings/") || u.startsWith("/demo-products/"))
          )
          .slice(0, pkg.maxImages)
      : [];
    const rawVideoUrl = typeof body.videoUrl === "string" ? body.videoUrl.trim().slice(0, 500) : "";
    if (rawVideoUrl && !pkg.videoAllowed) {
      return NextResponse.json(
        {
          error:
            "Video upload is available on Pro Seller and Business Elite packages. Upgrade your package to add a product video.",
        },
        { status: 403 }
      );
    }
    const videoUrl =
      rawVideoUrl &&
      (rawVideoUrl.startsWith("/api/uploads/videos/") || /^https?:\/\//i.test(rawVideoUrl))
        ? rawVideoUrl
        : null;
    const attributes = sanitizeAttributes(category, body.attributes);

    if (title.length < 3) {
      return NextResponse.json({ error: "Title must be at least 3 characters." }, { status: 400 });
    }
    const activeCategoryIds = await getActiveCategoryIds();
    if (!activeCategoryIds.has(category)) {
      return NextResponse.json({ error: "Please select a valid category." }, { status: 400 });
    }
    if (!subcategory || !(await isValidActiveSubcategory(category, subcategory))) {
      return NextResponse.json({ error: "Please select a valid subcategory." }, { status: 400 });
    }
    if (!city) {
      return NextResponse.json({ error: "Please select a city." }, { status: 400 });
    }
    if (phone.replace(/\D/g, "").length < 10) {
      return NextResponse.json({ error: "Please provide a valid contact phone number." }, { status: 400 });
    }

    // Enforce Seller Package Listing Quota (unless admin)
    if (user.role !== "admin" && pkg.maxListings !== null) {
      const [countRow] = await dbQuery<RowDataPacket[]>(
        "SELECT COUNT(*) AS cnt FROM listings WHERE seller_id = ? AND status IN ('approved', 'pending')",
        [user.id]
      );
      const currentCount = Number(countRow?.cnt ?? 0);
      if (currentCount >= pkg.maxListings) {
        return NextResponse.json(
          {
            error: `Your ${pkg.name} package allows up to ${pkg.maxListings} listing${pkg.maxListings === 1 ? "" : "s"} and ${pkg.maxImages} photo${pkg.maxImages === 1 ? "" : "s"}. Upgrade to Pro Seller or Business Elite to add more.`,
            code: "PACKAGE_LIMIT_REACHED",
          },
          { status: 403 }
        );
      }
    }

    const listingId = crypto.randomUUID();
    const initialStatus = user.role === "admin" ? "approved" : "pending";
    const isVerified = user.role === "admin" || user.verified || user.packageTier !== "basic" ? 1 : 0;

    await dbExecute(
      `INSERT INTO listings
        (id, seller_id, title, category, subcategory, city, area, price, unit, item_condition, phone, description, images_json, video_url, attributes_json, package_tier, status, verified)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        listingId,
        user.id,
        title,
        category,
        subcategory,
        city,
        area,
        price,
        unit,
        itemCondition,
        phone,
        description,
        JSON.stringify(images),
        videoUrl,
        JSON.stringify(attributes),
        user.packageTier,
        initialStatus,
        isVerified,
      ]
    );

    if (initialStatus === "pending") {
      await notifyAdmins({
        type: "listing",
        title: "New listing awaiting review",
        message: `${user.businessName || user.name} submitted "${title}" in ${city}.`,
        link: "/admin",
      });
    }

    return NextResponse.json(
      {
        id: listingId,
        status: initialStatus,
        packageTier: user.packageTier,
        message:
          initialStatus === "approved"
            ? "Listing published live."
            : "Submitted! Your listing will go live right after admin approval.",
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/listings error:", error);
    return NextResponse.json({ error: "Could not save listing." }, { status: 500 });
  }
}
