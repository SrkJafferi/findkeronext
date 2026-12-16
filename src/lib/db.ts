import crypto from "node:crypto";
import mysql, { type Pool, type RowDataPacket, type ResultSetHeader } from "mysql2/promise";
import { CATEGORIES, CITIES, cityToSlug } from "./constants";
import { CATEGORY_ATTRIBUTES } from "./attributes";
import { buildGlobalTaxonomyRows } from "./global-categories";

declare global {
  var __fkPool: Pool | undefined;
  var __fkMigrated: Promise<void> | undefined;
  var __fkMigratedVersion: string | undefined;
}

function getPoolConfig(): mysql.PoolOptions {
  if (process.env.DATABASE_URL) {
    return {
      uri: process.env.DATABASE_URL,
      waitForConnections: true,
      connectionLimit: 10,
      maxIdle: 5,
      idleTimeout: 60000,
      charset: "utf8mb4",
    };
  }
  return {
    host: process.env.DB_HOST || "127.0.0.1",
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || "root",
    password: process.env.DB_PASSWORD ?? "",
    database: process.env.DB_NAME || "findkero_db",
    waitForConnections: true,
    connectionLimit: 10,
    maxIdle: 5,
    idleTimeout: 60000,
    charset: "utf8mb4",
  };
}

export function getPool(): Pool {
  if (!globalThis.__fkPool) {
    globalThis.__fkPool = mysql.createPool(getPoolConfig());
  }
  return globalThis.__fkPool;
}

function hashPasswordSync(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `scrypt$${salt}$${derived}`;
}

interface Migration {
  id: string;
  run: (conn: mysql.PoolConnection) => Promise<void>;
}

const MIGRATIONS: Migration[] = [
  {
    id: "001_initial_schema",
    run: async (conn) => {
      await conn.query(`
        CREATE TABLE IF NOT EXISTS users (
          id CHAR(36) NOT NULL PRIMARY KEY,
          name VARCHAR(120) NOT NULL,
          email VARCHAR(190) NOT NULL UNIQUE,
          phone VARCHAR(30) NOT NULL,
          city VARCHAR(80) NOT NULL DEFAULT 'Karachi',
          role ENUM('buyer', 'seller', 'admin') NOT NULL DEFAULT 'buyer',
          package_tier ENUM('basic', 'featured', 'premium') NOT NULL DEFAULT 'basic',
          package_status ENUM('active', 'pending_upgrade') NOT NULL DEFAULT 'active',
          requested_package ENUM('basic', 'featured', 'premium') NULL,
          business_name VARCHAR(160) NULL,
          verified TINYINT(1) NOT NULL DEFAULT 0,
          password_hash VARCHAR(255) NOT NULL,
          created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
          INDEX idx_users_role (role),
          INDEX idx_users_pkg (package_tier)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
      `);

      await conn.query(`
        CREATE TABLE IF NOT EXISTS sessions (
          id VARCHAR(128) NOT NULL PRIMARY KEY,
          user_id CHAR(36) NOT NULL,
          expires_at DATETIME NOT NULL,
          created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
          INDEX idx_sessions_user (user_id),
          INDEX idx_sessions_exp (expires_at),
          CONSTRAINT fk_sessions_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
      `);

      await conn.query(`
        CREATE TABLE IF NOT EXISTS listings (
          id CHAR(36) NOT NULL PRIMARY KEY,
          seller_id CHAR(36) NOT NULL,
          title VARCHAR(140) NOT NULL,
          category VARCHAR(50) NOT NULL,
          city VARCHAR(80) NOT NULL,
          area VARCHAR(120) NULL,
          price BIGINT NULL,
          unit VARCHAR(60) NULL,
          item_condition ENUM('new', 'used', 'service') NOT NULL DEFAULT 'new',
          phone VARCHAR(30) NOT NULL,
          description TEXT NULL,
          images_json LONGTEXT NOT NULL,
          package_tier ENUM('basic', 'featured', 'premium') NOT NULL DEFAULT 'basic',
          status ENUM('pending', 'approved', 'rejected') NOT NULL DEFAULT 'pending',
          verified TINYINT(1) NOT NULL DEFAULT 0,
          rating DECIMAL(3,2) NOT NULL DEFAULT 0.00,
          reviews_count INT NOT NULL DEFAULT 0,
          views_count INT NOT NULL DEFAULT 0,
          is_sample TINYINT(1) NOT NULL DEFAULT 0,
          created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
          INDEX idx_listings_browse (status, package_tier, created_at),
          INDEX idx_listings_cat (category),
          INDEX idx_listings_city (city),
          INDEX idx_listings_seller (seller_id),
          CONSTRAINT fk_listings_seller FOREIGN KEY (seller_id) REFERENCES users(id) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
      `);

      await conn.query(`
        CREATE TABLE IF NOT EXISTS contact_leads (
          id CHAR(36) NOT NULL PRIMARY KEY,
          listing_id CHAR(36) NOT NULL,
          seller_id CHAR(36) NOT NULL,
          buyer_id CHAR(36) NOT NULL,
          action_type ENUM('reveal', 'call_click', 'whatsapp_click', 'inquiry') NOT NULL DEFAULT 'reveal',
          buyer_note VARCHAR(500) NULL,
          lead_status ENUM('new', 'contacted', 'closed') NOT NULL DEFAULT 'new',
          admin_note VARCHAR(500) NULL,
          reveal_count INT NOT NULL DEFAULT 1,
          created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
          last_interaction_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
          UNIQUE KEY uniq_buyer_listing (buyer_id, listing_id),
          INDEX idx_leads_seller (seller_id, created_at),
          INDEX idx_leads_created (created_at),
          INDEX idx_leads_status (lead_status),
          CONSTRAINT fk_leads_listing FOREIGN KEY (listing_id) REFERENCES listings(id) ON DELETE CASCADE,
          CONSTRAINT fk_leads_seller FOREIGN KEY (seller_id) REFERENCES users(id) ON DELETE CASCADE,
          CONSTRAINT fk_leads_buyer FOREIGN KEY (buyer_id) REFERENCES users(id) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
      `);

      await conn.query(`
        CREATE TABLE IF NOT EXISTS saved_listings (
          user_id CHAR(36) NOT NULL,
          listing_id CHAR(36) NOT NULL,
          created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
          PRIMARY KEY (user_id, listing_id),
          CONSTRAINT fk_saved_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
          CONSTRAINT fk_saved_listing FOREIGN KEY (listing_id) REFERENCES listings(id) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
      `);

      await conn.query(`
        CREATE TABLE IF NOT EXISTS package_requests (
          id CHAR(36) NOT NULL PRIMARY KEY,
          user_id CHAR(36) NOT NULL,
          requested_tier ENUM('basic', 'featured', 'premium') NOT NULL,
          payment_reference VARCHAR(160) NULL,
          notes VARCHAR(400) NULL,
          status ENUM('pending', 'approved', 'rejected') NOT NULL DEFAULT 'pending',
          created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
          reviewed_at DATETIME NULL,
          INDEX idx_pkg_req_status (status, created_at),
          CONSTRAINT fk_pkg_req_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
      `);
    },
  },
  {
    id: "002_seed_initial_data",
    run: async (conn) => {
      const [existing] = await conn.query<RowDataPacket[]>("SELECT COUNT(*) AS cnt FROM users");
      if (Number(existing[0]?.cnt ?? 0) > 0) return;

      const adminId = crypto.randomUUID();
      const premiumSellerId = crypto.randomUUID();
      const featuredSellerId = crypto.randomUUID();
      const basicSellerId = crypto.randomUUID();
      const buyerId = crypto.randomUUID();

      const adminEmail = process.env.ADMIN_EMAIL || "admin@findkero.com";
      const adminPassword = process.env.ADMIN_PASSWORD || "Admin@FindKero2026";

      await conn.query(
        `INSERT INTO users (id, name, email, phone, city, role, package_tier, business_name, verified, password_hash)
         VALUES
           (?, 'FindKero Admin', ?, '0300-0000001', 'Karachi', 'admin', 'premium', 'FindKero HQ', 1, ?),
           (?, 'Hamza Electronics & Mobiles', 'seller.premium@findkero.com', '0321-8451290', 'Lahore', 'seller', 'premium', 'Hamza Tech Hub', 1, ?),
           (?, 'Zainab Properties & Homes', 'seller.featured@findkero.com', '0300-4192837', 'Karachi', 'seller', 'featured', 'Zainab Associates', 1, ?),
           (?, 'Usman Home Solutions', 'seller.basic@findkero.com', '0333-5129044', 'Islamabad', 'seller', 'basic', 'Usman Services', 0, ?),
           (?, 'Bilal Ahmed', 'buyer@findkero.com', '0312-9876543', 'Karachi', 'buyer', 'basic', NULL, 1, ?)`,
        [
          adminId,
          adminEmail,
          hashPasswordSync(adminPassword),
          premiumSellerId,
          hashPasswordSync("Seller@12345"),
          featuredSellerId,
          hashPasswordSync("Seller@12345"),
          basicSellerId,
          hashPasswordSync("Seller@12345"),
          buyerId,
          hashPasswordSync("Buyer@12345"),
        ]
      );

      const sampleListings: Array<{
        sellerId: string;
        title: string;
        category: string;
        city: string;
        area: string;
        price: number | null;
        unit: string | null;
        condition: "new" | "used" | "service";
        phone: string;
        description: string;
        tier: "basic" | "featured" | "premium";
        verified: number;
        rating: number;
        reviews: number;
      }> = [
        {
          sellerId: premiumSellerId,
          title: "iPhone 15 Pro Max 256GB PTA Approved",
          category: "mobiles",
          city: "Lahore",
          area: "Hafeez Centre, Gulberg",
          price: 385000,
          unit: "Box pack",
          condition: "new",
          phone: "0321-8451290",
          description: "Factory sealed PTA approved iPhone 15 Pro Max Natural Titanium with official warranty and cash-on-delivery inside Lahore.",
          tier: "premium",
          verified: 1,
          rating: 4.9,
          reviews: 64,
        },
        {
          sellerId: premiumSellerId,
          title: "MacBook Pro M3 14-inch (16GB / 512GB)",
          category: "electronics",
          city: "Lahore",
          area: "Gulberg III",
          price: 445000,
          unit: "With warranty",
          condition: "new",
          phone: "0321-8451290",
          description: "Brand new Apple MacBook Pro M3 Space Black. Ideal for developers, designers, and video editors. 1-year international warranty.",
          tier: "premium",
          verified: 1,
          rating: 4.8,
          reviews: 39,
        },
        {
          sellerId: premiumSellerId,
          title: "Samsung Galaxy S24 Ultra 512GB Official PTA",
          category: "mobiles",
          city: "Karachi",
          area: "Saddar Mobile Market",
          price: 335000,
          unit: "Dual SIM",
          condition: "new",
          phone: "0321-8451290",
          description: "Official Samsung Pakistan warranty, S-Pen included, zero scratches, unopened box.",
          tier: "premium",
          verified: 1,
          rating: 4.8,
          reviews: 52,
        },
        {
          sellerId: premiumSellerId,
          title: "Haier 1.5 Ton DC Inverter AC (T3 Compressor)",
          category: "electronics",
          city: "Hyderabad",
          area: "Qasimabad",
          price: 165000,
          unit: "Free delivery",
          condition: "new",
          phone: "0321-8451290",
          description: "Energy-saving full DC inverter AC built for extreme summer heat with 10-year compressor warranty.",
          tier: "premium",
          verified: 1,
          rating: 4.7,
          reviews: 41,
        },
        {
          sellerId: featuredSellerId,
          title: "5 Marla Modern Brand New House for Sale",
          category: "property",
          city: "Lahore",
          area: "Bahria Town Sector C",
          price: 19500000,
          unit: "3 Bedrooms",
          condition: "new",
          phone: "0300-4192837",
          description: "Brand new designer 5 marla house, 3 spacious bedrooms with attached baths, solid wood doors, and tiled car porch.",
          tier: "featured",
          verified: 1,
          rating: 4.6,
          reviews: 18,
        },
        {
          sellerId: featuredSellerId,
          title: "2 Bed Luxury Apartment for Rent",
          category: "property",
          city: "Karachi",
          area: "DHA Phase 6",
          price: 85000,
          unit: "/month",
          condition: "service",
          phone: "0300-4192837",
          description: "2 bedrooms, 2 bathrooms, standby generator, dedicated basement parking, and 24/7 security.",
          tier: "featured",
          verified: 1,
          rating: 4.5,
          reviews: 27,
        },
        {
          sellerId: featuredSellerId,
          title: "Toyota Corolla Altis 1.6 Automatic 2020",
          category: "cars",
          city: "Rawalpindi",
          area: "Bahria Phase 7",
          price: 5150000,
          unit: "58,000 km",
          condition: "used",
          phone: "0300-4192837",
          description: "First owner, bumper-to-bumper genuine paint, complete Toyota service history, token taxes paid up to date.",
          tier: "featured",
          verified: 1,
          rating: 4.7,
          reviews: 15,
        },
        {
          sellerId: featuredSellerId,
          title: "Suzuki Alto VXR AGS 2022",
          category: "cars",
          city: "Faisalabad",
          area: "D Ground",
          price: 2450000,
          unit: "31,000 km",
          condition: "used",
          phone: "0300-4192837",
          description: "Single-hand home-used car, immaculate interior, biometric on the spot.",
          tier: "featured",
          verified: 1,
          rating: 4.5,
          reviews: 22,
        },
        {
          sellerId: featuredSellerId,
          title: "Noor Bridal & Festive Couture Collection",
          category: "fashion",
          city: "Lahore",
          area: "Liberty Market",
          price: 95000,
          unit: "Custom fit",
          condition: "new",
          phone: "0300-4192837",
          description: "Hand-embellished bridal and walima outfits tailored to your measurements with nationwide delivery.",
          tier: "featured",
          verified: 1,
          rating: 4.6,
          reviews: 140,
        },
        {
          sellerId: featuredSellerId,
          title: "Royal Marquee & Event Catering Package",
          category: "events",
          city: "Multan",
          area: "Bosan Road",
          price: 1200,
          unit: "per head",
          condition: "service",
          phone: "0300-4192837",
          description: "Air-conditioned hall for up to 500 guests with live BBQ, decor, and valet parking.",
          tier: "featured",
          verified: 1,
          rating: 4.4,
          reviews: 85,
        },
        {
          sellerId: basicSellerId,
          title: "Bright Spark Solar & Home Electrician",
          category: "services",
          city: "Islamabad",
          area: "G-11 Markaz",
          price: 800,
          unit: "per visit",
          condition: "service",
          phone: "0333-5129044",
          description: "Licensed technician for house wiring, UPS inverter setup, solar panel cleaning, and fault diagnostics.",
          tier: "basic",
          verified: 0,
          rating: 4.4,
          reviews: 61,
        },
        {
          sellerId: basicSellerId,
          title: "Al-Madina Fresh Grocery & Kiryana Mart",
          category: "shops",
          city: "Karachi",
          area: "Gulshan-e-Iqbal Block 13",
          price: 500,
          unit: "min order",
          condition: "new",
          phone: "0333-5129044",
          description: "Daily groceries, organic flour, spices, and fresh dairy delivered in 45 minutes.",
          tier: "basic",
          verified: 1,
          rating: 4.5,
          reviews: 212,
        },
        {
          sellerId: basicSellerId,
          title: "Student Biryani & Karahi Family Deal",
          category: "food",
          city: "Karachi",
          area: "Saddar",
          price: 1650,
          unit: "4 persons",
          condition: "new",
          phone: "0333-5129044",
          description: "Authentic Karachi chicken biryani family bucket with raita, salad, and seekh kabab platter.",
          tier: "basic",
          verified: 1,
          rating: 4.7,
          reviews: 390,
        },
        {
          sellerId: basicSellerId,
          title: "Dr. Ayesha Khan - Child Specialist (Paeds)",
          category: "health",
          city: "Karachi",
          area: "North Nazimabad",
          price: 2500,
          unit: "consultation",
          condition: "service",
          phone: "0333-5129044",
          description: "FCPS Paediatrician with 12 years experience. Evening clinic 5 PM to 9 PM Mon–Sat.",
          tier: "basic",
          verified: 1,
          rating: 4.8,
          reviews: 310,
        },
        {
          sellerId: basicSellerId,
          title: "O/A Level Maths & Physics Home Tutor",
          category: "education",
          city: "Rawalpindi",
          area: "Chaklala Scheme III",
          price: 15000,
          unit: "/month",
          condition: "service",
          phone: "0333-5129044",
          description: "Experienced STEM tutor covering Cambridge O/A Levels, FSc, and NUST NET preparation.",
          tier: "basic",
          verified: 1,
          rating: 4.7,
          reviews: 54,
        },
        {
          sellerId: basicSellerId,
          title: "Full-Stack Next.js & UI Designer (Remote)",
          category: "jobs",
          city: "Islamabad",
          area: "Blue Area",
          price: 120000,
          unit: "/month",
          condition: "service",
          phone: "0333-5129044",
          description: "Hiring a React/Next.js developer for a growing SaaS team. Flexible remote hours and annual bonus.",
          tier: "basic",
          verified: 1,
          rating: 4.3,
          reviews: 8,
        },
        {
          sellerId: basicSellerId,
          title: "Lens & Light Wedding Photography Studio",
          category: "events",
          city: "Peshawar",
          area: "Hayatabad Phase 3",
          price: 45000,
          unit: "event package",
          condition: "service",
          phone: "0333-5129044",
          description: "4K cinematic coverage, drone shots, and luxury photo album for weddings and corporate events.",
          tier: "basic",
          verified: 0,
          rating: 4.6,
          reviews: 39,
        },
        {
          sellerId: basicSellerId,
          title: "Quick Fix Plumbing & Geyser Service",
          category: "services",
          city: "Lahore",
          area: "Johar Town",
          price: 900,
          unit: "visit",
          condition: "service",
          phone: "0333-5129044",
          description: "24/7 emergency leak repair, water motor installation, and instant geyser servicing.",
          tier: "basic",
          verified: 0,
          rating: 4.3,
          reviews: 88,
        },
      ];

      let firstListingId = "";
      for (let i = 0; i < sampleListings.length; i++) {
        const item = sampleListings[i];
        const listingId = crypto.randomUUID();
        if (i === 0) firstListingId = listingId;
        await conn.query(
          `INSERT INTO listings
            (id, seller_id, title, category, city, area, price, unit, item_condition, phone, description, images_json, package_tier, status, verified, rating, reviews_count, is_sample)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '[]', ?, 'approved', ?, ?, ?, 1)`,
          [
            listingId,
            item.sellerId,
            item.title,
            item.category,
            item.city,
            item.area,
            item.price,
            item.unit,
            item.condition,
            item.phone,
            item.description,
            item.tier,
            item.verified,
            item.rating,
            item.reviews,
          ]
        );
      }

      if (firstListingId) {
        await conn.query(
          `INSERT INTO contact_leads (id, listing_id, seller_id, buyer_id, action_type, buyer_note, lead_status)
           VALUES (?, ?, ?, ?, 'reveal', 'Interested in PTA approved 256GB Natural Titanium.', 'new')`,
          [crypto.randomUUID(), firstListingId, premiumSellerId, buyerId]
        );
      }
    },
  },
  {
    id: "003_reviews_video_and_media",
    run: async (conn) => {
      await conn.query(
        "ALTER TABLE listings ADD COLUMN IF NOT EXISTS video_url VARCHAR(500) NULL AFTER images_json"
      );

      await conn.query(`
        CREATE TABLE IF NOT EXISTS listing_reviews (
          id CHAR(36) NOT NULL PRIMARY KEY,
          listing_id CHAR(36) NOT NULL,
          user_id CHAR(36) NULL,
          reviewer_name VARCHAR(120) NOT NULL,
          rating TINYINT NOT NULL,
          comment TEXT NOT NULL,
          created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
          INDEX idx_reviews_listing (listing_id, created_at),
          CONSTRAINT fk_reviews_listing FOREIGN KEY (listing_id) REFERENCES listings(id) ON DELETE CASCADE,
          CONSTRAINT fk_reviews_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
      `);

      const mediaMap: Record<string, { images: string[]; videoUrl?: string }> = {
        "iPhone 15 Pro Max 256GB PTA Approved": {
          images: ["/demo-products/iphone-15-pro-1.jpg", "/demo-products/iphone-15-pro-2.jpg"],
          videoUrl: "https://www.youtube.com/watch?v=xqyUdNxWazA",
        },
        "MacBook Pro M3 14-inch (16GB / 512GB)": {
          images: ["/demo-products/macbook-pro-1.jpg", "/demo-products/macbook-pro-2.jpg"],
          videoUrl: "https://www.youtube.com/watch?v=0pg_Y41WAaE",
        },
        "Samsung Galaxy S24 Ultra 512GB Official PTA": {
          images: ["/demo-products/samsung-s24-1.jpg", "/demo-products/samsung-s24-2.jpg"],
        },
        "Haier 1.5 Ton DC Inverter AC (T3 Compressor)": {
          images: ["/demo-products/inverter-ac-1.jpg"],
        },
        "5 Marla Modern Brand New House for Sale": {
          images: ["/demo-products/house-5marla-1.jpg", "/demo-products/house-5marla-2.jpg"],
        },
        "2 Bed Luxury Apartment for Rent": {
          images: ["/demo-products/apartment-dha-1.jpg", "/demo-products/apartment-dha-2.jpg"],
        },
        "Toyota Corolla Altis 1.6 Automatic 2020": {
          images: ["/demo-products/corolla-2020-1.jpg", "/demo-products/corolla-2020-2.jpg"],
        },
        "Suzuki Alto VXR AGS 2022": {
          images: ["/demo-products/alto-2022-1.jpg"],
        },
        "Noor Bridal & Festive Couture Collection": {
          images: ["/demo-products/bridal-couture-1.jpg"],
        },
        "Royal Marquee & Event Catering Package": {
          images: ["/demo-products/marquee-catering-1.jpg"],
        },
        "Bright Spark Solar & Home Electrician": {
          images: ["/demo-products/solar-electric-1.jpg"],
        },
        "Al-Madina Fresh Grocery & Kiryana Mart": {
          images: ["/demo-products/grocery-mart-1.jpg"],
        },
        "Student Biryani & Karahi Family Deal": {
          images: ["/demo-products/biryani-deal-1.jpg"],
        },
        "Dr. Ayesha Khan - Child Specialist (Paeds)": {
          images: ["/demo-products/clinic-paeds-1.jpg"],
        },
        "O/A Level Maths & Physics Home Tutor": {
          images: ["/demo-products/maths-tutor-1.jpg"],
        },
        "Full-Stack Next.js & UI Designer (Remote)": {
          images: ["/demo-products/remote-dev-job-1.jpg"],
        },
        "Lens & Light Wedding Photography Studio": {
          images: ["/demo-products/wedding-photo-1.jpg"],
        },
        "Quick Fix Plumbing & Geyser Service": {
          images: ["/demo-products/plumbing-service-1.jpg"],
        },
      };

      const [listingRows] = await conn.query<RowDataPacket[]>(
        "SELECT id, title, category FROM listings"
      );

      const sampleReviewsPool = [
        { name: "Ahmed Raza", rating: 5, comment: "Genuine product and exact condition as described. Smooth deal!" },
        { name: "Sana Tariq", rating: 5, comment: "Very responsive seller, quick reply on WhatsApp and fair price." },
        { name: "Usman Farooq", rating: 4, comment: "Good quality and reliable service. Would recommend to others." },
        { name: "Ayesha Siddiqui", rating: 5, comment: "Verified listing, had a great experience dealing directly." },
      ];

      for (let idx = 0; idx < listingRows.length; idx++) {
        const row = listingRows[idx];
        const title = String(row.title);
        const media = mediaMap[title];
        if (media) {
          await conn.query(
            "UPDATE listings SET images_json = ?, video_url = COALESCE(video_url, ?) WHERE id = ?",
            [JSON.stringify(media.images), media.videoUrl ?? null, row.id]
          );
        }

        const [revCountRows] = await conn.query<RowDataPacket[]>(
          "SELECT COUNT(*) AS cnt FROM listing_reviews WHERE listing_id = ?",
          [row.id]
        );
        if (Number(revCountRows[0]?.cnt ?? 0) === 0) {
          const r1 = sampleReviewsPool[idx % sampleReviewsPool.length];
          const r2 = sampleReviewsPool[(idx + 1) % sampleReviewsPool.length];
          await conn.query(
            `INSERT INTO listing_reviews (id, listing_id, reviewer_name, rating, comment)
             VALUES (?, ?, ?, ?, ?), (?, ?, ?, ?, ?)`,
            [
              crypto.randomUUID(),
              row.id,
              r1.name,
              r1.rating,
              r1.comment,
              crypto.randomUUID(),
              row.id,
              r2.name,
              r2.rating,
              r2.comment,
            ]
          );
        }
      }
    },
  },
  {
    id: "004_extra_listings_and_premium_carousel",
    run: async (conn) => {
      const [sellerRows] = await conn.query<RowDataPacket[]>(
        "SELECT id FROM users WHERE role = 'seller' AND package_tier = 'premium' LIMIT 1"
      );
      const [fallbackRows] = await conn.query<RowDataPacket[]>(
        "SELECT id FROM users WHERE role IN ('seller', 'admin') LIMIT 1"
      );
      const sellerId = String(sellerRows[0]?.id || fallbackRows[0]?.id || "");
      if (!sellerId) return;

      const extraListings = [
        {
          title: "Apple Watch Ultra 2 Titanium GPS + Cellular",
          category: "electronics",
          city: "Islamabad",
          area: "F-7 Markaz",
          price: 225000,
          unit: "Box pack",
          condition: "new",
          phone: "0321-8451290",
          description:
            "49mm Aerospace Titanium case with Alpine Loop, 36-hour battery life, dual-frequency GPS, and 1-year Apple warranty.",
          images: ["/demo-products/smartwatch-1.jpg"],
          rating: 4.9,
          reviews: 28,
        },
        {
          title: "RTX 4070 Custom Gaming & Workstation PC",
          category: "electronics",
          city: "Karachi",
          area: "Naz Plaza, Saddar",
          price: 365000,
          unit: "Complete build",
          condition: "new",
          phone: "0321-8451290",
          description:
            "Intel Core i7 14th Gen, RTX 4070 12GB, 32GB DDR5 RAM, 1TB NVMe Gen4 SSD, liquid cooled with 2-year local warranty.",
          images: ["/demo-products/gaming-pc-1.jpg"],
          rating: 4.8,
          reviews: 19,
        },
      ];

      for (const item of extraListings) {
        const [exists] = await conn.query<RowDataPacket[]>(
          "SELECT id FROM listings WHERE title = ? LIMIT 1",
          [item.title]
        );
        if (exists.length > 0) continue;

        const id = crypto.randomUUID();
        await conn.query(
          `INSERT INTO listings
            (id, seller_id, title, category, city, area, price, unit, item_condition, phone, description, images_json, package_tier, status, verified, rating, reviews_count, is_sample)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'premium', 'approved', 1, ?, ?, 1)`,
          [
            id,
            sellerId,
            item.title,
            item.category,
            item.city,
            item.area,
            item.price,
            item.unit,
            item.condition,
            item.phone,
            item.description,
            JSON.stringify(item.images),
            item.rating,
            item.reviews,
          ]
        );

        await conn.query(
          `INSERT INTO listing_reviews (id, listing_id, reviewer_name, rating, comment)
           VALUES (?, ?, 'Hassan Raza', 5, 'Brand new sealed unit, tested on the spot. Highly recommended!'),
                  (?, ?, 'Zainab Malik', 5, 'Great build quality and genuine warranty from the seller.')`,
          [crypto.randomUUID(), id, crypto.randomUUID(), id]
        );
      }

      // Promote 2 flagship listings to Premium so Premium Spotlight has 8 products total
      await conn.query(
        `UPDATE listings
         SET package_tier = 'premium', verified = 1
         WHERE title IN (
           '5 Marla Modern Brand New House for Sale',
           'Toyota Corolla Altis 1.6 Automatic 2020'
         )`
      );
    },
  },
  {
    id: "005_package_receipts",
    run: async (conn) => {
      await conn.query(
        "ALTER TABLE package_requests ADD COLUMN IF NOT EXISTS payment_method VARCHAR(60) NULL AFTER requested_tier"
      );
      await conn.query(
        "ALTER TABLE package_requests ADD COLUMN IF NOT EXISTS receipt_url VARCHAR(500) NULL AFTER payment_reference"
      );
    },
  },
  {
    id: "006_attributes_inquiries_reports",
    run: async (conn) => {
      await conn.query(
        "ALTER TABLE listings ADD COLUMN IF NOT EXISTS attributes_json LONGTEXT NULL AFTER video_url"
      );
      await conn.query(
        "ALTER TABLE contact_leads MODIFY COLUMN action_type ENUM('reveal', 'call_click', 'whatsapp_click', 'inquiry', 'offer') NOT NULL DEFAULT 'reveal'"
      );
      await conn.query(
        "ALTER TABLE contact_leads ADD COLUMN IF NOT EXISTS offer_amount BIGINT NULL AFTER buyer_note"
      );

      await conn.query(`
        CREATE TABLE IF NOT EXISTS listing_reports (
          id CHAR(36) NOT NULL PRIMARY KEY,
          listing_id CHAR(36) NOT NULL,
          reporter_id CHAR(36) NOT NULL,
          reason VARCHAR(80) NOT NULL,
          details VARCHAR(500) NULL,
          status ENUM('open', 'reviewed', 'dismissed') NOT NULL DEFAULT 'open',
          created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
          resolved_at DATETIME NULL,
          INDEX idx_reports_status (status, created_at),
          INDEX idx_reports_listing (listing_id),
          CONSTRAINT fk_reports_listing FOREIGN KEY (listing_id) REFERENCES listings(id) ON DELETE CASCADE,
          CONSTRAINT fk_reports_reporter FOREIGN KEY (reporter_id) REFERENCES users(id) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
      `);

      const attributeSeeds: Record<string, Record<string, string>> = {
        "iPhone 15 Pro Max 256GB PTA Approved": {
          pta_status: "PTA Approved",
          storage: "256GB",
          ram: "8GB",
          battery_health: "100% (New)",
          warranty: "1 Year Official Warranty",
          box_pack: "Box Pack · Original Charger",
        },
        "MacBook Pro M3 14-inch (16GB / 512GB)": {
          brand: "Apple",
          model: "MacBook Pro M3 14-inch",
          key_specs: "Apple M3 · 16GB RAM · 512GB SSD",
          warranty: "1 Year International Warranty",
          box_pack: "Box Pack",
          accessories: "Space Black · Charger Included",
        },
        "Samsung Galaxy S24 Ultra 512GB Official PTA": {
          pta_status: "PTA Approved",
          storage: "512GB",
          ram: "12GB",
          battery_health: "100% (New)",
          warranty: "Official Samsung Pakistan Warranty",
          box_pack: "Unopened Box Pack · S-Pen Included",
        },
        "Haier 1.5 Ton DC Inverter AC (T3 Compressor)": {
          brand: "Haier",
          model: "1.5 Ton DC Inverter (T3)",
          key_specs: "Full DC Inverter · T3 Compressor",
          warranty: "10 Year Compressor Warranty",
          box_pack: "Free Delivery Included",
          accessories: "Remote · Installation Kit",
        },
        "5 Marla Modern Brand New House for Sale": {
          property_type: "House",
          bedrooms: "3",
          bathrooms: "3",
          covered_area: "5 Marla",
          parking: "Car Porch",
          features: "Solid Wood Doors · Attached Baths · Tiled Car Porch",
        },
        "2 Bed Luxury Apartment for Rent": {
          property_type: "Flat / Apartment",
          bedrooms: "2",
          bathrooms: "2",
          covered_area: "DHA Phase 6, Karachi",
          parking: "Basement Parking",
          features: "Standby Generator · 24/7 Security",
        },
        "Toyota Corolla Altis 1.6 Automatic 2020": {
          model_year: "2020",
          mileage: "58,000 km",
          transmission: "Automatic",
          fuel_type: "Petrol",
          engine_capacity: "1600cc",
          documents: "Complete File · Token Paid · 1st Owner",
        },
        "Suzuki Alto VXR AGS 2022": {
          model_year: "2022",
          mileage: "31,000 km",
          transmission: "Automatic",
          fuel_type: "Petrol",
          engine_capacity: "660cc",
          documents: "Biometric Ready · Single Hand Used",
        },
        "Noor Bridal & Festive Couture Collection": {
          brand: "Noor Couture",
          size: "Custom Fit",
          fabric: "Hand-Embellished Fabric",
          color: "As per design",
          stitching: "Custom Stitched",
          pieces: "Bridal / Walima Set",
        },
        "Royal Marquee & Event Catering Package": {
          event_type: "Marquee & Catering",
          capacity: "Up to 500 Guests",
          services_included: "Live BBQ · Decor · Valet Parking",
          travel_available: "Multan & Nearby",
          booking_advance: "50% Advance",
          team_size: "Full Event Crew",
        },
        "Bright Spark Solar & Home Electrician": {
          service_area: "Islamabad & Rawalpindi",
          availability: "Mon–Sat, 9 AM – 8 PM",
          experience: "8+ Years",
          inspection_charges: "Rs 800 per visit",
          coverage: "House Wiring · UPS Inverter · Solar Cleaning",
          team_size: "2 Technicians",
        },
        "Al-Madina Fresh Grocery & Kiryana Mart": {
          business_type: "Grocery & Kiryana Store",
          established_year: "2015",
          payment_methods: "Cash · Easypaisa · JazzCash",
          delivery: "45-Minute Delivery",
          min_order: "Rs 500",
          opening_hours: "9 AM – 11 PM Daily",
        },
        "Student Biryani & Karahi Family Deal": {
          cuisine: "Pakistani · Biryani · Karahi",
          specialty: "Chicken Biryani Family Bucket",
          serving_size: "4 Persons",
          delivery_available: "Available",
          min_order: "Rs 1,650",
          timings: "11 AM – 12 AM",
        },
        "Dr. Ayesha Khan - Child Specialist (Paeds)": {
          specialty: "Paediatrics (Child Specialist)",
          qualification: "FCPS Paediatrics",
          experience: "12 Years",
          timings: "Evening Clinic 5 PM – 9 PM (Mon–Sat)",
          clinic_hospital: "North Nazimabad, Karachi",
          appointment_required: "Both",
        },
        "O/A Level Maths & Physics Home Tutor": {
          level: "O/A Levels · FSc · NUST NET",
          subject: "Mathematics & Physics",
          mode: "Home Tutoring",
          experience: "7+ Years",
          duration: "2–3 Sessions / Week",
          timing: "Flexible Evening Slots",
        },
        "Full-Stack Next.js & UI Designer (Remote)": {
          job_type: "Remote",
          experience_required: "2+ Years",
          education: "BS CS / Equivalent",
          positions: "1",
          working_hours: "Flexible Remote Hours",
          skills: "React · Next.js · UI Design",
        },
        "Lens & Light Wedding Photography Studio": {
          event_type: "Wedding & Corporate Photography",
          capacity: "Full-Day Coverage",
          services_included: "4K Cinematic Video · Drone Shots · Luxury Album",
          travel_available: "Peshawar & Nearby",
          booking_advance: "30% Advance",
          team_size: "3–4 Crew Members",
        },
        "Quick Fix Plumbing & Geyser Service": {
          service_area: "Lahore · Johar Town & Nearby",
          availability: "24/7 Emergency",
          experience: "10+ Years",
          inspection_charges: "Rs 900 per visit",
          coverage: "Leak Repair · Water Motor · Geyser Service",
          team_size: "4 Technicians",
        },
        "Apple Watch Ultra 2 Titanium GPS + Cellular": {
          brand: "Apple",
          model: "Watch Ultra 2 (49mm Titanium)",
          key_specs: "GPS + Cellular · Alpine Loop · 36-Hour Battery",
          warranty: "1 Year Apple Warranty",
          box_pack: "Box Pack",
          accessories: "Alpine Loop Band · Magnetic Charger",
        },
        "RTX 4070 Custom Gaming & Workstation PC": {
          brand: "Custom Build",
          model: "RTX 4070 Gaming & Workstation PC",
          key_specs: "Intel Core i7 14th Gen · RTX 4070 12GB · 32GB DDR5 · 1TB NVMe Gen4",
          warranty: "2 Year Local Warranty",
          box_pack: "Complete Build",
          accessories: "Liquid Cooler · RGB Casing",
        },
      };

      for (const [title, attrs] of Object.entries(attributeSeeds)) {
        await conn.query(
          "UPDATE listings SET attributes_json = ? WHERE title = ? AND (attributes_json IS NULL OR attributes_json = '')",
          [JSON.stringify(attrs), title]
        );
      }
    },
  },
  {
    id: "007_password_resets_review_rules",
    run: async (conn) => {
      await conn.query(`
        CREATE TABLE IF NOT EXISTS password_resets (
          id CHAR(36) NOT NULL PRIMARY KEY,
          user_id CHAR(36) NOT NULL,
          token_hash CHAR(64) NOT NULL UNIQUE,
          expires_at DATETIME NOT NULL,
          used_at DATETIME NULL,
          created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
          INDEX idx_password_resets_user (user_id),
          INDEX idx_password_resets_exp (expires_at),
          CONSTRAINT fk_password_resets_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
      `);

      const [existingIdx] = await conn.query<RowDataPacket[]>(
        `SELECT 1 FROM information_schema.statistics
         WHERE table_schema = DATABASE()
           AND table_name = 'listing_reviews'
           AND index_name = 'uniq_review_user_listing'
         LIMIT 1`
      );
      if (existingIdx.length === 0) {
        await conn.query(
          `DELETE r1 FROM listing_reviews r1
           JOIN listing_reviews r2
             ON r1.listing_id = r2.listing_id
            AND r1.user_id = r2.user_id
            AND r1.user_id IS NOT NULL
            AND (r1.created_at < r2.created_at OR (r1.created_at = r2.created_at AND r1.id < r2.id))`
        );
        await conn.query(
          "ALTER TABLE listing_reviews ADD UNIQUE KEY uniq_review_user_listing (listing_id, user_id)"
        );
      }
    },
  },
  {
    id: "008_amanat_shield_maker_business",
    run: async (conn) => {
      const sellerEmail = "amanatashield@gmail.com";
      const sellerPhone = "0300-5314504";

      const [existingUsers] = await conn.query<RowDataPacket[]>(
        "SELECT id FROM users WHERE email = ? LIMIT 1",
        [sellerEmail]
      );
      let sellerId = existingUsers[0]?.id ? String(existingUsers[0].id) : "";
      if (!sellerId) {
        sellerId = crypto.randomUUID();
        await conn.query(
          `INSERT INTO users
            (id, name, email, phone, city, role, package_tier, package_status, business_name, verified, password_hash)
           VALUES (?, 'Zulfiqar Ali', ?, ?, 'Rawalpindi', 'seller', 'featured', 'active', 'Amanat Shield Maker', 1, ?)`,
          [sellerId, sellerEmail, sellerPhone, hashPasswordSync("Amanat@12345")]
        );
      }

      const area = "416 E Chota Babu, Saddar, Rawalpindi Cantt";
      const services: Array<{
        title: string;
        unit: string;
        businessType: string;
        description: string;
        images: string[];
      }> = [
        {
          title: "Custom Key Chain & Molding Badge Maker",
          unit: "Custom order",
          businessType: "Key Chains & Molding Badges",
          images: ["/amanat-shield/key-chain-1.jpg", "/amanat-shield/key-chain-2.jpg"],
          description:
            "Amanat Shield Maker crafts custom key chains (keychain) and molding badges in Rawalpindi Cantt. Personalised keychains for schools, companies, events, and gifts with laser engraving. Custom orders welcome. Call 0300-5314504.",
        },
        {
          title: "Custom Medals, Awards & Trophies – Trophy Engraving",
          unit: "Custom order",
          businessType: "Medals, Awards & Trophies",
          images: ["/amanat-shield/medals-1.jpg", "/amanat-shield/trophies-1.jpg"],
          description:
            "Custom medals, awards, and trophies including trophy engraving by Amanat Shield Maker in Rawalpindi Cantt. Ideal for schools, sports events, offices, and ceremonies, engraved with names, logos, and titles. Call 0300-5314504 for custom orders.",
        },
        {
          title: "Crystal Shields & Plastic Shields with Laser Engraving",
          unit: "Custom order",
          businessType: "Crystal & Plastic Shields",
          images: ["/amanat-shield/crystal-shield-1.jpg", "/amanat-shield/plastic-shield-1.jpg"],
          description:
            "Crystal shields, plastic shields, and laser-engraved mementos crafted by Amanat Shield Maker, Rawalpindi Cantt. Perfect for recognition and corporate gifts with custom text and logos. Call 0300-5314504 for custom orders.",
        },
        {
          title: "Brass & Steel Name Plates – Etching & Screen Printing",
          unit: "Custom order",
          businessType: "Name Plates & Etching",
          images: ["/amanat-shield/name-plates-1.jpg", "/amanat-shield/engraving-1.jpg"],
          description:
            "Custom brass and steel name plates (nameplates), etching, and screen printing by Amanat Shield Maker in Rawalpindi Cantt. Office name plates, door plates, industrial labels, and signage made to order. Call 0300-5314504 for custom orders.",
        },
        {
          title: "Handicrafts, Wooden & Metal Mugs & Custom T-Shirts",
          unit: "Custom order",
          businessType: "Handicrafts, Mugs & T-Shirts",
          images: ["/amanat-shield/mugs-1.jpg", "/amanat-shield/tshirts-1.jpg"],
          description:
            "Handicrafts, wooden and metal mugs, and custom printed T-shirts (tshirt) from Amanat Shield Maker, Rawalpindi Cantt. Great for corporate gifts, events, and souvenirs with your logo or design. Call 0300-5314504 for custom orders.",
        },
      ];

      for (const item of services) {
        const [exists] = await conn.query<RowDataPacket[]>(
          "SELECT id FROM listings WHERE seller_id = ? AND title = ? LIMIT 1",
          [sellerId, item.title]
        );
        if (exists.length > 0) continue;
        await conn.query(
          `INSERT INTO listings
            (id, seller_id, title, category, city, area, price, unit, item_condition, phone, description, images_json, video_url, attributes_json, package_tier, status, verified, is_sample)
           VALUES (?, ?, ?, 'shops', 'Rawalpindi', ?, NULL, ?, 'new', ?, ?, ?, NULL, ?, 'featured', 'approved', 1, 0)`,
          [
            crypto.randomUUID(),
            sellerId,
            item.title,
            area,
            item.unit,
            sellerPhone,
            item.description,
            JSON.stringify(item.images),
            JSON.stringify({ business_type: item.businessType }),
          ]
        );
      }
    },
  },
  {
    id: "009_stores_packages_notifications",
    run: async (conn) => {
      await conn.query(
        "ALTER TABLE users ADD COLUMN IF NOT EXISTS store_slug VARCHAR(160) NULL AFTER business_name"
      );
      await conn.query("ALTER TABLE users ADD COLUMN IF NOT EXISTS logo_url VARCHAR(500) NULL AFTER store_slug");
      await conn.query("ALTER TABLE users ADD COLUMN IF NOT EXISTS about TEXT NULL AFTER logo_url");
      await conn.query("ALTER TABLE users ADD COLUMN IF NOT EXISTS address VARCHAR(255) NULL AFTER about");
      await conn.query(
        "ALTER TABLE users ADD COLUMN IF NOT EXISTS opening_hours VARCHAR(160) NULL AFTER address"
      );
      await conn.query("ALTER TABLE users ADD COLUMN IF NOT EXISTS map_url VARCHAR(500) NULL AFTER opening_hours");
      await conn.query(
        "ALTER TABLE users ADD COLUMN IF NOT EXISTS package_started_at DATETIME NULL AFTER package_status"
      );
      await conn.query(
        "ALTER TABLE users ADD COLUMN IF NOT EXISTS package_expires_at DATETIME NULL AFTER package_started_at"
      );

      const [slugIdx] = await conn.query<RowDataPacket[]>(
        `SELECT 1 FROM information_schema.statistics
         WHERE table_schema = DATABASE() AND table_name = 'users' AND index_name = 'uniq_users_store_slug'
         LIMIT 1`
      );
      if (slugIdx.length === 0) {
        await conn.query("ALTER TABLE users ADD UNIQUE KEY uniq_users_store_slug (store_slug)");
      }

      await conn.query(
        "ALTER TABLE listings MODIFY COLUMN status ENUM('pending', 'approved', 'rejected', 'sold') NOT NULL DEFAULT 'pending'"
      );
      await conn.query(
        "ALTER TABLE listings ADD COLUMN IF NOT EXISTS sold_at DATETIME NULL AFTER status"
      );

      await conn.query(`
        CREATE TABLE IF NOT EXISTS package_invoices (
          id CHAR(36) NOT NULL PRIMARY KEY,
          invoice_no VARCHAR(40) NOT NULL UNIQUE,
          user_id CHAR(36) NOT NULL,
          request_id CHAR(36) NULL,
          package_tier ENUM('basic', 'featured', 'premium') NOT NULL,
          amount BIGINT NOT NULL DEFAULT 0,
          payment_method VARCHAR(60) NULL,
          payment_reference VARCHAR(160) NULL,
          period_start DATETIME NOT NULL,
          period_end DATETIME NOT NULL,
          status ENUM('paid', 'pending', 'void') NOT NULL DEFAULT 'paid',
          created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
          INDEX idx_invoices_user (user_id, created_at),
          CONSTRAINT fk_invoices_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
      `);

      await conn.query(`
        CREATE TABLE IF NOT EXISTS notifications (
          id CHAR(36) NOT NULL PRIMARY KEY,
          user_id CHAR(36) NOT NULL,
          type VARCHAR(40) NOT NULL DEFAULT 'system',
          title VARCHAR(180) NOT NULL,
          message VARCHAR(500) NOT NULL,
          link VARCHAR(300) NULL,
          is_read TINYINT(1) NOT NULL DEFAULT 0,
          created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
          INDEX idx_notifications_user (user_id, is_read, created_at),
          CONSTRAINT fk_notifications_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
      `);

      const slugify = (input: string) =>
        input
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-+|-+$/g, "")
          .slice(0, 80) || "store";

      const [sellerRows] = await conn.query<
        (RowDataPacket & { id: string; name: string; business_name: string | null; city: string })[]
      >(
        "SELECT id, name, business_name, city FROM users WHERE role IN ('seller', 'admin') AND store_slug IS NULL"
      );
      const [existingSlugRows] = await conn.query<(RowDataPacket & { store_slug: string })[]>(
        "SELECT store_slug FROM users WHERE store_slug IS NOT NULL"
      );
      const usedSlugs = new Set(existingSlugRows.map((r) => String(r.store_slug)));
      for (const seller of sellerRows) {
        const base = slugify(seller.business_name || seller.name);
        let slug = base;
        let suffix = 2;
        while (usedSlugs.has(slug)) {
          slug = `${base.slice(0, 74)}-${suffix}`;
          suffix += 1;
        }
        usedSlugs.add(slug);
        await conn.query(
          "UPDATE users SET store_slug = ?, address = COALESCE(address, ?) WHERE id = ?",
          [slug, `${seller.city}, Pakistan`, seller.id]
        );
      }

      const storeProfiles: Record<
        string,
        { about: string; address: string; openingHours: string | null; logoUrl: string | null }
      > = {
        "amanatashield@gmail.com": {
          about:
            "Amanat Shield Maker is a Rawalpindi Cantt based awards and custom gifts workshop. We create medals, name plates, handicrafts, awards, trophies, brass and steel etching, screen printing, crystal shields, plastic shields, laser engraving, molding badges, key chains, wooden and metal mugs, and custom T-shirts.",
          address: "416 E Chota Babu, Saddar, Rawalpindi Cantt",
          openingHours: null,
          logoUrl: "/amanat-shield/logo.jpg",
        },
        "seller.premium@findkero.com": {
          about:
            "Hamza Tech Hub is a premium electronics and mobile store in Lahore offering PTA approved smartphones, laptops, smartwatches, gaming PCs, and home appliances with official warranty.",
          address: "Hafeez Centre, Gulberg, Lahore",
          openingHours: "Mon - Sat, 11:00 AM - 9:00 PM",
          logoUrl: null,
        },
        "seller.featured@findkero.com": {
          about:
            "Zainab Associates helps families and investors buy, sell, and rent homes, apartments, and vehicles across Karachi, Lahore, Rawalpindi, and Faisalabad with verified documentation support.",
          address: "DHA Phase 6, Karachi",
          openingHours: "Mon - Sat, 10:00 AM - 7:00 PM",
          logoUrl: null,
        },
        "seller.basic@findkero.com": {
          about:
            "Usman Services provides trusted home services, grocery delivery, food deals, tutoring, and local business listings across Islamabad and Rawalpindi.",
          address: "G-11 Markaz, Islamabad",
          openingHours: "Mon - Sat, 9:00 AM - 8:00 PM",
          logoUrl: null,
        },
      };
      for (const [email, profile] of Object.entries(storeProfiles)) {
        await conn.query(
          `UPDATE users
           SET about = COALESCE(about, ?),
               address = COALESCE(?, address),
               opening_hours = COALESCE(opening_hours, ?),
               logo_url = COALESCE(logo_url, ?)
           WHERE email = ?`,
          [profile.about, profile.address, profile.openingHours, profile.logoUrl, email]
        );
      }

      const prices: Record<string, number> = { featured: 500, premium: 1500 };
      const [paidSellers] = await conn.query<
        (RowDataPacket & {
          id: string;
          package_tier: string;
          package_started_at: Date | null;
          package_expires_at: Date | null;
        })[]
      >(
        "SELECT id, package_tier, package_started_at, package_expires_at FROM users WHERE role = 'seller' AND package_tier IN ('featured', 'premium')"
      );
      const now = Date.now();
      let invoiceCounter = 1;
      const year = new Date().getFullYear();
      for (const seller of paidSellers) {
        const start = seller.package_started_at
          ? new Date(seller.package_started_at)
          : new Date(now - 5 * 86400000);
        const end = seller.package_expires_at
          ? new Date(seller.package_expires_at)
          : new Date(start.getTime() + 30 * 86400000);
        if (!seller.package_started_at || !seller.package_expires_at) {
          await conn.query(
            "UPDATE users SET package_started_at = ?, package_expires_at = ? WHERE id = ?",
            [start, end, seller.id]
          );
        }
        const [existingInv] = await conn.query<RowDataPacket[]>(
          "SELECT id FROM package_invoices WHERE user_id = ? LIMIT 1",
          [seller.id]
        );
        if (existingInv.length === 0) {
          const invoiceNo = `FK-${year}-${String(invoiceCounter).padStart(4, "0")}`;
          invoiceCounter += 1;
          await conn.query(
            `INSERT INTO package_invoices
              (id, invoice_no, user_id, package_tier, amount, payment_method, period_start, period_end, status)
             VALUES (?, ?, ?, ?, ?, 'Seed / Bank Transfer', ?, ?, 'paid')`,
            [
              crypto.randomUUID(),
              invoiceNo,
              seller.id,
              seller.package_tier,
              prices[seller.package_tier] ?? 0,
              start,
              end,
            ]
          );
        }
      }
    },
  },
  {
    id: "010_packages_addons_ads_core_flows",
    run: async (conn) => {
      await conn.query(
        "ALTER TABLE listings ADD COLUMN IF NOT EXISTS boost_until DATETIME NULL AFTER verified"
      );
      await conn.query(
        "ALTER TABLE listings ADD COLUMN IF NOT EXISTS spotlight_until DATETIME NULL AFTER boost_until"
      );
      await conn.query(
        "ALTER TABLE package_requests ADD COLUMN IF NOT EXISTS billing_cycle ENUM('monthly','annual') NOT NULL DEFAULT 'monthly' AFTER requested_tier"
      );
      await conn.query(
        "ALTER TABLE package_invoices ADD COLUMN IF NOT EXISTS billing_cycle ENUM('monthly','annual') NOT NULL DEFAULT 'monthly' AFTER package_tier"
      );
      await conn.query(
        "ALTER TABLE contact_leads ADD COLUMN IF NOT EXISTS offer_status ENUM('none','pending','accepted','rejected','countered') NOT NULL DEFAULT 'none' AFTER offer_amount"
      );
      await conn.query(
        "ALTER TABLE contact_leads ADD COLUMN IF NOT EXISTS counter_amount BIGINT NULL AFTER offer_status"
      );
      await conn.query(
        "ALTER TABLE contact_leads ADD COLUMN IF NOT EXISTS offer_responded_at DATETIME NULL AFTER counter_amount"
      );

      await conn.query(`
        CREATE TABLE IF NOT EXISTS addon_orders (
          id CHAR(36) NOT NULL PRIMARY KEY,
          user_id CHAR(36) NOT NULL,
          listing_id CHAR(36) NOT NULL,
          addon_id VARCHAR(40) NOT NULL,
          amount BIGINT NOT NULL DEFAULT 0,
          payment_method VARCHAR(60) NULL,
          payment_reference VARCHAR(160) NULL,
          receipt_url VARCHAR(500) NULL,
          notes VARCHAR(400) NULL,
          status ENUM('pending','approved','rejected') NOT NULL DEFAULT 'pending',
          created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
          reviewed_at DATETIME NULL,
          INDEX idx_addon_status (status, created_at),
          INDEX idx_addon_user (user_id, created_at),
          CONSTRAINT fk_addon_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
          CONSTRAINT fk_addon_listing FOREIGN KEY (listing_id) REFERENCES listings(id) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
      `);

      await conn.query(`
        CREATE TABLE IF NOT EXISTS advertisements (
          id CHAR(36) NOT NULL PRIMARY KEY,
          title VARCHAR(160) NOT NULL,
          description VARCHAR(400) NULL,
          cta_text VARCHAR(60) NULL,
          link_url VARCHAR(500) NOT NULL,
          image_url VARCHAR(500) NULL,
          placement ENUM('home_footer','listing_detail') NOT NULL,
          is_active TINYINT(1) NOT NULL DEFAULT 1,
          created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
          INDEX idx_ads_slot (placement, is_active, created_at)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
      `);

      // Align seeded invoices with the new affordable plan prices
      await conn.query(
        "UPDATE package_invoices SET amount = CASE package_tier WHEN 'featured' THEN 500 WHEN 'premium' THEN 1500 ELSE amount END WHERE payment_method = 'Seed / Bank Transfer'"
      );

      // Move demo seller with many listings from Basic to Pro Seller
      const [demoSeller] = await conn.query<
        (RowDataPacket & { id: string; package_tier: string })[]
      >("SELECT id, package_tier FROM users WHERE email = 'seller.basic@findkero.com' LIMIT 1");
      if (demoSeller[0] && demoSeller[0].package_tier === "basic") {
        const sellerId = demoSeller[0].id;
        const start = new Date(Date.now() - 5 * 86400000);
        const end = new Date(start.getTime() + 30 * 86400000);
        await conn.query(
          "UPDATE users SET package_tier = 'featured', package_status = 'active', requested_package = NULL, package_started_at = ?, package_expires_at = ?, verified = 1 WHERE id = ?",
          [start, end, sellerId]
        );
        await conn.query(
          "UPDATE listings SET package_tier = 'featured', verified = 1 WHERE seller_id = ?",
          [sellerId]
        );
        const [existingInv] = await conn.query<RowDataPacket[]>(
          "SELECT id FROM package_invoices WHERE user_id = ? LIMIT 1",
          [sellerId]
        );
        if (existingInv.length === 0) {
          const year = new Date().getFullYear();
          const [cntRows] = await conn.query<(RowDataPacket & { cnt: number })[]>(
            "SELECT COUNT(*) AS cnt FROM package_invoices"
          );
          let seq = Number(cntRows[0]?.cnt ?? 0) + 1;
          let invoiceNo = `FK-${year}-${String(seq).padStart(4, "0")}`;
          for (;;) {
            const [dup] = await conn.query<RowDataPacket[]>(
              "SELECT id FROM package_invoices WHERE invoice_no = ? LIMIT 1",
              [invoiceNo]
            );
            if (dup.length === 0) break;
            seq += 1;
            invoiceNo = `FK-${year}-${String(seq).padStart(4, "0")}`;
          }
          await conn.query(
            `INSERT INTO package_invoices
              (id, invoice_no, user_id, package_tier, billing_cycle, amount, payment_method, period_start, period_end, status)
             VALUES (?, ?, ?, 'featured', 'monthly', 500, 'Seed / Bank Transfer', ?, ?, 'paid')`,
            [crypto.randomUUID(), invoiceNo, sellerId, start, end]
          );
        }
      }

      const [adCount] = await conn.query<(RowDataPacket & { cnt: number })[]>(
        "SELECT COUNT(*) AS cnt FROM advertisements"
      );
      if (Number(adCount[0]?.cnt ?? 0) === 0) {
        await conn.query(
          `INSERT INTO advertisements (id, title, description, cta_text, link_url, placement, is_active)
           VALUES
             (?, 'Grow your business with FindKero Pro Seller', 'Post up to 10 ads with photos, video and priority ranking for just Rs 500/month.', 'View Packages', '/#packages', 'home_footer', 1),
             (?, 'Promote your listing on FindKero', 'Use Ad Boost or Spotlight add-ons to reach more buyers from Rs 500.', 'Promote Now', '/account?tab=packages', 'listing_detail', 1)`,
          [crypto.randomUUID(), crypto.randomUUID()]
        );
      }
    },
  },
  {
    id: "011_newsletter_subscribers",
    run: async (conn) => {
      await conn.query(`
        CREATE TABLE IF NOT EXISTS newsletter_subscribers (
          id CHAR(36) NOT NULL PRIMARY KEY,
          email VARCHAR(190) NOT NULL UNIQUE,
          is_active TINYINT(1) NOT NULL DEFAULT 1,
          created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
      `);
    },
  },
  {
    id: "012_saved_searches_review_moderation",
    run: async (conn) => {
      await conn.query(`
        CREATE TABLE IF NOT EXISTS saved_searches (
          id CHAR(36) NOT NULL PRIMARY KEY,
          user_id CHAR(36) NOT NULL,
          label VARCHAR(200) NOT NULL,
          query_json TEXT NOT NULL,
          created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
          INDEX idx_saved_searches_user (user_id, created_at),
          CONSTRAINT fk_saved_searches_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
      `);
      await conn.query(
        "ALTER TABLE listing_reviews ADD COLUMN IF NOT EXISTS status ENUM('pending','approved','rejected') NOT NULL DEFAULT 'approved' AFTER comment"
      );
      await conn.query(
        "ALTER TABLE listing_reviews ADD COLUMN IF NOT EXISTS seller_reply VARCHAR(1000) NULL AFTER status"
      );
      await conn.query(
        "ALTER TABLE listing_reviews ADD COLUMN IF NOT EXISTS seller_replied_at DATETIME NULL AFTER seller_reply"
      );
    },
  },
  {
    id: "013_admin_taxonomy",
    run: async (conn) => {
      await conn.query(`
        CREATE TABLE IF NOT EXISTS categories (
          id VARCHAR(60) NOT NULL PRIMARY KEY,
          name VARCHAR(100) NOT NULL,
          short_name VARCHAR(60) NOT NULL,
          description VARCHAR(255) NULL,
          gradient_from VARCHAR(30) NOT NULL DEFAULT '#0f8a5f',
          gradient_to VARCHAR(30) NOT NULL DEFAULT '#0b1a33',
          sort_order INT NOT NULL DEFAULT 0,
          is_active TINYINT(1) NOT NULL DEFAULT 1,
          created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
          INDEX idx_categories_active (is_active, sort_order)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
      `);

      await conn.query(`
        CREATE TABLE IF NOT EXISTS cities (
          id VARCHAR(80) NOT NULL PRIMARY KEY,
          name VARCHAR(100) NOT NULL UNIQUE,
          image VARCHAR(500) NULL,
          gradient_from VARCHAR(30) NOT NULL DEFAULT '#0f8a5f',
          gradient_to VARCHAR(30) NOT NULL DEFAULT '#0b1a33',
          sort_order INT NOT NULL DEFAULT 0,
          is_active TINYINT(1) NOT NULL DEFAULT 1,
          created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
          INDEX idx_cities_active (is_active, sort_order)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
      `);

      await conn.query(`
        CREATE TABLE IF NOT EXISTS category_attributes (
          id CHAR(36) NOT NULL PRIMARY KEY,
          category_id VARCHAR(60) NOT NULL,
          attr_key VARCHAR(60) NOT NULL,
          label VARCHAR(120) NOT NULL,
          placeholder VARCHAR(200) NULL,
          input_type ENUM('text', 'select') NOT NULL DEFAULT 'text',
          options_json TEXT NULL,
          sort_order INT NOT NULL DEFAULT 0,
          is_active TINYINT(1) NOT NULL DEFAULT 1,
          created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
          UNIQUE KEY uniq_category_attr_key (category_id, attr_key),
          INDEX idx_attrs_category (category_id, sort_order),
          CONSTRAINT fk_attrs_category FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
      `);

      for (let i = 0; i < CATEGORIES.length; i++) {
        const cat = CATEGORIES[i];
        await conn.query(
          `INSERT IGNORE INTO categories
            (id, name, short_name, description, gradient_from, gradient_to, sort_order, is_active)
           VALUES (?, ?, ?, ?, ?, ?, ?, 1)`,
          [
            cat.id,
            cat.name,
            cat.shortName,
            cat.description,
            cat.gradient[0],
            cat.gradient[1],
            (i + 1) * 10,
          ]
        );
      }

      for (let i = 0; i < CITIES.length; i++) {
        const city = CITIES[i];
        await conn.query(
          `INSERT IGNORE INTO cities (id, name, image, gradient_from, gradient_to, sort_order, is_active)
           VALUES (?, ?, ?, ?, ?, ?, 1)`,
          [
            cityToSlug(city.name),
            city.name,
            city.image,
            city.gradient[0],
            city.gradient[1],
            (i + 1) * 10,
          ]
        );
      }

      for (const [categoryId, defs] of Object.entries(CATEGORY_ATTRIBUTES)) {
        for (let i = 0; i < defs.length; i++) {
          const def = defs[i];
          await conn.query(
            `INSERT IGNORE INTO category_attributes
              (id, category_id, attr_key, label, placeholder, input_type, options_json, sort_order, is_active)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)`,
            [
              crypto.randomUUID(),
              categoryId,
              def.key,
              def.label,
              def.placeholder,
              def.options && def.options.length > 0 ? "select" : "text",
              def.options && def.options.length > 0 ? JSON.stringify(def.options) : null,
              (i + 1) * 10,
            ]
          );
        }
      }
    },
  },
  {
    id: "014_al_mistar_printers_business",
    run: async (conn) => {
      const sellerEmail = "almistarprinters@findkero.com";
      const sellerPhone = "0314-3588941";
      const about =
        "AL MISTAR PRINTERS is a printing press and printing services business. Owners: Kurram Shahzad and Awais Abdullah. Contact us at 051-8432971, 0314-3588941, or 0333-5427034 for all your printing needs.";

      const [existingUsers] = await conn.query<RowDataPacket[]>(
        "SELECT id FROM users WHERE email = ? LIMIT 1",
        [sellerEmail]
      );
      let sellerId = existingUsers[0]?.id ? String(existingUsers[0].id) : "";
      if (!sellerId) {
        sellerId = crypto.randomUUID();
        await conn.query(
          `INSERT INTO users
            (id, name, email, phone, city, role, package_tier, package_status, package_started_at, package_expires_at,
             business_name, store_slug, logo_url, about, address, verified, password_hash)
           VALUES (?, 'Kurram Shahzad & Awais Abdullah', ?, ?, 'Islamabad', 'seller', 'premium', 'active',
             NOW(), DATE_ADD(NOW(), INTERVAL 30 DAY), 'AL MISTAR PRINTERS', 'al-mistar-printers', '/al-mistar/logo.jpg', ?,
             'Islamabad, Pakistan', 1, ?)`,
          [sellerId, sellerEmail, sellerPhone, about, hashPasswordSync("AlMistar@12345")]
        );
      } else {
        await conn.query(
          `UPDATE users
           SET name = 'Kurram Shahzad & Awais Abdullah', phone = ?, city = 'Islamabad', role = 'seller',
               package_tier = 'premium', package_status = 'active',
               package_started_at = COALESCE(package_started_at, NOW()),
               package_expires_at = CASE WHEN package_expires_at IS NULL OR package_expires_at <= NOW()
                 THEN DATE_ADD(NOW(), INTERVAL 30 DAY) ELSE package_expires_at END,
               business_name = 'AL MISTAR PRINTERS', store_slug = 'al-mistar-printers',
               logo_url = '/al-mistar/logo.jpg', about = ?, address = COALESCE(address, 'Islamabad, Pakistan'),
               verified = 1
           WHERE id = ?`,
          [sellerPhone, about, sellerId]
        );
      }

      const listingTitle = "AL MISTAR PRINTERS – Printing Press & Printing Services";
      const [existingListings] = await conn.query<RowDataPacket[]>(
        "SELECT id FROM listings WHERE seller_id = ? AND title = ? LIMIT 1",
        [sellerId, listingTitle]
      );
      if (existingListings.length === 0) {
        await conn.query(
          `INSERT INTO listings
            (id, seller_id, title, category, city, area, price, unit, item_condition, phone, description,
             images_json, video_url, attributes_json, package_tier, status, verified, is_sample)
           VALUES (?, ?, ?, 'shops', 'Islamabad', 'Islamabad', NULL, 'Custom order', 'new', ?, ?, ?, NULL, ?, 'premium', 'approved', 1, 0)`,
          [
            crypto.randomUUID(),
            sellerId,
            listingTitle,
            sellerPhone,
            "AL MISTAR PRINTERS is a printing press and printing services business by Kurram Shahzad and Awais Abdullah. Contact 051-8432971, 0314-3588941, or 0333-5427034 for custom printing orders and inquiries.",
            JSON.stringify(["/al-mistar/logo.jpg"]),
            JSON.stringify({ business_type: "Printing Press & Printing Services" }),
          ]
        );
      }

      const [existingInvoices] = await conn.query<RowDataPacket[]>(
        "SELECT id FROM package_invoices WHERE user_id = ? LIMIT 1",
        [sellerId]
      );
      if (existingInvoices.length === 0) {
        const [periodRows] = await conn.query<
          (RowDataPacket & { package_started_at: Date | string | null; package_expires_at: Date | string | null })[]
        >(
          "SELECT package_started_at, package_expires_at FROM users WHERE id = ? LIMIT 1",
          [sellerId]
        );
        const startedAt = periodRows[0]?.package_started_at ? new Date(periodRows[0].package_started_at) : new Date();
        const expiresAt = periodRows[0]?.package_expires_at
          ? new Date(periodRows[0].package_expires_at)
          : new Date(startedAt.getTime() + 30 * 86400000);
        await conn.query(
          `INSERT INTO package_invoices
            (id, invoice_no, user_id, package_tier, billing_cycle, amount, payment_method, period_start, period_end, status)
           VALUES (?, ?, ?, 'premium', 'monthly', 1500, 'Manual / Admin', ?, ?, 'paid')`,
          [
            crypto.randomUUID(),
            `FK-${new Date().getFullYear()}-AM01`,
            sellerId,
            startedAt,
            expiresAt,
          ]
        );
      }
    },
  },
  {
    id: "015_homepage_spotlight_curation",
    run: async (conn) => {
      await conn.query(
        "ALTER TABLE listings ADD COLUMN IF NOT EXISTS home_spotlight TINYINT(1) NOT NULL DEFAULT 0 AFTER spotlight_until"
      );
      const [spotlightIdx] = await conn.query<RowDataPacket[]>(
        `SELECT 1 FROM information_schema.statistics
         WHERE table_schema = DATABASE() AND table_name = 'listings' AND index_name = 'idx_listings_home_spotlight'
         LIMIT 1`
      );
      if (spotlightIdx.length === 0) {
        await conn.query(
          "ALTER TABLE listings ADD KEY idx_listings_home_spotlight (home_spotlight, status)"
        );
      }
      const [curated] = await conn.query<RowDataPacket[]>(
        "SELECT id FROM listings WHERE home_spotlight = 1 LIMIT 1"
      );
      if (curated.length === 0) {
        await conn.query(
          `UPDATE listings SET home_spotlight = 1
           WHERE id IN (
             SELECT id FROM (
               SELECT l.id FROM listings l
               WHERE l.status = 'approved'
               ORDER BY
                 CASE WHEN l.spotlight_until IS NOT NULL AND l.spotlight_until > NOW() THEN 0 ELSE 1 END ASC,
                 CASE l.package_tier WHEN 'premium' THEN 3 WHEN 'featured' THEN 2 ELSE 1 END DESC,
                 l.verified DESC,
                 l.created_at DESC
               LIMIT 8
             ) AS selected
           )`
        );
      }
    },
  },
  {
    id: "016_global_business_taxonomy",
    run: async (conn) => {
      // --- 1. Schema: categories.parent_id + listings.subcategory ---
      const [parentCol] = await conn.query<RowDataPacket[]>(
        `SELECT 1 FROM information_schema.columns
         WHERE table_schema = DATABASE() AND table_name = 'categories' AND column_name = 'parent_id' LIMIT 1`
      );
      if (parentCol.length === 0) {
        await conn.query("ALTER TABLE categories ADD COLUMN parent_id VARCHAR(60) NULL AFTER id");
      }
      const [parentIdx] = await conn.query<RowDataPacket[]>(
        `SELECT 1 FROM information_schema.statistics
         WHERE table_schema = DATABASE() AND table_name = 'categories' AND index_name = 'idx_categories_parent' LIMIT 1`
      );
      if (parentIdx.length === 0) {
        await conn.query("ALTER TABLE categories ADD KEY idx_categories_parent (parent_id, sort_order)");
      }

      const [subCol] = await conn.query<RowDataPacket[]>(
        `SELECT 1 FROM information_schema.columns
         WHERE table_schema = DATABASE() AND table_name = 'listings' AND column_name = 'subcategory' LIMIT 1`
      );
      if (subCol.length === 0) {
        await conn.query("ALTER TABLE listings ADD COLUMN subcategory VARCHAR(60) NULL AFTER category");
      }
      const [subIdx] = await conn.query<RowDataPacket[]>(
        `SELECT 1 FROM information_schema.statistics
         WHERE table_schema = DATABASE() AND table_name = 'listings' AND index_name = 'idx_listings_subcategory' LIMIT 1`
      );
      if (subIdx.length === 0) {
        await conn.query("ALTER TABLE listings ADD KEY idx_listings_subcategory (subcategory)");
      }

      // --- 2. Replace taxonomy with the Global Business Categories master list ---
      await conn.query("DELETE FROM category_attributes");
      await conn.query("DELETE FROM categories");

      const taxonomyRows = buildGlobalTaxonomyRows();
      for (const row of taxonomyRows) {
        await conn.query(
          `INSERT INTO categories
            (id, parent_id, name, short_name, description, gradient_from, gradient_to, sort_order, is_active)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)`,
          [
            row.id,
            row.parentId,
            row.name,
            row.shortName,
            row.description,
            row.gradientFrom,
            row.gradientTo,
            row.sortOrder,
          ]
        );
      }

      // --- 3. Re-seed category attributes for the new major categories ---
      for (const [categoryId, defs] of Object.entries(CATEGORY_ATTRIBUTES)) {
        for (let i = 0; i < defs.length; i++) {
          const def = defs[i];
          await conn.query(
            `INSERT IGNORE INTO category_attributes
              (id, category_id, attr_key, label, placeholder, input_type, options_json, sort_order, is_active)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)`,
            [
              crypto.randomUUID(),
              categoryId,
              def.key,
              def.label,
              def.placeholder,
              def.options && def.options.length > 0 ? "select" : "text",
              def.options && def.options.length > 0 ? JSON.stringify(def.options) : null,
              (i + 1) * 10,
            ]
          );
        }
      }

      // --- 4. Remap existing listings to the new category + subcategory pairs ---
      const titleMappings: Array<{ pattern: string; category: string; subcategory: string }> = [
        { pattern: "iPhone 15 Pro Max", category: "retail-wholesale", subcategory: "retail-wholesale-mobile-and-accessories" },
        { pattern: "Samsung Galaxy S24 Ultra", category: "retail-wholesale", subcategory: "retail-wholesale-mobile-and-accessories" },
        { pattern: "Apple Watch Ultra 2", category: "retail-wholesale", subcategory: "retail-wholesale-electronics-retail" },
        { pattern: "MacBook Pro M3", category: "retail-wholesale", subcategory: "retail-wholesale-electronics-retail" },
        { pattern: "RTX 4070", category: "retail-wholesale", subcategory: "retail-wholesale-electronics-retail" },
        { pattern: "Haier 1.5 Ton", category: "retail-wholesale", subcategory: "retail-wholesale-home-appliances" },
        { pattern: "Al-Madina Fresh Grocery", category: "retail-wholesale", subcategory: "retail-wholesale-grocery-stores" },
        { pattern: "Suzuki Alto", category: "automotive", subcategory: "automotive-used-car-trading" },
        { pattern: "Toyota Corolla Altis", category: "automotive", subcategory: "automotive-used-car-trading" },
        { pattern: "2 Bed Luxury Apartment", category: "real-estate-property", subcategory: "real-estate-property-property-rental" },
        { pattern: "5 Marla Modern", category: "real-estate-property", subcategory: "real-estate-property-residential-property-sale" },
        { pattern: "O/A Level Maths", category: "education-training", subcategory: "education-training-tutoring-services" },
        { pattern: "Lens & Light Wedding Photography", category: "entertainment-media", subcategory: "entertainment-media-photography" },
        { pattern: "Royal Marquee", category: "entertainment-media", subcategory: "entertainment-media-event-management" },
        { pattern: "Noor Bridal", category: "fashion-lifestyle", subcategory: "fashion-lifestyle-womens-fashion" },
        { pattern: "Student Biryani", category: "food-beverage", subcategory: "food-beverage-restaurants" },
        { pattern: "Dr. Ayesha Khan", category: "healthcare", subcategory: "healthcare-specialist-clinics" },
        { pattern: "Full-Stack Next.js", category: "technology-it", subcategory: "technology-it-software-development" },
        { pattern: "Bright Spark Solar", category: "energy-utilities", subcategory: "energy-utilities-solar-installation" },
        { pattern: "Quick Fix Plumbing", category: "construction", subcategory: "construction-plumbing-services" },
        { pattern: "AL MISTAR PRINTERS", category: "printing-publishing", subcategory: "printing-publishing-offset-printing" },
        { pattern: "Brass & Steel Name Plates", category: "printing-publishing", subcategory: "printing-publishing-screen-printing" },
        { pattern: "Crystal Shields", category: "advertising-marketing", subcategory: "advertising-marketing-corporate-gifts" },
        { pattern: "Custom Key Chain", category: "advertising-marketing", subcategory: "advertising-marketing-promotional-products" },
        { pattern: "Custom Medals", category: "advertising-marketing", subcategory: "advertising-marketing-corporate-gifts" },
        { pattern: "Handicrafts, Wooden", category: "advertising-marketing", subcategory: "advertising-marketing-promotional-products" },
      ];
      for (const mapping of titleMappings) {
        await conn.query(
          "UPDATE listings SET category = ?, subcategory = ? WHERE title LIKE ?",
          [mapping.category, mapping.subcategory, `%${mapping.pattern}%`]
        );
      }

      // Fallback mapping for any other listings created under the old category ids.
      const fallbackByOldCategory: Record<string, [string, string]> = {
        mobiles: ["retail-wholesale", "retail-wholesale-mobile-and-accessories"],
        electronics: ["retail-wholesale", "retail-wholesale-electronics-retail"],
        shops: ["retail-wholesale", "retail-wholesale-general-trading"],
        cars: ["automotive", "automotive-used-car-trading"],
        property: ["real-estate-property", "real-estate-property-residential-property-sale"],
        fashion: ["fashion-lifestyle", "fashion-lifestyle-clothing"],
        services: ["construction", "construction-plumbing-services"],
        food: ["food-beverage", "food-beverage-restaurants"],
        jobs: ["professional-services", "professional-services-human-resources"],
        health: ["healthcare", "healthcare-general-clinics"],
        education: ["education-training", "education-training-tutoring-services"],
        events: ["entertainment-media", "entertainment-media-event-management"],
        "printing-services": ["printing-publishing", "printing-publishing-digital-printing"],
      };
      for (const [oldId, [category, subcategory]] of Object.entries(fallbackByOldCategory)) {
        await conn.query(
          "UPDATE listings SET category = ?, subcategory = ? WHERE category = ?",
          [category, subcategory, oldId]
        );
      }

      // Safety net: any listing not mapped to a valid major category goes to Retail & Wholesale.
      await conn.query(
        `UPDATE listings
         SET category = 'retail-wholesale', subcategory = 'retail-wholesale-general-trading'
         WHERE category NOT IN (SELECT id FROM categories WHERE parent_id IS NULL)`
      );

      // Safety net: any listing missing a valid subcategory gets the first subcategory of its major.
      await conn.query(
        `UPDATE listings l
         LEFT JOIN categories sc ON sc.id = l.subcategory AND sc.parent_id = l.category
         SET l.subcategory = (
           SELECT c2.id FROM categories c2
           WHERE c2.parent_id = l.category
           ORDER BY c2.sort_order ASC, c2.name ASC
           LIMIT 1
         )
         WHERE sc.id IS NULL`
      );
    },
  },
];

async function runMigrations(): Promise<void> {
  const pool = getPool();
  const conn = await pool.getConnection();
  try {
    await conn.query("SELECT GET_LOCK('findkero_migrations_v1', 20)");
    try {
      await conn.query(`
        CREATE TABLE IF NOT EXISTS schema_migrations (
          id VARCHAR(64) NOT NULL PRIMARY KEY,
          applied_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
      `);
      const [appliedRows] = await conn.query<RowDataPacket[]>("SELECT id FROM schema_migrations");
      const applied = new Set(appliedRows.map((r) => String(r.id)));

      for (const migration of MIGRATIONS) {
        if (applied.has(migration.id)) continue;
        await migration.run(conn);
        await conn.query("INSERT INTO schema_migrations (id) VALUES (?)", [migration.id]);
      }
    } finally {
      await conn.query("SELECT RELEASE_LOCK('findkero_migrations_v1')");
    }
  } finally {
    conn.release();
  }
}

export async function ensureDb(): Promise<Pool> {
  const latestVersion = MIGRATIONS[MIGRATIONS.length - 1]?.id;
  if (!globalThis.__fkMigrated || globalThis.__fkMigratedVersion !== latestVersion) {
    globalThis.__fkMigratedVersion = latestVersion;
    globalThis.__fkMigrated = runMigrations().catch((err) => {
      globalThis.__fkMigrated = undefined;
      globalThis.__fkMigratedVersion = undefined;
      throw err;
    });
  }
  await globalThis.__fkMigrated;
  return getPool();
}

export async function dbQuery<T extends RowDataPacket[]>(
  sql: string,
  params: unknown[] = []
): Promise<T> {
  const pool = await ensureDb();
  const [rows] = await pool.query<T>(sql, params as Parameters<Pool["query"]>[1]);
  return rows;
}

export async function dbExecute(
  sql: string,
  params: unknown[] = []
): Promise<ResultSetHeader> {
  const pool = await ensureDb();
  const [result] = await pool.execute<ResultSetHeader>(
    sql,
    params as Parameters<Pool["execute"]>[1]
  );
  return result;
}
