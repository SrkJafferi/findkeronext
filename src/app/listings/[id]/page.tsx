import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { RowDataPacket } from "mysql2/promise";
import { getCurrentUser } from "@/lib/auth";
import { getActiveAd } from "@/lib/ads";
import { cityToSlug, formatRs, getCategory } from "@/lib/constants";
import { dbExecute, dbQuery } from "@/lib/db";
import { getSellerProfile, queryApprovedListings, queryListingById } from "@/lib/listings";
import { ListingDetailClient } from "@/components/ListingDetailClient";
import type { ListingReview } from "@/app/api/listings/[id]/reviews/route";

export const dynamic = "force-dynamic";

interface ReviewRow extends RowDataPacket {
  id: string;
  listing_id: string;
  user_id: string | null;
  reviewer_name: string;
  rating: number;
  comment: string;
  verified_buyer: number;
  seller_reply: string | null;
  seller_replied_at: Date | string | null;
  created_at: Date | string;
}

function getSiteUrl(): string {
  return (process.env.SITE_URL || "http://localhost:3000").replace(/\/$/, "");
}

function absoluteImageUrl(url: string | undefined, site: string): string | undefined {
  if (!url) return undefined;
  return /^https?:\/\//i.test(url) ? url : `${site}${url}`;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const listing = await queryListingById(id, null);
  if (!listing) {
    return { title: "Listing Not Found | FindKero" };
  }
  const site = getSiteUrl();
  const priceText = listing.price != null ? formatRs(listing.price) : "Contact for price";
  const title = `${listing.title} - ${priceText} | FindKero`;
  const description = (
    listing.description ||
    `${listing.title} in ${listing.area ? `${listing.area}, ` : ""}${listing.city} on FindKero.`
  ).slice(0, 155);
  const rawImage = absoluteImageUrl(listing.images[0], site);
  const image = rawImage
    ? rawImage.startsWith(`${site}/api/uploads/listings/`)
      ? `${rawImage}?w=1200`
      : rawImage
    : null;
  const ogImage = image || `${site}/og-image.jpg`;
  const url = `${site}/listings/${listing.id}`;

  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      title,
      description,
      url,
      type: "website",
      siteName: "FindKero",
      locale: "en_PK",
      images: [
        {
          url: ogImage,
          alt: listing.title,
          ...(image ? {} : { width: 1200, height: 630, type: "image/jpeg" }),
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogImage],
    },
  };
}

export default async function ListingDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await getCurrentUser();
  const listing = await queryListingById(id, user);

  if (!listing) {
    notFound();
  }

  if (listing.status === "approved") {
    await dbExecute("UPDATE listings SET views_count = views_count + 1 WHERE id = ?", [id]);
    listing.viewsCount += 1;
  }

  const [sameCity, sameCategory, reviewRows, sellerProfile, sellerListings, ad] =
    await Promise.all([
      queryApprovedListings({ category: listing.category, city: listing.city, limit: 8 }, user),
      queryApprovedListings({ category: listing.category, limit: 8 }, user),
      dbQuery<ReviewRow[]>(
        `SELECT r.id, r.listing_id, r.user_id, r.reviewer_name, r.rating, r.comment,
                r.seller_reply, r.seller_replied_at, r.created_at,
                CASE WHEN cl.id IS NOT NULL THEN 1 ELSE 0 END AS verified_buyer
         FROM listing_reviews r
         LEFT JOIN contact_leads cl ON cl.listing_id = r.listing_id AND cl.buyer_id = r.user_id
         WHERE r.listing_id = ? AND r.status = 'approved'
         ORDER BY r.created_at DESC
         LIMIT 100`,
        [id]
      ),
      getSellerProfile(listing.sellerId),
      queryApprovedListings({ sellerId: listing.sellerId, limit: 8 }, user),
      getActiveAd("listing_detail"),
    ]);

  const related: typeof sameCategory = [];
  const seenRelated = new Set<string>([listing.id]);
  for (const item of [...sameCity, ...sameCategory]) {
    if (seenRelated.has(item.id)) continue;
    seenRelated.add(item.id);
    related.push(item);
    if (related.length >= 4) break;
  }

  const otherFromSeller = sellerListings.filter((item) => item.id !== listing.id).slice(0, 4);
  const initialReviews: ListingReview[] = reviewRows.map((r) => ({
    id: r.id,
    listingId: r.listing_id,
    userId: r.user_id,
    reviewerName: r.reviewer_name,
    rating: Number(r.rating),
    comment: r.comment,
    verifiedBuyer: Boolean(r.verified_buyer),
    sellerReply: r.seller_reply,
    sellerRepliedAt:
      r.seller_replied_at instanceof Date
        ? r.seller_replied_at.toISOString()
        : r.seller_replied_at
          ? String(r.seller_replied_at)
          : null,
    createdAt: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at),
  }));

  const site = getSiteUrl();
  const pageUrl = `${site}/listings/${listing.id}`;
  const cat = getCategory(listing.category);
  const cityCategoryUrl = `${site}/${cityToSlug(listing.city)}/${listing.category}`;
  const image = absoluteImageUrl(listing.images[0], site);
  const sellerName =
    sellerProfile?.businessName || listing.sellerBusinessName || listing.sellerName;

  const offerLd: Record<string, unknown> = {
    "@type": "Offer",
    url: pageUrl,
    priceCurrency: "PKR",
    availability: "https://schema.org/InStock",
    seller: { "@type": "Organization", name: sellerName },
  };
  if (listing.price != null) offerLd.price = listing.price;
  if (listing.itemCondition === "new") {
    offerLd.itemCondition = "https://schema.org/NewCondition";
  } else if (listing.itemCondition === "used") {
    offerLd.itemCondition = "https://schema.org/UsedCondition";
  }

  const productLd: Record<string, unknown> = {
    "@type": "Product",
    name: listing.title,
    description: listing.description || listing.title,
    category: cat.name,
    url: pageUrl,
    ...(image ? { image: [image] } : {}),
    offers: offerLd,
  };
  const specEntries = Object.entries(listing.attributes ?? {});
  if (specEntries.length > 0) {
    productLd.additionalProperty = specEntries.map(([key, value]) => ({
      "@type": "PropertyValue",
      name: key.replace(/_/g, " "),
      value,
    }));
  }
  if (listing.reviewsCount > 0 && listing.rating > 0) {
    productLd.aggregateRating = {
      "@type": "AggregateRating",
      ratingValue: listing.rating,
      reviewCount: listing.reviewsCount,
    };
  }

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "FindKero", item: `${site}/` },
          {
            "@type": "ListItem",
            position: 2,
            name: cat.name,
            item: `${site}/search?category=${listing.category}`,
          },
          {
            "@type": "ListItem",
            position: 3,
            name: `${cat.name} in ${listing.city}`,
            item: cityCategoryUrl,
          },
          { "@type": "ListItem", position: 4, name: listing.title, item: pageUrl },
        ],
      },
      productLd,
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
      />
      <ListingDetailClient
        listing={listing}
        related={related}
        sellerListings={otherFromSeller}
        sellerProfile={sellerProfile}
        initialReviews={initialReviews}
        user={user}
        ad={ad}
      />
    </>
  );
}
