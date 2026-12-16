import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { AD_PLACEMENTS } from "@/lib/constants";
import { dbExecute } from "@/lib/db";

const VALID_PLACEMENTS = new Set<string>(AD_PLACEMENTS.map((item) => item.id));

function cleanLink(value: unknown): string | null {
  const raw = String(value ?? "").trim().slice(0, 500);
  if (!raw) return null;
  if (raw.startsWith("/") || /^https?:\/\//i.test(raw)) return raw;
  return null;
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const admin = await getCurrentUser();
    if (!admin || admin.role !== "admin") {
      return NextResponse.json({ error: "Admin access required." }, { status: 403 });
    }

    const body = (await req.json()) as Record<string, unknown>;
    const updates: string[] = [];
    const params: unknown[] = [];

    if (typeof body.title === "string") {
      const title = body.title.trim().slice(0, 160);
      if (title.length < 3) {
        return NextResponse.json({ error: "Title must be at least 3 characters." }, { status: 400 });
      }
      updates.push("title = ?");
      params.push(title);
    }
    if (body.description !== undefined) {
      updates.push("description = ?");
      params.push(String(body.description ?? "").trim().slice(0, 400) || null);
    }
    if (body.ctaText !== undefined) {
      updates.push("cta_text = ?");
      params.push(String(body.ctaText ?? "").trim().slice(0, 60) || null);
    }
    if (body.linkUrl !== undefined) {
      const linkUrl = cleanLink(body.linkUrl);
      if (!linkUrl) {
        return NextResponse.json(
          { error: "Link must start with / or http:// or https://" },
          { status: 400 }
        );
      }
      updates.push("link_url = ?");
      params.push(linkUrl);
    }
    if (body.imageUrl !== undefined) {
      const raw = String(body.imageUrl ?? "").trim();
      if (raw && !cleanLink(raw)) {
        return NextResponse.json(
          { error: "Image URL must start with / or http:// or https://" },
          { status: 400 }
        );
      }
      updates.push("image_url = ?");
      params.push(raw ? cleanLink(raw) : null);
    }
    if (typeof body.placement === "string") {
      if (!VALID_PLACEMENTS.has(body.placement)) {
        return NextResponse.json({ error: "Please select a valid ad placement." }, { status: 400 });
      }
      updates.push("placement = ?");
      params.push(body.placement);
    }
    if (typeof body.isActive === "boolean") {
      updates.push("is_active = ?");
      params.push(body.isActive ? 1 : 0);
    }

    if (updates.length === 0) {
      return NextResponse.json({ error: "No valid fields to update." }, { status: 400 });
    }

    params.push(id);
    await dbExecute(`UPDATE advertisements SET ${updates.join(", ")} WHERE id = ?`, params);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("PATCH /api/admin/ads/[id] error:", error);
    return NextResponse.json({ error: "Could not update advertisement." }, { status: 500 });
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const admin = await getCurrentUser();
    if (!admin || admin.role !== "admin") {
      return NextResponse.json({ error: "Admin access required." }, { status: 403 });
    }
    await dbExecute("DELETE FROM advertisements WHERE id = ?", [id]);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/admin/ads/[id] error:", error);
    return NextResponse.json({ error: "Could not delete advertisement." }, { status: 500 });
  }
}
