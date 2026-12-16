"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Check, ShoppingBag, Store, UserPlus } from "lucide-react";
import { FindKeroLogo } from "@/components/FindKeroLogo";
import { CITIES, PACKAGES, type PackageTier } from "@/lib/constants";

function RegisterForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialRole = searchParams.get("role") === "seller" ? "seller" : "buyer";
  const initialPkgParam = searchParams.get("package");
  const initialPkg: PackageTier =
    initialPkgParam === "featured" || initialPkgParam === "premium" ? initialPkgParam : "basic";
  const nextPath = searchParams.get("next") || "";

  const [role, setRole] = useState<"buyer" | "seller">(initialRole);
  const [desiredPackage, setDesiredPackage] = useState<PackageTier>(initialPkg);
  const [name, setName] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("Karachi");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          phone,
          city,
          password,
          role,
          businessName: role === "seller" ? businessName : undefined,
          desiredPackage: role === "seller" ? desiredPackage : "basic",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not create account.");
        return;
      }

      if (nextPath && nextPath.startsWith("/")) {
        router.push(nextPath);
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
      <div className="bg-[#0b1a33] text-white p-8 sm:p-12 flex flex-col justify-between relative overflow-hidden">
        <div className="absolute -top-36 -right-36 w-[500px] h-[500px] rounded-full bg-[#0f8a5f] blur-[110px] opacity-45 pointer-events-none" />
        <div className="relative">
          <FindKeroLogo variant="dark" />
        </div>
        <div className="relative my-10">
          <h1 className="font-display text-3xl sm:text-5xl font-extrabold leading-[1.06] mb-5">
            Join Pakistan&apos;s trusted marketplace
          </h1>
          <ul className="space-y-3.5 text-white/85 text-sm sm:text-base">
            <li className="flex items-center gap-3">
              <Check className="w-5 h-5 text-[#3fd69a] shrink-0" />
              Free Buyer account to unlock seller contacts &amp; save favorites
            </li>
            <li className="flex items-center gap-3">
              <Check className="w-5 h-5 text-[#3fd69a] shrink-0" />
              Free Basic Seller account to post your first product in 2 minutes
            </li>
            <li className="flex items-center gap-3">
              <Check className="w-5 h-5 text-[#3fd69a] shrink-0" />
              Upgrade to Pro Seller or Business Elite anytime for top placement
            </li>
          </ul>
        </div>
        <p className="relative text-xs text-white/50">© 2026 FindKero.com</p>
      </div>

      <div className="flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md bg-white border border-[#e6e8ee] rounded-3xl p-7 sm:p-9 shadow-sm">
          <div className="flex bg-[#f7f8fb] border border-[#e6e8ee] rounded-xl p-1 mb-6">
            <Link
              href={nextPath ? `/login?next=${encodeURIComponent(nextPath)}` : "/login"}
              className="flex-1 text-center py-2.5 rounded-lg text-sm font-semibold text-[#3b4863] hover:text-[#0f1d36]"
            >
              Sign in
            </Link>
            <span className="flex-1 text-center py-2.5 rounded-lg text-sm font-bold bg-[#0b1a33] text-white">
              Create account
            </span>
          </div>

          <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0f1d36]">
            Create your account
          </h2>
          <p className="text-sm text-[#6c7791] mt-1 mb-5">
            Choose whether you want to buy or sell on FindKero.
          </p>

          {/* Role Toggle */}
          <div className="grid grid-cols-2 gap-2.5 mb-5">
            <button
              type="button"
              onClick={() => setRole("buyer")}
              className={`p-3 rounded-xl border text-left transition cursor-pointer flex items-center gap-2.5 ${
                role === "buyer"
                  ? "border-[#0f8a5f] bg-[#e8f6ef] text-[#0a6b49]"
                  : "border-[#e6e8ee] bg-white text-[#3b4863]"
              }`}
            >
              <ShoppingBag className="w-4 h-4 shrink-0" />
              <div>
                <b className="block text-xs font-bold">I want to Buy</b>
                <span className="text-[11px] opacity-80">Reveal contacts</span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setRole("seller")}
              className={`p-3 rounded-xl border text-left transition cursor-pointer flex items-center gap-2.5 ${
                role === "seller"
                  ? "border-[#0f8a5f] bg-[#e8f6ef] text-[#0a6b49]"
                  : "border-[#e6e8ee] bg-white text-[#3b4863]"
              }`}
            >
              <Store className="w-4 h-4 shrink-0" />
              <div>
                <b className="block text-xs font-bold">I want to Sell</b>
                <span className="text-[11px] opacity-80">List products</span>
              </div>
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div>
              <label className="block text-xs font-bold text-[#3b4863] mb-1">Full Name</label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Bilal Ahmed"
                className="w-full border border-[#e6e8ee] rounded-xl px-3.5 py-2.5 text-sm outline-none focus:border-[#0f8a5f]"
              />
            </div>

            {role === "seller" && (
              <div>
                <label className="block text-xs font-bold text-[#3b4863] mb-1">
                  Shop / Business Name (optional)
                </label>
                <input
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  placeholder="e.g. Hamza Tech Hub"
                  className="w-full border border-[#e6e8ee] rounded-xl px-3.5 py-2.5 text-sm outline-none focus:border-[#0f8a5f]"
                />
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#3b4863] mb-1">
                  Mobile / WhatsApp
                </label>
                <input
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="0300-1234567"
                  className="w-full border border-[#e6e8ee] rounded-xl px-3.5 py-2.5 text-sm outline-none focus:border-[#0f8a5f]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#3b4863] mb-1">City</label>
                <select
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full border border-[#e6e8ee] rounded-xl px-3.5 py-2.5 text-sm outline-none focus:border-[#0f8a5f] bg-white"
                >
                  {CITIES.map((c) => (
                    <option key={c.name} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#3b4863] mb-1">Email Address</label>
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full border border-[#e6e8ee] rounded-xl px-3.5 py-2.5 text-sm outline-none focus:border-[#0f8a5f]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#3b4863] mb-1">Password</label>
              <input
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 8 characters"
                className="w-full border border-[#e6e8ee] rounded-xl px-3.5 py-2.5 text-sm outline-none focus:border-[#0f8a5f]"
              />
            </div>

            {role === "seller" && (
              <div>
                <label className="block text-xs font-bold text-[#3b4863] mb-1">
                  Starting Package
                </label>
                <select
                  value={desiredPackage}
                  onChange={(e) => setDesiredPackage(e.target.value as PackageTier)}
                  className="w-full border border-[#e6e8ee] rounded-xl px-3.5 py-2.5 text-sm outline-none focus:border-[#0f8a5f] bg-white"
                >
                  {(["basic", "featured", "premium"] as PackageTier[]).map((t) => (
                    <option key={t} value={t}>
                      {PACKAGES[t].name} - {PACKAGES[t].priceLabel}{" "}
                      {PACKAGES[t].priceMonthly > 0 ? "/month" : "(Instant activation)"}
                    </option>
                  ))}
                </select>
                {desiredPackage !== "basic" && (
                  <p className="text-[11px] text-[#b54708] mt-1">
                    You start on Basic immediately while Admin approves your{" "}
                    {PACKAGES[desiredPackage].name} upgrade request.
                  </p>
                )}
              </div>
            )}

            {error && (
              <div className="bg-[#fdecea] text-[#d92d20] text-xs font-semibold px-3.5 py-2.5 rounded-xl">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 bg-[#0f8a5f] hover:bg-[#0a6b49] disabled:opacity-60 text-white font-bold py-3.5 rounded-xl text-sm transition cursor-pointer mt-2"
            >
              <UserPlus className="w-4 h-4" />
              {loading ? "Creating account…" : "Create Account"}
            </button>
          </form>

          <div className="mt-5 pt-4 border-t border-[#e6e8ee] text-center text-xs text-[#6c7791]">
            <Link href="/" className="hover:text-[#0f1d36] font-semibold">
              ← Back to Marketplace
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#f7f8fb]" />}>
      <RegisterForm />
    </Suspense>
  );
}
