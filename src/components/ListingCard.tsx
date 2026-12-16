"use client";

import Link from "next/link";
import { Check, Crown, Heart, Images, Lock, MapPin, Play, Sparkles, Star, Store } from "lucide-react";
import { CategoryIcon } from "@/components/CategoryIcon";
import { formatRs, getCategory } from "@/lib/constants";
import type { PublicListing } from "@/lib/listings";
import { thumbUrl } from "@/lib/image-url";

interface ListingCardProps {
  listing: PublicListing;
  isSaved: boolean;
  onToggleSave: (listingId: string) => void;
}

export function ListingCard({ listing, isSaved, onToggleSave }: ListingCardProps) {
  const cat = getCategory(listing.category);

  return (
    <article className="group bg-white border border-[#e6e8ee] rounded-2xl overflow-hidden flex flex-col transition-all duration-200 hover:-translate-y-1 hover:shadow-[0_12px_32px_-16px_rgba(15,29,54,0.25)]">
      <div
        className="relative h-44 overflow-hidden flex items-center justify-center text-white"
        style={{
          background: `linear-gradient(135deg, ${cat.gradient[0]}, ${cat.gradient[1]})`,
        }}
      >
        <Link href={`/listings/${listing.id}`} className="absolute inset-0 z-0" aria-label={listing.title}>
          {listing.images[0] ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={thumbUrl(listing.images[0], 480)}
              alt={listing.title}
              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
              loading="lazy"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center relative">
              <CategoryIcon
                category={listing.category}
                className="w-32 h-32 opacity-15 absolute -right-4 -bottom-5"
              />
              <CategoryIcon category={listing.category} className="w-11 h-11 opacity-90" />
            </div>
          )}
        </Link>

        {/* Tier & Verified Badges */}
        <div className="absolute top-3 left-3 z-10 flex items-center gap-1.5">
          {listing.packageTier === "premium" ? (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-extrabold tracking-wide bg-[#0b1a33] text-[#ffb627] shadow-sm">
              <Crown className="w-3 h-3" />
              PREMIUM
            </span>
          ) : listing.packageTier === "featured" ? (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-extrabold tracking-wide bg-[#ffb627] text-[#0b1a33] shadow-sm">
              <Sparkles className="w-3 h-3" />
              FEATURED
            </span>
          ) : null}

          {listing.isSpotlight && listing.packageTier !== "premium" && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-extrabold tracking-wide bg-[#0b1a33] text-[#ffb627] shadow-sm">
              <Sparkles className="w-3 h-3" />
              SPOTLIGHT
            </span>
          )}

          {listing.verified && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-white/95 text-[#0a6b49] shadow-sm">
              <Check className="w-3 h-3 stroke-[3]" />
              Verified
            </span>
          )}
        </div>

        {/* Save Button */}
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onToggleSave(listing.id);
          }}
          aria-label={isSaved ? "Remove from saved" : "Save listing"}
          className={`absolute top-2.5 right-2.5 z-10 w-8 h-8 rounded-full flex items-center justify-center bg-white/95 shadow-sm transition ${
            isSaved ? "text-[#e0245e]" : "text-[#3b4863] hover:text-[#e0245e]"
          }`}
        >
          <Heart className={`w-4 h-4 ${isSaved ? "fill-[#e0245e]" : ""}`} />
        </button>

        {/* Boosted pill */}
        {listing.isBoosted && (
          <span className="absolute bottom-2.5 left-2.5 z-10 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#0f8a5f]/95 text-white backdrop-blur-xs">
            Boosted
          </span>
        )}

        {/* Gallery / Video Badges */}
        {(listing.images.length > 1 || listing.videoUrl) && (
          <div className="absolute bottom-2.5 right-2.5 z-10 flex items-center gap-1.5 pointer-events-none">
            {listing.images.length > 1 && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#0b1a33]/80 text-white backdrop-blur-xs">
                <Images className="w-3 h-3" />
                {listing.images.length}
              </span>
            )}
            {listing.videoUrl && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#0f8a5f]/90 text-white backdrop-blur-xs">
                <Play className="w-3 h-3 fill-current" />
                Video
              </span>
            )}
          </div>
        )}
      </div>

      <Link href={`/listings/${listing.id}`} className="p-4 flex flex-col gap-1.5 flex-1">
        <div className="flex items-center justify-between gap-2">
          <span
            className="text-[11px] font-bold uppercase tracking-wider text-[#0f8a5f] truncate min-w-0"
            title={
              listing.subcategoryName
                ? `${cat.name} · ${listing.subcategoryName}`
                : cat.name
            }
          >
            {cat.shortName}
            {listing.subcategoryName ? ` · ${listing.subcategoryName}` : ""}
          </span>
          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-[#f7f8fb] text-[#6c7791] capitalize">
            {listing.itemCondition}
          </span>
        </div>

        <h3 className="font-bold text-[15.5px] leading-snug text-[#0f1d36] line-clamp-2 group-hover:text-[#0f8a5f] transition-colors">
          {listing.title}
        </h3>

        <p className="text-xs text-[#6c7791] flex items-center gap-1 truncate">
          <MapPin className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">
            {listing.area ? `${listing.area}, ` : ""}
            {listing.city}
          </span>
        </p>

        <p className="text-[11px] font-semibold text-[#3b4863] flex items-center gap-1 truncate">
          <Store className="w-3 h-3 shrink-0 text-[#0f8a5f]" />
          <span className="truncate">{listing.sellerBusinessName || listing.sellerName}</span>
        </p>

        <div className="mt-auto pt-3 border-t border-[#e6e8ee] flex items-center justify-between gap-2">
          <div className="font-extrabold text-[15px] text-[#0f1d36]">
            {listing.price != null ? (
              <>
                {formatRs(listing.price)}
                {listing.unit ? (
                  <span className="text-xs font-medium text-[#6c7791] ml-1">{listing.unit}</span>
                ) : null}
              </>
            ) : (
              <span className="text-xs font-medium text-[#6c7791]">Contact for price</span>
            )}
          </div>

          {listing.reviewsCount > 0 ? (
            <span className="inline-flex items-center gap-1 text-xs font-bold text-[#0f1d36]">
              <Star className="w-3.5 h-3.5 fill-[#f5a300] text-[#f5a300]" />
              {listing.rating.toFixed(1)}
              <span className="text-[#6c7791] font-normal">({listing.reviewsCount})</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0a6b49] bg-[#e8f6ef] px-2 py-0.5 rounded-full">
              <Lock className="w-3 h-3" />
              View Seller
            </span>
          )}
        </div>
      </Link>
    </article>
  );
}
