import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  Clock,
  Lock,
  MapPin,
  Navigation,
  ShieldCheck,
  Star,
  Store as StoreIcon,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { StoreListings } from "@/components/StoreListings";
import { getCurrentUser } from "@/lib/auth";
import { cityToSlug, getCategory, PACKAGES, type PackageTier } from "@/lib/constants";
import { queryApprovedListings } from "@/lib/listings";
import { getPublicStoreBySlug } from "@/lib/store";

export const dynamic = "force-dynamic";

type Params = Promise<{ slug: string }>;

function getSiteUrl(): string {
  return (process.env.SITE_URL || "http://localhost:3000").replace(/\/$/, "");
}

function absoluteUrl(url: string | null | undefined, site: string): string | undefined {
  if (!url) return undefined;
  return /^https?:\/\//i.test(url) ? url : `${site}${url}`;
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const store = await getPublicStoreBySlug(slug);
  if (!store) return { title: "Store Not Found | FindKero" };
  const site = getSiteUrl();
  const name = store.businessName || store.name;
  const url = `${site}/store/${store.slug}`;
  const title = `${name} in ${store.city} - Store | FindKero`;
  const description = (
    store.about || `${name} listings and services in ${store.city} on FindKero.`
  ).slice(0, 155);
  const image = absoluteUrl(store.logoUrl, site);
  const ogImage = image || `${site}/og-image.jpg`;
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
      images: [
        {
          url: ogImage,
          alt: name,
          ...(image ? {} : { width: 1200, height: 630, type: "image/jpeg" }),
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogImage],
    },
  };
}

export default async function StorePage({ params }: { params: Params }) {
  const { slug } = await params;
  const store = await getPublicStoreBySlug(slug);
  if (!store) notFound();

  const user = await getCurrentUser();
  const listings = await queryApprovedListings({ sellerId: store.id, limit: 100 }, user);

  const site = getSiteUrl();
  const pageUrl = `${site}/store/${store.slug}`;
  const displayName = store.businessName || store.name;
  const initial = displayName.trim().charAt(0).toUpperCase() || "S";
  const memberYear = new Date(store.memberSince).getFullYear();
  const mapHref =
    store.mapUrl ||
    `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
      [store.address, store.city, "Pakistan"].filter(Boolean).join(", ")
    )}`;
  const locationText = store.address || `${store.city}, Pakistan`;
  const categories = Array.from(new Set(listings.map((item) => item.category)));
  const absoluteLogo = absoluteUrl(store.logoUrl, site);

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "FindKero", item: `${site}/` },
          { "@type": "ListItem", position: 2, name: displayName, item: pageUrl },
        ],
      },
      {
        "@type": "LocalBusiness",
        name: displayName,
        url: pageUrl,
        ...(store.about ? { description: store.about } : {}),
        ...(absoluteLogo ? { image: absoluteLogo } : {}),
        address: {
          "@type": "PostalAddress",
          streetAddress: store.address || store.city,
          addressLocality: store.city,
          addressCountry: "PK",
        },
        ...(store.openingHours ? { openingHours: store.openingHours } : {}),
      },
      {
        "@type": "ItemList",
        numberOfItems: listings.length,
        itemListElement: listings.slice(0, 20).map((item, idx) => ({
          "@type": "ListItem",
          position: idx + 1,
          url: `${site}/listings/${item.id}`,
          name: item.title,
        })),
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
          <span>Stores</span>
          <span className="text-[#c5cad6]">/</span>
          <span className="text-[#6c7791]">{displayName}</span>
        </div>

        {/* STORE HERO */}
        <div className="relative overflow-hidden rounded-3xl bg-[#0b1a33] text-white p-6 sm:p-10 mb-6">
          <div className="absolute -top-28 -right-20 w-96 h-96 rounded-full bg-[#0f8a5f] blur-[100px] opacity-40 pointer-events-none" />
          <div className="absolute -bottom-32 -left-16 w-80 h-80 rounded-full bg-[#ffb627] blur-[110px] opacity-15 pointer-events-none" />

          <div className="relative flex flex-col md:flex-row md:items-center gap-6">
            {store.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={store.logoUrl}
                alt={`${displayName} logo`}
                className="w-24 h-24 sm:w-28 sm:h-28 rounded-3xl object-cover bg-white border-4 border-white/20 shadow-2xl shrink-0"
              />
            ) : (
              <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-3xl bg-gradient-to-br from-[#3fd69a] to-[#0f8a5f] text-[#0b1a33] font-display text-4xl sm:text-5xl font-extrabold grid place-items-center border-4 border-white/20 shadow-2xl shrink-0">
                {initial}
              </div>
            )}

            <div className="min-w-0 flex-1">
              <span className="text-[11px] font-extrabold uppercase tracking-widest text-[#3fd69a]">
                FindKero Store
              </span>
              <h1 className="font-display text-2xl sm:text-4xl font-extrabold leading-tight mt-1">
                {displayName}
              </h1>
              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                {store.verified && (
                  <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold bg-white/10 border border-white/15 text-[#3fd69a]">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    Verified Seller
                  </span>
                )}
                <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold bg-[#ffb627]/15 border border-[#ffb627]/30 text-[#ffb627]">
                  {PACKAGES[store.packageTier as PackageTier]?.name || store.packageTier} plan
                </span>
                <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold bg-white/10 border border-white/15">
                  <MapPin className="w-3.5 h-3.5 text-[#3fd69a]" />
                  {store.city}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2.5 md:w-[300px] shrink-0">
              <div className="rounded-2xl bg-white/8 border border-white/12 px-3 py-3 text-center">
                <span className="block text-[10px] font-bold uppercase tracking-wider text-white/55">
                  Rating
                </span>
                <span className="mt-1 inline-flex items-center gap-1 font-display text-lg font-extrabold">
                  {store.avgRating > 0 ? (
                    <>
                      <Star className="w-4 h-4 fill-[#ffb627] text-[#ffb627]" />
                      {store.avgRating.toFixed(1)}
                    </>
                  ) : (
                    "New"
                  )}
                </span>
              </div>
              <div className="rounded-2xl bg-white/8 border border-white/12 px-3 py-3 text-center">
                <span className="block text-[10px] font-bold uppercase tracking-wider text-white/55">
                  Listings
                </span>
                <span className="mt-1 block font-display text-lg font-extrabold">
                  {store.activeListings}
                </span>
              </div>
              <div className="rounded-2xl bg-white/8 border border-white/12 px-3 py-3 text-center">
                <span className="block text-[10px] font-bold uppercase tracking-wider text-white/55">
                  Member
                </span>
                <span className="mt-1 block font-display text-lg font-extrabold">
                  {memberYear}
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="grid lg:grid-cols-[1fr_320px] gap-6 items-start">
          <div className="space-y-6 min-w-0">
            <div className="bg-white border border-[#e6e8ee] rounded-3xl p-6 sm:p-8">
              <h2 className="font-display text-xl font-extrabold text-[#0f1d36] mb-2">
                About {displayName}
              </h2>
              <p className="text-sm text-[#3b4863] leading-relaxed whitespace-pre-line">
                {store.about ||
                  `${displayName} is a verified seller on FindKero serving customers in ${store.city} and across Pakistan.`}
              </p>
              {categories.length > 0 && (
                <div className="mt-4 flex flex-wrap gap-2">
                  {categories.map((categoryId) => (
                    <Link
                      key={categoryId}
                      href={`/${cityToSlug(store.city)}/${categoryId}`}
                      className="px-3 py-1.5 rounded-full bg-[#f7f8fb] border border-[#e6e8ee] text-xs font-semibold text-[#3b4863] hover:border-[#0f8a5f] hover:text-[#0f8a5f] transition"
                    >
                      {getCategory(categoryId).shortName}
                    </Link>
                  ))}
                </div>
              )}
            </div>

            <section id="store-listings" className="scroll-mt-24">
              <div className="flex flex-wrap items-end justify-between gap-2 mb-4">
                <div>
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#0f8a5f]">
                    Store Listings
                  </span>
                  <h2 className="font-display text-2xl font-extrabold text-[#0f1d36]">
                    All listings by {displayName}
                  </h2>
                </div>
                <span className="text-xs font-semibold text-[#6c7791]">
                  {listings.length} live {listings.length === 1 ? "listing" : "listings"}
                </span>
              </div>
              <StoreListings listings={listings} user={user} storeName={displayName} />
            </section>
          </div>

          <aside className="space-y-5 lg:sticky lg:top-24">
            <div className="bg-white border border-[#e6e8ee] rounded-3xl p-5">
              <h3 className="font-bold text-sm text-[#0f1d36] flex items-center gap-1.5 mb-3">
                <MapPin className="w-4 h-4 text-[#0f8a5f]" />
                Store Location
              </h3>
              <p className="text-sm font-semibold text-[#3b4863] leading-relaxed">{locationText}</p>
              <p className="text-xs text-[#6c7791] mt-1">{store.city}, Pakistan</p>
              <a
                href={mapHref}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-4 inline-flex items-center justify-center gap-1.5 w-full py-2.5 rounded-xl bg-[#f7f8fb] border border-[#e6e8ee] hover:border-[#0f8a5f] text-[#0f1d36] font-bold text-xs transition"
              >
                <Navigation className="w-3.5 h-3.5 text-[#0f8a5f]" />
                Get Directions
              </a>
            </div>

            <div className="bg-white border border-[#e6e8ee] rounded-3xl p-5">
              <h3 className="font-bold text-sm text-[#0f1d36] flex items-center gap-1.5 mb-3">
                <Clock className="w-4 h-4 text-[#0f8a5f]" />
                Opening Hours
              </h3>
              <p className="text-sm font-semibold text-[#3b4863] leading-relaxed">
                {store.openingHours || "Contact seller for timings"}
              </p>
            </div>

            <div className="bg-white border border-[#e6e8ee] rounded-3xl p-5 text-xs text-[#6c7791] space-y-2.5">
              <h3 className="font-bold text-sm text-[#0f1d36] flex items-center gap-1.5">
                <Lock className="w-4 h-4 text-[#0f8a5f]" />
                Contact Seller
              </h3>
              <p className="leading-relaxed">
                Seller phone numbers are protected from spam. Open any listing, sign in as a buyer,
                and reveal the number to call or WhatsApp directly.
              </p>
              {listings.length > 0 && (
                <Link
                  href={`/listings/${listings[0].id}`}
                  className="inline-flex items-center justify-center gap-1.5 w-full py-2.5 rounded-xl bg-[#0f8a5f] hover:bg-[#0a6b49] text-white font-bold text-xs transition"
                >
                  <StoreIcon className="w-3.5 h-3.5" />
                  View Listings &amp; Contact
                </Link>
              )}
            </div>
          </aside>
        </div>
      </main>

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
      />
    </div>
  );
}
