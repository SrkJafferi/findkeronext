import { getCurrentUser } from "@/lib/auth";
import { getMarketplaceStats, queryApprovedListings } from "@/lib/listings";
import { MarketplaceHome } from "@/components/MarketplaceHome";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const user = await getCurrentUser();
  const [listings, stats] = await Promise.all([
    queryApprovedListings({ limit: 120 }, user),
    getMarketplaceStats(),
  ]);

  return <MarketplaceHome initialListings={listings} stats={stats} user={user} />;
}
