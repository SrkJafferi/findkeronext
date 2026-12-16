import type { RowDataPacket } from "mysql2/promise";
import { dbQuery } from "@/lib/db";
import { expireDuePackages } from "@/lib/packages";

export function slugifyStore(input: string): string {
  return (
    input
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 80) || "store"
  );
}

export async function generateUniqueStoreSlug(input: string): Promise<string> {
  const base = slugifyStore(input);
  let slug = base;
  let suffix = 2;
  for (;;) {
    const rows = await dbQuery<RowDataPacket[]>(
      "SELECT id FROM users WHERE store_slug = ? LIMIT 1",
      [slug]
    );
    if (rows.length === 0) return slug;
    slug = `${base.slice(0, 74)}-${suffix}`;
    suffix += 1;
  }
}

export interface PublicStore {
  id: string;
  slug: string;
  name: string;
  businessName: string | null;
  city: string;
  verified: boolean;
  packageTier: string;
  memberSince: string;
  logoUrl: string | null;
  about: string | null;
  address: string | null;
  openingHours: string | null;
  mapUrl: string | null;
  activeListings: number;
  avgRating: number;
  totalReviews: number;
}

export async function getPublicStoreBySlug(slug: string): Promise<PublicStore | null> {
  await expireDuePackages();
  const normalized = slug.trim().toLowerCase();
  if (!normalized) return null;
  const rows = await dbQuery<
    (RowDataPacket & {
      id: string;
      store_slug: string;
      name: string;
      business_name: string | null;
      city: string;
      verified: number;
      package_tier: string;
      created_at: Date | string;
      logo_url: string | null;
      about: string | null;
      address: string | null;
      opening_hours: string | null;
      map_url: string | null;
      active_listings: number;
      avg_rating: number | string | null;
      total_reviews: number | string | null;
    })[]
  >(
    `SELECT u.id, u.store_slug, u.name, u.business_name, u.city, u.verified, u.package_tier,
            u.created_at, u.logo_url, u.about, u.address, u.opening_hours, u.map_url,
            (SELECT COUNT(*) FROM listings l
              WHERE l.seller_id = u.id AND l.status = 'approved') AS active_listings,
            (SELECT CASE WHEN COALESCE(SUM(l.reviews_count), 0) > 0
                         THEN SUM(l.rating * l.reviews_count) / SUM(l.reviews_count)
                         ELSE 0 END
               FROM listings l
              WHERE l.seller_id = u.id AND l.status = 'approved') AS avg_rating,
            (SELECT COALESCE(SUM(l.reviews_count), 0) FROM listings l
              WHERE l.seller_id = u.id AND l.status = 'approved') AS total_reviews
     FROM users u
     WHERE u.store_slug = ? AND u.role IN ('seller', 'admin')
     LIMIT 1`,
    [normalized]
  );
  const row = rows[0];
  if (!row) return null;
  return {
    id: row.id,
    slug: row.store_slug,
    name: row.name,
    businessName: row.business_name,
    city: row.city,
    verified: Boolean(row.verified),
    packageTier: row.package_tier,
    memberSince:
      row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at),
    logoUrl: row.logo_url,
    about: row.about,
    address: row.address,
    openingHours: row.opening_hours,
    mapUrl: row.map_url,
    activeListings: Number(row.active_listings) || 0,
    avgRating: Number(row.avg_rating) || 0,
    totalReviews: Number(row.total_reviews) || 0,
  };
}
