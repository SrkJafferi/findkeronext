"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronDown,
  LogOut,
  Menu,
  Plus,
  Search,
  ShieldCheck,
  Store,
  User,
  X,
} from "lucide-react";
import { FindKeroLogo } from "@/components/FindKeroLogo";
import { NotificationBell } from "@/components/NotificationBell";
import type { SessionUser } from "@/lib/auth";

interface NavbarProps {
  user: SessionUser | null;
  transparent?: boolean;
}

export function Navbar({ user, transparent = false }: NavbarProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const router = useRouter();

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        const input = searchInputRef.current;
        if (input && input.offsetParent !== null) {
          input.focus();
          input.select();
        } else {
          router.push("/search");
        }
      }
      if (e.key === "Escape") {
        setAccountOpen(false);
        setMenuOpen(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [router]);

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    const q = searchQuery.trim();
    router.push(q ? `/search?q=${encodeURIComponent(q)}` : "/search");
    setMenuOpen(false);
  }

  async function handleLogout() {
    setAccountOpen(false);
    setMenuOpen(false);
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  }

  const displayName = user ? user.businessName || user.name : "";
  const initial = displayName.trim().charAt(0).toUpperCase() || "U";
  const roleLabel =
    user?.role === "admin" ? "Admin" : user?.role === "seller" ? "Seller" : "Buyer";
  const ctaHref = user?.role === "buyer" ? "/account?tab=seller" : "/account?new=1";
  const ctaLabel = user?.role === "buyer" ? "Sell Product" : "Post Listing";

  const navLinkClass =
    "text-white/80 hover:text-white hover:bg-white/10 px-2 xl:px-3 py-2 rounded-xl text-sm font-medium transition whitespace-nowrap";

  return (
    <header
      className={`sticky top-0 z-40 border-b transition-colors ${
        transparent
          ? "bg-[#0b1a33]/92 backdrop-blur-md border-white/10"
          : "bg-[#0b1a33] border-white/10"
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-[72px] flex items-center gap-3 xl:gap-4">
        <div className="shrink-0">
          <FindKeroLogo variant="dark" />
        </div>

        <nav className="hidden lg:flex items-center gap-0.5 shrink-0">
          <Link href="/#explore" className={navLinkClass}>
            Explore
          </Link>
          <Link href="/#categories" className={navLinkClass}>
            Categories
          </Link>
          <Link href="/#cities" className={navLinkClass}>
            Cities
          </Link>
          <Link href="/#packages" className={navLinkClass}>
            Packages
          </Link>
          <Link href="/#how" className={navLinkClass}>
            How it works
          </Link>
        </nav>

        {!transparent && (
          <form
            onSubmit={handleSearchSubmit}
            role="search"
            className="hidden md:flex items-center relative flex-1 min-w-[130px] max-w-[200px] xl:max-w-xs"
          >
            <Search className="w-4 h-4 text-white/55 absolute left-3 pointer-events-none" />
            <input
              ref={searchInputRef}
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search listings…"
              aria-label="Search marketplace"
              className="w-full bg-white/10 border border-white/15 text-white placeholder:text-white/50 rounded-xl pl-9 pr-16 py-2 text-sm outline-none focus:bg-white/15 focus:border-[#3fd69a]/60 transition"
            />
            <button
              type="submit"
              className="absolute right-1.5 top-1/2 -translate-y-1/2 px-3 py-1.5 rounded-lg bg-[#0f8a5f] hover:bg-[#0a6b49] text-white text-xs font-bold transition cursor-pointer"
            >
              Search
            </button>
          </form>
        )}

        <div className="hidden md:flex items-center gap-2 shrink-0 ml-auto">
          {user && <NotificationBell user={user} />}

          {user ? (
            <>
              <Link
                href={ctaHref}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-sm font-bold bg-[#ffb627] text-[#0b1a33] hover:brightness-95 transition whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                {ctaLabel}
              </Link>

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setAccountOpen((prev) => !prev)}
                  aria-haspopup="menu"
                  aria-expanded={accountOpen}
                  aria-label="Account menu"
                  className="inline-flex items-center gap-1.5 p-1 pr-2 rounded-2xl bg-white/10 border border-white/15 hover:bg-white/15 transition cursor-pointer"
                >
                  <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#3fd69a] to-[#0f8a5f] text-[#0b1a33] font-display text-sm font-extrabold grid place-items-center">
                    {initial}
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 text-white/70 transition-transform duration-200 ${
                      accountOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>

                {accountOpen && (
                  <>
                    <div className="fixed inset-0 z-20" onClick={() => setAccountOpen(false)} />
                    <div
                      role="menu"
                      className="absolute right-0 mt-2 w-64 bg-white border border-[#e6e8ee] rounded-2xl shadow-2xl p-2 z-30 text-[#0f1d36]"
                    >
                      <div className="px-3 py-2.5 flex items-center gap-3 border-b border-[#e6e8ee] mb-1.5">
                        <span className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#3fd69a] to-[#0f8a5f] text-[#0b1a33] font-display text-base font-extrabold grid place-items-center shrink-0">
                          {initial}
                        </span>
                        <div className="min-w-0">
                          <b className="block text-sm font-bold text-[#0f1d36] truncate">
                            {displayName}
                          </b>
                          <span className="block text-[11px] text-[#6c7791] truncate">
                            {user.email}
                          </span>
                          <div className="flex flex-wrap items-center gap-1 mt-1.5">
                            <span className="px-2 py-0.5 rounded-full text-[9px] font-extrabold uppercase tracking-wide bg-[#0b1a33] text-[#3fd69a]">
                              {roleLabel}
                            </span>
                            {user.role !== "buyer" && (
                              <span className="px-2 py-0.5 rounded-full text-[9px] font-extrabold uppercase tracking-wide bg-[#fff4e0] text-[#b54708]">
                                {user.packageTier}
                              </span>
                            )}
                            {user.verified && (
                              <span className="px-2 py-0.5 rounded-full text-[9px] font-extrabold uppercase tracking-wide bg-[#e8f6ef] text-[#0a6b49]">
                                Verified
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <Link
                        href="/account"
                        role="menuitem"
                        onClick={() => setAccountOpen(false)}
                        className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-semibold text-[#0f1d36] hover:bg-[#f7f8fb] transition"
                      >
                        <User className="w-4 h-4 text-[#0f8a5f]" />
                        My Profile
                      </Link>

                      {user.role === "admin" && (
                        <Link
                          href="/admin"
                          role="menuitem"
                          onClick={() => setAccountOpen(false)}
                          className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-semibold text-[#0f1d36] hover:bg-[#f7f8fb] transition"
                        >
                          <ShieldCheck className="w-4 h-4 text-[#0f8a5f]" />
                          Admin Dashboard
                        </Link>
                      )}

                      {user.role === "seller" && user.storeSlug && (
                        <Link
                          href={`/store/${user.storeSlug}`}
                          role="menuitem"
                          onClick={() => setAccountOpen(false)}
                          className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-semibold text-[#0f1d36] hover:bg-[#f7f8fb] transition"
                        >
                          <Store className="w-4 h-4 text-[#0f8a5f]" />
                          My Store
                        </Link>
                      )}

                      <div className="my-1.5 border-t border-[#e6e8ee]" />

                      <button
                        type="button"
                        role="menuitem"
                        onClick={handleLogout}
                        className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-semibold text-[#d92d20] hover:bg-[#fdecea] transition cursor-pointer"
                      >
                        <LogOut className="w-4 h-4" />
                        Sign out
                      </button>
                    </div>
                  </>
                )}
              </div>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold bg-white/10 text-white border border-white/15 hover:bg-white/15 transition whitespace-nowrap"
              >
                Sign in
              </Link>
              <Link
                href="/register?role=seller"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-bold bg-[#ffb627] text-[#0b1a33] hover:brightness-95 transition whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                Sell on FindKero
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => setMenuOpen(!menuOpen)}
          className="hidden md:flex lg:hidden p-2 rounded-xl text-white hover:bg-white/10 shrink-0"
          aria-label="Toggle Menu"
          aria-expanded={menuOpen}
        >
          {menuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
        </button>

        <div className="md:hidden ml-auto flex items-center gap-1.5">
          {user && <NotificationBell user={user} />}
          <button
            onClick={() => setMenuOpen(!menuOpen)}
            className="p-2 rounded-xl text-white hover:bg-white/10"
            aria-label="Toggle Menu"
          >
            {menuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <div className="lg:hidden bg-[#0b1a33] border-t border-white/10 px-4 py-4 space-y-2">
          {!transparent && (
            <form onSubmit={handleSearchSubmit} role="search" className="relative mb-3">
              <Search className="w-4 h-4 text-white/55 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search listings…"
                aria-label="Search marketplace"
                className="w-full bg-white/10 border border-white/15 text-white placeholder:text-white/50 rounded-xl pl-9 pr-20 py-2.5 text-sm outline-none focus:bg-white/15 focus:border-[#3fd69a]/60"
              />
              <button
                type="submit"
                className="absolute right-1.5 top-1/2 -translate-y-1/2 px-3 py-1.5 rounded-lg bg-[#0f8a5f] hover:bg-[#0a6b49] text-white text-xs font-bold cursor-pointer"
              >
                Search
              </button>
            </form>
          )}

          <Link
            href="/#explore"
            onClick={() => setMenuOpen(false)}
            className="block px-3 py-2 rounded-xl text-white/85 hover:bg-white/10 text-sm font-medium"
          >
            Explore Marketplace
          </Link>
          <Link
            href="/#categories"
            onClick={() => setMenuOpen(false)}
            className="block px-3 py-2 rounded-xl text-white/85 hover:bg-white/10 text-sm font-medium"
          >
            Categories
          </Link>
          <Link
            href="/#cities"
            onClick={() => setMenuOpen(false)}
            className="block px-3 py-2 rounded-xl text-white/85 hover:bg-white/10 text-sm font-medium"
          >
            Cities
          </Link>
          <Link
            href="/#packages"
            onClick={() => setMenuOpen(false)}
            className="block px-3 py-2 rounded-xl text-white/85 hover:bg-white/10 text-sm font-medium"
          >
            Packages
          </Link>
          <Link
            href="/#how"
            onClick={() => setMenuOpen(false)}
            className="block px-3 py-2 rounded-xl text-white/85 hover:bg-white/10 text-sm font-medium"
          >
            How it works
          </Link>

          <div className="pt-3 border-t border-white/10 flex flex-col gap-1.5">
            {user ? (
              <>
                <div className="flex items-center gap-3 px-3 py-3 rounded-2xl bg-white/8 border border-white/10 mb-1">
                  <span className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#3fd69a] to-[#0f8a5f] text-[#0b1a33] font-display text-base font-extrabold grid place-items-center shrink-0">
                    {initial}
                  </span>
                  <div className="min-w-0">
                    <b className="block text-sm font-bold text-white truncate">{displayName}</b>
                    <span className="block text-[11px] text-white/55 truncate">{user.email}</span>
                  </div>
                  <span className="ml-auto px-2 py-0.5 rounded-full text-[9px] font-extrabold uppercase bg-[#3fd69a]/20 text-[#3fd69a] shrink-0">
                    {roleLabel}
                  </span>
                </div>
                <Link
                  href="/account"
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-white/10 text-white text-sm font-semibold"
                >
                  <User className="w-4 h-4 text-[#3fd69a]" />
                  My Profile
                </Link>
                {user.role === "admin" && (
                  <Link
                    href="/admin"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-[#3fd69a]/20 text-[#3fd69a] text-sm font-semibold"
                  >
                    <ShieldCheck className="w-4 h-4" />
                    Admin Dashboard
                  </Link>
                )}
                {user.role === "seller" && user.storeSlug && (
                  <Link
                    href={`/store/${user.storeSlug}`}
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-white/10 text-white text-sm font-semibold"
                  >
                    <Store className="w-4 h-4 text-[#3fd69a]" />
                    My Store
                  </Link>
                )}
                <Link
                  href={ctaHref}
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-[#ffb627] text-[#0b1a33] text-sm font-bold"
                >
                  <Plus className="w-4 h-4" />
                  {ctaLabel}
                </Link>
                <button
                  onClick={handleLogout}
                  className="flex items-center gap-2.5 px-4 py-2.5 rounded-xl border border-white/15 text-white/80 text-sm font-semibold cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  Sign out
                </button>
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  onClick={() => setMenuOpen(false)}
                  className="text-center px-4 py-2.5 rounded-xl bg-white/10 text-white text-sm font-semibold"
                >
                  Sign in
                </Link>
                <Link
                  href="/register?role=seller"
                  onClick={() => setMenuOpen(false)}
                  className="text-center px-4 py-2.5 rounded-xl bg-[#ffb627] text-[#0b1a33] text-sm font-bold"
                >
                  Sell on FindKero
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
