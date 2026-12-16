import { NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2/promise";
import { getCurrentUser } from "@/lib/auth";
import { dbExecute, dbQuery } from "@/lib/db";
import {
  getActiveCategoryIds,
  getFirstActiveSubcategory,
  isValidActiveSubcategory,
} from "@/lib/taxonomy";
import { createNotification } from "@/lib/notifications";
import { notifyPriceDrop } from "@/lib/alerts";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const user = await getCurrentUser();
    if (!user || user.role !== "admin") {
      return NextResponse.json({ error: "Admin access required." }, { status: 403 });
    }

    const existingRows = await dbQuery<
      (
        RowDataPacket & {
          seller_id: string;
          title: string;
          status: string;
          price: number | null;
          category: string;
          subcategory: string | null;
          city: string;
        }
      )[]
    >("SELECT seller_id, title, status, price, category, subcategory, city FROM listings WHERE id = ? LIMIT 1", [
      id,
    ]);
    const existing = existingRows[0];
    if (!existing) {
      return NextResponse.json({ error: "Listing not found." }, { status: 404 });
    }

    const activeCategoryIds = await getActiveCategoryIds();
    const body = await req.json();
    const updates: string[] = [];
    const params: unknown[] = [];
    let resolvedCategory = existing.category;

    if (typeof body.title === "string" && body.title.trim().length >= 3) {
      updates.push("title = ?");
      params.push(body.title.trim().slice(0, 140));
    }
    if (typeof body.category === "string" && body.category.trim()) {
      if (!activeCategoryIds.has(body.category)) {
        return NextResponse.json({ error: "Please select a valid category." }, { status: 400 });
      }
      if (body.category !== existing.category) {
        updates.push("category = ?");
        params.push(body.category);
        resolvedCategory = body.category;
      }
    }
    if (body.subcategory !== undefined) {
      const rawSub = typeof body.subcategory === "string" ? body.subcategory.trim() : "";
      if (rawSub) {
        if (!(await isValidActiveSubcategory(resolvedCategory, rawSub))) {
          return NextResponse.json(
            { error: "Please select a valid subcategory for this category." },
            { status: 400 }
          );
        }
        updates.push("subcategory = ?");
        params.push(rawSub);
      } else {
        updates.push("subcategory = ?");
        params.push(null);
      }
    } else if (resolvedCategory !== existing.category) {
      const firstSub = await getFirstActiveSubcategory(resolvedCategory);
      updates.push("subcategory = ?");
      params.push(firstSub);
    }
    if (typeof body.city === "string" && body.city.trim()) {
      updates.push("city = ?");
      params.push(body.city.trim().slice(0, 80));
    }
    if (body.area !== undefined) {
      updates.push("area = ?");
      params.push(typeof body.area === "string" && body.area.trim() ? body.area.trim().slice(0, 120) : null);
    }
    if (typeof body.phone === "string" && body.phone.trim()) {
      updates.push("phone = ?");
      params.push(body.phone.trim().slice(0, 30));
    }
    if (body.price !== undefined) {
      updates.push("price = ?");
      params.push(body.price === "" || body.price == null ? null : Math.max(0, Math.round(Number(body.price))));
    }
    if (body.unit !== undefined) {
      updates.push("unit = ?");
      params.push(typeof body.unit === "string" && body.unit.trim() ? body.unit.trim().slice(0, 60) : null);
    }
    if (body.itemCondition && ["new", "used", "service"].includes(body.itemCondition)) {
      updates.push("item_condition = ?");
      params.push(body.itemCondition);
    }
    if (body.description !== undefined) {
      updates.push("description = ?");
      params.push(
        typeof body.description === "string" && body.description.trim()
          ? body.description.trim().slice(0, 2000)
          : null
      );
    }
    if (Array.isArray(body.images)) {
      const images = body.images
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
        .slice(0, 10);
      updates.push("images_json = ?");
      params.push(JSON.stringify(images));
    }
    if (body.videoUrl !== undefined) {
      const raw = typeof body.videoUrl === "string" ? body.videoUrl.trim().slice(0, 500) : "";
      updates.push("video_url = ?");
      params.push(
        raw && (raw.startsWith("/api/uploads/videos/") || /^https?:\/\//i.test(raw)) ? raw : null
      );
    }
    if (body.status && ["pending", "approved", "rejected"].includes(body.status)) {
      updates.push("status = ?");
      params.push(body.status);
    }
    if (typeof body.verified === "boolean") {
      updates.push("verified = ?");
      params.push(body.verified ? 1 : 0);
    }
    if (body.packageTier && ["basic", "featured", "premium"].includes(body.packageTier)) {
      updates.push("package_tier = ?");
      params.push(body.packageTier);
    }
    if (typeof body.homeSpotlight === "boolean") {
      if (body.homeSpotlight) {
        if (existing.status !== "approved") {
          return NextResponse.json(
            { error: "Only approved listings can be added to Homepage Spotlight." },
            { status: 400 }
          );
        }
        const countRows = await dbQuery<(RowDataPacket & { cnt: number | string })[]>(
          "SELECT COUNT(*) AS cnt FROM listings WHERE home_spotlight = 1 AND status = 'approved' AND id <> ?",
          [id]
        );
        if (Number(countRows[0]?.cnt ?? 0) >= 8) {
          return NextResponse.json(
            { error: "Homepage Premium Spotlight allows up to 8 listings. Remove one before adding another." },
            { status: 409 }
          );
        }
      }
      updates.push("home_spotlight = ?");
      params.push(body.homeSpotlight ? 1 : 0);
    }

    if (updates.length === 0) {
      return NextResponse.json({ error: "No valid fields to update." }, { status: 400 });
    }

    params.push(id);
    await dbExecute(`UPDATE listings SET ${updates.join(", ")} WHERE id = ?`, params);

    const nextTitle =
      typeof body.title === "string" && body.title.trim() ? body.title.trim() : existing.title;
    const nextCategory = resolvedCategory;
    const nextCity =
      typeof body.city === "string" && body.city.trim() ? body.city.trim() : existing.city;
    const nextPrice =
      body.price !== undefined
        ? body.price === "" || body.price == null
          ? null
          : Math.max(0, Math.round(Number(body.price)))
        : existing.price == null
          ? null
          : Number(existing.price);
    const nextStatus =
      typeof body.status === "string" ? body.status : existing.status;
    if (nextStatus === "approved") {
      await notifyPriceDrop({
        listingId: id,
        sellerId: existing.seller_id,
        title: nextTitle,
        category: nextCategory,
        city: nextCity,
        oldPrice: existing.price == null ? null : Number(existing.price),
        newPrice: nextPrice,
      });
    }

    if (
      typeof body.status === "string" &&
      ["pending", "approved", "rejected"].includes(body.status) &&
      body.status !== existing.status
    ) {
      const nextTitle =
        typeof body.title === "string" && body.title.trim() ? body.title.trim() : existing.title;
      const title =
        body.status === "approved"
          ? "Listing approved"
          : body.status === "rejected"
            ? "Listing rejected"
            : "Listing moved back to review";
      const message =
        body.status === "approved"
          ? `Your listing "${nextTitle}" was approved and is now live on the marketplace.`
          : body.status === "rejected"
            ? `Your listing "${nextTitle}" was rejected by the moderation team.`
            : `Your listing "${nextTitle}" was moved back to pending review.`;
      await createNotification({
        userId: existing.seller_id,
        type: "listing",
        title,
        message,
        link: "/account",
      });
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("PATCH /api/admin/listings/[id] error:", error);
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
    if (!user || user.role !== "admin") {
      return NextResponse.json({ error: "Admin access required." }, { status: 403 });
    }
    const result = await dbExecute("DELETE FROM listings WHERE id = ?", [id]);
    if (result.affectedRows === 0) {
      return NextResponse.json({ error: "Listing not found." }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/admin/listings/[id] error:", error);
    return NextResponse.json({ error: "Could not delete listing." }, { status: 500 });
  }
}
