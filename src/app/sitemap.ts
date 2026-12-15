import type { MetadataRoute } from "next";
import type { RowDataPacket } from "mysql2/promise";
import { CATEGORIES, CITIES, cityToSlug } from "@/lib/constants";
import { dbQuery } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const site = (process.env.SITE_URL || "http://localhost:3000").replace(/\/$/, "");

  const entries: MetadataRoute.Sitemap = [
    { url: `${site}/`, changeFrequency: "daily", priority: 1 },
    { url: `${site}/search`, changeFrequency: "daily", priority: 0.6 },
  ];

  for (const city of CITIES) {
    for (const cat of CATEGORIES) {
      entries.push({
        url: `${site}/${cityToSlug(city.name)}/${cat.id}`,
        changeFrequency: "daily",
        priority: 0.7,
      });
    }
  }

  try {
    const rows = await dbQuery<(RowDataPacket & { id: string; created_at: Date | string })[]>(
      "SELECT id, created_at FROM listings WHERE status = 'approved' ORDER BY created_at DESC LIMIT 5000"
    );
    for (const row of rows) {
      entries.push({
        url: `${site}/listings/${row.id}`,
        lastModified:
          row.created_at instanceof Date ? row.created_at : new Date(String(row.created_at)),
        changeFrequency: "weekly",
        priority: 0.8,
      });
    }
    const stores = await dbQuery<(RowDataPacket & { store_slug: string })[]>(
      "SELECT store_slug FROM users WHERE store_slug IS NOT NULL AND role IN ('seller', 'admin') LIMIT 1000"
    );
    for (const store of stores) {
      entries.push({
        url: `${site}/store/${store.store_slug}`,
        changeFrequency: "weekly",
        priority: 0.6,
      });
    }
  } catch {
    // Database unavailable at request time: still return static and landing URLs.
  }

  return entries;
}
