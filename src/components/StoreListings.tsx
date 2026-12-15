"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Store } from "lucide-react";
import { ListingCard } from "@/components/ListingCard";
import type { SessionUser } from "@/lib/auth";
import type { PublicListing } from "@/lib/listings";

export function StoreListings({
  listings,
  user,
  storeName,
}: {
  listings: PublicListing[];
  user: SessionUser | null;
  storeName: string;
}) {
  const router = useRouter();
  const [savedIds, setSavedIds] = useState<Set<string>>(
    () => new Set(listings.filter((l) => l.isSaved).map((l) => l.id))
  );
  const [toast, setToast] = useState<string | null>(null);

  function showToast(message: string) {
    setToast(message);
    setTimeout(() => setToast((prev) => (prev === message ? null : prev)), 2600);
  }

  async function handleToggleSave(listingId: string) {
    if (!user) {
      router.push(`/login?next=${encodeURIComponent(window.location.pathname)}`);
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

  if (listings.length === 0) {
    return (
      <div className="bg-white border border-dashed border-[#c5cad6] rounded-3xl p-12 text-center">
        <span className="w-14 h-14 rounded-2xl bg-[#f7f8fb] border border-[#e6e8ee] grid place-items-center mx-auto mb-4">
          <Store className="w-6 h-6 text-[#6c7791]" />
        </span>
        <h3 className="font-display text-xl font-extrabold text-[#0f1d36] mb-1.5">
          No live listings yet
        </h3>
        <p className="text-sm text-[#6c7791]">
          {storeName} has no active listings right now. Check back soon.
        </p>
      </div>
    );
  }

  return (
    <div>
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
        {listings.map((listing) => (
          <ListingCard
            key={listing.id}
            listing={listing}
            isSaved={savedIds.has(listing.id)}
            onToggleSave={handleToggleSave}
          />
        ))}
      </div>
      {toast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 bg-[#0b1a33] text-white px-5 py-3 rounded-xl shadow-xl font-semibold text-sm">
          {toast}
        </div>
      )}
    </div>
  );
}
