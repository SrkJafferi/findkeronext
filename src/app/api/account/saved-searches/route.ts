import crypto from "node:crypto";
import { NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2/promise";
import { getCurrentUser } from "@/lib/auth";
import { CATEGORIES, CITIES, getCategory } from "@/lib/constants";
import { dbExecute, dbQuery } from "@/lib/db";
import { checkRateLimit, tooManyRequests } from "@/lib/rate-limit";

interface SavedSearchRow extends RowDataPacket {
  id: string;
  label: string;
  query_json: string;
  created_at: Date | string;
}

function serializeSearch(row: SavedSearchRow) {
  let query: Record<string, unknown> = {};
  try {
    query = JSON.parse(row.query_json) as Record<string, unknown>;
  } catch {
    query = {};
  }
  return {
    id: String(row.id),
    label: String(row.label),
    query,
    createdAt:
      row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at),
  };
}

function buildLabel(input: {
  q: string;
  category: string;
  city: string;
  minPrice: number | null;
  maxPrice: number | null;
  verified: boolean;
}): string {
  const parts: string[] = [];
  if (input.q) parts.push(`"${input.q}"`);
  if (input.category) parts.push(getCategory(input.category).shortName);
  if (input.city) parts.push(`in ${input.city}`);
  if (input.minPrice != null || input.maxPrice != null) {
    const min = input.minPrice != null ? `Rs ${input.minPrice.toLocaleString("en-PK")}` : "Any";
    const max = input.maxPrice != null ? `Rs ${input.maxPrice.toLocaleString("en-PK")}` : "Any";
    parts.push(`(${min} - ${max})`);
  }
  if (input.verified) parts.push("Verified only");
  return (parts.length ? parts.join(" · ") : "All listings").slice(0, 200);
}

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const rows = await dbQuery<SavedSearchRow[]>(
      `SELECT id, label, query_json, created_at FROM saved_searches
       WHERE user_id = ? ORDER BY created_at DESC LIMIT 50`,
      [user.id]
    );
    return NextResponse.json({ savedSearches: rows.map(serializeSearch) });
  } catch (error) {
    console.error("GET /api/account/saved-searches error:", error);
    return NextResponse.json({ error: "Could not load saved searches." }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const limit = checkRateLimit(`saved-search:user:${user.id}`, 30, 60 * 60 * 1000);
    if (!limit.allowed) {
      return tooManyRequests(limit.retryAfterSeconds, "Too many saved searches. Try again later.");
    }

    let body: Record<string, unknown> = {};
    try {
      body = (await req.json()) as Record<string, unknown>;
    } catch {
      body = {};
    }

    const q = String(body.q ?? "").trim().slice(0, 120);
    const rawCategory = String(body.category ?? "").trim();
    const category = CATEGORIES.some((c) => c.id === rawCategory) ? rawCategory : "";
    const rawCity = String(body.city ?? "").trim();
    const city = CITIES.find((c) => c.name.toLowerCase() === rawCity.toLowerCase())?.name || "";
    const parsePrice = (value: unknown) => {
      if (value === "" || value == null) return null;
      const num = Math.round(Number(value));
      return Number.isFinite(num) && num >= 0 ? num : null;
    };
    const minPrice = parsePrice(body.minPrice);
    const maxPrice = parsePrice(body.maxPrice);
    const verified = Boolean(body.verified);

    const label = buildLabel({ q, category, city, minPrice, maxPrice, verified });
    const queryJson = JSON.stringify({ q, category, city, minPrice, maxPrice, verified });

    const existing = await dbQuery<SavedSearchRow[]>(
      "SELECT id, label, query_json, created_at FROM saved_searches WHERE user_id = ? AND query_json = ? LIMIT 1",
      [user.id, queryJson]
    );
    if (existing[0]) {
      return NextResponse.json({
        ok: true,
        savedSearch: serializeSearch(existing[0]),
        message: "This search is already saved. You will get price-drop alerts.",
      });
    }

    const countRows = await dbQuery<RowDataPacket[]>(
      "SELECT COUNT(*) AS cnt FROM saved_searches WHERE user_id = ?",
      [user.id]
    );
    if (Number(countRows[0]?.cnt ?? 0) >= 20) {
      return NextResponse.json(
        { error: "You can save up to 20 searches. Delete an old one first." },
        { status: 400 }
      );
    }

    const id = crypto.randomUUID();
    await dbExecute(
      "INSERT INTO saved_searches (id, user_id, label, query_json) VALUES (?, ?, ?, ?)",
      [id, user.id, label, queryJson]
    );

    return NextResponse.json(
      {
        ok: true,
        savedSearch: {
          id,
          label,
          query: JSON.parse(queryJson),
          createdAt: new Date().toISOString(),
        },
        message: "Search saved! You will get alerts when matching prices drop.",
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/account/saved-searches error:", error);
    return NextResponse.json({ error: "Could not save search." }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const { searchParams } = new URL(req.url);
    const id = String(searchParams.get("id") ?? "").trim();
    if (!id) {
      return NextResponse.json({ error: "Missing saved search id." }, { status: 400 });
    }
    await dbExecute("DELETE FROM saved_searches WHERE id = ? AND user_id = ?", [id, user.id]);
    return NextResponse.json({ ok: true, message: "Saved search removed." });
  } catch (error) {
    console.error("DELETE /api/account/saved-searches error:", error);
    return NextResponse.json({ error: "Could not remove saved search." }, { status: 500 });
  }
}
