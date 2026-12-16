import type { RowDataPacket } from "mysql2/promise";
import { dbQuery } from "@/lib/db";
import { getCategoryAttributes, parseAttributesJson } from "@/lib/attributes";
import { maskPhone, type PackageTier } from "@/lib/constants";
import { expireDuePackages } from "@/lib/packages";
import type { SessionUser } from "@/lib/auth";

export interface PublicListing {
  id: string;
  sellerId: string;
  sellerName: string;
  sellerEmail?: string;
  sellerBusinessName: string | null;
  title: string;
  category: string;
  subcategory: string | null;
  subcategoryName: string | null;
  city: string;
  area: string | null;
  price: number | null;
  unit: string | null;
  itemCondition: "new" | "used" | "service";
  maskedPhone: string;
  phone: string | null;
  description: string | null;
  images: string[];
  videoUrl: string | null;
  attributes: Record<string, string>;
  packageTier: PackageTier;
  status: "pending" | "approved" | "rejected" | "sold";
  verified: boolean;
  rating: number;
  reviewsCount: number;
  viewsCount: number;
  isSample: boolean;
  isSaved: boolean;
  isRevealed: boolean;
  boostUntil: string | null;
  spotlightUntil: string | null;
  isBoosted: boolean;
  isSpotlight: boolean;
  isHomeSpotlight: boolean;
  createdAt: string;
}

interface ListingRow extends RowDataPacket {
  id: string;
  seller_id: string;
  seller_name: string;
  seller_email?: string;
  seller_business_name: string | null;
  title: string;
  category: string;
  subcategory?: string | null;
  subcategory_name?: string | null;
  city: string;
  area: string | null;
  price: number | null;
  unit: string | null;
  item_condition: "new" | "used" | "service";
  phone: string;
  description: string | null;
  images_json: string;
  video_url?: string | null;
  attributes_json?: string | null;
  package_tier: PackageTier;
  status: "pending" | "approved" | "rejected" | "sold";
  verified: number;
  rating: number | string;
  reviews_count: number;
  views_count: number;
  is_sample: number;
  boost_until?: Date | string | null;
  spotlight_until?: Date | string | null;
  home_spotlight?: number;
  created_at: Date | string;
  is_saved?: number;
  is_revealed?: number;
}

function parseImages(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((u): u is string => typeof u === "string" && u.length > 0)
      : [];
  } catch {
    return [];
  }
}

export function serializeListing(
  row: ListingRow,
  exposePhone: boolean,
  exposeSellerEmail = false
): PublicListing {
  const now = Date.now();
  const boostUntil = row.boost_until
    ? row.boost_until instanceof Date
      ? row.boost_until.toISOString()
      : String(row.boost_until)
    : null;
  const spotlightUntil = row.spotlight_until
    ? row.spotlight_until instanceof Date
      ? row.spotlight_until.toISOString()
      : String(row.spotlight_until)
    : null;
  const isBoosted = Boolean(boostUntil && new Date(boostUntil).getTime() > now);
  const isSpotlight = Boolean(spotlightUntil && new Date(spotlightUntil).getTime() > now);
  return {
    id: row.id,
    sellerId: row.seller_id,
    sellerName: row.seller_name,
    sellerEmail: exposeSellerEmail ? row.seller_email : undefined,
    sellerBusinessName: row.seller_business_name,
    title: row.title,
    category: row.category,
    subcategory: row.subcategory ?? null,
    subcategoryName: row.subcategory_name ?? null,
    city: row.city,
    area: row.area,
    price: row.price == null ? null : Number(row.price),
    unit: row.unit,
    itemCondition: row.item_condition,
    maskedPhone: maskPhone(row.phone),
    phone: exposePhone ? row.phone : null,
    description: row.description,
    images: parseImages(row.images_json),
    videoUrl: row.video_url ?? null,
    attributes: parseAttributesJson(row.attributes_json),
    packageTier: row.package_tier,
    status: row.status,
    verified: Boolean(row.verified),
    rating: Number(row.rating) || 0,
    reviewsCount: Number(row.reviews_count) || 0,
    viewsCount: Number(row.views_count) || 0,
    isSample: Boolean(row.is_sample),
    isSaved: Boolean(row.is_saved),
    isRevealed: Boolean(row.is_revealed),
    boostUntil,
    spotlightUntil,
    isBoosted,
    isSpotlight,
    isHomeSpotlight: Boolean(row.home_spotlight),
    createdAt:
      row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at),
  };
}

export interface ListingFilters {
  q?: string;
  category?: string;
  subcategory?: string;
  city?: string;
  sellerId?: string;
  tier?: string;
  verifiedOnly?: boolean;
  minPrice?: number;
  maxPrice?: number;
  minRating?: number;
  sort?: "recommended" | "newest" | "price_asc" | "price_desc" | "rating";
  savedOnly?: boolean;
  limit?: number;
  attributeFilters?: Record<string, string>;
}

function buildListingWhere(
  filters: ListingFilters,
  user: SessionUser | null
): { where: string; params: unknown[] } | null {
  const where: string[] = ["l.status = 'approved'"];
  const params: unknown[] = [];

  if (filters.category) {
    where.push("l.category = ?");
    params.push(filters.category);
  }
  if (filters.subcategory) {
    where.push("l.subcategory = ?");
    params.push(filters.subcategory);
  }
  if (filters.city) {
    where.push("l.city = ?");
    params.push(filters.city);
  }
  if (filters.sellerId) {
    where.push("l.seller_id = ?");
    params.push(filters.sellerId);
  }
  if (filters.tier && ["basic", "featured", "premium"].includes(filters.tier)) {
    where.push("l.package_tier = ?");
    params.push(filters.tier);
  }
  if (filters.verifiedOnly) {
    where.push("l.verified = 1");
  }
  if (filters.minPrice != null && !Number.isNaN(filters.minPrice)) {
    where.push("l.price IS NOT NULL AND l.price >= ?");
    params.push(filters.minPrice);
  }
  if (filters.maxPrice != null && !Number.isNaN(filters.maxPrice)) {
    where.push("l.price IS NOT NULL AND l.price <= ?");
    params.push(filters.maxPrice);
  }
  if (filters.minRating != null && filters.minRating > 0) {
    where.push("l.rating >= ?");
    params.push(filters.minRating);
  }
  if (filters.q) {
    const tokens = filters.q.trim().split(/\s+/).filter(Boolean).slice(0, 6);
    for (const token of tokens) {
      where.push(
        "(l.title LIKE ? OR l.description LIKE ? OR l.area LIKE ? OR l.city LIKE ? OR l.category LIKE ? OR l.subcategory LIKE ? OR sc.name LIKE ? OR u.business_name LIKE ? OR u.name LIKE ? OR l.attributes_json LIKE ?)"
      );
      const pattern = `%${token}%`;
      params.push(pattern, pattern, pattern, pattern, pattern, pattern, pattern, pattern, pattern, pattern);
    }
  }
  if (filters.attributeFilters && filters.category) {
    for (const def of getCategoryAttributes(filters.category)) {
      const raw = filters.attributeFilters[def.key];
      if (!raw) continue;
      const value = raw.trim().slice(0, 180);
      if (!value) continue;
      if (def.options && !def.options.includes(value)) continue;
      where.push(`JSON_UNQUOTE(JSON_EXTRACT(l.attributes_json, '$.${def.key}')) = ?`);
      params.push(value);
    }
  }
  if (filters.savedOnly) {
    if (!user) return null;
    where.push("sv.user_id IS NOT NULL");
  }

  return { where: where.join(" AND "), params };
}

function buildListingOrderBy(
  sort: ListingFilters["sort"],
  q?: string
): { sql: string; params: unknown[] } {
  const promoFirst =
    "(CASE WHEN (l.boost_until IS NOT NULL AND l.boost_until > NOW()) OR (l.spotlight_until IS NOT NULL AND l.spotlight_until > NOW()) THEN 0 ELSE 1 END) ASC, l.home_spotlight DESC, ";
  const base =
    "CASE l.package_tier WHEN 'premium' THEN 3 WHEN 'featured' THEN 2 ELSE 1 END DESC, l.verified DESC, l.created_at DESC";
  if (sort === "newest") {
    return { sql: "l.created_at DESC", params: [] };
  }
  if (sort === "price_asc") {
    return { sql: "CASE WHEN l.price IS NULL THEN 1 ELSE 0 END ASC, l.price ASC", params: [] };
  }
  if (sort === "price_desc") {
    return { sql: "CASE WHEN l.price IS NULL THEN 1 ELSE 0 END ASC, l.price DESC", params: [] };
  }
  if (sort === "rating") {
    return { sql: "l.rating DESC, l.reviews_count DESC", params: [] };
  }
  const firstToken = q ? q.trim().split(/\s+/).filter(Boolean)[0] : undefined;
  if (firstToken) {
    return {
      sql: `(CASE WHEN l.title LIKE ? THEN 0 ELSE 1 END) ASC, ${promoFirst}${base}`,
      params: [`%${firstToken}%`],
    };
  }
  return { sql: `${promoFirst}${base}`, params: [] };
}

export async function queryApprovedListings(
  filters: ListingFilters,
  user: SessionUser | null
): Promise<PublicListing[]> {
  await expireDuePackages();
  const built = buildListingWhere(filters, user);
  if (!built) return [];
  const order = buildListingOrderBy(filters.sort, filters.q);
  const limit = Math.min(Math.max(filters.limit ?? 100, 1), 200);
  const viewerId = user?.id ?? "__guest__";

  const rows = await dbQuery<ListingRow[]>(
    `SELECT l.*,
            u.name AS seller_name,
            u.business_name AS seller_business_name,
            sc.name AS subcategory_name,
            CASE WHEN sv.user_id IS NOT NULL THEN 1 ELSE 0 END AS is_saved,
            CASE WHEN cl.id IS NOT NULL THEN 1 ELSE 0 END AS is_revealed
     FROM listings l
     JOIN users u ON u.id = l.seller_id
     LEFT JOIN categories sc ON sc.id = l.subcategory
     LEFT JOIN saved_listings sv ON sv.listing_id = l.id AND sv.user_id = ?
     LEFT JOIN contact_leads cl ON cl.listing_id = l.id AND cl.buyer_id = ?
     WHERE ${built.where}
     ORDER BY ${order.sql}
     LIMIT ?`,
    [viewerId, viewerId, ...built.params, ...order.params, limit]
  );

  // Public browse lists NEVER expose seller phone directly; buyer reveals on listing detail.
  return rows.map((row) => serializeListing(row, false));
}

export interface ListingPageResult {
  items: PublicListing[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export async function queryApprovedListingsPage(
  filters: ListingFilters,
  user: SessionUser | null,
  page = 1,
  pageSize = 12
): Promise<ListingPageResult> {
  await expireDuePackages();
  const safePage = Math.max(1, Math.floor(Number(page) || 1));
  const safeSize = Math.min(48, Math.max(1, Math.floor(Number(pageSize) || 12)));
  const built = buildListingWhere(filters, user);
  if (!built) {
    return { items: [], total: 0, page: safePage, pageSize: safeSize, totalPages: 0 };
  }

  const viewerId = user?.id ?? "__guest__";
  const fromWhere = `FROM listings l
     JOIN users u ON u.id = l.seller_id
     LEFT JOIN categories sc ON sc.id = l.subcategory
     LEFT JOIN saved_listings sv ON sv.listing_id = l.id AND sv.user_id = ?
     LEFT JOIN contact_leads cl ON cl.listing_id = l.id AND cl.buyer_id = ?
     WHERE ${built.where}`;
  const baseParams = [viewerId, viewerId, ...built.params];

  const countRows = await dbQuery<RowDataPacket[]>(
    `SELECT COUNT(*) AS total ${fromWhere}`,
    baseParams
  );
  const total = Number(countRows[0]?.total ?? 0);
  const totalPages = total === 0 ? 0 : Math.ceil(total / safeSize);
  const order = buildListingOrderBy(filters.sort, filters.q);
  const offset = (safePage - 1) * safeSize;

  const rows = await dbQuery<ListingRow[]>(
    `SELECT l.*,
            u.name AS seller_name,
            u.business_name AS seller_business_name,
            sc.name AS subcategory_name,
            CASE WHEN sv.user_id IS NOT NULL THEN 1 ELSE 0 END AS is_saved,
            CASE WHEN cl.id IS NOT NULL THEN 1 ELSE 0 END AS is_revealed
     ${fromWhere}
     ORDER BY ${order.sql}
     LIMIT ? OFFSET ?`,
    [...baseParams, ...order.params, safeSize, offset]
  );

  return {
    items: rows.map((row) => serializeListing(row, false)),
    total,
    page: safePage,
    pageSize: safeSize,
    totalPages,
  };
}

export async function queryListingById(
  id: string,
  user: SessionUser | null
): Promise<PublicListing | null> {
  await expireDuePackages();
  const viewerId = user?.id ?? "__guest__";
  const rows = await dbQuery<ListingRow[]>(
    `SELECT l.*,
            u.name AS seller_name,
            u.business_name AS seller_business_name,
            sc.name AS subcategory_name,
            CASE WHEN sv.user_id IS NOT NULL THEN 1 ELSE 0 END AS is_saved,
            CASE WHEN cl.id IS NOT NULL THEN 1 ELSE 0 END AS is_revealed
     FROM listings l
     JOIN users u ON u.id = l.seller_id
     LEFT JOIN categories sc ON sc.id = l.subcategory
     LEFT JOIN saved_listings sv ON sv.listing_id = l.id AND sv.user_id = ?
     LEFT JOIN contact_leads cl ON cl.listing_id = l.id AND cl.buyer_id = ?
     WHERE l.id = ?
     LIMIT 1`,
    [viewerId, viewerId, id]
  );

  const row = rows[0];
  if (!row) return null;

  const isOwnerOrAdmin = user?.role === "admin" || user?.id === row.seller_id;
  if (row.status !== "approved" && !isOwnerOrAdmin) {
    return null;
  }

  const exposePhone = Boolean(isOwnerOrAdmin || row.is_revealed);
  return serializeListing(row, exposePhone);
}

export interface SellerProfile {
  id: string;
  name: string;
  businessName: string | null;
  verified: boolean;
  packageTier: PackageTier;
  city: string;
  memberSince: string;
  activeListings: number;
  avgRating: number;
  totalReviews: number;
  storeSlug: string | null;
}

export async function getSellerProfile(sellerId: string): Promise<SellerProfile | null> {
  await expireDuePackages();
  const rows = await dbQuery<
    (RowDataPacket & {
      id: string;
      name: string;
      business_name: string | null;
      verified: number;
      package_tier: PackageTier;
      city: string;
      created_at: Date | string;
      active_listings: number;
      avg_rating: number | string | null;
      total_reviews: number | string | null;
      store_slug: string | null;
    })[]
  >(
    `SELECT u.id, u.name, u.business_name, u.verified, u.package_tier, u.city, u.created_at,
            u.store_slug,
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
     WHERE u.id = ?
     LIMIT 1`,
    [sellerId]
  );
  const row = rows[0];
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    businessName: row.business_name,
    verified: Boolean(row.verified),
    packageTier: row.package_tier,
    city: row.city,
    memberSince:
      row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at),
    activeListings: Number(row.active_listings) || 0,
    avgRating: Number(row.avg_rating) || 0,
    totalReviews: Number(row.total_reviews) || 0,
    storeSlug: row.store_slug,
  };
}

export async function getMarketplaceStats(): Promise<{
  totalListings: number;
  verifiedCount: number;
  citiesCount: number;
  leadsCount: number;
}> {
  await expireDuePackages();
  const [counts] = await dbQuery<RowDataPacket[]>(
    `SELECT
       (SELECT COUNT(*) FROM listings WHERE status = 'approved') AS totalListings,
       (SELECT COUNT(*) FROM listings WHERE status = 'approved' AND verified = 1) AS verifiedCount,
       (SELECT COUNT(DISTINCT city) FROM listings WHERE status = 'approved') AS citiesCount,
       (SELECT COUNT(*) FROM contact_leads) AS leadsCount`
  );
  return {
    totalListings: Number(counts?.totalListings ?? 0),
    verifiedCount: Number(counts?.verifiedCount ?? 0),
    citiesCount: Number(counts?.citiesCount ?? 0),
    leadsCount: Number(counts?.leadsCount ?? 0),
  };
}
