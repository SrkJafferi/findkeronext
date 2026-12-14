import { CATEGORIES, CITIES } from "@/lib/constants";
import type { ListingFilters } from "@/lib/listings";

export type SearchSort = "recommended" | "newest" | "price_asc" | "price_desc" | "rating";

export interface SearchState {
  q: string;
  category: string;
  city: string;
  minPrice: string;
  maxPrice: string;
  minRating: string;
  verified: boolean;
  sort: SearchSort;
  page: number;
  attrs: Record<string, string>;
}

export const SEARCH_PAGE_SIZE = 12;

export function parseSearchState(input: Record<string, string | string[] | undefined>): SearchState {
  const get = (key: string): string => {
    const value = input[key];
    if (Array.isArray(value)) return (value[0] ?? "").trim();
    return (value ?? "").trim();
  };

  const q = get("q").slice(0, 120);

  const rawCategory = get("category").toLowerCase();
  const category = CATEGORIES.some((c) => c.id === rawCategory) ? rawCategory : "";

  const rawCity = get("city").toLowerCase();
  const city = CITIES.find((c) => c.name.toLowerCase() === rawCity)?.name ?? "";

  const cleanNumber = (value: string) => (/^\d+$/.test(value) ? value : "");
  const minPrice = cleanNumber(get("minPrice"));
  const maxPrice = cleanNumber(get("maxPrice"));

  const rawMinRating = get("minRating");
  const minRating = ["3", "4", "4.5"].includes(rawMinRating) ? rawMinRating : "";

  const verified = get("verified") === "1";

  const rawSort = get("sort");
  const sort: SearchSort = ["newest", "price_asc", "price_desc", "rating"].includes(rawSort)
    ? (rawSort as SearchSort)
    : "recommended";

  const pageRaw = Number.parseInt(get("page") || "1", 10);
  const page = Number.isFinite(pageRaw) && pageRaw > 1 ? Math.min(pageRaw, 500) : 1;

  const attrs: Record<string, string> = {};
  for (const [key, value] of Object.entries(input)) {
    if (!key.startsWith("attr_")) continue;
    const attrKey = key.slice(5);
    if (!/^[a-z0-9_]+$/.test(attrKey)) continue;
    const raw = Array.isArray(value) ? value[0] : value;
    const trimmed = (raw ?? "").trim().slice(0, 180);
    if (trimmed) attrs[attrKey] = trimmed;
  }

  return { q, category, city, minPrice, maxPrice, minRating, verified, sort, page, attrs };
}

export function buildSearchQuery(state: Partial<SearchState>): string {
  const params = new URLSearchParams();
  if (state.q?.trim()) params.set("q", state.q.trim());
  if (state.category) params.set("category", state.category);
  if (state.city) params.set("city", state.city);
  if (state.minPrice?.trim()) params.set("minPrice", state.minPrice.trim());
  if (state.maxPrice?.trim()) params.set("maxPrice", state.maxPrice.trim());
  if (state.minRating) params.set("minRating", state.minRating);
  if (state.verified) params.set("verified", "1");
  if (state.sort && state.sort !== "recommended") params.set("sort", state.sort);
  if (state.page && state.page > 1) params.set("page", String(state.page));
  for (const [key, value] of Object.entries(state.attrs ?? {})) {
    if (value?.trim()) params.set(`attr_${key}`, value.trim());
  }
  return params.toString();
}

export function searchStateToFilters(state: SearchState): ListingFilters {
  return {
    q: state.q || undefined,
    category: state.category || undefined,
    city: state.city || undefined,
    minPrice: state.minPrice ? Number(state.minPrice) : undefined,
    maxPrice: state.maxPrice ? Number(state.maxPrice) : undefined,
    minRating: state.minRating ? Number(state.minRating) : undefined,
    verifiedOnly: state.verified,
    sort: state.sort,
    attributeFilters: state.category ? state.attrs : undefined,
  };
}
