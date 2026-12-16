import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, MapPin } from "lucide-react";
import { CategoryIcon } from "@/components/CategoryIcon";
import { Navbar } from "@/components/Navbar";
import { SearchClient } from "@/components/SearchClient";
import { getCurrentUser } from "@/lib/auth";
import {
  CATEGORIES,
  CITIES,
  cityToSlug,
  getCategory,
  getCityBySlug,
  isValidCategoryId,
} from "@/lib/constants";
import { queryApprovedListingsPage } from "@/lib/listings";
import {
  SEARCH_PAGE_SIZE,
  parseSearchState,
  searchStateToFilters,
} from "@/lib/search-params";

export const dynamic = "force-dynamic";

type Params = Promise<{ city: string; category: string }>;
type RawSearchParams = Record<string, string | string[] | undefined>;

function siteUrl(): string {
  return (process.env.SITE_URL || "http://localhost:3000").replace(/\/$/, "");
}

async function resolveParams(params: Params) {
  const { city, category } = await params;
  const cityInfo = getCityBySlug(city);
  if (!cityInfo || !isValidCategoryId(category)) return null;
  return {
    cityName: cityInfo.name,
    citySlug: cityToSlug(cityInfo.name),
    categoryId: category,
  };
}

export async function generateStaticParams() {
  return CITIES.flatMap((city) =>
    CATEGORIES.map((cat) => ({ city: cityToSlug(city.name), category: cat.id }))
  );
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const resolved = await resolveParams(params);
  if (!resolved) return { title: "Page Not Found | FindKero" };
  const cat = getCategory(resolved.categoryId);
  const site = siteUrl();
  const url = `${site}/${resolved.citySlug}/${resolved.categoryId}`;
  const title = `${cat.name} in ${resolved.cityName} - Buy & Sell | FindKero`;
  const description = `Browse verified ${cat.name.toLowerCase()} in ${resolved.cityName}. ${cat.description}. Contact sellers directly on FindKero.`;
  const ogImage = `${site}/og-image.jpg`;
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      title,
      description,
      url,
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

export default async function CityCategoryPage({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: Promise<RawSearchParams>;
}) {
  const resolved = await resolveParams(params);
  if (!resolved) notFound();

  const sp = await searchParams;
  const state = parseSearchState(sp);
  const lockedState = {
    ...state,
    city: resolved.cityName,
    category: resolved.categoryId,
  };
  const user = await getCurrentUser();
  const result = await queryApprovedListingsPage(
    searchStateToFilters(lockedState),
    user,
    state.page,
    SEARCH_PAGE_SIZE
  );
  const cat = getCategory(resolved.categoryId);
  const site = siteUrl();
  const pageUrl = `${site}/${resolved.citySlug}/${resolved.categoryId}`;

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "FindKero", item: `${site}/` },
          {
            "@type": "ListItem",
            position: 2,
            name: `${resolved.cityName} - ${cat.name}`,
            item: pageUrl,
          },
        ],
      },
      {
        "@type": "CollectionPage",
        name: `${cat.name} in ${resolved.cityName}`,
        description: cat.description,
        url: pageUrl,
        mainEntity: {
          "@type": "ItemList",
          numberOfItems: result.total,
          itemListElement: result.items.slice(0, 12).map((item, idx) => ({
            "@type": "ListItem",
            position: idx + 1,
            url: `${site}/listings/${item.id}`,
            name: item.title,
          })),
        },
      },
    ],
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#f7f8fb]">
      <Navbar user={user} />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 pt-8 pb-20 w-full flex-1">
        <div className="mb-6 flex flex-wrap items-center gap-2 text-xs font-semibold text-[#6c7791]">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#3b4863] hover:text-[#0f1d36]"
          >
            <ArrowLeft className="w-4 h-4" />
            Marketplace
          </Link>
          <span className="text-[#c5cad6]">/</span>
          <span className="text-[#6c7791]">{resolved.cityName}</span>
          <span className="text-[#c5cad6]">/</span>
          <span className="text-[#6c7791]">{cat.shortName}</span>
        </div>

        <div className="bg-[#0b1a33] rounded-3xl p-6 sm:p-8 mb-6 relative overflow-hidden text-white">
          <div
            className="absolute -top-24 -right-24 w-72 h-72 rounded-full blur-[90px] opacity-40 pointer-events-none"
            style={{
              background: `linear-gradient(135deg, ${cat.gradient[0]}, ${cat.gradient[1]})`,
            }}
          />
          <div className="relative flex flex-wrap items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-white/10 border border-white/15 grid place-items-center shrink-0">
              <CategoryIcon category={cat.id} className="w-7 h-7" />
            </div>
            <div className="min-w-0 flex-1">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#3fd69a]">
                Browse local listings
              </span>
              <h1 className="font-display text-2xl sm:text-4xl font-extrabold leading-tight mt-1">
                {cat.name} in {resolved.cityName}
              </h1>
              <p className="text-white/70 text-sm mt-2 max-w-2xl leading-relaxed">
                {cat.description}. {result.total} active {result.total === 1 ? "listing" : "listings"}{" "}
                available in {resolved.cityName}.
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/10 border border-white/15 text-xs font-bold">
              <MapPin className="w-3.5 h-3.5 text-[#3fd69a]" />
              {resolved.cityName}, Pakistan
            </span>
          </div>
        </div>

        <SearchClient
          key={JSON.stringify(lockedState)}
          initialListings={result.items}
          initialTotal={result.total}
          initialPage={result.page}
          pageSize={result.pageSize}
          totalPages={result.totalPages}
          initialFilters={lockedState}
          user={user}
          basePath={`/${resolved.citySlug}/${resolved.categoryId}`}
          lockedCity={resolved.cityName}
          lockedCategory={resolved.categoryId}
        />

        <section className="mt-12 grid md:grid-cols-2 gap-5">
          <div className="bg-white border border-[#e6e8ee] rounded-3xl p-6">
            <h2 className="font-display text-lg font-extrabold text-[#0f1d36] mb-3">
              More categories in {resolved.cityName}
            </h2>
            <div className="flex flex-wrap gap-2">
              {CATEGORIES.filter((c) => c.id !== resolved.categoryId).map((c) => (
                <Link
                  key={c.id}
                  href={`/${resolved.citySlug}/${c.id}`}
                  className="px-3 py-1.5 rounded-full bg-[#f7f8fb] border border-[#e6e8ee] text-xs font-semibold text-[#3b4863] hover:border-[#0f8a5f] hover:text-[#0f8a5f] transition"
                >
                  {c.shortName}
                </Link>
              ))}
            </div>
          </div>

          <div className="bg-white border border-[#e6e8ee] rounded-3xl p-6">
            <h2 className="font-display text-lg font-extrabold text-[#0f1d36] mb-3">
              {cat.shortName} in other cities
            </h2>
            <div className="flex flex-wrap gap-2">
              {CITIES.filter((c) => c.name !== resolved.cityName).map((c) => (
                <Link
                  key={c.name}
                  href={`/${cityToSlug(c.name)}/${resolved.categoryId}`}
                  className="px-3 py-1.5 rounded-full bg-[#f7f8fb] border border-[#e6e8ee] text-xs font-semibold text-[#3b4863] hover:border-[#0f8a5f] hover:text-[#0f8a5f] transition"
                >
                  {c.name}
                </Link>
              ))}
            </div>
          </div>
        </section>
      </main>

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
      />
    </div>
  );
}
