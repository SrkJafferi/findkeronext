"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, CheckCircle2, Lock, ShieldCheck } from "lucide-react";
import { FindKeroLogo } from "@/components/FindKeroLogo";

function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token") || "";

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (password.length < 8) {
      setError("Password must be at least 8 characters long.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not reset password.");
        return;
      }
      setSuccessMessage(
        data.message || "Password updated successfully. You can now sign in with your new password."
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
            Choose a new password
          </h1>
          <p className="text-white/75 text-sm sm:text-base leading-relaxed">
            Use at least 8 characters. For your security, all other active sessions on your account
            will be signed out once your password changes.
          </p>
        </div>
        <p className="relative text-xs text-white/50">© 2026 FindKero.com</p>
      </div>

      <div className="flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md bg-white border border-[#e6e8ee] rounded-3xl p-7 sm:p-9 shadow-sm">
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0f1d36]">
            Reset password
          </h2>
          <p className="text-sm text-[#6c7791] mt-1 mb-6">
            Enter and confirm your new password below.
          </p>

          {!token ? (
            <div className="space-y-4">
              <div className="bg-[#fdecea] text-[#d92d20] text-xs font-semibold px-3.5 py-3 rounded-xl">
                This reset link is missing its token. Please request a new reset link.
              </div>
              <Link
                href="/forgot-password"
                className="w-full inline-flex items-center justify-center gap-2 bg-[#0f8a5f] hover:bg-[#0a6b49] text-white font-bold py-3.5 rounded-xl text-sm transition"
              >
                Request New Reset Link
              </Link>
            </div>
          ) : successMessage ? (
            <div className="space-y-5">
              <div className="flex items-start gap-3 bg-[#e8f6ef] border border-[#0f8a5f]/25 text-[#0a6b49] rounded-2xl px-4 py-4">
                <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-bold">Password updated</p>
                  <p className="text-xs mt-1 leading-relaxed">{successMessage}</p>
                </div>
              </div>
              <Link
                href="/login"
                className="w-full inline-flex items-center justify-center gap-2 bg-[#0f8a5f] hover:bg-[#0a6b49] text-white font-bold py-3.5 rounded-xl text-sm transition"
              >
                <ShieldCheck className="w-4 h-4" />
                Sign in with new password
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="password" className="block text-xs font-bold text-[#3b4863] mb-1.5">
                  New Password
                </label>
                <input
                  id="password"
                  type="password"
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 8 characters"
                  className="w-full border border-[#e6e8ee] rounded-xl px-3.5 py-3 text-sm outline-none focus:border-[#0f8a5f]"
                />
              </div>

              <div>
                <label
                  htmlFor="confirmPassword"
                  className="block text-xs font-bold text-[#3b4863] mb-1.5"
                >
                  Confirm New Password
                </label>
                <input
                  id="confirmPassword"
                  type="password"
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter your new password"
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
                {loading ? "Updating password…" : "Update Password"}
              </button>
            </form>
          )}

          <div className="mt-6 pt-5 border-t border-[#e6e8ee] flex items-center justify-between text-xs text-[#6c7791]">
            <Link href="/login" className="hover:text-[#0f1d36] font-semibold inline-flex items-center gap-1">
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Sign in
            </Link>
            {token && !successMessage && (
              <Link href="/forgot-password" className="text-[#0f8a5f] font-bold hover:underline">
                Request new link
              </Link>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#f7f8fb]" />}>
      <ResetPasswordForm />
    </Suspense>
  );
}
