import type { Metadata } from "next";
import { getCurrentUser } from "@/lib/auth";
import { getActiveAd } from "@/lib/ads";
import { getMarketplaceStats, queryApprovedListings } from "@/lib/listings";
import { getAllTaxonomy } from "@/lib/taxonomy";
import { MarketplaceHome } from "@/components/MarketplaceHome";

export const dynamic = "force-dynamic";

const siteUrl = (process.env.SITE_URL || "http://localhost:3000").replace(/\/$/, "");
const HOME_TITLE = "FindKero - Pakistan's Modern Marketplace | Buy, Sell & Connect";
const HOME_DESCRIPTION =
  "Discover verified products, mobiles, cars, property, electronics, home services, and local shops across Pakistan. Contact sellers directly by call or WhatsApp on FindKero.";
const HOME_OG_IMAGE = {
  url: `${siteUrl}/og-image.jpg`,
  width: 1200,
  height: 630,
  alt: "FindKero - Buy & Sell Locally Across Pakistan",
  type: "image/jpeg",
};

export const metadata: Metadata = {
  title: HOME_TITLE,
  description: HOME_DESCRIPTION,
  alternates: { canonical: siteUrl },
  openGraph: {
    type: "website",
    locale: "en_PK",
    url: siteUrl,
    siteName: "FindKero",
    title: HOME_TITLE,
    description: HOME_DESCRIPTION,
    images: [HOME_OG_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: HOME_TITLE,
    description: HOME_DESCRIPTION,
    images: [HOME_OG_IMAGE.url],
  },
};

export default async function HomePage() {
  const user = await getCurrentUser();
  const [listings, stats, footerAd, taxonomy] = await Promise.all([
    queryApprovedListings({ limit: 120 }, user),
    getMarketplaceStats(),
    getActiveAd("home_footer"),
    getAllTaxonomy(),
  ]);

  const homeCategories = taxonomy.categories
    .filter((cat) => cat.isActive && !cat.parentId)
    .map((cat) => ({
      id: cat.id,
      name: cat.name,
      shortName: cat.shortName,
      description: cat.description || "",
      gradient: [cat.gradientFrom, cat.gradientTo] as [string, string],
    }));
  const homeCities = taxonomy.cities
    .filter((city) => city.isActive)
    .map((city) => ({
      name: city.name,
      gradient: [city.gradientFrom, city.gradientTo] as [string, string],
      image: city.image,
    }));

  return (
    <MarketplaceHome
      initialListings={listings}
      stats={stats}
      user={user}
      footerAd={footerAd}
      homeCategories={homeCategories}
      homeCities={homeCities}
    />
  );
}
