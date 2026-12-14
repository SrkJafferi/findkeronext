"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, Mail } from "lucide-react";
import { FindKeroLogo } from "@/components/FindKeroLogo";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentMessage, setSentMessage] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not send reset link.");
        return;
      }
      setSentMessage(
        data.message ||
          "If an account exists with this email, a password reset link has been sent."
      );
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
            Recover access to your FindKero account
          </h1>
          <p className="text-white/75 text-sm sm:text-base leading-relaxed">
            Enter the email address linked to your buyer, seller, or admin account. We&apos;ll
            email you a secure link that lets you set a new password.
          </p>
        </div>
        <p className="relative text-xs text-white/50">© 2026 FindKero.com</p>
      </div>

      <div className="flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md bg-white border border-[#e6e8ee] rounded-3xl p-7 sm:p-9 shadow-sm">
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0f1d36]">
            Forgot password?
          </h2>
          <p className="text-sm text-[#6c7791] mt-1 mb-6">
            We&apos;ll send a password reset link to your email. The link is valid for 1 hour.
          </p>

          {sentMessage ? (
            <div className="space-y-5">
              <div className="flex items-start gap-3 bg-[#e8f6ef] border border-[#0f8a5f]/25 text-[#0a6b49] rounded-2xl px-4 py-4">
                <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-bold">Check your inbox</p>
                  <p className="text-xs mt-1 leading-relaxed">{sentMessage}</p>
                </div>
              </div>
              <p className="text-xs text-[#6c7791]">
                Didn&apos;t receive it? Check spam/promotions or wait a minute and try again.
              </p>
              <Link
                href="/login"
                className="w-full inline-flex items-center justify-center gap-2 bg-[#0f8a5f] hover:bg-[#0a6b49] text-white font-bold py-3.5 rounded-xl text-sm transition"
              >
                Back to Sign in
              </Link>
            </div>
          ) : (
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
                <Mail className="w-4 h-4" />
                {loading ? "Sending reset link…" : "Send Reset Link"}
              </button>
            </form>
          )}

          <div className="mt-6 pt-5 border-t border-[#e6e8ee] flex items-center justify-between text-xs text-[#6c7791]">
            <Link href="/login" className="hover:text-[#0f1d36] font-semibold inline-flex items-center gap-1">
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Sign in
            </Link>
            <Link href="/register" className="text-[#0f8a5f] font-bold hover:underline">
              Create new account
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
