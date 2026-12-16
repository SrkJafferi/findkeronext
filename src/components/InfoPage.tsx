import Link from "next/link";
import { Navbar } from "@/components/Navbar";
import { FindKeroLogo } from "@/components/FindKeroLogo";
import type { SessionUser } from "@/lib/auth";

export function InfoPage({
  user,
  title,
  subtitle,
  children,
}: {
  user: SessionUser | null;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen flex flex-col bg-[#f4f6fa]">
      <Navbar user={user} />
      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-10 w-full flex-1">
        <div className="bg-white border border-[#e6e8ee] rounded-3xl p-6 sm:p-10">
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#0f1d36]">
            {title}
          </h1>
          {subtitle && <p className="text-sm text-[#6c7791] mt-2 mb-7">{subtitle}</p>}
          <div className="space-y-5 text-sm text-[#3b4863] leading-relaxed">{children}</div>
        </div>
      </main>
      <footer className="bg-[#0b1a33] text-white/65 mt-12 py-8 text-sm">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 flex flex-wrap items-center justify-between gap-4">
          <FindKeroLogo variant="dark" />
          <div className="flex flex-wrap items-center gap-5 text-xs">
            <Link href="/about" className="hover:text-white">
              About
            </Link>
            <Link href="/contact" className="hover:text-white">
              Contact
            </Link>
            <Link href="/terms" className="hover:text-white">
              Terms
            </Link>
            <Link href="/privacy" className="hover:text-white">
              Privacy Policy
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
