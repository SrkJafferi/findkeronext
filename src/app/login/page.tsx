"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Check, Lock, ArrowRight } from "lucide-react";
import { FindKeroLogo } from "@/components/FindKeroLogo";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next") || "";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Sign in failed.");
        return;
      }

      if (nextPath && nextPath.startsWith("/")) {
        router.push(nextPath);
      } else if (data.user?.role === "admin") {
        router.push("/admin");
      } else {
        router.push("/account");
      }
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-[#f7f8fb]">
      {/* Left Brand Panel */}
      <div className="bg-[#0b1a33] text-white p-8 sm:p-12 flex flex-col justify-between relative overflow-hidden">
        <div className="absolute -top-36 -right-36 w-[500px] h-[500px] rounded-full bg-[#0f8a5f] blur-[110px] opacity-45 pointer-events-none" />
        <div className="relative">
          <FindKeroLogo variant="dark" />
        </div>
        <div className="relative my-10">
          <h1 className="font-display text-3xl sm:text-5xl font-extrabold leading-[1.06] mb-5">
            Buy smarter, sell faster on FindKero
          </h1>
          <ul className="space-y-3.5 text-white/85 text-sm sm:text-base">
            <li className="flex items-center gap-3">
              <Check className="w-5 h-5 text-[#3fd69a] shrink-0" />
              Buyers: Unlock verified seller phone &amp; WhatsApp numbers
            </li>
            <li className="flex items-center gap-3">
              <Check className="w-5 h-5 text-[#3fd69a] shrink-0" />
              Sellers: Manage listings across Basic, Featured &amp; Premium plans
            </li>
            <li className="flex items-center gap-3">
              <Check className="w-5 h-5 text-[#3fd69a] shrink-0" />
              Direct buyer–seller connection across Pakistan
            </li>
          </ul>
        </div>
        <p className="relative text-xs text-white/50">© 2026 FindKero.com</p>
      </div>

      {/* Right Auth Box */}
      <div className="flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md bg-white border border-[#e6e8ee] rounded-3xl p-7 sm:p-9 shadow-sm">
          <div className="flex bg-[#f7f8fb] border border-[#e6e8ee] rounded-xl p-1 mb-6">
            <span className="flex-1 text-center py-2.5 rounded-lg text-sm font-bold bg-[#0b1a33] text-white">
              Sign in
            </span>
            <Link
              href={nextPath ? `/register?next=${encodeURIComponent(nextPath)}` : "/register"}
              className="flex-1 text-center py-2.5 rounded-lg text-sm font-semibold text-[#3b4863] hover:text-[#0f1d36]"
            >
              Create account
            </Link>
          </div>

          <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0f1d36]">
            Welcome back
          </h2>
          <p className="text-sm text-[#6c7791] mt-1 mb-6">
            {nextPath
              ? "Sign in to continue and unlock seller contact details."
              : "Sign in as a Buyer, Seller, or Admin."}
          </p>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="email" className="block text-xs font-bold text-[#3b4863] mb-1.5">
                Email Address
              </label>
              <input
                id="email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full border border-[#e6e8ee] rounded-xl px-3.5 py-3 text-sm outline-none focus:border-[#0f8a5f]"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="password" className="block text-xs font-bold text-[#3b4863]">
                  Password
                </label>
                <Link
                  href="/forgot-password"
                  className="text-[11px] font-bold text-[#0f8a5f] hover:underline"
                >
                  Forgot password?
                </Link>
              </div>
              <input
                id="password"
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full border border-[#e6e8ee] rounded-xl px-3.5 py-3 text-sm outline-none focus:border-[#0f8a5f]"
              />
            </div>

            {error && (
              <div className="bg-[#fdecea] text-[#d92d20] text-xs font-semibold px-3.5 py-3 rounded-xl">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 bg-[#0f8a5f] hover:bg-[#0a6b49] disabled:opacity-60 text-white font-bold py-3.5 rounded-xl text-sm transition cursor-pointer"
            >
              <Lock className="w-4 h-4" />
              {loading ? "Signing in…" : "Sign in"}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-[#e6e8ee] flex items-center justify-between text-xs text-[#6c7791]">
            <Link href="/" className="hover:text-[#0f1d36] font-semibold">
              ← Back to Marketplace
            </Link>
            <Link
              href={nextPath ? `/register?next=${encodeURIComponent(nextPath)}` : "/register"}
              className="text-[#0f8a5f] font-bold inline-flex items-center gap-1 hover:underline"
            >
              New account
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#f7f8fb]" />}>
      <LoginForm />
    </Suspense>
  );
}
