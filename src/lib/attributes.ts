export interface CategoryAttributeDef {
  key: string;
  label: string;
  placeholder: string;
  options?: string[];
}

const MOBILES: CategoryAttributeDef[] = [
  { key: "pta_status", label: "PTA Status", placeholder: "Select PTA status", options: ["PTA Approved", "Non-PTA", "Patch Only"] },
  { key: "storage", label: "Storage", placeholder: "e.g. 256GB" },
  { key: "ram", label: "RAM", placeholder: "e.g. 8GB" },
  { key: "battery_health", label: "Battery Health", placeholder: "e.g. 100% (New) or 92%" },
  { key: "warranty", label: "Warranty", placeholder: "e.g. 1 Year Official Warranty" },
  { key: "box_pack", label: "Box / Accessories", placeholder: "e.g. Box Pack, Original Charger" },
];

const CARS: CategoryAttributeDef[] = [
  { key: "model_year", label: "Model Year", placeholder: "e.g. 2020" },
  { key: "mileage", label: "Mileage", placeholder: "e.g. 58,000 km" },
  { key: "transmission", label: "Transmission", placeholder: "Select transmission", options: ["Automatic", "Manual"] },
  { key: "fuel_type", label: "Fuel Type", placeholder: "Select fuel type", options: ["Petrol", "Diesel", "Hybrid", "CNG", "Electric"] },
  { key: "engine_capacity", label: "Engine", placeholder: "e.g. 1600cc" },
  { key: "documents", label: "Documents / Ownership", placeholder: "e.g. Complete file, Token paid, 1st owner" },
];

const PROPERTY: CategoryAttributeDef[] = [
  { key: "property_type", label: "Property Type", placeholder: "Select property type", options: ["House", "Flat / Apartment", "Upper Portion", "Lower Portion", "Plot", "Shop", "Office", "Farm House"] },
  { key: "bedrooms", label: "Bedrooms", placeholder: "e.g. 3" },
  { key: "bathrooms", label: "Bathrooms", placeholder: "e.g. 3" },
  { key: "covered_area", label: "Covered Area", placeholder: "e.g. 5 Marla / 1200 sq ft" },
  { key: "parking", label: "Parking", placeholder: "Select parking", options: ["Yes", "No", "Car Porch", "Basement Parking", "Street Parking"] },
  { key: "features", label: "Key Features", placeholder: "e.g. Attached baths, Generator, Security" },
];

const ELECTRONICS: CategoryAttributeDef[] = [
  { key: "brand", label: "Brand", placeholder: "e.g. Apple / Haier" },
  { key: "model", label: "Model", placeholder: "e.g. MacBook Pro M3 14-inch" },
  { key: "key_specs", label: "Key Specifications", placeholder: "e.g. 16GB RAM · 512GB SSD" },
  { key: "warranty", label: "Warranty", placeholder: "e.g. 1 Year Warranty" },
  { key: "box_pack", label: "Packaging", placeholder: "e.g. Box Pack / Complete Build" },
  { key: "accessories", label: "Accessories / Extras", placeholder: "e.g. Original charger included" },
];

const FASHION: CategoryAttributeDef[] = [
  { key: "brand", label: "Brand / Designer", placeholder: "e.g. Noor Couture" },
  { key: "size", label: "Size", placeholder: "e.g. Medium / Custom Fit" },
  { key: "fabric", label: "Fabric", placeholder: "e.g. Organza, Silk" },
  { key: "color", label: "Color", placeholder: "e.g. Emerald Green" },
  { key: "stitching", label: "Stitching", placeholder: "Select stitching", options: ["Stitched", "Unstitched", "Custom Stitched"] },
  { key: "pieces", label: "Pieces", placeholder: "e.g. 3 Piece" },
];

const SHOPS: CategoryAttributeDef[] = [
  { key: "business_type", label: "Business Type", placeholder: "e.g. Grocery & Kiryana Store" },
  { key: "established_year", label: "Established", placeholder: "e.g. 2015" },
  { key: "payment_methods", label: "Payment Methods", placeholder: "e.g. Cash, Easypaisa, JazzCash" },
  { key: "delivery", label: "Delivery", placeholder: "e.g. 45-Minute Delivery / Pickup" },
  { key: "min_order", label: "Minimum Order", placeholder: "e.g. Rs 500" },
  { key: "opening_hours", label: "Opening Hours", placeholder: "e.g. 9 AM – 11 PM Daily" },
];

const SERVICES: CategoryAttributeDef[] = [
  { key: "service_area", label: "Service Area", placeholder: "e.g. Islamabad & Rawalpindi" },
  { key: "availability", label: "Availability", placeholder: "e.g. Mon–Sat, 9 AM – 8 PM" },
  { key: "experience", label: "Experience", placeholder: "e.g. 8+ Years" },
  { key: "inspection_charges", label: "Visit / Inspection Charges", placeholder: "e.g. Rs 800 per visit" },
  { key: "coverage", label: "Services Covered", placeholder: "e.g. Wiring, UPS, Solar" },
  { key: "team_size", label: "Team Size", placeholder: "e.g. 2 Technicians" },
];

const FOOD: CategoryAttributeDef[] = [
  { key: "cuisine", label: "Cuisine", placeholder: "e.g. Pakistani, Biryani, Karahi" },
  { key: "specialty", label: "Specialty", placeholder: "e.g. Chicken Biryani Family Deal" },
  { key: "serving_size", label: "Serving Size", placeholder: "e.g. 4 Persons" },
  { key: "delivery_available", label: "Delivery", placeholder: "Select delivery option", options: ["Available", "Pickup Only"] },
  { key: "min_order", label: "Minimum Order", placeholder: "e.g. Rs 1,650" },
  { key: "timings", label: "Timings", placeholder: "e.g. 11 AM – 12 AM" },
];

const JOBS: CategoryAttributeDef[] = [
  { key: "job_type", label: "Job Type", placeholder: "Select job type", options: ["Full-time", "Part-time", "Remote", "Contract", "Internship"] },
  { key: "experience_required", label: "Experience Required", placeholder: "e.g. 2+ Years" },
  { key: "education", label: "Education", placeholder: "e.g. BS CS / Equivalent" },
  { key: "positions", label: "Positions", placeholder: "e.g. 1" },
  { key: "working_hours", label: "Working Hours", placeholder: "e.g. Flexible Remote Hours" },
  { key: "skills", label: "Skills Required", placeholder: "e.g. React, Next.js, UI Design" },
];

const HEALTH: CategoryAttributeDef[] = [
  { key: "specialty", label: "Specialty", placeholder: "e.g. Paediatrics (Child Specialist)" },
  { key: "qualification", label: "Qualification", placeholder: "e.g. FCPS" },
  { key: "experience", label: "Experience", placeholder: "e.g. 12 Years" },
  { key: "timings", label: "Clinic Timings", placeholder: "e.g. 5 PM – 9 PM (Mon–Sat)" },
  { key: "clinic_hospital", label: "Clinic / Hospital", placeholder: "e.g. North Nazimabad, Karachi" },
  { key: "appointment_required", label: "Appointment", placeholder: "Select appointment type", options: ["Walk-in", "Appointment Required", "Both"] },
];

const EDUCATION: CategoryAttributeDef[] = [
  { key: "level", label: "Level", placeholder: "e.g. O/A Levels, FSc" },
  { key: "subject", label: "Subject", placeholder: "e.g. Mathematics & Physics" },
  { key: "mode", label: "Mode", placeholder: "Select mode", options: ["Home Tutoring", "Online", "On-campus", "Hybrid"] },
  { key: "experience", label: "Experience", placeholder: "e.g. 7+ Years" },
  { key: "duration", label: "Duration / Frequency", placeholder: "e.g. 2–3 sessions per week" },
  { key: "timing", label: "Timing", placeholder: "e.g. Flexible evening slots" },
];

const EVENTS: CategoryAttributeDef[] = [
  { key: "event_type", label: "Event Type", placeholder: "e.g. Marquee & Catering" },
  { key: "capacity", label: "Capacity", placeholder: "e.g. Up to 500 Guests" },
  { key: "services_included", label: "Services Included", placeholder: "e.g. Live BBQ, Decor, Valet Parking" },
  { key: "travel_available", label: "Travel / Coverage", placeholder: "e.g. Multan & Nearby" },
  { key: "booking_advance", label: "Booking Advance", placeholder: "e.g. 50% Advance" },
  { key: "team_size", label: "Team / Crew", placeholder: "e.g. 3–4 Crew Members" },
];

// Retail & Wholesale combines shop details, electronics specs and mobile specs.
const RETAIL_WHOLESALE: CategoryAttributeDef[] = [
  ...SHOPS,
  ...ELECTRONICS,
  ...MOBILES.filter(
    (def) => !SHOPS.some((s) => s.key === def.key) && !ELECTRONICS.some((e) => e.key === def.key)
  ),
];

export const CATEGORY_ATTRIBUTES: Record<string, CategoryAttributeDef[]> = {
  "retail-wholesale": RETAIL_WHOLESALE,
  automotive: CARS,
  "real-estate-property": PROPERTY,
  construction: SERVICES,
  "food-beverage": FOOD,
  healthcare: HEALTH,
  "education-training": EDUCATION,
  "fashion-lifestyle": FASHION,
  "entertainment-media": EVENTS,
  "professional-services": JOBS,
};

export function getCategoryAttributes(category: string): CategoryAttributeDef[] {
  return CATEGORY_ATTRIBUTES[category] ?? [];
}

export function sanitizeAttributes(category: string, raw: unknown): Record<string, string> {
  const defs = getCategoryAttributes(category);
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const source = raw as Record<string, unknown>;
  const clean: Record<string, string> = {};
  for (const def of defs) {
    const rawValue = source[def.key];
    const value = typeof rawValue === "string" ? rawValue.trim().slice(0, 180) : "";
    if (!value) continue;
    if (def.options && !def.options.includes(value)) continue;
    clean[def.key] = value;
  }
  return clean;
}

export function parseAttributesJson(raw: string | null | undefined): Record<string, string> {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const result: Record<string, string> = {};
    for (const [key, value] of Object.entries(parsed)) {
      if (typeof value === "string" && value.trim()) {
        result[key] = value.trim();
      }
    }
    return result;
  } catch {
    return {};
  }
}
