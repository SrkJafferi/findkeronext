import Link from "next/link";
import { Home, Search } from "lucide-react";
import { FindKeroLogo } from "@/components/FindKeroLogo";

export default function NotFound() {
  return (
    <div className="min-h-screen flex flex-col bg-[#f4f6fa]">
      <header className="bg-[#0b1a33] border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-[72px] flex items-center">
          <Link href="/" aria-label="FindKero home">
            <FindKeroLogo variant="dark" />
          </Link>
        </div>
      </header>
      <main className="flex-1 flex items-center justify-center px-4 py-16">
        <div className="bg-white border border-[#e6e8ee] rounded-3xl p-8 sm:p-12 max-w-lg w-full text-center shadow-sm">
          <p className="font-display text-7xl font-extrabold text-[#0f8a5f] leading-none mb-4">
            404
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0f1d36] mb-3">
            Page not found
          </h1>
          <p className="text-sm text-[#6c7791] leading-relaxed mb-7">
            This page does not exist or may have been moved. Check the link or explore the
            marketplace.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-2 bg-[#0f8a5f] hover:bg-[#0a6b49] text-white font-bold px-5 py-3 rounded-xl text-sm transition"
            >
              <Home className="w-4 h-4" />
              Go to homepage
            </Link>
            <Link
              href="/search"
              className="inline-flex items-center gap-2 bg-white border border-[#e6e8ee] hover:border-[#0f8a5f] text-[#0f1d36] font-bold px-5 py-3 rounded-xl text-sm transition"
            >
              <Search className="w-4 h-4" />
              Search listings
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
