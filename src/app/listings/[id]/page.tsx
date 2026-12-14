import { notFound } from "next/navigation";
import type { RowDataPacket } from "mysql2/promise";
import { getCurrentUser } from "@/lib/auth";
import { dbQuery } from "@/lib/db";
import { queryApprovedListings, queryListingById } from "@/lib/listings";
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

  const [sameCategory, reviewRows] = await Promise.all([
    queryApprovedListings({ category: listing.category, limit: 8 }, user),
    dbQuery<ReviewRow[]>(
      `SELECT id, listing_id, user_id, reviewer_name, rating, comment, created_at
       FROM listing_reviews
       WHERE listing_id = ?
       ORDER BY created_at DESC
       LIMIT 100`,
      [id]
    ),
  ]);

  const related = sameCategory.filter((item) => item.id !== listing.id).slice(0, 4);
  const initialReviews: ListingReview[] = reviewRows.map((r) => ({
    id: r.id,
    listingId: r.listing_id,
    userId: r.user_id,
    reviewerName: r.reviewer_name,
    rating: Number(r.rating),
    comment: r.comment,
    createdAt: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at),
  }));

  return (
    <ListingDetailClient
      listing={listing}
      related={related}
      initialReviews={initialReviews}
      user={user}
    />
  );
}
