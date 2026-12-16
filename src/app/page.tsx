import { getCurrentUser } from "@/lib/auth";
import { getActiveAd } from "@/lib/ads";
import { getMarketplaceStats, queryApprovedListings } from "@/lib/listings";
import { MarketplaceHome } from "@/components/MarketplaceHome";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const user = await getCurrentUser();
  const [listings, stats, footerAd] = await Promise.all([
    queryApprovedListings({ limit: 120 }, user),
    getMarketplaceStats(),
    getActiveAd("home_footer"),
  ]);

  return (
    <MarketplaceHome
      initialListings={listings}
      stats={stats}
      user={user}
      footerAd={footerAd}
    />
  );
}
