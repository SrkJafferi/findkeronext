"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bookmark, ChevronLeft, ChevronRight, MapPin, Search, SlidersHorizontal, X } from "lucide-react";
import { ListingCard } from "@/components/ListingCard";
import { getCategoryAttributes } from "@/lib/attributes";
import type { SessionUser } from "@/lib/auth";
import { CATEGORIES, CITIES } from "@/lib/constants";
import type { PublicListing } from "@/lib/listings";
import { buildSearchQuery, type SearchSort, type SearchState } from "@/lib/search-params";

interface SearchClientProps {
  initialListings: PublicListing[];
  initialTotal: number;
  initialPage: number;
  pageSize: number;
  totalPages: number;
  initialFilters: SearchState;
  user: SessionUser | null;
  basePath?: string;
  lockedCity?: string;
  lockedCategory?: string;
  heading?: string;
  subheading?: string;
}

function getPageNumbers(current: number, total: number): Array<number | "ellipsis"> {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const pages: Array<number | "ellipsis"> = [1];
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);
  if (start > 2) pages.push("ellipsis");
  for (let i = start; i <= end; i++) pages.push(i);
  if (end < total - 1) pages.push("ellipsis");
  pages.push(total);
  return pages;
}

export function SearchClient({
  initialListings,
  initialTotal,
  initialPage,
  pageSize,
  totalPages,
  initialFilters,
  user,
  basePath = "/search",
  lockedCity,
  lockedCategory,
  heading,
  subheading,
}: SearchClientProps) {
  const router = useRouter();
  const [filters, setFilters] = useState<SearchState>(initialFilters);
  const [savedIds, setSavedIds] = useState<Set<string>>(
    () => new Set(initialListings.filter((l) => l.isSaved).map((l) => l.id))
  );
  const [toast, setToast] = useState<string | null>(null);
  const [savingSearch, setSavingSearch] = useState(false);

  async function handleSaveSearch() {
    if (!user) {
      const currentPath = `${window.location.pathname}${window.location.search}`;
      router.push(`/login?next=${encodeURIComponent(currentPath)}`);
      return;
    }
    setSavingSearch(true);
    try {
      const res = await fetch("/api/account/saved-searches", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          q: filters.q,
          category: lockedCategory ? "" : filters.category,
          city: lockedCity ? "" : filters.city,
          minPrice: filters.minPrice,
          maxPrice: filters.maxPrice,
          verified: filters.verified,
        }),
      });
      const data = await res.json();
      showToast(res.ok ? data.message || "Search saved!" : data.error || "Could not save search.");
    } catch {
      showToast("Could not save search. Check your connection.");
    } finally {
      setSavingSearch(false);
    }
  }

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 2800);
  }

  function buildHref(next: SearchState): string {
    const qs = buildSearchQuery({
      ...next,
      city: lockedCity ? "" : next.city,
      category: lockedCategory ? "" : next.category,
    });
    return qs ? `${basePath}?${qs}#results` : `${basePath}#results`;
  }

  function applyFilters(next: Partial<SearchState> = {}) {
    const merged = { ...filters, ...next, page: 1 };
    router.push(buildHref(merged));
  }

  function handleTopSearch(e: React.FormEvent) {
    e.preventDefault();
    applyFilters();
  }

  function handleFilterSubmit(e: React.FormEvent) {
    e.preventDefault();
    applyFilters();
  }

  function handleCategoryChange(value: string) {
    setFilters((prev) => ({ ...prev, category: value, attrs: {} }));
  }

  function handleSortChange(value: SearchSort) {
    setFilters((prev) => ({ ...prev, sort: value }));
    router.push(buildHref({ ...filters, sort: value, page: 1 }));
  }

  async function handleToggleSave(listingId: string) {
    if (!user) {
      const currentPath = `${window.location.pathname}${window.location.search}`;
      router.push(`/login?next=${encodeURIComponent(currentPath)}`);
      return;
    }
    const res = await fetch(`/api/listings/${listingId}/save`, { method: "POST" });
    if (!res.ok) {
      showToast("Could not update saved list");
      return;
    }
    const data = await res.json();
    setSavedIds((prev) => {
      const next = new Set(prev);
      if (data.saved) next.add(listingId);
      else next.delete(listingId);
      return next;
    });
    showToast(data.saved ? "Saved to your favorites" : "Removed from saved");
  }

  const categoryDefs = filters.category ? getCategoryAttributes(filters.category) : [];
  const pageNumbers = totalPages > 1 ? getPageNumbers(initialPage, totalPages) : [];
  const rangeStart = initialTotal === 0 ? 0 : (initialPage - 1) * pageSize + 1;
  const rangeEnd = Math.min(initialTotal, initialPage * pageSize);
  const activeAttrCount = Object.values(filters.attrs).filter(Boolean).length;

  return (
    <div className="space-y-6">
      {/* SEARCH HEADER CARD */}
      <div className="bg-white border border-[#e6e8ee] rounded-3xl p-6 sm:p-8">
        {heading && (
          <div className="mb-5">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#0f8a5f]">
              FindKero Search
            </span>
            <h1 className="font-display text-2xl sm:text-4xl font-extrabold text-[#0f1d36] mt-1">
              {heading}
            </h1>
            {subheading && (
              <p className="text-sm text-[#6c7791] mt-2 max-w-2xl leading-relaxed">{subheading}</p>
            )}
          </div>
        )}

        <form
          onSubmit={handleTopSearch}
          className={`grid gap-2.5 ${lockedCity ? "md:grid-cols-[1fr_auto]" : "md:grid-cols-[1fr_200px_auto]"}`}
        >
          <div className="relative">
            <Search className="w-4 h-4 text-[#6c7791] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={filters.q}
              onChange={(e) => setFilters((prev) => ({ ...prev, q: e.target.value }))}
              placeholder="Search iPhone, Corolla, 5 Marla, electrician, biryani…"
              aria-label="Search marketplace"
              className="w-full border border-[#e6e8ee] rounded-xl pl-10 pr-3.5 py-3 text-sm outline-none focus:border-[#0f8a5f]"
            />
          </div>

          {!lockedCity && (
            <div className="relative">
              <MapPin className="w-4 h-4 text-[#6c7791] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                value={filters.city}
                onChange={(e) => setFilters((prev) => ({ ...prev, city: e.target.value }))}
                aria-label="Filter by city"
                className="w-full border border-[#e6e8ee] rounded-xl pl-10 pr-3 py-3 text-sm bg-white outline-none focus:border-[#0f8a5f] font-semibold text-[#3b4863]"
              >
                <option value="">All cities</option>
                {CITIES.map((c) => (
                  <option key={c.name} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <button
            type="submit"
            className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#0f8a5f] hover:bg-[#0a6b49] text-white font-bold text-sm transition cursor-pointer"
          >
            <Search className="w-4 h-4" />
            Search
          </button>
        </form>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-[#6c7791]">
            Save this search and get a notification when matching listings drop in price.
          </p>
          <button
            type="button"
            onClick={handleSaveSearch}
            disabled={savingSearch}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#e6e8ee] hover:border-[#0f8a5f] text-xs font-bold text-[#0f1d36] disabled:opacity-60 cursor-pointer"
          >
            <Bookmark className="w-3.5 h-3.5 text-[#0f8a5f]" />
            {savingSearch ? "Saving…" : "Save this search"}
          </button>
        </div>
      </div>

      {/* FILTERS + RESULTS */}
      <div className="grid lg:grid-cols-[260px_1fr] gap-7 items-start">
        <aside className="bg-white border border-[#e6e8ee] rounded-3xl p-5 lg:sticky lg:top-24">
          <form onSubmit={handleFilterSubmit} className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-extrabold text-[#0f1d36] inline-flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-[#0f8a5f]" />
                Filters
              </h2>
              <Link
                href={basePath}
                className="text-[11px] font-bold text-[#6c7791] hover:text-[#0f8a5f]"
              >
                Reset all
              </Link>
            </div>

            {!lockedCategory && (
              <div>
                <label className="block text-xs font-bold text-[#3b4863] mb-1">Category</label>
                <select
                  value={filters.category}
                  onChange={(e) => handleCategoryChange(e.target.value)}
                  className="w-full border border-[#e6e8ee] rounded-xl px-3 py-2.5 text-sm bg-white outline-none focus:border-[#0f8a5f]"
                >
                  <option value="">All categories</option>
                  {CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-[#3b4863] mb-1">Price Range (Rs)</label>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  min={0}
                  inputMode="numeric"
                  value={filters.minPrice}
                  onChange={(e) => setFilters((prev) => ({ ...prev, minPrice: e.target.value }))}
                  placeholder="Min"
                  className="w-full border border-[#e6e8ee] rounded-xl px-3 py-2 text-sm outline-none focus:border-[#0f8a5f]"
                />
                <input
                  type="number"
                  min={0}
                  inputMode="numeric"
                  value={filters.maxPrice}
                  onChange={(e) => setFilters((prev) => ({ ...prev, maxPrice: e.target.value }))}
                  placeholder="Max"
                  className="w-full border border-[#e6e8ee] rounded-xl px-3 py-2 text-sm outline-none focus:border-[#0f8a5f]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#3b4863] mb-1">Minimum Rating</label>
              <select
                value={filters.minRating}
                onChange={(e) => setFilters((prev) => ({ ...prev, minRating: e.target.value }))}
                className="w-full border border-[#e6e8ee] rounded-xl px-3 py-2.5 text-sm bg-white outline-none focus:border-[#0f8a5f]"
              >
                <option value="">Any rating</option>
                <option value="3">3.0+ stars</option>
                <option value="4">4.0+ stars</option>
                <option value="4.5">4.5+ stars</option>
              </select>
            </div>

            <label className="flex items-center gap-2.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={filters.verified}
                onChange={(e) => setFilters((prev) => ({ ...prev, verified: e.target.checked }))}
                className="w-4 h-4 accent-[#0f8a5f]"
              />
              <span className="text-sm font-semibold text-[#3b4863]">Verified sellers only</span>
            </label>

            {categoryDefs.length > 0 && (
              <div className="pt-4 border-t border-[#e6e8ee] space-y-3.5">
                <div>
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#6c7791]">
                    Specifications
                  </h3>
                  <p className="text-[11px] text-[#6c7791] mt-0.5">
                    Category-specific filters ({categoryDefs.length} fields)
                  </p>
                </div>
                {categoryDefs.map((def) => (
                  <div key={def.key}>
                    <label className="block text-[11px] font-bold text-[#3b4863] mb-1">
                      {def.label}
                    </label>
                    {def.options ? (
                      <select
                        value={filters.attrs[def.key] ?? ""}
                        onChange={(e) =>
                          setFilters((prev) => ({
                            ...prev,
                            attrs: { ...prev.attrs, [def.key]: e.target.value },
                          }))
                        }
                        className="w-full border border-[#e6e8ee] rounded-xl px-3 py-2 text-sm bg-white outline-none focus:border-[#0f8a5f]"
                      >
                        <option value="">Any</option>
                        {def.options.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        value={filters.attrs[def.key] ?? ""}
                        onChange={(e) =>
                          setFilters((prev) => ({
                            ...prev,
                            attrs: { ...prev.attrs, [def.key]: e.target.value },
                          }))
                        }
                        placeholder={def.placeholder}
                        maxLength={180}
                        className="w-full border border-[#e6e8ee] rounded-xl px-3 py-2 text-sm outline-none focus:border-[#0f8a5f]"
                      />
                    )}
                  </div>
                ))}
              </div>
            )}

            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-[#0b1a33] hover:bg-[#13264a] text-white font-bold text-sm transition cursor-pointer"
            >
              Apply Filters
              {activeAttrCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-[#3fd69a] text-[#0b1a33] text-[10px] font-extrabold">
                  {activeAttrCount}
                </span>
              )}
            </button>
          </form>
        </aside>

        <div id="results" className="min-w-0 scroll-mt-24">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <p className="text-sm text-[#6c7791]">
              {initialTotal > 0 ? (
                <>
                  Showing <b className="text-[#0f1d36]">{rangeStart}–{rangeEnd}</b> of{" "}
                  <b className="text-[#0f1d36]">{initialTotal}</b>{" "}
                  {initialTotal === 1 ? "listing" : "listings"}
                </>
              ) : (
                "No listings found"
              )}
            </p>
            <div className="flex items-center gap-2">
              <label htmlFor="search-sort" className="text-xs font-bold text-[#6c7791]">
                Sort by
              </label>
              <select
                id="search-sort"
                value={filters.sort}
                onChange={(e) => handleSortChange(e.target.value as SearchSort)}
                className="border border-[#e6e8ee] bg-white rounded-xl px-3 py-2 text-sm font-semibold text-[#3b4863] outline-none focus:border-[#0f8a5f]"
              >
                <option value="recommended">Recommended</option>
                <option value="newest">Newest first</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
                <option value="rating">Top rated</option>
              </select>
            </div>
          </div>

          {initialListings.length === 0 ? (
            <div className="bg-white border border-dashed border-[#c5cad6] rounded-3xl p-12 text-center">
              <div className="w-14 h-14 rounded-2xl bg-[#f7f8fb] border border-[#e6e8ee] grid place-items-center mx-auto mb-4">
                <Search className="w-6 h-6 text-[#6c7791]" />
              </div>
              <h2 className="font-display text-2xl font-extrabold text-[#0f1d36] mb-2">
                No listings match your search
              </h2>
              <p className="text-sm text-[#6c7791] mb-5 max-w-md mx-auto">
                Try a different keyword, remove a filter, or widen your city and price range.
              </p>
              <Link
                href={basePath}
                className="inline-flex items-center gap-2 bg-[#0f8a5f] hover:bg-[#0a6b49] text-white font-bold px-5 py-3 rounded-xl text-sm transition"
              >
                Clear all filters
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
              {initialListings.map((listing) => (
                <ListingCard
                  key={listing.id}
                  listing={listing}
                  isSaved={savedIds.has(listing.id)}
                  onToggleSave={handleToggleSave}
                />
              ))}
            </div>
          )}

          {pageNumbers.length > 1 && (
            <nav
              aria-label="Search results pages"
              className="mt-8 flex flex-wrap items-center justify-center gap-1.5"
            >
              {initialPage > 1 ? (
                <Link
                  href={buildHref({ ...filters, page: initialPage - 1 })}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-[#e6e8ee] bg-white text-sm font-semibold text-[#3b4863] hover:border-[#0f8a5f]"
                >
                  <ChevronLeft className="w-4 h-4" />
                  Prev
                </Link>
              ) : (
                <span className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-[#e6e8ee] bg-white text-sm font-semibold text-[#c5cad6]">
                  <ChevronLeft className="w-4 h-4" />
                  Prev
                </span>
              )}

              {pageNumbers.map((p, idx) =>
                p === "ellipsis" ? (
                  <span key={`ellipsis-${idx}`} className="px-1.5 text-sm text-[#6c7791]">
                    …
                  </span>
                ) : p === initialPage ? (
                  <span
                    key={p}
                    aria-current="page"
                    className="min-w-10 text-center px-3 py-2 rounded-xl bg-[#0f8a5f] text-white text-sm font-extrabold"
                  >
                    {p}
                  </span>
                ) : (
                  <Link
                    key={p}
                    href={buildHref({ ...filters, page: p })}
                    className="min-w-10 text-center px-3 py-2 rounded-xl border border-[#e6e8ee] bg-white text-sm font-semibold text-[#3b4863] hover:border-[#0f8a5f]"
                  >
                    {p}
                  </Link>
                )
              )}

              {initialPage < totalPages ? (
                <Link
                  href={buildHref({ ...filters, page: initialPage + 1 })}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-[#e6e8ee] bg-white text-sm font-semibold text-[#3b4863] hover:border-[#0f8a5f]"
                >
                  Next
                  <ChevronRight className="w-4 h-4" />
                </Link>
              ) : (
                <span className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-[#e6e8ee] bg-white text-sm font-semibold text-[#c5cad6]">
                  Next
                  <ChevronRight className="w-4 h-4" />
                </span>
              )}
            </nav>
          )}
        </div>
      </div>

      {toast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 bg-[#0b1a33] text-white px-5 py-3 rounded-xl shadow-xl font-semibold text-sm inline-flex items-center gap-2">
          {toast}
          <button type="button" onClick={() => setToast(null)} aria-label="Dismiss">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}
