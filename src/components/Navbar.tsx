"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LayoutDashboard, LogOut, Menu, Plus, Search, ShieldCheck, User, X } from "lucide-react";
import { FindKeroLogo } from "@/components/FindKeroLogo";
import type { SessionUser } from "@/lib/auth";

interface NavbarProps {
  user: SessionUser | null;
  transparent?: boolean;
}

export function Navbar({ user, transparent = false }: NavbarProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const router = useRouter();

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    const q = searchQuery.trim();
    router.push(q ? `/search?q=${encodeURIComponent(q)}` : "/search");
    setMenuOpen(false);
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  }

  return (
    <header
      className={`sticky top-0 z-40 border-b transition-colors ${
        transparent
          ? "bg-[#0b1a33]/92 backdrop-blur-md border-white/10"
          : "bg-[#0b1a33] border-white/10"
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-[72px] flex items-center gap-6">
        <FindKeroLogo variant="dark" />

        <nav className="hidden lg:flex items-center gap-1">
          <Link
            href="/#explore"
            className="text-white/80 hover:text-white hover:bg-white/10 px-3 py-2 rounded-xl text-sm font-medium transition"
          >
            Explore
          </Link>
          <Link
            href="/#categories"
            className="text-white/80 hover:text-white hover:bg-white/10 px-3 py-2 rounded-xl text-sm font-medium transition"
          >
            Categories
          </Link>
          <Link
            href="/#cities"
            className="text-white/80 hover:text-white hover:bg-white/10 px-3 py-2 rounded-xl text-sm font-medium transition"
          >
            Cities
          </Link>
          <Link
            href="/#packages"
            className="text-white/80 hover:text-white hover:bg-white/10 px-3 py-2 rounded-xl text-sm font-medium transition"
          >
            Packages
          </Link>
          <Link
            href="/#how"
            className="text-white/80 hover:text-white hover:bg-white/10 px-3 py-2 rounded-xl text-sm font-medium transition"
          >
            How it works
          </Link>
        </nav>

        {!transparent && (
          <form
            onSubmit={handleSearchSubmit}
            role="search"
            className="hidden md:flex items-center relative flex-1 max-w-[280px] lg:max-w-xs ml-auto"
          >
            <Search className="w-4 h-4 text-white/55 absolute left-3 pointer-events-none" />
            <input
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

        <div className="hidden md:flex items-center gap-2.5">
          {user ? (
            <>
              {user.role === "admin" && (
                <Link
                  href="/admin"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-sm font-semibold bg-[#3fd69a]/15 text-[#3fd69a] border border-[#3fd69a]/30 hover:bg-[#3fd69a]/25 transition"
                >
                  <ShieldCheck className="w-4 h-4" />
                  Admin Panel
                </Link>
              )}
              <Link
                href="/account"
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-sm font-semibold bg-white/10 text-white border border-white/15 hover:bg-white/15 transition"
              >
                <User className="w-4 h-4 text-[#3fd69a]" />
                <span className="max-w-[140px] truncate">{user.name}</span>
                <span className="text-[11px] uppercase px-1.5 py-0.5 rounded bg-white/15 text-white/90">
                  {user.role}
                </span>
              </Link>
              {user.role !== "buyer" ? (
                <Link
                  href="/account?new=1"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-bold bg-[#ffb627] text-[#0b1a33] hover:brightness-95 transition"
                >
                  <Plus className="w-4 h-4" />
                  Post Listing
                </Link>
              ) : (
                <Link
                  href="/account?tab=seller"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-bold bg-[#ffb627] text-[#0b1a33] hover:brightness-95 transition"
                >
                  <Plus className="w-4 h-4" />
                  Sell Product
                </Link>
              )}
              <button
                onClick={handleLogout}
                title="Sign out"
                className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-white/8 text-white/80 hover:text-white hover:bg-white/15 border border-white/10 transition"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold bg-white/10 text-white border border-white/15 hover:bg-white/15 transition"
              >
                Sign in
              </Link>
              <Link
                href="/register?role=seller"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-bold bg-[#ffb627] text-[#0b1a33] hover:brightness-95 transition"
              >
                <Plus className="w-4 h-4" />
                Sell on FindKero
              </Link>
            </>
          )}
        </div>

        <button
          onClick={() => setMenuOpen(!menuOpen)}
          className="md:hidden ml-auto p-2 rounded-xl text-white hover:bg-white/10"
          aria-label="Toggle Menu"
        >
          {menuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
        </button>
      </div>

      {menuOpen && (
        <div className="md:hidden bg-[#0b1a33] border-t border-white/10 px-4 py-4 space-y-2">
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
          <div className="pt-2 border-t border-white/10 flex flex-col gap-2">
            {user ? (
              <>
                <Link
                  href="/account"
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 text-white text-sm font-semibold"
                >
                  <LayoutDashboard className="w-4 h-4" />
                  My Account ({user.role})
                </Link>
                {user.role === "admin" && (
                  <Link
                    href="/admin"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#3fd69a]/20 text-[#3fd69a] text-sm font-semibold"
                  >
                    <ShieldCheck className="w-4 h-4" />
                    Admin Panel
                  </Link>
                )}
                <button
                  onClick={handleLogout}
                  className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-white/15 text-white/80 text-sm font-semibold"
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
