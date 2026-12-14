import Link from "next/link";

interface FindKeroLogoProps {
  variant?: "dark" | "light";
  badge?: string;
  href?: string;
}

export function FindKeroLogo({ variant = "dark", badge, href = "/" }: FindKeroLogoProps) {
  const isDark = variant === "dark";
  return (
    <Link href={href} className="inline-flex items-center gap-2.5 group" aria-label="FindKero home">
      <svg viewBox="0 0 120 120" className="w-9 h-9 shrink-0 transition-transform group-hover:scale-105" aria-hidden="true">
        <defs>
          <linearGradient id="fkBrandGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#13a873" />
            <stop offset="1" stopColor="#0a6b49" />
          </linearGradient>
        </defs>
        <rect width="120" height="120" rx="34" fill="url(#fkBrandGrad)" />
        <circle cx="54" cy="52" r="27" fill="none" stroke="#fff" strokeWidth="11" />
        <path d="M74 72L94 92" stroke="#fff" strokeWidth="13" strokeLinecap="round" />
        <circle cx="54" cy="52" r="9" fill="#ffb627" />
      </svg>
      <span
        className={`font-display text-2xl font-extrabold tracking-tight whitespace-nowrap inline-flex items-baseline ${
          isDark ? "text-white" : "text-[#0f1d36]"
        }`}
      >
        find<span className={isDark ? "text-[#3fd69a]" : "text-[#0f8a5f]"}>kero</span>
        <span className="inline-block w-1.5 h-1.5 rounded-full bg-[#ffb627] ml-0.5 shrink-0" />
      </span>
      {badge ? (
        <span
          className={`text-[11px] font-bold tracking-wider uppercase px-2 py-0.5 rounded-md ${
            isDark ? "bg-white/10 text-white/85" : "bg-[#e8f6ef] text-[#0a6b49]"
          }`}
        >
          {badge}
        </span>
      ) : null}
    </Link>
  );
}
