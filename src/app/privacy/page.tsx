import type { Metadata } from "next";
import { getCurrentUser } from "@/lib/auth";
import { InfoPage } from "@/components/InfoPage";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Privacy Policy | FindKero",
  description:
    "Learn how FindKero collects, uses and protects your personal information on our marketplace.",
};

export default async function PrivacyPage() {
  const user = await getCurrentUser();
  return (
    <InfoPage
      user={user}
      title="Privacy Policy"
      subtitle="Last updated: December 2026. This policy explains what data FindKero collects and how we use it."
    >
      <section>
        <h2 className="font-display text-xl font-extrabold text-[#0f1d36] mb-2">1. Information We Collect</h2>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>Account details: name, email address, phone number, city and password (stored securely as a hash).</li>
          <li>Seller details: business name, store profile details, listings, photos, videos and package records.</li>
          <li>Activity details: listings you save, sellers you contact, offers, inquiries, reviews and reports.</li>
          <li>Technical details: basic logs needed to keep the service secure and working.</li>
        </ul>
      </section>
      <section>
        <h2 className="font-display text-xl font-extrabold text-[#0f1d36] mb-2">2. How We Use Information</h2>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>To create and manage your account and show your listings or store page.</li>
          <li>To connect buyers with sellers and deliver inquiries, offers and notifications.</li>
          <li>To verify package and add-on payments and issue invoices.</li>
          <li>To prevent fraud, moderate listings and improve the service.</li>
          <li>To send important account emails and, if you subscribe, weekly deal emails.</li>
        </ul>
      </section>
      <section>
        <h2 className="font-display text-xl font-extrabold text-[#0f1d36] mb-2">3. Phone Number Privacy</h2>
        <p>
          Seller phone numbers are masked by default. Buyers see the full number only after they sign
          in and reveal it. Buyer phone numbers are shared only with the seller whose listing the
          buyer contacts.
        </p>
      </section>
      <section>
        <h2 className="font-display text-xl font-extrabold text-[#0f1d36] mb-2">4. Sharing of Information</h2>
        <p>
          We do not sell your personal data. We share information only with service providers who
          help us run FindKero (such as email delivery and hosting), when required by law, or to
          protect the safety of our users and platform.
        </p>
      </section>
      <section>
        <h2 className="font-display text-xl font-extrabold text-[#0f1d36] mb-2">5. Cookies and Sessions</h2>
        <p>
          We use a secure session cookie to keep you signed in. We do not use third-party advertising
          trackers.
        </p>
      </section>
      <section>
        <h2 className="font-display text-xl font-extrabold text-[#0f1d36] mb-2">6. Data Security</h2>
        <p>
          We use hashed passwords, access controls and reasonable technical measures to protect your
          data. No online service is completely secure, so use a strong unique password and keep your
          account details private.
        </p>
      </section>
      <section>
        <h2 className="font-display text-xl font-extrabold text-[#0f1d36] mb-2">7. Your Choices</h2>
        <p>
          You can update your profile details and change your password from your account settings.
          You can unsubscribe from deal emails at any time. To request changes to or deletion of your
          account, contact us through the Contact page.
        </p>
      </section>
      <section>
        <h2 className="font-display text-xl font-extrabold text-[#0f1d36] mb-2">8. Contact</h2>
        <p>
          For privacy questions, contact the FindKero support team using the Contact page.
        </p>
      </section>
    </InfoPage>
  );
}
