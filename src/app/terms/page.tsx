import type { Metadata } from "next";
import { getCurrentUser } from "@/lib/auth";
import { InfoPage } from "@/components/InfoPage";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Terms of Use | FindKero",
  description:
    "Read the terms and conditions for using FindKero, including listing rules, buyer and seller responsibilities, packages and payments.",
};

export default async function TermsPage() {
  const user = await getCurrentUser();
  return (
    <InfoPage
      user={user}
      title="Terms of Use"
      subtitle="Last updated: December 2026. By using FindKero you agree to these terms."
    >
      <section>
        <h2 className="font-display text-xl font-extrabold text-[#0f1d36] mb-2">1. Using FindKero</h2>
        <p>
          FindKero is an online marketplace that lets users browse listings, contact sellers, and
          post their own listings. You must provide accurate information and use the platform only
          for lawful purposes in Pakistan.
        </p>
      </section>
      <section>
        <h2 className="font-display text-xl font-extrabold text-[#0f1d36] mb-2">2. Accounts</h2>
        <p>
          You are responsible for keeping your password secure and for all activity on your account.
          Each person should use one account. We may suspend or close accounts that break these terms
          or post prohibited content.
        </p>
      </section>
      <section>
        <h2 className="font-display text-xl font-extrabold text-[#0f1d36] mb-2">3. Listings</h2>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>Listings must be accurate, complete and offered by you or your business.</li>
          <li>Prohibited items include stolen goods, weapons, drugs, counterfeit products, and illegal services.</li>
          <li>We review listings and may approve, reject, edit or remove any listing at any time.</li>
          <li>Duplicate or misleading listings may be removed without notice.</li>
        </ul>
      </section>
      <section>
        <h2 className="font-display text-xl font-extrabold text-[#0f1d36] mb-2">4. Packages, Add-ons and Payments</h2>
        <p>
          Sellers can use Basic for free or purchase Pro Seller, Business Elite, Ad Boost and Spotlight
          at the prices shown on the site. Paid features are activated after admin verification of
          payment and are valid for the stated period. Fees are non-refundable once a package or
          add-on is activated, except where required by law.
        </p>
      </section>
      <section>
        <h2 className="font-display text-xl font-extrabold text-[#0f1d36] mb-2">5. Transactions</h2>
        <p>
          FindKero connects buyers and sellers directly. We do not take part in negotiations,
          payments between users, delivery, or warranty claims. Buyers should inspect items and use
          safe payment practices. Always meet in safe public places and verify the product before
          paying.
        </p>
      </section>
      <section>
        <h2 className="font-display text-xl font-extrabold text-[#0f1d36] mb-2">6. Reviews and Content</h2>
        <p>
          Reviews and inquiries must be honest and respectful. We may remove content that is abusive,
          spammy, or contains false claims.
        </p>
      </section>
      <section>
        <h2 className="font-display text-xl font-extrabold text-[#0f1d36] mb-2">7. Limitation of Liability</h2>
        <p>
          FindKero is provided &quot;as is&quot;. We are not responsible for the quality, safety or
          legality of items listed, or for disputes between buyers and sellers. To the maximum extent
          permitted by law, FindKero is not liable for indirect or consequential losses.
        </p>
      </section>
      <section>
        <h2 className="font-display text-xl font-extrabold text-[#0f1d36] mb-2">8. Changes to These Terms</h2>
        <p>
          We may update these terms from time to time. Continued use of FindKero after changes means
          you accept the updated terms. For questions, email us via the Contact page.
        </p>
      </section>
    </InfoPage>
  );
}
