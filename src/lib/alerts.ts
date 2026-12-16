import type { RowDataPacket } from "mysql2/promise";
import { formatRs } from "@/lib/constants";
import { dbQuery } from "@/lib/db";
import { createNotification } from "@/lib/notifications";

interface SaverRow extends RowDataPacket {
  user_id: string;
}

interface SavedSearchRow extends RowDataPacket {
  user_id: string;
  query_json: string;
}

function matchesSavedSearch(
  queryJson: string,
  listing: { title: string; category: string; city: string; newPrice: number }
): boolean {
  let q: Record<string, unknown>;
  try {
    q = JSON.parse(queryJson) as Record<string, unknown>;
  } catch {
    return false;
  }
  const text = (key: string) =>
    typeof q[key] === "string" ? String(q[key]).trim().toLowerCase() : "";
  const amount = (key: string) => {
    const value = Number(q[key]);
    return Number.isFinite(value) && value > 0 ? value : null;
  };

  const category = text("category");
  if (category && category !== listing.category.toLowerCase()) return false;

  const city = text("city");
  if (city && city !== listing.city.toLowerCase()) return false;

  const keyword = text("q");
  if (keyword) {
    const haystack = listing.title.toLowerCase();
    if (!keyword.split(/\s+/).filter(Boolean).every((token) => haystack.includes(token))) {
      return false;
    }
  }

  const minPrice = amount("minPrice");
  const maxPrice = amount("maxPrice");
  if (minPrice != null && listing.newPrice < minPrice) return false;
  if (maxPrice != null && listing.newPrice > maxPrice) return false;

  return true;
}

// Notify buyers who saved a listing or whose saved search matches when a price drops.
export async function notifyPriceDrop(opts: {
  listingId: string;
  sellerId: string;
  title: string;
  category: string;
  city: string;
  oldPrice: number | null;
  newPrice: number | null;
}): Promise<void> {
  try {
    if (opts.oldPrice == null || opts.newPrice == null) return;
    if (opts.newPrice >= opts.oldPrice) return;

    const [savers, searches] = await Promise.all([
      dbQuery<SaverRow[]>("SELECT user_id FROM saved_listings WHERE listing_id = ?", [
        opts.listingId,
      ]),
      dbQuery<SavedSearchRow[]>("SELECT user_id, query_json FROM saved_searches"),
    ]);

    const recipients = new Set<string>();
    for (const saver of savers) {
      if (saver.user_id !== opts.sellerId) recipients.add(saver.user_id);
    }
    for (const search of searches) {
      if (search.user_id === opts.sellerId) continue;
      if (
        matchesSavedSearch(search.query_json, {
          title: opts.title,
          category: opts.category,
          city: opts.city,
          newPrice: opts.newPrice,
        })
      ) {
        recipients.add(search.user_id);
      }
    }

    for (const userId of recipients) {
      await createNotification({
        userId,
        type: "listing",
        title: `Price dropped on "${opts.title}"`,
        message: `New price ${formatRs(opts.newPrice)}, down from ${formatRs(opts.oldPrice)}. Tap to view the listing.`,
        link: `/listings/${opts.listingId}`,
      });
    }
  } catch (error) {
    console.error("notifyPriceDrop error:", error);
  }
}
