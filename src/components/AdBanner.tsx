import Link from "next/link";
import { ArrowRight, Megaphone } from "lucide-react";
import type { ActiveAd } from "@/lib/ads";

export function AdBanner({ ad, className = "" }: { ad: ActiveAd; className?: string }) {
  const external = /^https?:\/\//i.test(ad.linkUrl);
  const ctaText = ad.ctaText || "Learn More";

  return (
    <div
      className={`relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#0b1a33] via-[#123145] to-[#0e5a45] text-white border border-white/10 shadow-[0_18px_45px_-24px_rgba(11,26,51,0.55)] ${className}`}
    >
      <div className="hero-grid-bg absolute inset-0 opacity-25 pointer-events-none" />
      <div className="pointer-events-none absolute -top-16 -right-10 w-48 h-48 rounded-full bg-[#3fd69a] blur-[70px] opacity-30" />

      <div className="relative flex flex-col sm:flex-row sm:items-center gap-4 p-5 sm:p-6">
        <span className="w-12 h-12 rounded-2xl bg-[#ffb627]/15 border border-[#ffb627]/30 text-[#ffb627] grid place-items-center shrink-0">
          <Megaphone className="w-5 h-5" />
        </span>

        <div className="min-w-0 flex-1">
          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-white/10 border border-white/15 text-[9px] font-extrabold uppercase tracking-widest text-[#3fd69a]">
            Sponsored
          </span>
          <h3 className="font-display text-lg sm:text-xl font-extrabold leading-snug mt-1.5">
            {ad.title}
          </h3>
          {ad.description && (
            <p className="text-xs sm:text-sm text-white/70 leading-relaxed mt-1 max-w-2xl">
              {ad.description}
            </p>
          )}
        </div>

        {ad.imageUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={ad.imageUrl}
            alt={ad.title}
            className="hidden md:block w-40 h-20 rounded-2xl object-cover border border-white/15 shrink-0"
          />
        )}

        <Link
          href={ad.linkUrl}
          {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
          className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#ffb627] text-[#0b1a33] text-sm font-bold hover:brightness-95 transition whitespace-nowrap shrink-0 self-start sm:self-center"
        >
          {ctaText}
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    </div>
  );
}
