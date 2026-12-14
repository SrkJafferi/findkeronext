import { notFound } from "next/navigation";
import type { RowDataPacket } from "mysql2/promise";
import { getCurrentUser } from "@/lib/auth";
import { dbExecute, dbQuery } from "@/lib/db";
import {
  getSellerProfile,
  queryApprovedListings,
  queryListingById,
} from "@/lib/listings";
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
  created_at: Date | string;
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

  const [sameCategory, reviewRows, sellerProfile, sellerListings] = await Promise.all([
    queryApprovedListings({ category: listing.category, limit: 8 }, user),
    dbQuery<ReviewRow[]>(
      `SELECT r.id, r.listing_id, r.user_id, r.reviewer_name, r.rating, r.comment, r.created_at,
              CASE WHEN cl.id IS NOT NULL THEN 1 ELSE 0 END AS verified_buyer
       FROM listing_reviews r
       LEFT JOIN contact_leads cl ON cl.listing_id = r.listing_id AND cl.buyer_id = r.user_id
       WHERE r.listing_id = ?
       ORDER BY r.created_at DESC
       LIMIT 100`,
      [id]
    ),
    getSellerProfile(listing.sellerId),
    queryApprovedListings({ sellerId: listing.sellerId, limit: 8 }, user),
  ]);

  const related = sameCategory.filter((item) => item.id !== listing.id).slice(0, 4);
  const otherFromSeller = sellerListings.filter((item) => item.id !== listing.id).slice(0, 4);
  const initialReviews: ListingReview[] = reviewRows.map((r) => ({
    id: r.id,
    listingId: r.listing_id,
    userId: r.user_id,
    reviewerName: r.reviewer_name,
    rating: Number(r.rating),
    comment: r.comment,
    verifiedBuyer: Boolean(r.verified_buyer),
    createdAt: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at),
  }));

  return (
    <ListingDetailClient
      listing={listing}
      related={related}
      sellerListings={otherFromSeller}
      sellerProfile={sellerProfile}
      initialReviews={initialReviews}
      user={user}
    />
  );
}
