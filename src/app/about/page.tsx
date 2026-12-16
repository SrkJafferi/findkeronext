import type { Metadata } from "next";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { InfoPage } from "@/components/InfoPage";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "About FindKero | Pakistan's Local Marketplace",
  description:
    "Learn about FindKero, a modern marketplace to buy, sell and connect with verified local sellers across Pakistan.",
};

export default async function AboutPage() {
  const user = await getCurrentUser();
  return (
    <InfoPage
      user={user}
      title="About FindKero"
      subtitle="Pakistan's modern marketplace for products, shops, vehicles, property, and services."
    >
      <p>
        FindKero connects buyers with local sellers, shops, and service providers in Karachi,
        Lahore, Islamabad, and across Pakistan. Buyers can search listings, compare prices, and
        contact sellers directly by call or WhatsApp with zero commission.
      </p>
      <div className="grid sm:grid-cols-2 gap-4">
        <div className="rounded-2xl border border-[#e6e8ee] bg-[#f7f8fb] p-5">
          <h2 className="font-bold text-[#0f1d36] mb-1.5">For Buyers</h2>
          <p className="text-xs text-[#6c7791] leading-relaxed">
            Browse free, save favorite listings, reveal seller contact details, send inquiries or
            price offers, and leave reviews after contacting a seller.
          </p>
        </div>
        <div className="rounded-2xl border border-[#e6e8ee] bg-[#f7f8fb] p-5">
          <h2 className="font-bold text-[#0f1d36] mb-1.5">For Sellers</h2>
          <p className="text-xs text-[#6c7791] leading-relaxed">
            Create a store page, post listings with photos, manage buyer leads and offers, track
            views and saves, and grow with Pro Seller or Business Elite packages and add-ons.
          </p>
        </div>
      </div>
      <div>
        <h2 className="font-display text-xl font-extrabold text-[#0f1d36] mb-2">Packages</h2>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>Basic: free, 1 active listing and 1 photo.</li>
          <li>Pro Seller: Rs 500/month or Rs 5,000/year, up to 10 listings, 6 photos and analytics.</li>
          <li>
            Business Elite: Rs 1,500/month or Rs 15,000/year, unlimited listings, homepage
            spotlight and full analytics.
          </li>
          <li>
            Optional add-ons: Ad Boost (Rs 500 for 7 days) and Spotlight (Rs 1,000 for 15 days or
            Rs 1,800 for 30 days).
          </li>
        </ul>
      </div>
      <p>
        Questions or feedback? Visit our <Link href="/contact" className="font-bold text-[#0f8a5f] hover:underline">Contact page</Link>{" "}
        or read our <Link href="/terms" className="font-bold text-[#0f8a5f] hover:underline">Terms of Use</Link>{" "}
        and <Link href="/privacy" className="font-bold text-[#0f8a5f] hover:underline">Privacy Policy</Link>.
      </p>
    </InfoPage>
  );
}
