export type CategoryId =
  | "shops"
  | "food"
  | "services"
  | "property"
  | "cars"
  | "mobiles"
  | "jobs"
  | "health"
  | "education"
  | "electronics"
  | "fashion"
  | "events";

export interface CategoryInfo {
  id: CategoryId;
  name: string;
  shortName: string;
  gradient: [string, string];
  description: string;
}

export const CATEGORIES: CategoryInfo[] = [
  { id: "mobiles", name: "Mobiles & Tablets", shortName: "Mobiles", gradient: ["#06b6d4", "#0e7490"], description: "PTA-approved phones, tablets & accessories" },
  { id: "cars", name: "Cars & Vehicles", shortName: "Cars", gradient: ["#6366f1", "#4338ca"], description: "Verified cars, bikes & commercial vehicles" },
  { id: "property", name: "Property", shortName: "Property", gradient: ["#10b981", "#047857"], description: "Homes, plots, apartments & commercial spaces" },
  { id: "electronics", name: "Electronics", shortName: "Electronics", gradient: ["#64748b", "#334155"], description: "Laptops, ACs, solar systems & appliances" },
  { id: "fashion", name: "Fashion & Apparel", shortName: "Fashion", gradient: ["#d946ef", "#a21caf"], description: "Bridal wear, tailoring, watches & footwear" },
  { id: "shops", name: "Shops & Wholesale", shortName: "Shops", gradient: ["#f59e0b", "#d97706"], description: "Local stores, groceries & wholesale suppliers" },
  { id: "services", name: "Home Services", shortName: "Services", gradient: ["#3b82f6", "#1d4ed8"], description: "Electricians, plumbers, AC repair & movers" },
  { id: "food", name: "Food & Catering", shortName: "Food", gradient: ["#f97316", "#dc2626"], description: "Restaurants, homemade food & catering" },
  { id: "jobs", name: "Jobs", shortName: "Jobs", gradient: ["#a16207", "#713f12"], description: "Full-time, remote & skilled opportunities" },
  { id: "health", name: "Doctors & Clinics", shortName: "Doctors", gradient: ["#ec4899", "#be185d"], description: "Specialists, clinics, labs & pharmacies" },
  { id: "education", name: "Education & Tutors", shortName: "Education", gradient: ["#eab308", "#a16207"], description: "Home tutors, academies & skill courses" },
  { id: "events", name: "Events & Weddings", shortName: "Events", gradient: ["#84cc16", "#4d7c0f"], description: "Marquees, photography & event planners" },
];

export const CITIES: { name: string; gradient: [string, string]; image: string }[] = [
  { name: "Karachi", gradient: ["#0f8a5f", "#0b1a33"], image: "/demo-cities/karachi.jpg" },
  { name: "Lahore", gradient: ["#b45309", "#7c2d12"], image: "/demo-cities/lahore.jpg" },
  { name: "Islamabad", gradient: ["#1d4ed8", "#0b1a33"], image: "/demo-cities/islamabad.jpg" },
  { name: "Rawalpindi", gradient: ["#7c3aed", "#4c1d95"], image: "/demo-cities/rawalpindi.jpg" },
  { name: "Faisalabad", gradient: ["#0e7490", "#164e63"], image: "/demo-cities/faisalabad.jpg" },
  { name: "Multan", gradient: ["#be185d", "#831843"], image: "/demo-cities/multan.jpg" },
  { name: "Peshawar", gradient: ["#4d7c0f", "#365314"], image: "/demo-cities/peshawar.jpg" },
  { name: "Hyderabad", gradient: ["#334155", "#0f172a"], image: "/demo-cities/hyderabad.jpg" },
];

export type PackageTier = "basic" | "featured" | "premium";
export type BillingCycle = "monthly" | "annual";

export interface PackageConfig {
  id: PackageTier;
  name: string;
  priceMonthly: number;
  priceLabel: string;
  priceAnnual: number;
  annualLabel: string;
  periodLabel: string;
  maxListings: number | null; // null = unlimited
  maxImages: number;
  videoAllowed: boolean;
  analytics: boolean;
  rankWeight: number;
  tagline: string;
  features: string[];
  popular?: boolean;
}

export const PACKAGES: Record<PackageTier, PackageConfig> = {
  basic: {
    id: "basic",
    name: "Basic",
    priceMonthly: 0,
    priceLabel: "Free",
    priceAnnual: 0,
    annualLabel: "Free",
    periodLabel: "Forever free",
    maxListings: 1,
    maxImages: 1,
    videoAllowed: false,
    analytics: false,
    rankWeight: 1,
    tagline: "Free start with 1 listing and 1 photo",
    features: [
      "1 active listing",
      "1 photo per listing",
      "Protected Call & WhatsApp leads",
      "Basic store page",
      "Standard marketplace placement",
    ],
  },
  featured: {
    id: "featured",
    name: "Pro Seller",
    priceMonthly: 500,
    priceLabel: "Rs 500",
    priceAnnual: 5000,
    annualLabel: "Rs 5,000",
    periodLabel: "/month",
    maxListings: 10,
    maxImages: 6,
    videoAllowed: true,
    analytics: true,
    rankWeight: 2,
    popular: true,
    tagline: "More listings, photos and priority ranking",
    features: [
      "Up to 10 active listings",
      "6 photos + 1 video per listing",
      "Verified Seller badge",
      "Priority placement in search results",
      "Lead alerts + views & saves analytics",
    ],
  },
  premium: {
    id: "premium",
    name: "Business Elite",
    priceMonthly: 1500,
    priceLabel: "Rs 1,500",
    priceAnnual: 15000,
    annualLabel: "Rs 15,000",
    periodLabel: "/month",
    maxListings: null,
    maxImages: 10,
    videoAllowed: true,
    analytics: true,
    rankWeight: 3,
    tagline: "Unlimited listings, spotlight and full analytics",
    features: [
      "Unlimited active listings",
      "10 photos + 1 video per listing",
      "Homepage Spotlight carousel placement",
      "Highest search & category ranking",
      "Verified business badge + full analytics",
    ],
  },
};

export type AddonId = "boost_7" | "spotlight_15" | "spotlight_30";

export interface AddonConfig {
  id: AddonId;
  name: string;
  description: string;
  price: number;
  priceLabel: string;
  days: number;
  type: "boost" | "spotlight";
}

export const ADDONS: AddonConfig[] = [
  {
    id: "boost_7",
    name: "Ad Boost",
    description: "Push one listing to the top of search results for 7 days.",
    price: 500,
    priceLabel: "Rs 500",
    days: 7,
    type: "boost",
  },
  {
    id: "spotlight_15",
    name: "Spotlight 15 Days",
    description: "Feature one listing in the Homepage Spotlight carousel for 15 days.",
    price: 1000,
    priceLabel: "Rs 1,000",
    days: 15,
    type: "spotlight",
  },
  {
    id: "spotlight_30",
    name: "Spotlight 30 Days",
    description: "Feature one listing in the Homepage Spotlight carousel for 30 days.",
    price: 1800,
    priceLabel: "Rs 1,800",
    days: 30,
    type: "spotlight",
  },
];

export function getAddon(id: string): AddonConfig | undefined {
  return ADDONS.find((addon) => addon.id === id);
}

export type AdPlacement = "home_footer" | "listing_detail";

export const AD_PLACEMENTS: { id: AdPlacement; label: string; description: string }[] = [
  {
    id: "home_footer",
    label: "Homepage (above footer)",
    description: "Horizontal banner shown above the homepage footer",
  },
  {
    id: "listing_detail",
    label: "Product detail (below header)",
    description: "Horizontal banner shown below the header on listing detail pages",
  },
];

export interface PaymentAccount {
  id: string;
  bankName: string;
  title: string;
  accountNumber: string;
  iban?: string;
}

export const PAYMENT_ACCOUNTS: PaymentAccount[] = [
  {
    id: "alhabib",
    bankName: "Bank AL Habib Limited",
    title: "SHAHRUKH JAFFRI",
    accountNumber: "11251780008707012",
    iban: "PK88BAHL1125178000870701",
  },
  {
    id: "nayapay",
    bankName: "NayaPay",
    title: "Shahrukh Jaffri",
    accountNumber: "03343044921",
    iban: "PK77NAYA1234503343044921",
  },
  {
    id: "jazzcash",
    bankName: "JazzCash",
    title: "Shahrukh Jafri",
    accountNumber: "03343044921",
  },
  {
    id: "easypaisa",
    bankName: "Easypaisa",
    title: "Shahrukh Jafri",
    accountNumber: "03343044921",
    iban: "PK57TMFB0000000036658133",
  },
  {
    id: "sadapay",
    bankName: "SadaPay",
    title: "Shahrukh Jaffri",
    accountNumber: "03343044921",
    iban: "PK41SADA0000003343044921",
  },
];

export const REPORT_REASONS = [
  "Scam / Fraud",
  "Wrong or misleading information",
  "Prohibited item",
  "Duplicate listing",
  "Offensive content",
  "Item already sold / unavailable",
  "Other",
];

export function cityToSlug(city: string): string {
  return city.trim().toLowerCase().replace(/\s+/g, "-");
}

export function getCityBySlug(slug: string): { name: string; gradient: [string, string]; image: string } | null {
  const normalized = slug.trim().toLowerCase();
  return CITIES.find((c) => cityToSlug(c.name) === normalized) ?? null;
}

export function isValidCategoryId(id: string): boolean {
  return CATEGORIES.some((c) => c.id === id);
}

export function getCategory(id: string): CategoryInfo {
  return CATEGORIES.find((c) => c.id === id) ?? CATEGORIES[0];
}

export function formatRs(value: number | null | undefined): string {
  if (value == null || Number.isNaN(Number(value))) return "Contact for price";
  const n = Number(value);
  if (n >= 1e7) return `Rs ${(n / 1e7).toFixed(2).replace(/\.?0+$/, "")} crore`;
  if (n >= 1e5) return `Rs ${(n / 1e5).toFixed(1).replace(/\.0$/, "")} lakh`;
  return `Rs ${n.toLocaleString("en-PK")}`;
}

export function maskPhone(phone: string | null | undefined): string {
  if (!phone) return "03XX-XXXXXXX";
  const digits = phone.replace(/\D/g, "");
  if (digits.length >= 4) {
    return `${digits.slice(0, 2)}XX-XXXX${digits.slice(-2)}`;
  }
  return "03XX-XXXXXXX";
}

export function toWhatsAppNumber(phone: string): string {
  let digits = phone.replace(/\D/g, "");
  if (digits.startsWith("0")) {
    digits = `92${digits.slice(1)}`;
  } else if (digits.startsWith("3") && digits.length === 10) {
    digits = `92${digits}`;
  }
  return digits;
}

export function timeAgo(isoOrDate: string | Date): string {
  const date = typeof isoOrDate === "string" ? new Date(isoOrDate) : isoOrDate;
  const mins = Math.max(1, Math.round((Date.now() - date.getTime()) / 60000));
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.round(hrs / 24);
  return `${days}d ago`;
}
