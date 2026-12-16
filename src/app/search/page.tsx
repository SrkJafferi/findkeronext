import type { Metadata } from "next";
import Link from "next/link";
import { Navbar } from "@/components/Navbar";
import { SearchClient } from "@/components/SearchClient";
import { getCurrentUser } from "@/lib/auth";
import { CATEGORIES, CITIES, cityToSlug, getCategory } from "@/lib/constants";
import { queryApprovedListingsPage } from "@/lib/listings";
import {
  SEARCH_PAGE_SIZE,
  parseSearchState,
  searchStateToFilters,
} from "@/lib/search-params";

export const dynamic = "force-dynamic";

type RawSearchParams = Record<string, string | string[] | undefined>;

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}): Promise<Metadata> {
  const sp = await searchParams;
  const state = parseSearchState(sp);

  let label = "Browse Listings";
  if (state.q) {
    label = `"${state.q}" search results`;
  } else if (state.category) {
    label = getCategory(state.category).name;
  }
  const title = `${label}${state.city ? ` in ${state.city}` : ""} | FindKero`;
  const description = state.q
    ? `Find ${state.q} listings${state.city ? ` in ${state.city}` : " across Pakistan"} on FindKero with verified sellers and direct call and WhatsApp contact.`
    : `Search ${state.category ? getCategory(state.category).name.toLowerCase() : "products, property, cars, jobs and services"}${state.city ? ` in ${state.city}` : " across Pakistan"} on FindKero. Filter by city, price, rating and specifications.`;

  const site = (process.env.SITE_URL || "http://localhost:3000").replace(/\/$/, "");
  const ogImage = `${site}/og-image.jpg`;

  return {
    title,
    description,
    robots: { index: !state.q, follow: true },
    openGraph: {
      title,
      description,
      type: "website",
      siteName: "FindKero",
      locale: "en_PK",
      images: [{ url: ogImage, width: 1200, height: 630, alt: title, type: "image/jpeg" }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogImage],
    },
  };
}

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}) {
  const sp = await searchParams;
  const state = parseSearchState(sp);
  const user = await getCurrentUser();
  const result = await queryApprovedListingsPage(
    searchStateToFilters(state),
    user,
    state.page,
    SEARCH_PAGE_SIZE
  );

  let heading = "Search FindKero Listings";
  if (state.q && state.city) {
    heading = `"${state.q}" in ${state.city}`;
  } else if (state.q) {
    heading = `"${state.q}"`;
  } else if (state.category && state.city) {
    heading = `${getCategory(state.category).name} in ${state.city}`;
  } else if (state.category) {
    heading = getCategory(state.category).name;
  } else if (state.city) {
    heading = `Listings in ${state.city}`;
  }

  const subheading = state.q
    ? `Showing ${result.total} ${result.total === 1 ? "result" : "results"}${state.city ? ` in ${state.city}` : " across Pakistan"}. Use filters to narrow down by price, rating, verified sellers and specifications.`
    : "Browse every approved listing on FindKero. Filter by category, city, budget, rating, verified sellers, and category-specific specifications.";

  return (
    <div className="min-h-screen flex flex-col bg-[#f7f8fb]">
      <Navbar user={user} />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 pt-8 pb-20 w-full flex-1">
        <SearchClient
          key={JSON.stringify(state)}
          initialListings={result.items}
          initialTotal={result.total}
          initialPage={result.page}
          pageSize={result.pageSize}
          totalPages={result.totalPages}
          initialFilters={state}
          user={user}
          heading={heading}
          subheading={subheading}
        />

        {/* SEO BROWSE LINKS */}
        <section className="mt-12 grid md:grid-cols-2 gap-5">
          <div className="bg-white border border-[#e6e8ee] rounded-3xl p-6">
            <h2 className="font-display text-lg font-extrabold text-[#0f1d36] mb-1">
              Browse categories
            </h2>
            <p className="text-xs text-[#6c7791] mb-3">
              Jump into a category{state.city ? ` in ${state.city}` : ""}.
            </p>
            <div className="flex flex-wrap gap-2">
              {CATEGORIES.map((cat) => {
                const qs = new URLSearchParams();
                qs.set("category", cat.id);
                if (state.city) qs.set("city", state.city);
                return (
                  <Link
                    key={cat.id}
                    href={`/search?${qs.toString()}`}
                    className="px-3 py-1.5 rounded-full bg-[#f7f8fb] border border-[#e6e8ee] text-xs font-semibold text-[#3b4863] hover:border-[#0f8a5f] hover:text-[#0f8a5f] transition"
                  >
                    {cat.name}
                  </Link>
                );
              })}
            </div>
          </div>

          <div className="bg-white border border-[#e6e8ee] rounded-3xl p-6">
            <h2 className="font-display text-lg font-extrabold text-[#0f1d36] mb-1">
              Browse by city
            </h2>
            <p className="text-xs text-[#6c7791] mb-3">
              Local listings in Pakistan&apos;s top cities.
            </p>
            <div className="grid sm:grid-cols-2 gap-x-4 gap-y-2.5">
              {CITIES.map((c) => (
                <div key={c.name} className="flex flex-wrap items-baseline gap-x-1.5 gap-y-1">
                  <Link
                    href={`/${cityToSlug(c.name)}/retail-wholesale`}
                    className="text-sm font-bold text-[#0f1d36] hover:text-[#0f8a5f]"
                  >
                    {c.name}
                  </Link>
                  <span className="text-[#c5cad6]">·</span>
                  {["retail-wholesale", "automotive", "real-estate-property", "technology-it"].map((catId, idx) => (
                    <span key={catId} className="inline-flex items-center gap-1.5">
                      {idx > 0 && <span className="text-[#c5cad6]">·</span>}
                      <Link
                        href={`/${cityToSlug(c.name)}/${catId}`}
                        className="text-xs text-[#6c7791] hover:text-[#0f8a5f]"
                      >
                        {getCategory(catId).shortName}
                      </Link>
                    </span>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
