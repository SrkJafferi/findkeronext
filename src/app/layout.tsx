import type { Metadata } from "next";
import { Bricolage_Grotesque, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const bricolage = Bricolage_Grotesque({
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  variable: "--font-bricolage",
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-jakarta",
});

const siteUrl = (process.env.SITE_URL || "http://localhost:3000").replace(/\/$/, "");
const SITE_TITLE = "FindKero - Pakistan's Modern Marketplace | Buy, Sell & Connect";
const SITE_DESCRIPTION =
  "Discover verified products, mobiles, cars, property, electronics, home services, and local shops across Pakistan. Connect directly with sellers on FindKero.";
const OG_IMAGE = {
  url: `${siteUrl}/og-image.jpg`,
  width: 1200,
  height: 630,
  alt: "FindKero - Buy & Sell Locally Across Pakistan",
  type: "image/jpeg",
};

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: SITE_TITLE,
  description: SITE_DESCRIPTION,
  applicationName: "FindKero",
  keywords: [
    "FindKero",
    "Pakistan marketplace",
    "buy and sell Pakistan",
    "classified ads Pakistan",
    "mobiles",
    "cars",
    "property",
    "electronics",
    "home services",
    "jobs",
  ],
  openGraph: {
    type: "website",
    locale: "en_PK",
    url: siteUrl,
    siteName: "FindKero",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: [OG_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: [OG_IMAGE.url],
  },
  icons: {
    icon: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 120 120'%3E%3Crect width='120' height='120' rx='34' fill='%230f8a5f'/%3E%3Ccircle cx='54' cy='52' r='27' fill='none' stroke='white' stroke-width='11'/%3E%3Cpath d='M74 72L94 92' stroke='white' stroke-width='13' stroke-linecap='round'/%3E%3Ccircle cx='54' cy='52' r='9' fill='%23ffb627'/%3E%3C/svg%3E",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${bricolage.variable} ${jakarta.variable}`}>
      <body className="min-h-screen antialiased selection:bg-[#0f8a5f]/20 selection:text-[#0b1a33]">
        {children}
      </body>
    </html>
  );
}
