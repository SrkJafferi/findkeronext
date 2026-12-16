import crypto from "node:crypto";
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

export async function POST(req: Request) {
  try {
    const admin = await getCurrentUser();
    if (!admin || admin.role !== "admin") {
      return NextResponse.json({ error: "Admin access required." }, { status: 403 });
    }

    const body = (await req.json()) as Record<string, unknown>;
    const title = String(body.title ?? "").trim().slice(0, 160);
    const description = String(body.description ?? "").trim().slice(0, 400) || null;
    const ctaText = String(body.ctaText ?? "").trim().slice(0, 60) || null;
    const linkUrl = cleanLink(body.linkUrl);
    const imageUrl = cleanLink(body.imageUrl);
    const placement = String(body.placement ?? "").trim();
    const isActive = body.isActive !== false;

    if (title.length < 3) {
      return NextResponse.json({ error: "Title must be at least 3 characters." }, { status: 400 });
    }
    if (!VALID_PLACEMENTS.has(placement)) {
      return NextResponse.json({ error: "Please select a valid ad placement." }, { status: 400 });
    }
    if (!linkUrl) {
      return NextResponse.json(
        { error: "Link must start with / or http:// or https://" },
        { status: 400 }
      );
    }

    const id = crypto.randomUUID();
    await dbExecute(
      `INSERT INTO advertisements (id, title, description, cta_text, link_url, image_url, placement, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, title, description, ctaText, linkUrl, imageUrl, placement, isActive ? 1 : 0]
    );

    return NextResponse.json({ ok: true, id }, { status: 201 });
  } catch (error) {
    console.error("POST /api/admin/ads error:", error);
    return NextResponse.json({ error: "Could not create advertisement." }, { status: 500 });
  }
}
