"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Crown,
  Expand,
  Eye,
  Flag,
  HandCoins,
  Heart,
  Link2,
  Lock,
  MapPin,
  MessageCircle,
  MessageSquare,
  MessageSquareText,
  Navigation,
  Phone,
  Play,
  Send,
  Share2,
  ShieldCheck,
  Sparkles,
  Star,
  Store,
  X,
} from "lucide-react";
import { AdBanner } from "@/components/AdBanner";
import { CategoryIcon } from "@/components/CategoryIcon";
import { ListingCard } from "@/components/ListingCard";
import { Navbar } from "@/components/Navbar";
import type { ActiveAd } from "@/lib/ads";
import type { SessionUser } from "@/lib/auth";
import { getCategoryAttributes } from "@/lib/attributes";
import {
  PACKAGES,
  REPORT_REASONS,
  cityToSlug,
  formatRs,
  getCategory,
  timeAgo,
  toWhatsAppNumber,
} from "@/lib/constants";
import type { PublicListing, SellerProfile } from "@/lib/listings";
import type { ListingReview } from "@/app/api/listings/[id]/reviews/route";

interface ListingDetailClientProps {
  listing: PublicListing;
  related: PublicListing[];
  sellerListings: PublicListing[];
  sellerProfile: SellerProfile | null;
  initialReviews: ListingReview[];
  user: SessionUser | null;
  ad?: ActiveAd | null;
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
  sellerListings,
  sellerProfile,
  initialReviews,
  user,
  ad = null,
}: ListingDetailClientProps) {
  const router = useRouter();
  const cat = getCategory(listing.category);
  const isOwner = user?.id === listing.sellerId;

  const [mediaMode, setMediaMode] = useState<"photos" | "video">("photos");
  const [activeImage, setActiveImage] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [specsOpen, setSpecsOpen] = useState(false);

  const [isSaved, setIsSaved] = useState(listing.isSaved);
  const [revealedPhone, setRevealedPhone] = useState<string | null>(listing.phone);
  const [hasContacted, setHasContacted] = useState(listing.isRevealed);
  const [buyerNote, setBuyerNote] = useState("");
  const [revealing, setRevealing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Share menu
  const [shareOpen, setShareOpen] = useState(false);
  const [shareUrl, setShareUrl] = useState("");

  // Inquiry / Offer modal
  const [inquiryMode, setInquiryMode] = useState<"inquiry" | "offer" | null>(null);
  const [inquiryMessage, setInquiryMessage] = useState("");
  const [inquiryAmount, setInquiryAmount] = useState("");
  const [inquirySubmitting, setInquirySubmitting] = useState(false);
  const [inquiryError, setInquiryError] = useState<string | null>(null);

  // Report modal
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState(REPORT_REASONS[0]);
  const [reportDetails, setReportDetails] = useState("");
  const [reportSubmitting, setReportSubmitting] = useState(false);
  const [reportError, setReportError] = useState<string | null>(null);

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
  const [replyDraft, setReplyDraft] = useState<Record<string, string>>({});
  const [replySubmittingId, setReplySubmittingId] = useState<string | null>(null);

  const touchStartX = useRef<number | null>(null);

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3200);
  }

  // Keyboard controls for gallery lightbox
  useEffect(() => {
    if (!lightboxOpen) return;
    function onKeyDown(event: KeyboardEvent) {
      const total = listing.images.length;
      if (event.key === "Escape") {
        setLightboxOpen(false);
      } else if (event.key === "ArrowLeft" && total > 1) {
        setActiveImage((prev) => (prev - 1 + total) % total);
      } else if (event.key === "ArrowRight" && total > 1) {
        setActiveImage((prev) => (prev + 1) % total);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [lightboxOpen, listing.images.length]);

  const specRows = useMemo(() => {
    const defs = getCategoryAttributes(listing.category);
    const known = new Set(defs.map((d) => d.key));
    const rows: Array<{ key: string; label: string; value: string }> = defs
      .map((d) => ({ key: d.key, label: d.label, value: listing.attributes?.[d.key] ?? "" }))
      .filter((row) => row.value.length > 0);
    for (const [key, value] of Object.entries(listing.attributes ?? {})) {
      if (!known.has(key) && value) {
        rows.push({
          key,
          label: key.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
          value,
        });
      }
    }
    return rows;
  }, [listing.attributes, listing.category]);

  const ratingBreakdown = useMemo(() => {
    const total = reviews.length || 1;
    return [5, 4, 3, 2, 1].map((stars) => {
      const count = reviews.filter((r) => r.rating === stars).length;
      return { stars, count, percent: Math.round((count / total) * 100) };
    });
  }, [reviews]);

  const sellerDisplayName =
    sellerProfile?.businessName || listing.sellerBusinessName || listing.sellerName;
  const memberYear = sellerProfile ? new Date(sellerProfile.memberSince).getFullYear() : null;
  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    [listing.area, listing.city, "Pakistan"].filter(Boolean).join(", ")
  )}`;

  function requireLoginForAction() {
    if (user) return true;
    router.push(`/login?next=${encodeURIComponent(`/listings/${listing.id}`)}`);
    return false;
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
      setHasContacted(true);
      showToast("Seller contact unlocked! You can call or WhatsApp now.");
    } catch {
      setErrorMsg("Network error. Please try again.");
    } finally {
      setRevealing(false);
    }
  }

  function logClick(actionType: "call_click" | "whatsapp_click") {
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
      if (!data.pending) {
        setReviews((prev) => [data.review, ...prev]);
      }
      setAvgRating(data.rating);
      setReviewsCount(data.reviewsCount);
      setReviewComment("");
      setReviewRating(5);
      showToast(data.message || "Thank you! Your review has been posted.");
    } catch {
      setReviewError("Network error. Please try again.");
    } finally {
      setSubmittingReview(false);
    }
  }

  async function handleSellerReply(e: React.FormEvent, reviewId: string) {
    e.preventDefault();
    const reply = (replyDraft[reviewId] ?? "").trim();
    if (!reply) return;
    setReplySubmittingId(reviewId);
    try {
      const res = await fetch(`/api/reviews/${reviewId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reply }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Could not post reply.");
        return;
      }
      setReviews((prev) =>
        prev.map((item) =>
          item.id === reviewId
            ? {
                ...item,
                sellerReply: data.sellerReply ?? reply,
                sellerRepliedAt: data.sellerRepliedAt ?? new Date().toISOString(),
              }
            : item
        )
      );
      setReplyDraft((prev) => ({ ...prev, [reviewId]: "" }));
      showToast("Reply posted.");
    } catch {
      showToast("Network error while posting reply.");
    } finally {
      setReplySubmittingId(null);
    }
  }

  async function handleCopyLink() {
    const url = shareUrl || window.location.href;
    try {
      await navigator.clipboard.writeText(url);
      showToast("Listing link copied to clipboard");
    } catch {
      showToast(url);
    }
    setShareOpen(false);
  }

  async function handleNativeShare() {
    const url = shareUrl || window.location.href;
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({ title: listing.title, url });
        setShareOpen(false);
        return;
      } catch {
        // user cancelled share
      }
    }
    await handleCopyLink();
  }

  function openInquiry(mode: "inquiry" | "offer") {
    if (!requireLoginForAction()) return;
    if (isOwner) return;
    setInquiryMode(mode);
    setInquiryMessage("");
    setInquiryAmount("");
    setInquiryError(null);
  }

  async function handleSubmitInquiry(e: React.FormEvent) {
    e.preventDefault();
    if (!inquiryMode) return;
    setInquirySubmitting(true);
    setInquiryError(null);
    try {
      const res = await fetch(`/api/listings/${listing.id}/inquiry`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: inquiryMode,
          amount: inquiryMode === "offer" ? Number(inquiryAmount) : undefined,
          message: inquiryMessage,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (res.status === 401) {
          router.push(`/login?next=${encodeURIComponent(`/listings/${listing.id}`)}`);
          return;
        }
        setInquiryError(data.error || "Could not send your message.");
        return;
      }
      setInquiryMode(null);
      setHasContacted(true);
      showToast(data.message || "Sent to the seller!");
    } catch {
      setInquiryError("Network error. Please try again.");
    } finally {
      setInquirySubmitting(false);
    }
  }

  function openReport() {
    if (!requireLoginForAction()) return;
    setReportReason(REPORT_REASONS[0]);
    setReportDetails("");
    setReportError(null);
    setReportOpen(true);
  }

  async function handleSubmitReport(e: React.FormEvent) {
    e.preventDefault();
    setReportSubmitting(true);
    setReportError(null);
    try {
      const res = await fetch(`/api/listings/${listing.id}/report`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: reportReason, details: reportDetails }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (res.status === 401) {
          router.push(`/login?next=${encodeURIComponent(`/listings/${listing.id}`)}`);
          return;
        }
        setReportError(data.error || "Could not submit report.");
        return;
      }
      setReportOpen(false);
      showToast(data.message || "Report submitted.");
    } catch {
      setReportError("Network error. Please try again.");
    } finally {
      setReportSubmitting(false);
    }
  }

  function goToImage(direction: 1 | -1) {
    const total = listing.images.length;
    if (total < 2) return;
    setMediaMode("photos");
    setActiveImage((prev) => (prev + direction + total) % total);
  }

  function handleTouchStart(e: React.TouchEvent) {
    if (listing.images.length > 1) {
      touchStartX.current = e.touches[0].clientX;
    }
  }

  function handleTouchEnd(e: React.TouchEvent) {
    if (touchStartX.current == null || listing.images.length < 2) return;
    const delta = e.changedTouches[0].clientX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(delta) < 40) return;
    goToImage(delta < 0 ? 1 : -1);
  }

  const waDigits = revealedPhone ? toWhatsAppNumber(revealedPhone) : "";
  const waHref = revealedPhone
    ? `https://wa.me/${waDigits}?text=${encodeURIComponent(
        `Hi, I saw "${listing.title}" on FindKero and would like more details.`
      )}`
    : "#";
  const ytEmbed = listing.videoUrl ? getYouTubeEmbedUrl(listing.videoUrl) : null;
  const visibleSpecs = specsOpen ? specRows : specRows.slice(0, 4);

  return (
    <div className="min-h-screen flex flex-col bg-[#f7f8fb]">
      <Navbar user={user} />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 pt-8 pb-28 lg:py-8 w-full flex-1">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/"
              className="inline-flex items-center gap-2 text-sm font-semibold text-[#3b4863] hover:text-[#0f1d36]"
            >
              <ArrowLeft className="w-4 h-4" />
              Marketplace
            </Link>
            <span className="text-[#c5cad6]">/</span>
            <Link
              href={`/search?category=${listing.category}`}
              className="text-xs font-semibold text-[#6c7791] hover:text-[#0f8a5f] transition"
            >
              {cat.shortName}
            </Link>
            {listing.subcategoryName && (
              <>
                <span className="text-[#c5cad6]">/</span>
                <span className="text-xs font-semibold text-[#6c7791]">
                  {listing.subcategoryName}
                </span>
              </>
            )}
            <span className="text-[#c5cad6]">/</span>
            <Link
              href={`/${cityToSlug(listing.city)}/${listing.category}`}
              className="text-xs font-semibold text-[#6c7791] hover:text-[#0f8a5f] transition"
            >
              {listing.city}
            </Link>
          </div>

          <div className="flex items-center gap-2 relative">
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

            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setShareUrl(window.location.href);
                  setShareOpen((prev) => !prev);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#e6e8ee] bg-white text-sm font-semibold text-[#3b4863] hover:border-[#c5cad6] cursor-pointer"
              >
                <Share2 className="w-4 h-4" />
                Share
              </button>
              {shareOpen && (
                <>
                  <div className="fixed inset-0 z-20" onClick={() => setShareOpen(false)} />
                  <div className="absolute right-0 mt-2 w-48 bg-white border border-[#e6e8ee] rounded-2xl shadow-xl p-1.5 z-30">
                    <a
                      href={`https://wa.me/?text=${encodeURIComponent(
                        `${listing.title} - ${shareUrl}`
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => setShareOpen(false)}
                      className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-semibold text-[#0f1d36] hover:bg-[#f7f8fb]"
                    >
                      <MessageCircle className="w-4 h-4 text-[#0f8a5f]" />
                      WhatsApp
                    </a>
                    <a
                      href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(
                        shareUrl
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => setShareOpen(false)}
                      className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-semibold text-[#0f1d36] hover:bg-[#f7f8fb]"
                    >
                      <Send className="w-4 h-4 text-[#1d4ed8]" />
                      Facebook
                    </a>
                    <button
                      type="button"
                      onClick={handleCopyLink}
                      className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-semibold text-[#0f1d36] hover:bg-[#f7f8fb] cursor-pointer"
                    >
                      <Link2 className="w-4 h-4 text-[#6c7791]" />
                      Copy link
                    </button>
                    <button
                      type="button"
                      onClick={handleNativeShare}
                      className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-semibold text-[#0f1d36] hover:bg-[#f7f8fb] cursor-pointer"
                    >
                      <Share2 className="w-4 h-4 text-[#6c7791]" />
                      More options
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>

        {ad && (
          <div className="mb-6">
            <AdBanner ad={ad} />
          </div>
        )}

        <div className="grid lg:grid-cols-[1.35fr_0.9fr] gap-8 items-start">
          {/* LEFT: Gallery + Video + Details + Reviews */}
          <div className="space-y-6">
            <div
              className="bg-white border border-[#e6e8ee] rounded-3xl overflow-hidden"
              onTouchStart={handleTouchStart}
              onTouchEnd={handleTouchEnd}
            >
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
                      className="w-full h-full object-cover cursor-zoom-in select-none"
                    />

                    {listing.images.length > 1 && (
                      <>
                        <button
                          type="button"
                          onClick={() => goToImage(-1)}
                          aria-label="Previous image"
                          className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-[#0b1a33]/70 hover:bg-[#0b1a33] text-white grid place-items-center cursor-pointer transition"
                        >
                          <ChevronLeft className="w-5 h-5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => goToImage(1)}
                          aria-label="Next image"
                          className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-[#0b1a33]/70 hover:bg-[#0b1a33] text-white grid place-items-center cursor-pointer transition"
                        >
                          <ChevronRight className="w-5 h-5" />
                        </button>
                      </>
                    )}

                    <span className="absolute bottom-3 left-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#0b1a33]/75 text-white text-xs font-bold backdrop-blur-xs">
                      {activeImage + 1} / {listing.images.length}
                    </span>

                    <button
                      type="button"
                      onClick={() => setLightboxOpen(true)}
                      aria-label="Open gallery view"
                      className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#0b1a33]/80 hover:bg-[#0b1a33] text-white text-xs font-bold cursor-pointer"
                    >
                      <Expand className="w-3.5 h-3.5" />
                      Fullscreen Gallery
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
                  {listing.isSpotlight && listing.packageTier !== "premium" && (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold bg-[#ffb627] text-[#0b1a33] shadow">
                      <Sparkles className="w-3.5 h-3.5" />
                      SPOTLIGHT
                    </span>
                  )}
                  {listing.isBoosted && (
                    <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold bg-white/95 text-[#0f1d36] shadow">
                      Boosted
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
                  {listing.subcategoryName ? ` · ${listing.subcategoryName}` : ""}
                </span>
                <span className="text-[#c5cad6]">•</span>
                <span className="text-xs font-semibold text-[#6c7791] capitalize">
                  Condition: {listing.itemCondition}
                </span>
                <span className="text-[#c5cad6]">•</span>
                <span className="text-xs text-[#6c7791]">Posted {timeAgo(listing.createdAt)}</span>
                <span className="text-[#c5cad6]">•</span>
                <span className="inline-flex items-center gap-1 text-xs text-[#6c7791]">
                  <Eye className="w-3.5 h-3.5" />
                  {listing.viewsCount} {listing.viewsCount === 1 ? "view" : "views"}
                </span>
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

              {specRows.length > 0 && (
                <div className="mt-6 pt-6 border-t border-[#e6e8ee]">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                    <h2 className="font-bold text-base text-[#0f1d36]">Specifications</h2>
                    <span className="text-xs text-[#6c7791]">
                      Structured details provided by the seller
                    </span>
                  </div>
                  <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {visibleSpecs.map((row) => (
                      <div
                        key={row.key}
                        className="rounded-2xl bg-[#f7f8fb] border border-[#e6e8ee] px-4 py-3"
                      >
                        <span className="block text-[10px] font-bold uppercase tracking-wider text-[#6c7791]">
                          {row.label}
                        </span>
                        <span className="block text-sm font-bold text-[#0f1d36] mt-1 break-words">
                          {row.value}
                        </span>
                      </div>
                    ))}
                  </div>
                  {specRows.length > 4 && (
                    <button
                      type="button"
                      onClick={() => setSpecsOpen((prev) => !prev)}
                      className="mt-3 inline-flex items-center gap-1.5 text-xs font-bold text-[#0f8a5f] hover:text-[#0a6b49] cursor-pointer"
                    >
                      {specsOpen ? (
                        <>
                          Show fewer specifications <ChevronUp className="w-4 h-4" />
                        </>
                      ) : (
                        <>
                          View all {specRows.length} specifications <ChevronDown className="w-4 h-4" />
                        </>
                      )}
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* REVIEWS & COMMENTS */}
            <div id="reviews" className="bg-white border border-[#e6e8ee] rounded-3xl p-6 sm:p-8 scroll-mt-24">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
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

              {reviews.length > 0 && (
                <div className="grid sm:grid-cols-[190px_1fr] gap-5 p-4 sm:p-5 rounded-2xl bg-[#f7f8fb] border border-[#e6e8ee] mb-5">
                  <div className="flex flex-col items-center justify-center text-center">
                    <span className="font-display text-4xl font-extrabold text-[#0f1d36]">
                      {avgRating.toFixed(1)}
                    </span>
                    <div className="flex items-center gap-0.5 mt-1">
                      {[1, 2, 3, 4, 5].map((s) => (
                        <Star
                          key={s}
                          className={`w-4 h-4 ${
                            s <= Math.round(avgRating)
                              ? "fill-[#f5a300] text-[#f5a300]"
                              : "text-[#d9dde6]"
                          }`}
                        />
                      ))}
                    </div>
                    <span className="text-[11px] text-[#6c7791] mt-1">
                      From {reviews.length} recent {reviews.length === 1 ? "review" : "reviews"}
                    </span>
                  </div>
                  <div className="space-y-1.5 self-center">
                    {ratingBreakdown.map(({ stars, count, percent }) => (
                      <div key={stars} className="flex items-center gap-2 text-xs">
                        <span className="w-8 inline-flex items-center gap-0.5 font-bold text-[#3b4863]">
                          {stars}
                          <Star className="w-3 h-3 fill-[#f5a300] text-[#f5a300]" />
                        </span>
                        <div className="flex-1 h-2 rounded-full bg-[#e6e8ee] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[#ffb627]"
                            style={{ width: `${percent}%` }}
                          />
                        </div>
                        <span className="w-6 text-right text-[#6c7791] font-semibold">{count}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Add Review Form */}
              <form
                onSubmit={handlePostReview}
                className="p-4 sm:p-5 rounded-2xl bg-[#f7f8fb] border border-[#e6e8ee] mb-6 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-bold text-[#0f1d36]">
                    {user && !isOwner && hasContacted
                      ? `Post a review as ${user.name}`
                      : "Verified buyer reviews"}
                  </span>
                  {user && !isOwner && hasContacted && (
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
                  )}
                </div>

                {!user ? (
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
                ) : isOwner ? (
                  <p className="text-xs text-[#6c7791] pt-1">
                    Seller accounts cannot review their own listings.
                  </p>
                ) : !hasContacted ? (
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <p className="max-w-md text-xs text-[#6c7791]">
                      Only buyers who have contacted this seller can leave a review. Reveal the
                      seller&apos;s number or send an inquiry first to unlock reviews.
                    </p>
                    <button
                      type="button"
                      onClick={() => openInquiry("inquiry")}
                      className="px-4 py-2 rounded-xl bg-[#0b1a33] text-white text-xs font-bold cursor-pointer"
                    >
                      Send Inquiry
                    </button>
                  </div>
                ) : (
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
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-[11px] text-[#6c7791]">
                        Reviews appear publicly after moderation.
                      </p>
                      <button
                        type="submit"
                        disabled={submittingReview}
                        className="px-5 py-2.5 rounded-xl bg-[#0f8a5f] hover:bg-[#0a6b49] disabled:opacity-60 text-white font-bold text-xs sm:text-sm cursor-pointer"
                      >
                        {submittingReview ? "Posting…" : "Post Review"}
                      </button>
                    </div>
                  </>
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
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="w-7 h-7 rounded-full bg-[#e8f6ef] text-[#0a6b49] font-bold text-xs grid place-items-center">
                            {rev.reviewerName.slice(0, 1).toUpperCase()}
                          </span>
                          <b className="text-sm text-[#0f1d36]">{rev.reviewerName}</b>
                          {rev.verifiedBuyer && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#e8f6ef] text-[#0a6b49] text-[10px] font-extrabold">
                              <CheckCircle2 className="w-3 h-3" />
                              Verified Buyer
                            </span>
                          )}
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
                      {rev.sellerReply && (
                        <div className="ml-9 mt-2.5 rounded-xl bg-[#f7f8fb] border border-[#e6e8ee] px-3.5 py-2.5">
                          <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#0f8a5f] mb-0.5">
                            Seller response
                          </p>
                          <p className="text-sm text-[#3b4863] leading-relaxed">{rev.sellerReply}</p>
                        </div>
                      )}
                      {isOwner && !rev.sellerReply && (
                        <form
                          onSubmit={(e) => handleSellerReply(e, rev.id)}
                          className="ml-9 mt-2.5 flex flex-col sm:flex-row gap-2"
                        >
                          <input
                            value={replyDraft[rev.id] ?? ""}
                            onChange={(e) =>
                              setReplyDraft((prev) => ({ ...prev, [rev.id]: e.target.value }))
                            }
                            maxLength={1000}
                            placeholder="Write a public reply as the seller…"
                            className="flex-1 bg-white border border-[#e6e8ee] rounded-xl px-3.5 py-2 text-sm outline-none focus:border-[#0f8a5f]"
                          />
                          <button
                            type="submit"
                            disabled={
                              replySubmittingId === rev.id || !(replyDraft[rev.id] ?? "").trim()
                            }
                            className="px-4 py-2 rounded-xl bg-[#0b1a33] text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
                          >
                            {replySubmittingId === rev.id ? "Posting…" : "Reply"}
                          </button>
                        </form>
                      )}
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

              {/* Enhanced Seller Profile Card */}
              <div className="mt-5 p-4 rounded-2xl bg-[#f7f8fb] border border-[#e6e8ee]">
                <div className="flex items-center gap-3.5">
                  <div className="w-12 h-12 rounded-xl bg-[#0b1a33] text-[#3fd69a] grid place-items-center shrink-0">
                    <Store className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <b className="text-sm font-bold text-[#0f1d36] truncate">
                        {sellerDisplayName}
                      </b>
                      {(sellerProfile?.verified ?? listing.verified) && (
                        <ShieldCheck className="w-4 h-4 text-[#0f8a5f] shrink-0" />
                      )}
                    </div>
                    <p className="text-xs text-[#6c7791]">
                      {PACKAGES[listing.packageTier]?.name || listing.packageTier} plan ·{" "}
                      {sellerProfile?.city || listing.city}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 mt-4 text-center">
                  <div className="rounded-xl bg-white border border-[#e6e8ee] px-2 py-2.5">
                    <span className="block text-[9px] font-bold uppercase tracking-wider text-[#6c7791]">
                      Rating
                    </span>
                    <span className="mt-0.5 inline-flex items-center gap-1 text-sm font-extrabold text-[#0f1d36]">
                      {sellerProfile && sellerProfile.avgRating > 0 ? (
                        <>
                          <Star className="w-3.5 h-3.5 fill-[#f5a300] text-[#f5a300]" />
                          {sellerProfile.avgRating.toFixed(1)}
                        </>
                      ) : (
                        "New"
                      )}
                    </span>
                  </div>
                  <div className="rounded-xl bg-white border border-[#e6e8ee] px-2 py-2.5">
                    <span className="block text-[9px] font-bold uppercase tracking-wider text-[#6c7791]">
                      Listings
                    </span>
                    <span className="block mt-0.5 text-sm font-extrabold text-[#0f1d36]">
                      {sellerProfile?.activeListings ?? 1}
                    </span>
                  </div>
                  <div className="rounded-xl bg-white border border-[#e6e8ee] px-2 py-2.5">
                    <span className="block text-[9px] font-bold uppercase tracking-wider text-[#6c7791]">
                      Member
                    </span>
                    <span className="block mt-0.5 text-sm font-extrabold text-[#0f1d36]">
                      {memberYear ?? "-"}
                    </span>
                  </div>
                </div>

                {sellerProfile?.storeSlug && (
                  <Link
                    href={`/store/${sellerProfile.storeSlug}`}
                    className="mt-3 w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-[#0b1a33] hover:bg-[#13264a] text-white text-xs font-bold transition"
                  >
                    <Store className="w-3.5 h-3.5 text-[#3fd69a]" />
                    Visit Store
                  </Link>
                )}
                {sellerListings.length > 0 && (
                  <a
                    href="#seller-listings"
                    className="mt-2 w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-white border border-[#e6e8ee] hover:border-[#0f8a5f] text-xs font-bold text-[#0f1d36] transition"
                  >
                    <Store className="w-3.5 h-3.5" />
                    View All Seller Listings
                  </a>
                )}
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

                {!isOwner && (
                  <div className="grid grid-cols-2 gap-2.5 mt-3">
                    <button
                      type="button"
                      onClick={() => openInquiry("inquiry")}
                      className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl border border-[#e6e8ee] bg-white hover:border-[#0f8a5f] text-[#0f1d36] font-bold text-xs transition cursor-pointer"
                    >
                      <MessageSquareText className="w-4 h-4 text-[#0f8a5f]" />
                      Send Inquiry
                    </button>
                    <button
                      type="button"
                      onClick={() => openInquiry("offer")}
                      className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl border border-[#e6e8ee] bg-white hover:border-[#0f8a5f] text-[#0f1d36] font-bold text-xs transition cursor-pointer"
                    >
                      <HandCoins className="w-4 h-4 text-[#ffb627]" />
                      Make an Offer
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div className="bg-white border border-[#e6e8ee] rounded-2xl p-5 text-xs text-[#6c7791] space-y-2.5">
              <p className="font-bold text-[#0f1d36] text-sm flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-[#0f8a5f]" />
                Location
              </p>
              <p className="text-sm font-semibold text-[#3b4863]">
                {listing.area ? `${listing.area}, ` : ""}
                {listing.city}, Pakistan
              </p>
              <p>
                Approximate area is shown for privacy. Exact address is shared by the seller once
                you connect.
              </p>
              <a
                href={mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 w-full py-2.5 rounded-xl bg-[#f7f8fb] border border-[#e6e8ee] hover:border-[#0f8a5f] text-[#0f1d36] font-bold text-xs transition"
              >
                <Navigation className="w-3.5 h-3.5 text-[#0f8a5f]" />
                Get Directions
              </a>
            </div>

            <div className="bg-white border border-[#e6e8ee] rounded-2xl p-5 text-xs text-[#6c7791] space-y-2">
              <p className="font-bold text-[#0f1d36] text-sm">Safety tips for buyers</p>
              <p>• Meet the seller in a public place and inspect the product before paying.</p>
              <p>• Never transfer advance payments without verifying ownership documents.</p>
              <div className="pt-2 mt-1 border-t border-[#e6e8ee]">
                <button
                  type="button"
                  onClick={openReport}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[#b54708] hover:text-[#d92d20] cursor-pointer"
                >
                  <Flag className="w-3.5 h-3.5" />
                  Report this listing
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* MORE FROM THIS SELLER */}
        {sellerListings.length > 0 && (
          <section id="seller-listings" className="mt-14 scroll-mt-24">
            <div className="flex flex-wrap items-end justify-between gap-3 mb-5">
              <div>
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#0f8a5f]">
                  More from this seller
                </span>
                <h2 className="font-display text-2xl font-extrabold text-[#0f1d36]">
                  {sellerDisplayName}
                </h2>
              </div>
              {sellerProfile && (
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6c7791]">
                  <ShieldCheck className="w-4 h-4 text-[#0f8a5f]" />
                  {sellerProfile.activeListings} active{" "}
                  {sellerProfile.activeListings === 1 ? "listing" : "listings"}
                </span>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {sellerListings.map((item) => (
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

        {/* Related Listings */}
        {related.length > 0 && (
          <section className="mt-14">
            <div className="flex flex-wrap items-end justify-between gap-2 mb-5">
              <div>
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#0f8a5f]">
                  Recommended
                </span>
                <h2 className="font-display text-2xl font-extrabold text-[#0f1d36]">
                  Similar listings near you
                </h2>
              </div>
              <Link
                href={`/${cityToSlug(listing.city)}/${listing.category}`}
                className="text-xs font-bold text-[#0f8a5f] hover:underline"
              >
                View all {cat.name} in {listing.city} →
              </Link>
            </div>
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

      {/* MOBILE STICKY CONTACT BAR */}
      <div className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur border-t border-[#e6e8ee] px-3 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <div className="flex items-center gap-2.5 max-w-3xl mx-auto">
          <div className="min-w-0 flex-1">
            <span className="block text-[10px] font-bold uppercase tracking-wider text-[#6c7791]">
              Price
            </span>
            <span className="block font-display text-base font-extrabold text-[#0f1d36] truncate">
              {listing.price != null ? formatRs(listing.price) : "Contact for price"}
              {listing.unit && listing.price != null && (
                <span className="text-[11px] font-sans font-medium text-[#6c7791] ml-1">
                  {listing.unit}
                </span>
              )}
            </span>
          </div>
          {revealedPhone ? (
            <>
              <a
                href={`tel:+${waDigits}`}
                onClick={() => logClick("call_click")}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-3 rounded-xl bg-[#0f8a5f] text-white font-bold text-sm shrink-0"
              >
                <Phone className="w-4 h-4" />
                Call
              </a>
              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => logClick("whatsapp_click")}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-3 rounded-xl bg-[#0b1a33] text-white font-bold text-sm shrink-0"
              >
                <MessageCircle className="w-4 h-4 text-[#3fd69a]" />
                WhatsApp
              </a>
            </>
          ) : (
            <button
              type="button"
              disabled={revealing}
              onClick={handleReveal}
              className="inline-flex items-center justify-center gap-1.5 px-5 py-3 rounded-xl bg-[#0f8a5f] hover:bg-[#0a6b49] text-white font-bold text-sm disabled:opacity-60 shrink-0 cursor-pointer"
            >
              <Lock className="w-4 h-4" />
              {revealing ? "Unlocking…" : "Contact Seller"}
            </button>
          )}
        </div>
      </div>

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

          <span className="absolute top-5 left-5 px-3 py-1.5 rounded-full bg-white/15 text-white text-xs font-bold">
            {activeImage + 1} / {listing.images.length}
          </span>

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
                  onClick={() => goToImage(-1)}
                  aria-label="Previous image"
                  className="absolute left-2 w-11 h-11 rounded-full bg-white/15 hover:bg-white/30 text-white grid place-items-center cursor-pointer"
                >
                  <ChevronLeft className="w-6 h-6" />
                </button>
                <button
                  type="button"
                  onClick={() => goToImage(1)}
                  aria-label="Next image"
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

      {/* INQUIRY / OFFER MODAL */}
      {inquiryMode && (
        <div
          className="fixed inset-0 z-50 bg-[#0b1a33]/65 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => !inquirySubmitting && setInquiryMode(null)}
        >
          <form
            onSubmit={handleSubmitInquiry}
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl w-full max-w-md p-6 sm:p-7 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-xl font-extrabold text-[#0f1d36]">
                  {inquiryMode === "offer" ? "Make an Offer" : "Send Inquiry"}
                </h2>
                <p className="text-xs text-[#6c7791] mt-0.5 line-clamp-2">{listing.title}</p>
              </div>
              <button
                type="button"
                onClick={() => setInquiryMode(null)}
                className="p-2 rounded-xl hover:bg-[#f7f8fb] cursor-pointer"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-4 space-y-3">
              {inquiryMode === "offer" && (
                <div>
                  <label className="block text-xs font-bold text-[#3b4863] mb-1">
                    Your Offer in Rs *
                  </label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={inquiryAmount}
                    onChange={(e) => setInquiryAmount(e.target.value)}
                    placeholder={listing.price != null ? `Listed at ${listing.price}` : "e.g. 45000"}
                    className="w-full border border-[#e6e8ee] rounded-xl px-3.5 py-2.5 text-sm outline-none focus:border-[#0f8a5f]"
                  />
                  {listing.price != null && (
                    <p className="text-[11px] text-[#6c7791] mt-1">
                      Listed price:{" "}
                      <b className="text-[#0f1d36]">{formatRs(listing.price)}</b>
                    </p>
                  )}
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-[#3b4863] mb-1">
                  {inquiryMode === "offer" ? "Message (optional)" : "Your Question *"}
                </label>
                <textarea
                  required={inquiryMode === "inquiry"}
                  rows={3}
                  maxLength={500}
                  value={inquiryMessage}
                  onChange={(e) => setInquiryMessage(e.target.value)}
                  placeholder={
                    inquiryMode === "offer"
                      ? "e.g. Can we meet today? Is the price negotiable?"
                      : "e.g. Is this still available? Is delivery possible in Karachi?"
                  }
                  className="w-full border border-[#e6e8ee] rounded-xl px-3.5 py-2.5 text-sm outline-none focus:border-[#0f8a5f] resize-none"
                />
              </div>

              {inquiryError && (
                <p className="text-xs font-semibold text-[#d92d20]">{inquiryError}</p>
              )}

              <div className="flex justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setInquiryMode(null)}
                  className="px-4 py-2.5 rounded-xl border border-[#e6e8ee] text-sm font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={inquirySubmitting}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0f8a5f] hover:bg-[#0a6b49] disabled:opacity-60 text-white text-sm font-bold cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  {inquirySubmitting
                    ? "Sending…"
                    : inquiryMode === "offer"
                      ? "Send Offer"
                      : "Send Inquiry"}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* REPORT MODAL */}
      {reportOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#0b1a33]/65 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => !reportSubmitting && setReportOpen(false)}
        >
          <form
            onSubmit={handleSubmitReport}
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl w-full max-w-md p-6 sm:p-7 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-xl font-extrabold text-[#0f1d36]">
                  Report Listing
                </h2>
                <p className="text-xs text-[#6c7791] mt-0.5 line-clamp-2">{listing.title}</p>
              </div>
              <button
                type="button"
                onClick={() => setReportOpen(false)}
                className="p-2 rounded-xl hover:bg-[#f7f8fb] cursor-pointer"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-4 space-y-3">
              <div>
                <label className="block text-xs font-bold text-[#3b4863] mb-1">Reason *</label>
                <select
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value)}
                  className="w-full border border-[#e6e8ee] rounded-xl px-3.5 py-2.5 text-sm bg-white outline-none focus:border-[#0f8a5f]"
                >
                  {REPORT_REASONS.map((reason) => (
                    <option key={reason} value={reason}>
                      {reason}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#3b4863] mb-1">
                  Details (optional)
                </label>
                <textarea
                  rows={3}
                  maxLength={500}
                  value={reportDetails}
                  onChange={(e) => setReportDetails(e.target.value)}
                  placeholder="Tell us what looks wrong with this listing…"
                  className="w-full border border-[#e6e8ee] rounded-xl px-3.5 py-2.5 text-sm outline-none focus:border-[#0f8a5f] resize-none"
                />
              </div>

              {reportError && <p className="text-xs font-semibold text-[#d92d20]">{reportError}</p>}

              <div className="flex justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setReportOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-[#e6e8ee] text-sm font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={reportSubmitting}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0b1a33] hover:bg-[#13264a] disabled:opacity-60 text-white text-sm font-bold cursor-pointer"
                >
                  <Flag className="w-3.5 h-3.5" />
                  {reportSubmitting ? "Submitting…" : "Submit Report"}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {toast && (
        <div className="fixed bottom-24 lg:bottom-6 left-1/2 -translate-x-1/2 z-50 bg-[#0b1a33] text-white px-5 py-3 rounded-xl shadow-xl font-semibold text-sm text-center max-w-[90vw]">
          {toast}
        </div>
      )}
    </div>
  );
}
