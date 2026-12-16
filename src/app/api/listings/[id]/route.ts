import { NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2/promise";
import { getCurrentUser } from "@/lib/auth";
import { sanitizeAttributes } from "@/lib/attributes";
import { PACKAGES } from "@/lib/constants";
import { dbExecute, dbQuery } from "@/lib/db";
import { getActiveCategoryIds, isValidActiveSubcategory } from "@/lib/taxonomy";
import { queryListingById } from "@/lib/listings";
import { checkRateLimit, tooManyRequests } from "@/lib/rate-limit";
import { removeListingImageByUrl } from "@/lib/uploads";

interface ExistingListingRow extends RowDataPacket {
  id: string;
  seller_id: string;
  status: string;
  images_json: string;
}

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const user = await getCurrentUser();
  const listing = await queryListingById(id, user);
  if (!listing) {
    return NextResponse.json({ error: "Listing not found." }, { status: 404 });
  }
  return NextResponse.json({ listing });
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const limit = checkRateLimit(`listing-edit:user:${user.id}`, 60, 60 * 60 * 1000);
    if (!limit.allowed) {
      return tooManyRequests(limit.retryAfterSeconds, "Too many listing edits.");
    }

    const rows = await dbQuery<ExistingListingRow[]>(
      "SELECT id, seller_id, status, images_json FROM listings WHERE id = ? LIMIT 1",
      [id]
    );
    const existing = rows[0];
    if (!existing) {
      return NextResponse.json({ error: "Listing not found." }, { status: 404 });
    }
    if (user.role !== "admin" && existing.seller_id !== user.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const pkg = PACKAGES[user.packageTier];
    const body = await req.json();
    const title = String(body.title ?? "").trim().slice(0, 140);
    const category = String(body.category ?? "").trim();
    const subcategory = String(body.subcategory ?? "").trim();
    const city = String(body.city ?? "").trim();
    const area = String(body.area ?? "").trim().slice(0, 120) || null;
    const phone = String(body.phone ?? "").trim().slice(0, 30);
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

    const activeCategoryIds = await getActiveCategoryIds();
    const validSubcategory =
      activeCategoryIds.has(category) &&
      Boolean(subcategory) &&
      (await isValidActiveSubcategory(category, subcategory));
    if (title.length < 3 || !validSubcategory || !city || phone.replace(/\D/g, "").length < 10) {
      return NextResponse.json(
        {
          error: activeCategoryIds.has(category) && !validSubcategory
            ? "Please select a valid subcategory."
            : "Please check all required listing fields.",
        },
        { status: 400 }
      );
    }

    const nextStatus = user.role === "admin" ? existing.status : "pending";
    await dbExecute(
      `UPDATE listings
       SET title = ?, category = ?, subcategory = ?, city = ?, area = ?, phone = ?, price = ?, unit = ?,
           item_condition = ?, description = ?, images_json = ?, video_url = ?, attributes_json = ?, status = ?
       WHERE id = ?`,
      [
        title,
        category,
        subcategory,
        city,
        area,
        phone,
        price,
        unit,
        itemCondition,
        description,
        JSON.stringify(images),
        videoUrl,
        JSON.stringify(attributes),
        nextStatus,
        id,
      ]
    );

    let oldImages: string[] = [];
    try {
      oldImages = JSON.parse(existing.images_json);
    } catch {
      oldImages = [];
    }
    const removed = oldImages.filter((u) => !images.includes(u));
    await Promise.all(removed.map(removeListingImageByUrl));

    return NextResponse.json({
      ok: true,
      status: nextStatus,
      message:
        user.role === "admin"
          ? "Listing updated."
          : "Changes saved and submitted for review.",
    });
  } catch (error) {
    console.error("PATCH /api/listings/[id] error:", error);
    return NextResponse.json({ error: "Could not update listing." }, { status: 500 });
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const rows = await dbQuery<ExistingListingRow[]>(
      "SELECT id, seller_id, images_json FROM listings WHERE id = ? LIMIT 1",
      [id]
    );
    const existing = rows[0];
    if (!existing) {
      return NextResponse.json({ error: "Listing not found." }, { status: 404 });
    }
    if (user.role !== "admin" && existing.seller_id !== user.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    await dbExecute("DELETE FROM listings WHERE id = ?", [id]);

    let oldImages: string[] = [];
    try {
      oldImages = JSON.parse(existing.images_json);
    } catch {
      oldImages = [];
    }
    await Promise.all(oldImages.map(removeListingImageByUrl));

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/listings/[id] error:", error);
    return NextResponse.json({ error: "Could not delete listing." }, { status: 500 });
  }
}
