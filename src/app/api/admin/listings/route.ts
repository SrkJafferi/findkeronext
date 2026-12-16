import crypto from "node:crypto";
import { NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2/promise";
import { getCurrentUser } from "@/lib/auth";
import { sanitizeAttributes } from "@/lib/attributes";
import { dbExecute, dbQuery } from "@/lib/db";
import { createNotification } from "@/lib/notifications";
import { getActiveCategoryIds, isValidActiveSubcategory } from "@/lib/taxonomy";
import type { PackageTier } from "@/lib/constants";

interface SellerRow extends RowDataPacket {
  id: string;
  name: string;
  business_name: string | null;
  role: "buyer" | "seller" | "admin";
  phone: string;
  package_tier: PackageTier;
  verified: number;
}

export async function POST(req: Request) {
  try {
    const admin = await getCurrentUser();
    if (!admin || admin.role !== "admin") {
      return NextResponse.json({ error: "Admin access required." }, { status: 403 });
    }

    const body = await req.json();
    const sellerId = String(body.sellerId ?? "").trim();
    if (!sellerId) {
      return NextResponse.json({ error: "Please select a seller for this listing." }, { status: 400 });
    }

    const sellerRows = await dbQuery<SellerRow[]>(
      "SELECT id, name, business_name, role, phone, package_tier, verified FROM users WHERE id = ? LIMIT 1",
      [sellerId]
    );
    const seller = sellerRows[0];
    if (!seller) {
      return NextResponse.json({ error: "Selected seller was not found." }, { status: 404 });
    }
    if (seller.role === "buyer") {
      return NextResponse.json(
        { error: "Listings can only be added to seller or admin accounts." },
        { status: 400 }
      );
    }

    const title = String(body.title ?? "").trim().slice(0, 140);
    const category = String(body.category ?? "").trim();
    const subcategory = String(body.subcategory ?? "").trim();
    const city = String(body.city ?? "").trim().slice(0, 80);
    const area = String(body.area ?? "").trim().slice(0, 120) || null;
    const phone = String(body.phone ?? seller.phone ?? "").trim().slice(0, 30);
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
              (u.startsWith("/api/uploads/listings/") ||
                u.startsWith("/demo-products/") ||
                u.startsWith("/amanat-shield/") ||
                u.startsWith("/al-mistar/") ||
                /^https?:\/\//i.test(u))
          )
          .map((u: string) => u.slice(0, 500))
          .slice(0, 10)
      : [];
    const rawVideoUrl = typeof body.videoUrl === "string" ? body.videoUrl.trim().slice(0, 500) : "";
    const videoUrl =
      rawVideoUrl &&
      (rawVideoUrl.startsWith("/api/uploads/videos/") || /^https?:\/\//i.test(rawVideoUrl))
        ? rawVideoUrl
        : null;
    const packageTier: PackageTier = ["basic", "featured", "premium"].includes(body.packageTier)
      ? body.packageTier
      : seller.package_tier;
    const status = body.status === "pending" ? "pending" : "approved";
    const verified =
      typeof body.verified === "boolean"
        ? body.verified
          ? 1
          : 0
        : seller.verified || packageTier !== "basic"
          ? 1
          : 0;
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
      return NextResponse.json(
        { error: "Please provide a valid contact phone number." },
        { status: 400 }
      );
    }

    const listingId = crypto.randomUUID();
    await dbExecute(
      `INSERT INTO listings
        (id, seller_id, title, category, subcategory, city, area, price, unit, item_condition, phone,
         description, images_json, video_url, attributes_json, package_tier, status, verified)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        listingId,
        sellerId,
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
        packageTier,
        status,
        verified,
      ]
    );

    await createNotification({
      userId: sellerId,
      type: "listing",
      title: status === "approved" ? "New listing published for you" : "New listing added for review",
      message:
        status === "approved"
          ? `The FindKero team added "${title}" to your seller account. It is now live on the marketplace.`
          : `The FindKero team added "${title}" to your seller account. It is pending review.`,
      link: "/account",
    });

    return NextResponse.json(
      {
        id: listingId,
        status,
        message:
          status === "approved"
            ? `Listing published live under ${seller.business_name || seller.name}.`
            : `Listing created for ${seller.business_name || seller.name} and marked pending.`,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/admin/listings error:", error);
    return NextResponse.json({ error: "Could not create listing." }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  if (searchParams.get("sample") === "1") {
    await dbExecute("DELETE FROM listings WHERE is_sample = 1");
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Unsupported bulk delete action." }, { status: 400 });
}
