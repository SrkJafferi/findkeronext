"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, Home, RefreshCw } from "lucide-react";

export default function ErrorPage({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => {
    console.error("App error boundary:", error);
  }, [error]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#f4f6fa] px-4 py-16">
      <div className="bg-white border border-[#e6e8ee] rounded-3xl p-8 sm:p-12 max-w-lg w-full text-center shadow-sm">
        <span className="w-14 h-14 rounded-2xl bg-[#fdecea] text-[#d92d20] grid place-items-center mx-auto mb-5">
          <AlertTriangle className="w-7 h-7" />
        </span>
        <p className="text-xs font-extrabold uppercase tracking-widest text-[#d92d20] mb-2">
          Something went wrong
        </p>
        <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0f1d36] mb-3">
          We hit an unexpected error
        </h1>
        <p className="text-sm text-[#6c7791] leading-relaxed mb-7">
          Please try again. If the problem continues, refresh the page or go back to the homepage.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => retry()}
            className="inline-flex items-center gap-2 bg-[#0f8a5f] hover:bg-[#0a6b49] text-white font-bold px-5 py-3 rounded-xl text-sm transition cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
            Try again
          </button>
          <Link
            href="/"
            className="inline-flex items-center gap-2 bg-white border border-[#e6e8ee] hover:border-[#0f8a5f] text-[#0f1d36] font-bold px-5 py-3 rounded-xl text-sm transition"
          >
            <Home className="w-4 h-4" />
            Go to homepage
          </Link>
        </div>
      </div>
    </div>
  );
}
