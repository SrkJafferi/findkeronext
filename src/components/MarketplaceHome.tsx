"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Crown,
  Heart,
  Lock,
  Mail,
  MapPin,
  PhoneCall,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Star,
  X,
} from "lucide-react";
import { CategoryIcon } from "@/components/CategoryIcon";
import { AdBanner } from "@/components/AdBanner";
import { FindKeroLogo } from "@/components/FindKeroLogo";
import { ListingCard } from "@/components/ListingCard";
import { Navbar } from "@/components/Navbar";
import { ModernSelect } from "@/components/ModernSelect";
import type { ActiveAd } from "@/lib/ads";
import type { SessionUser } from "@/lib/auth";
import {
  CATEGORIES,
  CITIES,
  PACKAGES,
  formatRs,
  getCategory,
  type PackageTier,
} from "@/lib/constants";
import type { PublicListing } from "@/lib/listings";

export interface HomeCategory {
  id: string;
  name: string;
  shortName: string;
  description: string;
  gradient: [string, string];
}

export interface HomeCity {
  name: string;
  gradient: [string, string];
  image: string | null;
}

interface MarketplaceHomeProps {
  initialListings: PublicListing[];
  stats: {
    totalListings: number;
    verifiedCount: number;
    citiesCount: number;
    leadsCount: number;
  };
  user: SessionUser | null;
  footerAd?: ActiveAd | null;
  homeCategories?: HomeCategory[];
  homeCities?: HomeCity[];
}

function findHomeCategory(list: HomeCategory[], id: string): HomeCategory {
  return (
    list.find((item) => item.id === id) ?? {
      id,
      name: getCategory(id).name,
      shortName: getCategory(id).shortName,
      description: getCategory(id).description,
      gradient: getCategory(id).gradient,
    }
  );
}

const TIER_RANK: Record<PackageTier, number> = {
  premium: 3,
  featured: 2,
  basic: 1,
};

const HOW_STEPS = [
  {
    icon: Search,
    title: "Search & Compare",
    subtitle: "Browse listings by city, category, price and verified badge.",
    tile: "bg-[#ede9fe] text-[#6d28d9]",
    glow: "bg-[#c4b5fd]",
    bar: "bg-gradient-to-r from-[#8b5cf6] to-[#c4b5fd]",
    stepText: "text-[#6d28d9]",
  },
  {
    icon: Lock,
    title: "Sign In & Reveal Number",
    subtitle: "Seller numbers stay protected from spam bots until buyers sign in.",
    tile: "bg-[#dcfce7] text-[#15803d]",
    glow: "bg-[#86efac]",
    bar: "bg-gradient-to-r from-[#22c55e] to-[#86efac]",
    stepText: "text-[#15803d]",
  },
  {
    icon: PhoneCall,
    title: "Connect Directly",
    subtitle: "Call or WhatsApp the seller instantly with zero commission.",
    tile: "bg-[#dbeafe] text-[#1d4ed8]",
    glow: "bg-[#93c5fd]",
    bar: "bg-gradient-to-r from-[#3b82f6] to-[#93c5fd]",
    stepText: "text-[#1d4ed8]",
  },
  {
    icon: Sparkles,
    title: "Post Your Ad in Seconds",
    subtitle: "Simple and always free. Reach ready buyers across Pakistan.",
    tile: "bg-[#fef3c7] text-[#b45309]",
    glow: "bg-[#fcd34d]",
    bar: "bg-gradient-to-r from-[#f59e0b] to-[#fcd34d]",
    stepText: "text-[#b45309]",
  },
];

export function MarketplaceHome({
  initialListings,
  stats,
  user,
  footerAd,
  homeCategories,
  homeCities,
}: MarketplaceHomeProps) {
  const router = useRouter();
  const categoryList: HomeCategory[] = useMemo(
    () => (homeCategories && homeCategories.length > 0 ? homeCategories : CATEGORIES),
    [homeCategories]
  );
  const cityList: HomeCity[] = useMemo(
    () => (homeCities && homeCities.length > 0 ? homeCities : CITIES),
    [homeCities]
  );
  const [query, setQuery] = useState("");
  const [city, setCity] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");
  const [tab, setTab] = useState<"all" | "featured" | "verified" | "top" | "saved">("all");
  const [sort, setSort] = useState<"recommended" | "rating" | "low" | "high">("recommended");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [minRating, setMinRating] = useState("0");
  const [onlyVerified, setOnlyVerified] = useState(false);
  const [limit, setLimit] = useState(16);
  const [suggestOpen, setSuggestOpen] = useState(false);
  const [newsletterEmail, setNewsletterEmail] = useState("");
  const [newsletterLoading, setNewsletterLoading] = useState(false);
  const [newsletterError, setNewsletterError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [carouselIdx, setCarouselIdx] = useState(0);
  const [noTransition, setNoTransition] = useState(false);
  const [carouselPaused, setCarouselPaused] = useState(false);
  const [savedIds, setSavedIds] = useState<Set<string>>(
    () => new Set(initialListings.filter((l) => l.isSaved).map((l) => l.id))
  );
  const howRef = useRef<HTMLElement | null>(null);
  const [howInView, setHowInView] = useState(false);

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3000);
  }

  async function handleNewsletterSubmit(e: React.FormEvent) {
    e.preventDefault();
    const email = newsletterEmail.trim();
    if (!email) return;
    setNewsletterLoading(true);
    setNewsletterError(null);
    try {
      const res = await fetch("/api/newsletter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const json = await res.json();
      if (!res.ok) {
        setNewsletterError(json.error || "Could not subscribe. Please try again.");
        return;
      }
      setNewsletterEmail("");
      showToast(json.message || "Thanks! You're subscribed for weekly FindKero deals.");
    } catch {
      setNewsletterError("Could not subscribe. Please check your connection.");
    } finally {
      setNewsletterLoading(false);
    }
  }

  useEffect(() => {
    const node = howRef.current;
    if (!node || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setHowInView(true);
          observer.disconnect();
        }
      },
      { threshold: 0.15, rootMargin: "0px 0px -40px 0px" }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  async function handleToggleSave(listingId: string) {
    if (!user) {
      showToast("Sign in to save listings to your account");
      router.push(`/login?next=${encodeURIComponent(`/#explore`)}`);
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
    showToast(data.saved ? "Saved to your list" : "Removed from saved");
  }

  const spotlightListings = useMemo(
    () => initialListings.filter((l) => l.packageTier === "premium" || l.isSpotlight).slice(0, 8),
    [initialListings]
  );

  const spotlightCount = spotlightListings.length;

  useEffect(() => {
    if (spotlightCount <= 1 || carouselPaused) return;
    const timer = setInterval(() => {
      setNoTransition(false);
      setCarouselIdx((prev) => prev + 1);
    }, 3000);
    return () => clearInterval(timer);
  }, [spotlightCount, carouselPaused]);

  useEffect(() => {
    if (spotlightCount <= 1 || carouselIdx < spotlightCount) return;
    const resetTimer = setTimeout(() => {
      setNoTransition(true);
      setCarouselIdx(0);
    }, 520);
    return () => clearTimeout(resetTimer);
  }, [carouselIdx, spotlightCount]);

  const categoryCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const l of initialListings) {
      map[l.category] = (map[l.category] || 0) + 1;
    }
    return map;
  }, [initialListings]);

  const cityCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const l of initialListings) {
      map[l.city] = (map[l.city] || 0) + 1;
    }
    return map;
  }, [initialListings]);

  const suggestions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return { cats: [], items: [] };
    const cats = categoryList.filter((c) => c.name.toLowerCase().includes(q)).slice(0, 2);
    const items = initialListings
      .filter((l) =>
        `${l.title} ${l.description ?? ""} ${l.area ?? ""} ${l.city}`.toLowerCase().includes(q)
      )
      .slice(0, 5);
    return { cats, items };
  }, [query, initialListings, categoryList]);

  const activeFiltersCount =
    (minPrice ? 1 : 0) + (maxPrice ? 1 : 0) + (Number(minRating) > 0 ? 1 : 0) + (onlyVerified ? 1 : 0);

  const filtered = useMemo(() => {
    const tokens = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const mn = minPrice ? Number(minPrice) : 0;
    const mx = maxPrice ? Number(maxPrice) : Infinity;
    const mr = Number(minRating) || 0;

    const list = initialListings.filter((l) => {
      if (city && l.city !== city) return false;
      if (selectedCategory && l.category !== selectedCategory) return false;
      if (tab === "featured" && l.packageTier === "basic") return false;
      if (tab === "verified" && !l.verified) return false;
      if (tab === "top" && l.rating < 4.5) return false;
      if (tab === "saved" && !savedIds.has(l.id)) return false;
      if (onlyVerified && !l.verified) return false;
      if (mr > 0 && l.rating < mr) return false;
      if ((mn > 0 || mx < Infinity) && (l.price == null || l.price < mn || l.price > mx)) {
        return false;
      }

      if (tokens.length > 0) {
        const hay = `${l.title} ${l.description ?? ""} ${l.area ?? ""} ${l.city} ${findHomeCategory(categoryList, l.category).name}`.toLowerCase();
        for (const t of tokens) {
          if (!hay.includes(t)) return false;
        }
      }
      return true;
    });

    list.sort((a, b) => {
      if (sort === "rating") return b.rating - a.rating;
      if (sort === "low") return (a.price ?? 1e15) - (b.price ?? 1e15);
      if (sort === "high") return (b.price ?? -1) - (a.price ?? -1);
      // Recommended: Premium > Featured > Basic, then Verified, then Rating
      const tierDiff = TIER_RANK[b.packageTier] - TIER_RANK[a.packageTier];
      if (tierDiff !== 0) return tierDiff;
      if (a.verified !== b.verified) return a.verified ? -1 : 1;
      return b.rating - a.rating;
    });

    return list;
  }, [
    initialListings,
    query,
    city,
    selectedCategory,
    tab,
    savedIds,
    categoryList,
    onlyVerified,
    minRating,
    minPrice,
    maxPrice,
    sort,
  ]);

  function jumpToExplore() {
    document.getElementById("explore")?.scrollIntoView({ behavior: "smooth" });
  }

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSuggestOpen(false);
    setLimit(16);
    jumpToExplore();
  }

  function quickSearch(term: string) {
    setQuery(term);
    setLimit(16);
    jumpToExplore();
  }

  function clearFilters() {
    setMinPrice("");
    setMaxPrice("");
    setMinRating("0");
    setOnlyVerified(false);
  }

  const heroCards = initialListings.slice(0, 3);

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar user={user} transparent />

      {/* HERO */}
      <section className="relative bg-[#0b1a33] text-white overflow-hidden pt-14 pb-24 sm:pt-20 sm:pb-28">
        <div className="hero-grid-bg absolute inset-0 opacity-90 [mask-image:radial-gradient(ellipse_80%_70%_at_50%_30%,#000_30%,transparent_85%)]" />
        <div className="absolute -top-28 -right-28 w-[520px] h-[520px] rounded-full bg-[#0f8a5f] blur-[95px] opacity-45 pointer-events-none" />
        <div className="absolute -bottom-36 -left-36 w-[380px] h-[380px] rounded-full bg-[#2a4fb5] blur-[95px] opacity-35 pointer-events-none" />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 grid lg:grid-cols-[1.25fr_0.9fr] gap-12 items-center">
          <div>
            <div className="inline-flex items-center gap-2 bg-white/10 border border-white/15 px-3.5 py-1.5 rounded-full text-xs sm:text-sm font-medium text-white/90">
              <span className="bg-[#ffb627] text-[#0b1a33] font-extrabold px-2.5 py-0.5 rounded-full text-[11px]">
                PAKISTAN
              </span>
              Trusted Marketplace for Products &amp; Local Services
            </div>

            <h1 className="font-display text-4xl sm:text-6xl lg:text-[68px] font-extrabold leading-[1.02] mt-5 mb-4">
              Find anything,{" "}
              <span className="bg-gradient-to-r from-[#3fd69a] to-[#ffd166] bg-clip-text text-transparent">
                anywhere.
              </span>
            </h1>

            <p className="text-base sm:text-lg text-white/75 max-w-xl leading-relaxed">
              Mobiles, cars, property, electronics, fashion, food, and verified home services
              across Pakistan. Browse freely, sign in to unlock seller contact, and deal directly.
            </p>

            {/* Search Bar */}
            <form
              onSubmit={handleSearchSubmit}
              className="mt-8 bg-white rounded-2xl p-2 flex flex-col sm:flex-row gap-1.5 shadow-[0_30px_60px_-30px_rgba(0,0,0,0.65)] relative text-[#0f1d36]"
            >
              <div className="flex items-center gap-2.5 px-3.5 flex-1 min-w-0">
                <Search className="w-5 h-5 text-[#6c7791] shrink-0" />
                <input
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setSuggestOpen(true);
                  }}
                  onFocus={() => setSuggestOpen(true)}
                  onBlur={() => setTimeout(() => setSuggestOpen(false), 180)}
                  placeholder="Search iPhone, Corolla, 5 Marla, electrician, biryani…"
                  aria-label="Search marketplace"
                  className="w-full py-3 text-[15px] bg-transparent outline-none placeholder:text-[#6c7791]"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery("")}
                    className="p-1 text-[#6c7791] hover:text-[#0f1d36]"
                    aria-label="Clear search"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2 px-3.5 sm:border-l border-t sm:border-t-0 border-[#e6e8ee] sm:w-48">
                <MapPin className="w-5 h-5 text-[#6c7791] shrink-0" />
                <ModernSelect
                  value={city}
                  onChange={setCity}
                  ariaLabel="City"
                  className="flex-1 min-w-0 py-3 text-[15px] font-medium text-[#0f1d36]"
                  options={[
                    { value: "", label: "All cities" },
                    ...cityList.map((c) => ({ value: c.name, label: c.name })),
                  ]}
                />
              </div>

              <button
                type="submit"
                className="bg-[#0f8a5f] hover:bg-[#0a6b49] text-white font-bold px-7 py-3.5 rounded-xl transition cursor-pointer"
              >
                Search
              </button>

              {suggestOpen && (suggestions.cats.length > 0 || suggestions.items.length > 0) && (
                <div className="absolute left-2 right-2 top-[calc(100%+8px)] bg-white border border-[#e6e8ee] rounded-2xl shadow-xl overflow-hidden z-30">
                  {suggestions.cats.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onMouseDown={() => {
                        setSelectedCategory(c.id);
                        setQuery("");
                        setSuggestOpen(false);
                        jumpToExplore();
                      }}
                      className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-[#f7f8fb] text-sm"
                    >
                      <CategoryIcon category={c.id} className="w-4 h-4 text-[#0f8a5f]" />
                      <span className="font-semibold">{c.name}</span>
                      <span className="ml-auto text-xs text-[#6c7791]">Category</span>
                    </button>
                  ))}
                  {suggestions.items.map((item) => (
                    <Link
                      key={item.id}
                      href={`/listings/${item.id}`}
                      className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-[#f7f8fb] text-sm border-t border-[#e6e8ee]/60"
                    >
                      <CategoryIcon category={item.category} className="w-4 h-4 text-[#3b4863]" />
                      <span className="font-medium truncate">{item.title}</span>
                      <span className="ml-auto text-xs text-[#6c7791] shrink-0">{item.city}</span>
                    </Link>
                  ))}
                </div>
              )}
            </form>

            {/* Trending chips */}
            <div className="flex flex-wrap items-center gap-2 mt-5 text-xs sm:text-sm text-white/65">
              <span>Trending:</span>
              {["iPhone", "Corolla", "House", "Plumber", "Biryani", "Laptop"].map((term) => (
                <button
                  key={term}
                  type="button"
                  onClick={() => quickSearch(term)}
                  className="px-3 py-1 rounded-full bg-white/8 hover:bg-white/15 border border-white/12 text-white/90 transition cursor-pointer"
                >
                  {term}
                </button>
              ))}
            </div>
          </div>

          {/* Floating Showcase Cards */}
          <div className="hidden lg:block relative h-[410px]">
            <span className="absolute top-24 right-10 z-20 bg-[#ffb627] text-[#0b1a33] font-extrabold text-xs px-3.5 py-1.5 rounded-full shadow-lg">
              ✓ Verified &amp; Direct
            </span>
            {heroCards.map((item, idx) => {
              const cat = findHomeCategory(categoryList, item.category);
              const posClass =
                idx === 0
                  ? "top-2 right-4 animate-bob"
                  : idx === 1
                    ? "top-36 left-0 animate-bob-delay-2"
                    : "top-72 right-0 animate-bob-delay-4";
              return (
                <Link
                  key={item.id}
                  href={`/listings/${item.id}`}
                  className={`absolute w-[295px] bg-white/96 text-[#0f1d36] rounded-2xl p-3.5 shadow-[0_30px_60px_-24px_rgba(0,0,0,0.55)] flex items-center gap-3 hover:scale-[1.02] transition-transform ${posClass}`}
                >
                  <span
                    className="w-13 h-13 rounded-xl grid place-items-center text-white shrink-0"
                    style={{
                      background: `linear-gradient(135deg, ${cat.gradient[0]}, ${cat.gradient[1]})`,
                    }}
                  >
                    <CategoryIcon category={item.category} className="w-6 h-6" />
                  </span>
                  <div className="min-w-0">
                    <b className="block text-sm font-bold truncate">{item.title}</b>
                    <small className="text-xs text-[#6c7791] flex items-center gap-1 truncate">
                      <MapPin className="w-3 h-3 shrink-0" />
                      {item.city}
                    </small>
                    <small className="text-xs font-bold text-[#0f8a5f] flex items-center gap-1.5 mt-0.5">
                      <span className="text-[#e59500]">★ {item.rating.toFixed(1)}</span>
                      <span>· {formatRs(item.price)}</span>
                    </small>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* TRUST BAR */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 w-full -mt-11 relative z-10">
        <div className="bg-white rounded-2xl border border-[#e6e8ee] shadow-[0_12px_32px_-18px_rgba(15,29,54,0.28)] grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[#e6e8ee]">
          <div className="p-5 sm:p-6 flex items-center gap-3.5">
            <span className="w-11 h-11 rounded-xl bg-[#e8f6ef] text-[#0f8a5f] grid place-items-center shrink-0">
              <Sparkles className="w-5 h-5" />
            </span>
            <div>
              <b className="font-display text-2xl block leading-none">{stats.totalListings}</b>
              <span className="text-xs sm:text-sm text-[#6c7791]">Active listings</span>
            </div>
          </div>

          <div className="p-5 sm:p-6 flex items-center gap-3.5">
            <span className="w-11 h-11 rounded-xl bg-[#e8f6ef] text-[#0f8a5f] grid place-items-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </span>
            <div>
              <b className="font-display text-2xl block leading-none">{stats.verifiedCount}</b>
              <span className="text-xs sm:text-sm text-[#6c7791]">Verified sellers</span>
            </div>
          </div>

          <div className="p-5 sm:p-6 flex items-center gap-3.5">
            <span className="w-11 h-11 rounded-xl bg-[#e8f6ef] text-[#0f8a5f] grid place-items-center shrink-0">
              <MapPin className="w-5 h-5" />
            </span>
            <div>
              <b className="font-display text-2xl block leading-none">{stats.citiesCount}</b>
              <span className="text-xs sm:text-sm text-[#6c7791]">Cities covered</span>
            </div>
          </div>

          <div className="p-5 sm:p-6 flex items-center gap-3.5">
            <span className="w-11 h-11 rounded-xl bg-[#e8f6ef] text-[#0f8a5f] grid place-items-center shrink-0">
              <Lock className="w-5 h-5" />
            </span>
            <div>
              <b className="font-display text-2xl block leading-none">100%</b>
              <span className="text-xs sm:text-sm text-[#6c7791]">Protected buyer leads</span>
            </div>
          </div>
        </div>
      </div>

      {/* PREMIUM SPOTLIGHT AUTO-PLAY CAROUSEL */}
      {spotlightListings.length > 0 && (
        <section
          className="max-w-7xl mx-auto px-4 sm:px-6 w-full pt-16 scroll-mt-20"
          onMouseEnter={() => setCarouselPaused(true)}
          onMouseLeave={() => setCarouselPaused(false)}
        >
          <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-widest text-[#b54708] bg-[#fff4e0] px-3 py-1 rounded-full mb-2">
                <Crown className="w-3.5 h-3.5 text-[#ffb627]" />
                Premium Spotlight ({spotlightListings.length})
              </div>
              <h2 className="font-display text-2xl sm:text-4xl font-extrabold text-[#0f1d36]">
                Top picks from spotlight sellers
              </h2>
            </div>
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  aria-label="Previous spotlight item"
                  onClick={() => {
                    setNoTransition(false);
                    setCarouselIdx((prev) => (prev - 1 + spotlightCount) % spotlightCount);
                  }}
                  className="w-9 h-9 rounded-xl border border-[#e6e8ee] bg-white hover:border-[#0f8a5f] text-[#0f1d36] grid place-items-center cursor-pointer transition"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  aria-label="Next spotlight item"
                  onClick={() => {
                    setNoTransition(false);
                    setCarouselIdx((prev) => prev + 1);
                  }}
                  className="w-9 h-9 rounded-xl border border-[#e6e8ee] bg-white hover:border-[#0f8a5f] text-[#0f1d36] grid place-items-center cursor-pointer transition"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  setTab("featured");
                  jumpToExplore();
                }}
                className="inline-flex items-center gap-1.5 text-sm font-bold text-[#0f8a5f] hover:underline cursor-pointer"
              >
                View all
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="overflow-hidden -mx-2.5 py-1">
            <div
              style={{ "--slide-idx": carouselIdx } as CSSProperties}
              className={`flex ${
                noTransition ? "" : "transition-transform duration-500 ease-out"
              } translate-x-[calc(var(--slide-idx)*-100%)] sm:translate-x-[calc(var(--slide-idx)*-50%)] lg:translate-x-[calc(var(--slide-idx)*-25%)]`}
            >
              {[...spotlightListings, ...spotlightListings].map((listing, idx) => (
                <div
                  key={`${listing.id}-${idx}`}
                  className="w-full sm:w-1/2 lg:w-1/4 shrink-0 px-2.5"
                >
                  <ListingCard
                    listing={listing}
                    isSaved={savedIds.has(listing.id)}
                    onToggleSave={handleToggleSave}
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-center gap-1.5 mt-4">
            {spotlightListings.map((l, idx) => {
              const active = carouselIdx % spotlightCount === idx;
              return (
                <button
                  key={l.id}
                  type="button"
                  aria-label={`Spotlight slide ${idx + 1}`}
                  onClick={() => {
                    setNoTransition(false);
                    setCarouselIdx(idx);
                  }}
                  className={`h-2 rounded-full transition-all cursor-pointer ${
                    active ? "w-6 bg-[#0f8a5f]" : "w-2 bg-[#d6dae3] hover:bg-[#a6adbd]"
                  }`}
                />
              );
            })}
          </div>
        </section>
      )}

      {/* CATEGORIES */}
      <section id="categories" className="max-w-7xl mx-auto px-4 sm:px-6 w-full pt-16 scroll-mt-20">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-7">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-[#0f8a5f] mb-1.5">
              Categories
            </p>
            <h2 className="font-display text-2xl sm:text-4xl font-extrabold text-[#0f1d36]">
              What are you looking for?
            </h2>
          </div>
          <p className="text-sm text-[#6c7791] max-w-sm">
            Twelve marketplace categories covering electronics, motors, property, jobs, and daily services.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3.5">
          {categoryList.map((cat) => {
            const count = categoryCounts[cat.id] || 0;
            const active = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setSelectedCategory(active ? "" : cat.id);
                  setLimit(16);
                  jumpToExplore();
                }}
                className={`text-center rounded-2xl p-4 sm:p-5 border transition-all cursor-pointer flex flex-col items-center gap-3 ${
                  active
                    ? "border-[#0f8a5f] bg-[#e8f6ef] shadow-sm"
                    : "bg-white border-[#e6e8ee] hover:border-transparent hover:shadow-[0_12px_32px_-18px_rgba(15,29,54,0.28)] hover:-translate-y-0.5"
                }`}
              >
                <span
                  className="w-14 h-14 rounded-2xl grid place-items-center mx-auto shrink-0"
                  style={{
                    backgroundColor: `${cat.gradient[0]}1a`,
                    color: cat.gradient[1],
                  }}
                >
                  <CategoryIcon category={cat.id} className="w-7 h-7" />
                </span>
                <div className="text-center w-full">
                  <b className="block text-sm font-bold text-[#0f1d36] text-center leading-snug">
                    {cat.shortName}
                  </b>
                  <span className="block text-xs text-[#6c7791] text-center mt-0.5">
                    {count} {count === 1 ? "listing" : "listings"}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* EXPLORE MARKETPLACE */}
      <section id="explore" className="max-w-7xl mx-auto px-4 sm:px-6 w-full pt-16 scroll-mt-20">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-[#0f8a5f] mb-1.5">
              Marketplace
            </p>
            <h2 className="font-display text-2xl sm:text-4xl font-extrabold text-[#0f1d36]">
              Explore listings near you
            </h2>
          </div>
        </div>

        {/* Filter Bar */}
        <div className="flex flex-wrap items-center gap-2.5 mb-5">
          <div className="flex flex-wrap gap-1 bg-white border border-[#e6e8ee] rounded-xl p-1 mr-auto">
            {(
              [
                ["all", "All"],
                ["featured", "Premium & Featured"],
                ["verified", "Verified"],
                ["top", "Top Rated"],
                ["saved", "Saved"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setTab(key);
                  setLimit(16);
                }}
                className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition cursor-pointer ${
                  tab === key
                    ? "bg-[#0b1a33] text-white"
                    : "text-[#3b4863] hover:bg-[#f7f8fb]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <ModernSelect
            value={sort}
            onChange={(v) => setSort(v as typeof sort)}
            ariaLabel="Sort listings"
            className="bg-white border border-[#e6e8ee] hover:border-[#c5cad6] rounded-xl px-3.5 py-2.5 text-sm font-medium text-[#0f1d36] min-w-[230px] transition"
            options={[
              { value: "recommended", label: "Recommended (Package Rank)" },
              { value: "rating", label: "Highest rated" },
              { value: "low", label: "Price: low to high" },
              { value: "high", label: "Price: high to low" },
            ]}
          />

          <button
            type="button"
            onClick={() => setFiltersOpen(!filtersOpen)}
            className="inline-flex items-center gap-2 bg-white border border-[#e6e8ee] hover:border-[#c5cad6] rounded-xl px-4 py-2.5 text-sm font-semibold cursor-pointer"
          >
            <SlidersHorizontal className="w-4 h-4" />
            Filters
            {activeFiltersCount > 0 && (
              <span className="bg-[#0f8a5f] text-white text-[11px] font-bold px-1.5 py-0.5 rounded-full">
                {activeFiltersCount}
              </span>
            )}
          </button>
        </div>

        {filtersOpen && (
          <div className="bg-white border border-[#e6e8ee] rounded-2xl p-4 sm:p-5 mb-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-end">
            <div>
              <label className="block text-xs font-semibold text-[#3b4863] mb-1.5">
                Min Price (Rs)
              </label>
              <input
                type="number"
                min={0}
                value={minPrice}
                onChange={(e) => setMinPrice(e.target.value)}
                placeholder="0"
                className="w-full border border-[#e6e8ee] rounded-xl px-3 py-2 text-sm outline-none focus:border-[#0f8a5f]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#3b4863] mb-1.5">
                Max Price (Rs)
              </label>
              <input
                type="number"
                min={0}
                value={maxPrice}
                onChange={(e) => setMaxPrice(e.target.value)}
                placeholder="Any"
                className="w-full border border-[#e6e8ee] rounded-xl px-3 py-2 text-sm outline-none focus:border-[#0f8a5f]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#3b4863] mb-1.5">
                Minimum Rating
              </label>
              <ModernSelect
                value={minRating}
                onChange={setMinRating}
                ariaLabel="Minimum rating"
                className="w-full border border-[#e6e8ee] rounded-xl px-3 py-2 text-sm text-[#0f1d36]"
                options={[
                  { value: "0", label: "Any rating" },
                  { value: "4", label: "4.0 and above" },
                  { value: "4.5", label: "4.5 and above" },
                ]}
              />
            </div>
            <div className="flex flex-col gap-2">
              <label className="inline-flex items-center gap-2 text-sm font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={onlyVerified}
                  onChange={(e) => setOnlyVerified(e.target.checked)}
                  className="w-4 h-4 accent-[#0f8a5f]"
                />
                Verified sellers only
              </label>
              <button
                type="button"
                onClick={clearFilters}
                className="border border-[#e6e8ee] rounded-xl px-3 py-2 text-xs font-semibold hover:bg-[#f7f8fb] cursor-pointer"
              >
                Clear filters
              </button>
            </div>
          </div>
        )}

        {/* Active Chips */}
        <div className="flex flex-wrap items-center gap-2 text-sm text-[#6c7791] mb-5">
          <span>
            <b className="text-[#0f1d36]">{filtered.length}</b>{" "}
            {filtered.length === 1 ? "listing" : "listings"}
            {query ? ` for “${query}”` : ""}
          </span>
          {selectedCategory && (
            <button
              type="button"
              onClick={() => setSelectedCategory("")}
              className="inline-flex items-center gap-1 bg-[#e8f6ef] text-[#0a6b49] px-3 py-1 rounded-full text-xs font-bold cursor-pointer"
            >
              {findHomeCategory(categoryList, selectedCategory).shortName}
              <X className="w-3.5 h-3.5" />
            </button>
          )}
          {city && (
            <button
              type="button"
              onClick={() => setCity("")}
              className="inline-flex items-center gap-1 bg-[#e8f6ef] text-[#0a6b49] px-3 py-1 rounded-full text-xs font-bold cursor-pointer"
            >
              {city}
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Grid */}
        {filtered.length === 0 ? (
          <div className="bg-white border border-dashed border-[#c5cad6] rounded-2xl p-12 text-center">
            <h3 className="font-display text-2xl font-bold text-[#0f1d36] mb-1.5">
              {tab === "saved" ? "No saved listings yet" : "No listings matched"}
            </h3>
            <p className="text-sm text-[#6c7791] mb-5">
              {tab === "saved"
                ? "Tap the heart icon on any listing to save it for later."
                : "Try adjusting your search keywords, city, or price filters."}
            </p>
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setCity("");
                setSelectedCategory("");
                setTab("all");
                clearFilters();
              }}
              className="bg-[#0f8a5f] text-white font-semibold px-5 py-2.5 rounded-xl text-sm hover:bg-[#0a6b49] transition cursor-pointer"
            >
              Reset all filters
            </button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {filtered.slice(0, limit).map((listing) => (
                <ListingCard
                  key={listing.id}
                  listing={listing}
                  isSaved={savedIds.has(listing.id)}
                  onToggleSave={handleToggleSave}
                />
              ))}
            </div>
            {filtered.length > limit && (
              <div className="text-center mt-8">
                <button
                  type="button"
                  onClick={() => setLimit((prev) => prev + 8)}
                  className="bg-white border border-[#e6e8ee] hover:border-[#c5cad6] font-semibold text-sm px-6 py-3 rounded-xl transition cursor-pointer"
                >
                  Show more ({filtered.length - limit} remaining)
                </button>
              </div>
            )}
          </>
        )}
      </section>

      {/* BROWSE BY CITY */}
      <section id="cities" className="max-w-7xl mx-auto px-4 sm:px-6 w-full pt-16 scroll-mt-20">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-7">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-[#0f8a5f] mb-1.5">
              Cities
            </p>
            <h2 className="font-display text-2xl sm:text-4xl font-extrabold text-[#0f1d36]">
              Browse by city
            </h2>
          </div>
          <p className="text-sm text-[#6c7791]">
            From Karachi to Peshawar, discover verified sellers near you.
          </p>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {cityList.map((c) => {
            const count = cityCounts[c.name] || 0;
            return (
              <button
                key={c.name}
                type="button"
                onClick={() => {
                  setCity(c.name);
                  setLimit(16);
                  jumpToExplore();
                }}
                style={{
                  background: `linear-gradient(135deg, ${c.gradient[0]}, ${c.gradient[1]})`,
                }}
                className="group relative h-44 rounded-2xl p-5 text-left text-white flex flex-col justify-end overflow-hidden transition hover:-translate-y-1 hover:shadow-xl cursor-pointer"
              >
                {c.image && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={c.image}
                    alt={c.name}
                    loading="lazy"
                    className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
                  />
                )}
                <span className="absolute inset-0 bg-gradient-to-t from-[#0b1a33]/92 via-[#0b1a33]/40 to-black/15" />
                <b className="font-display text-2xl relative z-10 drop-shadow-sm">{c.name}</b>
                <span className="text-xs sm:text-sm text-white/90 relative z-10 font-medium">
                  {count} {count === 1 ? "listing" : "listings"}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section
        id="how"
        ref={howRef}
        className="max-w-7xl mx-auto px-4 sm:px-6 w-full pt-16 scroll-mt-20"
      >
        <div className="mb-7">
          <p className="text-xs font-bold uppercase tracking-widest text-[#0f8a5f] mb-1.5">
            How it works
          </p>
          <h2 className="font-display text-2xl sm:text-4xl font-extrabold text-[#0f1d36]">
            Safe, direct buying &amp; selling.
          </h2>
        </div>

        <div className="relative">
          <div className="pointer-events-none absolute -top-10 right-8 w-56 h-56 rounded-full bg-[#e0e7ff] blur-3xl opacity-70 animate-bob" />
          <div className="pointer-events-none absolute -bottom-12 left-8 w-56 h-56 rounded-full bg-[#d1fae5] blur-3xl opacity-70 animate-bob-delay-2" />

          <div className="relative grid sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
            {HOW_STEPS.map((step, idx) => {
              const Icon = step.icon;
              return (
                <div
                  key={step.title}
                  className={`h-full transition-all duration-500 ease-out ${
                    howInView ? "translate-y-0 opacity-100" : "translate-y-6 opacity-0"
                  }`}
                  style={{ transitionDelay: howInView ? `${idx * 90}ms` : "0ms" }}
                >
                  <div className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-[#e6e8ee] bg-white p-5 sm:p-6 transition-all duration-300 ease-out hover:-translate-y-1.5 hover:border-transparent hover:shadow-[0_22px_48px_-22px_rgba(15,29,54,0.35)]">
                    <span
                      className={`pointer-events-none absolute -top-14 -right-14 w-36 h-36 rounded-full blur-3xl opacity-0 transition-opacity duration-500 group-hover:opacity-70 ${step.glow}`}
                    />
                    <span
                      className={`pointer-events-none absolute left-0 top-0 h-1 w-full origin-left scale-x-0 transition-transform duration-500 ease-out group-hover:scale-x-100 ${step.bar}`}
                    />
                    <div className="relative flex items-start gap-4">
                      <span
                        className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl shadow-sm transition-transform duration-300 ease-out group-hover:-rotate-6 group-hover:scale-110 ${step.tile}`}
                      >
                        <Icon className="w-6 h-6 transition-transform duration-300 group-hover:rotate-6" />
                      </span>
                      <div className="min-w-0">
                        <span
                          className={`inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-widest ${step.stepText}`}
                        >
                          <span className="inline-block w-1.5 h-1.5 rounded-full bg-current animate-pulse" />
                          Step 0{idx + 1}
                        </span>
                        <h3 className="mt-1.5 font-bold text-base leading-snug text-[#4c1d95]">
                          {step.title}
                        </h3>
                        <p className="mt-1 text-sm leading-relaxed text-[#6c7791]">
                          {step.subtitle}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* SELLER PACKAGES */}
      <section id="packages" className="max-w-7xl mx-auto px-4 sm:px-6 w-full pt-16 scroll-mt-20">
        <div className="bg-[#0b1a33] text-white rounded-3xl p-7 sm:p-12 relative overflow-hidden">
          <div className="absolute -top-32 -right-32 w-[460px] h-[460px] rounded-full bg-[#0f8a5f] blur-[95px] opacity-35 pointer-events-none" />
          <div className="relative grid lg:grid-cols-[0.9fr_1.45fr] gap-10 items-start">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-[#3fd69a] mb-2">
                Seller Packages
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-extrabold leading-tight mb-4">
                Reach ready-to-buy customers faster.
              </h2>
              <p className="text-white/75 text-sm sm:text-base leading-relaxed">
                Choose the plan that fits your store. Upgrade anytime to appear higher in buyer
                searches and unlock verified badges &amp; spotlight placement.
              </p>
              <ul className="mt-6 space-y-3 text-sm text-white/90">
                <li className="flex items-center gap-2.5">
                  <Check className="w-4 h-4 text-[#3fd69a]" />
                  Package-ranked search results for buyers
                </li>
                <li className="flex items-center gap-2.5">
                  <Check className="w-4 h-4 text-[#3fd69a]" />
                  Verified buyer leads with phone protection
                </li>
                <li className="flex items-center gap-2.5">
                  <Check className="w-4 h-4 text-[#3fd69a]" />
                  Upload up to 6 photos per product listing
                </li>
              </ul>
            </div>

            <div className="grid md:grid-cols-3 gap-4">
              {(["basic", "featured", "premium"] as PackageTier[]).map((tierKey) => {
                const pkg = PACKAGES[tierKey];
                const isPopular = Boolean(pkg.popular);
                return (
                  <div
                    key={pkg.id}
                    className={`rounded-2xl p-6 flex flex-col gap-4 relative ${
                      isPopular
                        ? "bg-white text-[#0f1d36] shadow-xl"
                        : "bg-white/8 border border-white/15 text-white"
                    }`}
                  >
                    {isPopular && (
                      <span className="absolute -top-3 left-6 bg-[#ffb627] text-[#0b1a33] text-[11px] font-extrabold px-3 py-1 rounded-full">
                        MOST POPULAR
                      </span>
                    )}
                    <div>
                      <h4 className="font-bold text-base">{pkg.name}</h4>
                      <div className="font-display text-3xl font-extrabold mt-2">
                        {pkg.priceLabel}
                        {pkg.priceMonthly > 0 && (
                          <span className="text-xs font-sans font-medium opacity-65 ml-1">
                            {pkg.periodLabel}
                          </span>
                        )}
                      </div>
                      {pkg.priceMonthly > 0 && (
                        <p
                          className={`text-[11px] font-semibold mt-1 ${
                            isPopular ? "text-[#6c7791]" : "text-white/60"
                          }`}
                        >
                          or {pkg.annualLabel}/year (2 months free)
                        </p>
                      )}
                    </div>

                    <ul className="space-y-2.5 text-sm flex-1">
                      {pkg.features.map((feat) => (
                        <li key={feat} className="flex items-start gap-2">
                          <Check
                            className={`w-4 h-4 mt-0.5 shrink-0 ${
                              isPopular ? "text-[#0f8a5f]" : "text-[#3fd69a]"
                            }`}
                          />
                          <span className={isPopular ? "text-[#3b4863]" : "text-white/85"}>
                            {feat}
                          </span>
                        </li>
                      ))}
                    </ul>

                    <Link
                      href={
                        user
                          ? `/account?tab=packages&select=${pkg.id}`
                          : `/register?role=seller&package=${pkg.id}`
                      }
                      className={`mt-2 text-center font-bold text-sm py-3 px-4 rounded-xl transition ${
                        isPopular
                          ? "bg-[#0f8a5f] text-white hover:bg-[#0a6b49]"
                          : "bg-white/12 text-white hover:bg-white/20 border border-white/15"
                      }`}
                    >
                      {pkg.id === "basic"
                        ? "Start Free"
                        : `Choose ${pkg.name}`}
                    </Link>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* FAQ (3 left + 3 right) */}
      <section id="faq" className="max-w-7xl mx-auto px-4 sm:px-6 w-full pt-16 scroll-mt-20">
        <div className="mb-8">
          <p className="text-xs font-bold uppercase tracking-widest text-[#0f8a5f] mb-1.5">
            Help Center
          </p>
          <h2 className="font-display text-2xl sm:text-4xl font-extrabold text-[#0f1d36]">
            Frequently asked questions
          </h2>
        </div>

        <div className="grid md:grid-cols-2 gap-4 items-start">
          {/* Left 3 Questions */}
          <div className="space-y-3">
            <details open className="bg-white border border-[#e6e8ee] rounded-2xl p-5">
              <summary className="font-bold text-[#0f1d36] cursor-pointer list-none flex justify-between items-center gap-3">
                Is FindKero free to use?
                <span className="text-[#0f8a5f] text-xl leading-none">+</span>
              </summary>
              <p className="text-sm text-[#3b4863] mt-3 leading-relaxed">
                Yes. Searching and contacting businesses or sellers is completely free for buyers.
                Sellers can also list for free on the Basic plan (1 listing, 1 photo), with optional
                Pro Seller and Business Elite plans and Ad Boost or Spotlight add-ons for extra
                visibility.
              </p>
            </details>

            <details className="bg-white border border-[#e6e8ee] rounded-2xl p-5">
              <summary className="font-bold text-[#0f1d36] cursor-pointer list-none flex justify-between items-center gap-3">
                What does &ldquo;Verified&rdquo; mean?
                <span className="text-[#0f8a5f] text-xl leading-none">+</span>
              </summary>
              <p className="text-sm text-[#3b4863] mt-3 leading-relaxed">
                Verified businesses and sellers have confirmed their phone number and details with
                our team, so buyers can connect and transact with greater confidence.
              </p>
            </details>

            <details className="bg-white border border-[#e6e8ee] rounded-2xl p-5">
              <summary className="font-bold text-[#0f1d36] cursor-pointer list-none flex justify-between items-center gap-3">
                How do I add my business?
                <span className="text-[#0f8a5f] text-xl leading-none">+</span>
              </summary>
              <p className="text-sm text-[#3b4863] mt-3 leading-relaxed">
                Click &ldquo;Sell on FindKero&rdquo;, create a seller account, add your product or
                business details with photos or video, and submit. It takes less than two minutes.
              </p>
            </details>
          </div>

          {/* Right 3 Questions */}
          <div className="space-y-3">
            <details className="bg-white border border-[#e6e8ee] rounded-2xl p-5">
              <summary className="font-bold text-[#0f1d36] cursor-pointer list-none flex justify-between items-center gap-3">
                Which cities do you cover?
                <span className="text-[#0f8a5f] text-xl leading-none">+</span>
              </summary>
              <p className="text-sm text-[#3b4863] mt-3 leading-relaxed">
                We cover Pakistan&apos;s major cities including Karachi, Lahore, Islamabad,
                Rawalpindi, Faisalabad, Multan, Peshawar, and Hyderabad, and we&apos;re adding more
                every month.
              </p>
            </details>

            <details className="bg-white border border-[#e6e8ee] rounded-2xl p-5">
              <summary className="font-bold text-[#0f1d36] cursor-pointer list-none flex justify-between items-center gap-3">
                Why are seller phone numbers hidden at first?
                <span className="text-[#0f8a5f] text-xl leading-none">+</span>
              </summary>
              <p className="text-sm text-[#3b4863] mt-3 leading-relaxed">
                To protect sellers from automated scrapers and spam calls. Buyers simply sign in
                and click &ldquo;Reveal Seller Number&rdquo; to immediately see the phone and
                WhatsApp contact.
              </p>
            </details>

            <details className="bg-white border border-[#e6e8ee] rounded-2xl p-5">
              <summary className="font-bold text-[#0f1d36] cursor-pointer list-none flex justify-between items-center gap-3">
                How do Basic, Pro Seller, and Business Elite packages work?
                <span className="text-[#0f8a5f] text-xl leading-none">+</span>
              </summary>
              <p className="text-sm text-[#3b4863] mt-3 leading-relaxed">
                Basic is free (1 active listing with 1 photo). Pro Seller (Rs 500/month or
                Rs 5,000/year) gives up to 10 listings, 6 photos and 1 video per listing, a Verified
                badge and priority ranking. Business Elite (Rs 1,500/month or Rs 15,000/year)
                unlocks unlimited listings, 10 photos per listing, Homepage Spotlight and full
                views, saves and lead analytics. Optional add-ons include Ad Boost (Rs 500 for 7
                days) and Spotlight (Rs 1,000 for 15 days or Rs 1,800 for 30 days).
              </p>
            </details>
          </div>
        </div>
      </section>

      {/* FULL-WIDTH NEWSLETTER / DEALS BANNER ABOVE FOOTER */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 w-full pt-16 scroll-mt-20">
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#0b1a33] via-[#0e4640] to-[#0a6b49] text-white p-8 sm:p-12 shadow-[0_24px_60px_-28px_rgba(11,26,51,0.55)]">
          <div className="hero-grid-bg absolute inset-0 opacity-30 pointer-events-none" />
          <div className="relative grid lg:grid-cols-[1.2fr_1fr] gap-8 items-center">
            <div>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/12 border border-white/15 text-xs font-bold tracking-wider uppercase text-[#ffb627] mb-4">
                <Mail className="w-3.5 h-3.5" />
                Weekly City Deals
              </span>
              <h2 className="font-display text-3xl sm:text-4xl font-extrabold leading-tight mb-3">
                Get the best deals in your inbox
              </h2>
              <p className="text-white/80 text-sm sm:text-base max-w-xl leading-relaxed">
                New listings, verified seller offers, and city deals from across Pakistan, once a
                week. No spam, unsubscribe anytime.
              </p>

              <div className="flex flex-wrap gap-3 mt-6">
                <span className="inline-flex items-center gap-2.5 bg-black/25 border border-white/10 rounded-xl px-4 py-2.5 text-xs">
                  <Smartphone className="w-4 h-4 text-[#3fd69a]" />
                  <span>
                    Coming soon <b className="block text-sm">iOS App</b>
                  </span>
                </span>
                <span className="inline-flex items-center gap-2.5 bg-black/25 border border-white/10 rounded-xl px-4 py-2.5 text-xs">
                  <Smartphone className="w-4 h-4 text-[#ffb627]" />
                  <span>
                    Coming soon <b className="block text-sm">Android App</b>
                  </span>
                </span>
              </div>
            </div>

            <div className="bg-white/10 backdrop-blur-md border border-white/15 rounded-2xl p-5 sm:p-6">
              <form
                onSubmit={handleNewsletterSubmit}
                className="flex flex-col sm:flex-row gap-2.5 bg-white rounded-xl p-1.5"
              >
                <input
                  type="email"
                  required
                  value={newsletterEmail}
                  onChange={(e) => {
                    setNewsletterEmail(e.target.value);
                    if (newsletterError) setNewsletterError(null);
                  }}
                  placeholder="Enter your email address"
                  aria-label="Email address"
                  className="flex-1 px-3.5 py-3 text-sm text-[#0f1d36] bg-transparent outline-none placeholder:text-[#6c7791]"
                />
                <button
                  type="submit"
                  disabled={newsletterLoading}
                  className="bg-[#0f8a5f] hover:bg-[#0a6b49] disabled:opacity-60 text-white font-bold text-sm px-6 py-3 rounded-lg transition cursor-pointer shrink-0"
                >
                  {newsletterLoading ? "Subscribing…" : "Subscribe"}
                </button>
              </form>
              {newsletterError && (
                <p className="text-xs font-semibold text-[#ffd5d0] mt-2">{newsletterError}</p>
              )}
              <p className="text-xs text-white/70 mt-3">
                Join buyers &amp; sellers across Karachi, Lahore, Islamabad, and 5 more cities.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* FOOTER AD SPACE (managed from Admin Portal > Advertisements) */}
      {footerAd && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 w-full pt-10">
          <AdBanner ad={footerAd} />
        </section>
      )}

      {/* FOOTER */}
      <footer className="bg-[#0b1a33] text-white/70 mt-20 pt-14 pb-8 text-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10">
            <div>
              <FindKeroLogo variant="dark" />
              <p className="mt-4 max-w-xs text-white/65 leading-relaxed">
                Pakistan&apos;s modern marketplace to discover products, shops, vehicles, property,
                and services, and connect directly with verified sellers.
              </p>
            </div>
            <div>
              <h5 className="text-white font-bold mb-3">Marketplace</h5>
              <ul className="space-y-2">
                <li>
                  <Link href="/#categories" className="hover:text-white">
                    Categories
                  </Link>
                </li>
                <li>
                  <Link href="/#cities" className="hover:text-white">
                    Browse by City
                  </Link>
                </li>
                <li>
                  <Link href="/#explore" className="hover:text-white">
                    Popular Listings
                  </Link>
                </li>
              </ul>
            </div>
            <div>
              <h5 className="text-white font-bold mb-3">For Sellers</h5>
              <ul className="space-y-2">
                <li>
                  <Link href="/register?role=seller" className="hover:text-white">
                    Create Seller Account
                  </Link>
                </li>
                <li>
                  <Link href="/#packages" className="hover:text-white">
                    Basic, Pro Seller &amp; Business Elite
                  </Link>
                </li>
                <li>
                  <Link href="/account" className="hover:text-white">
                    Seller Dashboard
                  </Link>
                </li>
              </ul>
            </div>
            <div>
              <h5 className="text-white font-bold mb-3">Access</h5>
              <ul className="space-y-2">
                <li>
                  <Link href="/login" className="hover:text-white">
                    Sign In
                  </Link>
                </li>
                <li>
                  <Link href="/account" className="hover:text-white">
                    Buyer / Seller Account
                  </Link>
                </li>
                <li>
                  <Link href="/admin" className="hover:text-white">
                    Admin Control Center
                  </Link>
                </li>
              </ul>
            </div>
          </div>

          <div className="border-t border-white/10 mt-10 pt-6 flex flex-wrap justify-between gap-4 text-xs text-white/55">
            <span>© 2026 FindKero.com. All rights reserved.</span>
            <span className="flex flex-wrap items-center gap-4">
              <Link href="/about" className="hover:text-white">
                About
              </Link>
              <Link href="/contact" className="hover:text-white">
                Contact
              </Link>
              <Link href="/terms" className="hover:text-white">
                Terms of Use
              </Link>
              <Link href="/privacy" className="hover:text-white">
                Privacy Policy
              </Link>
            </span>
            <span className="flex items-center gap-1">
              <Star className="w-3.5 h-3.5 text-[#ffb627]" />
              Built for Pakistan&apos;s local commerce
            </span>
          </div>
        </div>
      </footer>

      {toast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 bg-[#0b1a33] text-white px-5 py-3 rounded-xl shadow-xl font-semibold text-sm flex items-center gap-2">
          <Heart className="w-4 h-4 text-[#3fd69a]" />
          {toast}
        </div>
      )}
    </div>
  );
}
