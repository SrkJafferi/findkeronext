import type { Metadata } from "next";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { InfoPage } from "@/components/InfoPage";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Contact FindKero | Support & Inquiries",
  description:
    "Contact the FindKero team for account support, package and add-on questions, reports, or partnership inquiries.",
};

export default async function ContactPage() {
  const user = await getCurrentUser();
  const supportEmail = process.env.SUPPORT_EMAIL || "support@findkero.com";
  return (
    <InfoPage
      user={user}
      title="Contact Us"
      subtitle="We usually reply to emails within 1-2 working days."
    >
      <div className="grid sm:grid-cols-2 gap-4">
        <div className="rounded-2xl border border-[#e6e8ee] bg-[#f7f8fb] p-5">
          <h2 className="font-bold text-[#0f1d36] mb-1.5">General Support</h2>
          <p className="text-xs text-[#6c7791] leading-relaxed mb-3">
            Account issues, listing approvals, reports, and technical help.
          </p>
          <a
            href={`mailto:${supportEmail}`}
            className="inline-flex items-center gap-2 text-sm font-bold text-[#0f8a5f] hover:underline break-all"
          >
            {supportEmail}
          </a>
        </div>
        <div className="rounded-2xl border border-[#e6e8ee] bg-[#f7f8fb] p-5">
          <h2 className="font-bold text-[#0f1d36] mb-1.5">Packages &amp; Payments</h2>
          <p className="text-xs text-[#6c7791] leading-relaxed mb-3">
            Questions about Pro Seller, Business Elite, Ad Boost, Spotlight, receipts, or invoices.
          </p>
          <Link href="/account?tab=packages" className="text-sm font-bold text-[#0f8a5f] hover:underline">
            Open your account packages
          </Link>
        </div>
      </div>
      <div>
        <h2 className="font-display text-xl font-extrabold text-[#0f1d36] mb-2">Before you email</h2>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>
            Reporting a suspicious listing? Use the <b>Report</b> button on the listing page so our
            moderation team can review it quickly.
          </li>
          <li>
            Forgot your password? Use the{" "}
            <Link href="/forgot-password" className="font-bold text-[#0f8a5f] hover:underline">
              Forgot Password
            </Link>{" "}
            page to get a reset link.
          </li>
          <li>
            Need help using the site? Read <Link href="/about" className="font-bold text-[#0f8a5f] hover:underline">About FindKero</Link>{" "}
            and the FAQ on the <Link href="/#how" className="font-bold text-[#0f8a5f] hover:underline">homepage</Link>.
          </li>
        </ul>
      </div>
      <p className="text-xs text-[#6c7791]">
        When emailing about a listing or account, include the listing title or the email address on
        your FindKero account so we can help faster.
      </p>
    </InfoPage>
  );
}
