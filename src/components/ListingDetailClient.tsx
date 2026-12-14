"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  Crown,
  Expand,
  Eye,
  Heart,
  Lock,
  MapPin,
  MessageCircle,
  MessageSquare,
  Phone,
  Play,
  Share2,
  ShieldCheck,
  Sparkles,
  Star,
  Store,
  X,
} from "lucide-react";
import { CategoryIcon } from "@/components/CategoryIcon";
import { ListingCard } from "@/components/ListingCard";
import { Navbar } from "@/components/Navbar";
import type { SessionUser } from "@/lib/auth";
import { formatRs, getCategory, timeAgo, toWhatsAppNumber } from "@/lib/constants";
import type { PublicListing } from "@/lib/listings";
import type { ListingReview } from "@/app/api/listings/[id]/reviews/route";

interface ListingDetailClientProps {
  listing: PublicListing;
  related: PublicListing[];
  initialReviews: ListingReview[];
  user: SessionUser | null;
}

function getYouTubeEmbedUrl(url: string): string | null {
  try {
    const parsed = new URL(url);
    if (parsed.hostname.includes("youtube.com")) {
      const v = parsed.searchParams.get("v");
      if (v) return `https://www.youtube.com/embed/${v}`;
      if (parsed.pathname.startsWith("/shorts/")) {
        return `https://www.youtube.com/embed/${parsed.pathname.split("/")[2]}`;
      }
    }
    if (parsed.hostname === "youtu.be") {
      const id = parsed.pathname.slice(1);
      if (id) return `https://www.youtube.com/embed/${id}`;
    }
  } catch {
    return null;
  }
  return null;
}

export function ListingDetailClient({
  listing,
  related,
  initialReviews,
  user,
}: ListingDetailClientProps) {
  const router = useRouter();
  const cat = getCategory(listing.category);

  const [mediaMode, setMediaMode] = useState<"photos" | "video">("photos");
  const [activeImage, setActiveImage] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  const [isSaved, setIsSaved] = useState(listing.isSaved);
  const [revealedPhone, setRevealedPhone] = useState<string | null>(listing.phone);
  const [buyerNote, setBuyerNote] = useState("");
  const [revealing, setRevealing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Reviews state
  const [reviews, setReviews] = useState<ListingReview[]>(initialReviews);
  const [avgRating, setAvgRating] = useState<number>(listing.rating);
  const [reviewsCount, setReviewsCount] = useState<number>(
    listing.reviewsCount || initialReviews.length
  );
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewError, setReviewError] = useState<string | null>(null);

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast((p) => (p === msg ? null : p)), 2800);
  }

  async function handleReveal() {
    if (!user) {
      router.push(`/login?next=${encodeURIComponent(`/listings/${listing.id}`)}`);
      return;
    }

    setRevealing(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/listings/${listing.id}/reveal`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ note: buyerNote }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (res.status === 401) {
          router.push(`/login?next=${encodeURIComponent(`/listings/${listing.id}`)}`);
          return;
        }
        setErrorMsg(data.error || "Could not reveal contact.");
        return;
      }
      setRevealedPhone(data.phone);
      showToast("Seller contact unlocked! You can call or WhatsApp now.");
    } catch {
      setErrorMsg("Network error. Please try again.");
    } finally {
      setRevealing(false);
    }
  }

  async function logClick(actionType: "call_click" | "whatsapp_click") {
    if (!user) return;
    fetch(`/api/listings/${listing.id}/reveal`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ actionType }),
    }).catch(() => undefined);
  }

  async function handleToggleSave(targetId: string) {
    if (!user) {
      router.push(`/login?next=${encodeURIComponent(`/listings/${listing.id}`)}`);
      return;
    }
    const res = await fetch(`/api/listings/${targetId}/save`, { method: "POST" });
    if (res.ok) {
      const data = await res.json();
      if (targetId === listing.id) setIsSaved(data.saved);
      showToast(data.saved ? "Saved to your favorites" : "Removed from saved");
    }
  }

  async function handlePostReview(e: React.FormEvent) {
    e.preventDefault();
    if (!user) {
      router.push(`/login?next=${encodeURIComponent(`/listings/${listing.id}#reviews`)}`);
      return;
    }
    setSubmittingReview(true);
    setReviewError(null);
    try {
      const res = await fetch(`/api/listings/${listing.id}/reviews`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rating: reviewRating, comment: reviewComment }),
      });
      const data = await res.json();
      if (!res.ok) {
        setReviewError(data.error || "Could not post review.");
        return;
      }
      setReviews((prev) => [data.review, ...prev]);
      setAvgRating(data.rating);
      setReviewsCount(data.reviewsCount);
      setReviewComment("");
      setReviewRating(5);
      showToast("Thank you! Your review has been posted.");
    } catch {
      setReviewError("Network error. Please try again.");
    } finally {
      setSubmittingReview(false);
    }
  }

  async function handleShare() {
    const url = window.location.href;
    try {
      await navigator.clipboard.writeText(url);
      showToast("Listing link copied to clipboard");
    } catch {
      showToast(url);
    }
  }

  const waDigits = revealedPhone ? toWhatsAppNumber(revealedPhone) : "";
  const waHref = revealedPhone
    ? `https://wa.me/${waDigits}?text=${encodeURIComponent(
        `Hi, I saw "${listing.title}" on FindKero and would like more details.`
      )}`
    : "#";
  const ytEmbed = listing.videoUrl ? getYouTubeEmbedUrl(listing.videoUrl) : null;

  return (
    <div className="min-h-screen flex flex-col bg-[#f7f8fb]">
      <Navbar user={user} />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 w-full flex-1">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-sm font-semibold text-[#3b4863] hover:text-[#0f1d36]"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Marketplace
          </Link>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleToggleSave(listing.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-sm font-semibold transition cursor-pointer ${
                isSaved
                  ? "bg-[#fdecea] border-[#f9c6c2] text-[#e0245e]"
                  : "bg-white border-[#e6e8ee] text-[#3b4863] hover:border-[#c5cad6]"
              }`}
            >
              <Heart className={`w-4 h-4 ${isSaved ? "fill-[#e0245e]" : ""}`} />
              {isSaved ? "Saved" : "Save"}
            </button>
            <button
              type="button"
              onClick={handleShare}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#e6e8ee] bg-white text-sm font-semibold text-[#3b4863] hover:border-[#c5cad6] cursor-pointer"
            >
              <Share2 className="w-4 h-4" />
              Share
            </button>
          </div>
        </div>

        <div className="grid lg:grid-cols-[1.35fr_0.9fr] gap-8 items-start">
          {/* LEFT: Gallery + Video + Details + Reviews */}
          <div className="space-y-6">
            <div className="bg-white border border-[#e6e8ee] rounded-3xl overflow-hidden">
              {/* Media Viewer */}
              <div
                className="relative h-72 sm:h-[440px] flex items-center justify-center text-white overflow-hidden"
                style={{
                  background: `linear-gradient(135deg, ${cat.gradient[0]}, ${cat.gradient[1]})`,
                }}
              >
                {mediaMode === "video" && listing.videoUrl ? (
                  ytEmbed ? (
                    <iframe
                      src={ytEmbed}
                      title={`${listing.title} video`}
                      className="w-full h-full border-0 bg-black"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                    />
                  ) : (
                    <video
                      src={listing.videoUrl}
                      controls
                      className="w-full h-full object-contain bg-black"
                    />
                  )
                ) : listing.images.length > 0 ? (
                  <>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={listing.images[activeImage] || listing.images[0]}
                      alt={listing.title}
                      onClick={() => setLightboxOpen(true)}
                      className="w-full h-full object-cover cursor-zoom-in"
                    />

                    {listing.images.length > 1 && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            setActiveImage(
                              (prev) => (prev - 1 + listing.images.length) % listing.images.length
                            )
                          }
                          aria-label="Previous image"
                          className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-[#0b1a33]/70 hover:bg-[#0b1a33] text-white grid place-items-center cursor-pointer transition"
                        >
                          <ChevronLeft className="w-5 h-5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setActiveImage((prev) => (prev + 1) % listing.images.length)
                          }
                          aria-label="Next image"
                          className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-[#0b1a33]/70 hover:bg-[#0b1a33] text-white grid place-items-center cursor-pointer transition"
                        >
                          <ChevronRight className="w-5 h-5" />
                        </button>
                      </>
                    )}

                    <button
                      type="button"
                      onClick={() => setLightboxOpen(true)}
                      aria-label="Open gallery view"
                      className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#0b1a33]/80 hover:bg-[#0b1a33] text-white text-xs font-bold cursor-pointer"
                    >
                      <Expand className="w-3.5 h-3.5" />
                      Gallery ({activeImage + 1}/{listing.images.length})
                    </button>
                  </>
                ) : (
                  <div className="flex flex-col items-center gap-3 opacity-90">
                    <CategoryIcon category={listing.category} className="w-20 h-20" />
                    <span className="text-sm font-semibold tracking-wide uppercase">
                      {cat.name}
                    </span>
                  </div>
                )}

                <div className="absolute top-4 left-4 flex flex-wrap gap-2 pointer-events-none">
                  {listing.packageTier === "premium" && (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold bg-[#0b1a33] text-[#ffb627] shadow">
                      <Crown className="w-3.5 h-3.5" />
                      PREMIUM SPOTLIGHT
                    </span>
                  )}
                  {listing.packageTier === "featured" && (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold bg-[#ffb627] text-[#0b1a33] shadow">
                      <Sparkles className="w-3.5 h-3.5" />
                      FEATURED
                    </span>
                  )}
                  {listing.verified && (
                    <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold bg-white/95 text-[#0a6b49] shadow">
                      <Check className="w-3.5 h-3.5 stroke-[3]" />
                      Verified Seller
                    </span>
                  )}
                </div>
              </div>

              {/* Thumbnails + Video Switcher */}
              {(listing.images.length > 1 || listing.videoUrl) && (
                <div className="flex items-center gap-2.5 p-4 border-t border-[#e6e8ee] overflow-x-auto">
                  {listing.images.map((img, i) => (
                    <button
                      key={img}
                      type="button"
                      onClick={() => {
                        setMediaMode("photos");
                        setActiveImage(i);
                      }}
                      className={`w-18 h-18 rounded-xl overflow-hidden border-2 shrink-0 transition cursor-pointer ${
                        mediaMode === "photos" && activeImage === i
                          ? "border-[#0f8a5f] opacity-100"
                          : "border-transparent opacity-65 hover:opacity-100"
                      }`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={img} alt="" className="w-full h-full object-cover" />
                    </button>
                  ))}

                  {listing.videoUrl && (
                    <button
                      type="button"
                      onClick={() => setMediaMode("video")}
                      className={`h-18 px-4 rounded-xl border-2 shrink-0 flex items-center gap-2 text-xs font-bold transition cursor-pointer ${
                        mediaMode === "video"
                          ? "border-[#0f8a5f] bg-[#e8f6ef] text-[#0a6b49]"
                          : "border-[#e6e8ee] bg-[#f7f8fb] text-[#0f1d36] hover:border-[#0f8a5f]"
                      }`}
                    >
                      <Play className="w-4 h-4 fill-current" />
                      Watch Video
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Description & Specifications */}
            <div className="bg-white border border-[#e6e8ee] rounded-3xl p-6 sm:p-8">
              <div className="flex flex-wrap items-center gap-2.5 mb-2">
                <span className="text-xs font-bold uppercase tracking-wider text-[#0f8a5f]">
                  {cat.name}
                </span>
                <span className="text-[#c5cad6]">•</span>
                <span className="text-xs font-semibold text-[#6c7791] capitalize">
                  Condition: {listing.itemCondition}
                </span>
                <span className="text-[#c5cad6]">•</span>
                <span className="text-xs text-[#6c7791]">Posted {timeAgo(listing.createdAt)}</span>
              </div>

              <h1 className="font-display text-2xl sm:text-4xl font-extrabold text-[#0f1d36] leading-tight">
                {listing.title}
              </h1>

              <div className="mt-4 flex flex-wrap items-center gap-4 text-sm text-[#3b4863]">
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-[#0f8a5f]" />
                  {listing.area ? `${listing.area}, ` : ""}
                  {listing.city}
                </span>
                {reviewsCount > 0 && (
                  <span className="inline-flex items-center gap-1 font-semibold">
                    <Star className="w-4 h-4 fill-[#f5a300] text-[#f5a300]" />
                    {avgRating.toFixed(1)} ({reviewsCount} {reviewsCount === 1 ? "review" : "reviews"})
                  </span>
                )}
              </div>

              <div className="mt-6 pt-6 border-t border-[#e6e8ee]">
                <h2 className="font-bold text-base text-[#0f1d36] mb-2">Description</h2>
                <p className="text-[#3b4863] leading-relaxed whitespace-pre-line text-[15px]">
                  {listing.description || "No additional description provided by the seller."}
                </p>
              </div>
            </div>

            {/* REVIEWS & COMMENTS */}
            <div id="reviews" className="bg-white border border-[#e6e8ee] rounded-3xl p-6 sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
                <div>
                  <h2 className="font-display text-2xl font-extrabold text-[#0f1d36] flex items-center gap-2">
                    <MessageSquare className="w-5 h-5 text-[#0f8a5f]" />
                    Customer Reviews &amp; Comments
                  </h2>
                  <p className="text-xs text-[#6c7791] mt-0.5">
                    {reviewsCount} {reviewsCount === 1 ? "review" : "reviews"} · Average rating{" "}
                    <b>{avgRating.toFixed(1)} / 5.0</b>
                  </p>
                </div>
              </div>

              {/* Add Review Form */}
              <form
                onSubmit={handlePostReview}
                className="p-4 sm:p-5 rounded-2xl bg-[#f7f8fb] border border-[#e6e8ee] mb-6 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-bold text-[#0f1d36]">
                    {user ? `Post a review as ${user.name}` : "Share your feedback"}
                  </span>
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setReviewRating(star)}
                        aria-label={`Rate ${star} stars`}
                        className="p-0.5 cursor-pointer"
                      >
                        <Star
                          className={`w-5 h-5 transition ${
                            star <= reviewRating
                              ? "fill-[#f5a300] text-[#f5a300]"
                              : "text-[#c5cad6]"
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                </div>

                {user ? (
                  <>
                    <textarea
                      required
                      rows={2}
                      maxLength={1000}
                      value={reviewComment}
                      onChange={(e) => setReviewComment(e.target.value)}
                      placeholder="Write your review or ask a question about this product…"
                      className="w-full bg-white border border-[#e6e8ee] rounded-xl px-3.5 py-2.5 text-sm outline-none focus:border-[#0f8a5f]"
                    />
                    {reviewError && (
                      <p className="text-xs font-semibold text-[#d92d20]">{reviewError}</p>
                    )}
                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={submittingReview}
                        className="px-5 py-2.5 rounded-xl bg-[#0f8a5f] hover:bg-[#0a6b49] disabled:opacity-60 text-white font-bold text-xs sm:text-sm cursor-pointer"
                      >
                        {submittingReview ? "Posting…" : "Post Review"}
                      </button>
                    </div>
                  </>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <p className="text-xs text-[#6c7791]">
                      Sign in to leave a verified buyer review or comment.
                    </p>
                    <Link
                      href={`/login?next=${encodeURIComponent(`/listings/${listing.id}#reviews`)}`}
                      className="px-4 py-2 rounded-xl bg-[#0b1a33] text-white text-xs font-bold"
                    >
                      Sign In to Review
                    </Link>
                  </div>
                )}
              </form>

              {/* Reviews List */}
              {reviews.length === 0 ? (
                <p className="text-sm text-[#6c7791]">
                  No reviews yet. Be the first to review this listing!
                </p>
              ) : (
                <div className="divide-y divide-[#e6e8ee]">
                  {reviews.map((rev) => (
                    <div key={rev.id} className="py-4 first:pt-0 last:pb-0">
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <div className="flex items-center gap-2">
                          <span className="w-7 h-7 rounded-full bg-[#e8f6ef] text-[#0a6b49] font-bold text-xs grid place-items-center">
                            {rev.reviewerName.slice(0, 1).toUpperCase()}
                          </span>
                          <b className="text-sm text-[#0f1d36]">{rev.reviewerName}</b>
                        </div>
                        <span className="text-xs text-[#6c7791]">{timeAgo(rev.createdAt)}</span>
                      </div>
                      <div className="flex items-center gap-0.5 mb-1.5 pl-9">
                        {[1, 2, 3, 4, 5].map((s) => (
                          <Star
                            key={s}
                            className={`w-3.5 h-3.5 ${
                              s <= rev.rating
                                ? "fill-[#f5a300] text-[#f5a300]"
                                : "text-[#e6e8ee]"
                            }`}
                          />
                        ))}
                      </div>
                      <p className="text-sm text-[#3b4863] pl-9 leading-relaxed">{rev.comment}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* RIGHT: Price & Protected Contact Reveal Box */}
          <div className="space-y-5 lg:sticky lg:top-24">
            <div className="bg-white border border-[#e6e8ee] rounded-3xl p-6 sm:p-7 shadow-[0_12px_32px_-18px_rgba(15,29,54,0.18)]">
              <p className="text-xs font-bold uppercase tracking-wider text-[#6c7791]">Price</p>
              <div className="font-display text-3xl sm:text-4xl font-extrabold text-[#0f1d36] mt-1">
                {listing.price != null ? formatRs(listing.price) : "Contact for price"}
                {listing.unit && (
                  <span className="text-sm font-sans font-medium text-[#6c7791] ml-2">
                    {listing.unit}
                  </span>
                )}
              </div>

              {/* Seller Info */}
              <div className="mt-5 p-4 rounded-2xl bg-[#f7f8fb] border border-[#e6e8ee] flex items-center gap-3.5">
                <div className="w-11 h-11 rounded-xl bg-[#0b1a33] text-[#3fd69a] grid place-items-center shrink-0">
                  <Store className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <b className="text-sm font-bold text-[#0f1d36] truncate">
                      {listing.sellerBusinessName || listing.sellerName}
                    </b>
                    {listing.verified && (
                      <ShieldCheck className="w-4 h-4 text-[#0f8a5f] shrink-0" />
                    )}
                  </div>
                  <p className="text-xs text-[#6c7791] capitalize">
                    {listing.packageTier} Seller · {listing.city}
                  </p>
                </div>
              </div>

              {/* Protected Number / Reveal Flow */}
              <div className="mt-6 pt-5 border-t border-[#e6e8ee]">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#6c7791]">
                    Seller Contact Number
                  </span>
                  {revealedPhone ? (
                    <span className="text-xs font-bold text-[#0a6b49] bg-[#e8f6ef] px-2.5 py-0.5 rounded-full">
                      Unlocked
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-[#b54708] bg-[#fff4e0] px-2.5 py-0.5 rounded-full">
                      <Lock className="w-3 h-3" />
                      Hidden
                    </span>
                  )}
                </div>

                {revealedPhone ? (
                  <div className="space-y-3">
                    <div className="p-4 rounded-2xl bg-[#e8f6ef] border border-[#0f8a5f]/25 text-center">
                      <p className="text-xs text-[#0a6b49] font-semibold mb-0.5">
                        Direct Phone / WhatsApp
                      </p>
                      <p className="font-display text-2xl font-extrabold text-[#0b1a33] tracking-wide">
                        {revealedPhone}
                      </p>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <a
                        href={`tel:+${waDigits}`}
                        onClick={() => logClick("call_click")}
                        className="inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[#0f8a5f] hover:bg-[#0a6b49] text-white font-bold text-sm transition"
                      >
                        <Phone className="w-4 h-4" />
                        Call Now
                      </a>
                      <a
                        href={waHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => logClick("whatsapp_click")}
                        className="inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[#0b1a33] hover:bg-[#13264a] text-white font-bold text-sm transition"
                      >
                        <MessageCircle className="w-4 h-4 text-[#3fd69a]" />
                        WhatsApp
                      </a>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="p-4 rounded-2xl bg-[#f7f8fb] border border-dashed border-[#c5cad6] text-center">
                      <p className="font-display text-xl font-bold text-[#6c7791] tracking-wider">
                        {listing.maskedPhone}
                      </p>
                      <p className="text-xs text-[#6c7791] mt-1">
                        {user
                          ? "Click below to reveal the seller's real number and contact directly."
                          : "Sign in as a Buyer to view the seller's phone & WhatsApp."}
                      </p>
                    </div>

                    {user ? (
                      <>
                        <textarea
                          value={buyerNote}
                          onChange={(e) => setBuyerNote(e.target.value)}
                          rows={2}
                          maxLength={400}
                          placeholder="Optional note: e.g. Is this still available? Can we meet today?"
                          className="w-full border border-[#e6e8ee] rounded-xl px-3.5 py-2.5 text-sm outline-none focus:border-[#0f8a5f] resize-none"
                        />
                        {errorMsg && (
                          <p className="text-xs font-semibold text-[#d92d20]">{errorMsg}</p>
                        )}
                        <button
                          type="button"
                          disabled={revealing}
                          onClick={handleReveal}
                          className="w-full inline-flex items-center justify-center gap-2 py-3.5 px-5 rounded-xl bg-[#0f8a5f] hover:bg-[#0a6b49] disabled:opacity-60 text-white font-bold text-sm transition cursor-pointer"
                        >
                          <Eye className="w-4 h-4" />
                          {revealing ? "Unlocking Contact…" : "Reveal Seller Number"}
                        </button>
                      </>
                    ) : (
                      <div className="space-y-2">
                        <Link
                          href={`/login?next=${encodeURIComponent(`/listings/${listing.id}`)}`}
                          className="w-full inline-flex items-center justify-center gap-2 py-3.5 px-5 rounded-xl bg-[#0f8a5f] hover:bg-[#0a6b49] text-white font-bold text-sm transition"
                        >
                          <Lock className="w-4 h-4" />
                          Sign In to View Seller Number
                        </Link>
                        <Link
                          href={`/register?role=buyer&next=${encodeURIComponent(`/listings/${listing.id}`)}`}
                          className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-5 rounded-xl bg-white border border-[#e6e8ee] hover:border-[#c5cad6] text-[#0f1d36] font-semibold text-xs transition"
                        >
                          New buyer? Create a free account
                        </Link>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            <div className="bg-white border border-[#e6e8ee] rounded-2xl p-5 text-xs text-[#6c7791] space-y-2">
              <p className="font-bold text-[#0f1d36] text-sm">Safety tips for buyers</p>
              <p>• Meet the seller in a public place and inspect the product before paying.</p>
              <p>• Never transfer advance payments without verifying ownership documents.</p>
            </div>
          </div>
        </div>

        {/* Related Listings */}
        {related.length > 0 && (
          <section className="mt-14">
            <h2 className="font-display text-2xl font-extrabold text-[#0f1d36] mb-5">
              More in {cat.name}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {related.map((item) => (
                <ListingCard
                  key={item.id}
                  listing={item}
                  isSaved={item.isSaved}
                  onToggleSave={handleToggleSave}
                />
              ))}
            </div>
          </section>
        )}
      </main>

      {/* FULLSCREEN GALLERY LIGHTBOX */}
      {lightboxOpen && listing.images.length > 0 && (
        <div
          className="fixed inset-0 z-50 bg-black/92 flex flex-col items-center justify-center p-4"
          onClick={() => setLightboxOpen(false)}
        >
          <button
            type="button"
            onClick={() => setLightboxOpen(false)}
            aria-label="Close gallery"
            className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white grid place-items-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>

          <div
            className="relative max-w-4xl w-full max-h-[80vh] flex items-center justify-center"
            onClick={(e) => e.stopPropagation()}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={listing.images[activeImage]}
              alt={listing.title}
              className="max-h-[78vh] w-auto object-contain rounded-2xl"
            />
            {listing.images.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    setActiveImage(
                      (prev) => (prev - 1 + listing.images.length) % listing.images.length
                    )
                  }
                  className="absolute left-2 w-11 h-11 rounded-full bg-white/15 hover:bg-white/30 text-white grid place-items-center cursor-pointer"
                >
                  <ChevronLeft className="w-6 h-6" />
                </button>
                <button
                  type="button"
                  onClick={() => setActiveImage((prev) => (prev + 1) % listing.images.length)}
                  className="absolute right-2 w-11 h-11 rounded-full bg-white/15 hover:bg-white/30 text-white grid place-items-center cursor-pointer"
                >
                  <ChevronRight className="w-6 h-6" />
                </button>
              </>
            )}
          </div>

          {listing.images.length > 1 && (
            <div className="flex gap-2 mt-4" onClick={(e) => e.stopPropagation()}>
              {listing.images.map((img, i) => (
                <button
                  key={img}
                  type="button"
                  onClick={() => setActiveImage(i)}
                  className={`w-14 h-14 rounded-lg overflow-hidden border-2 cursor-pointer ${
                    activeImage === i ? "border-[#3fd69a]" : "border-transparent opacity-60"
                  }`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={img} alt="" className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {toast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 bg-[#0b1a33] text-white px-5 py-3 rounded-xl shadow-xl font-semibold text-sm">
          {toast}
        </div>
      )}
    </div>
  );
}
