import { NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2/promise";
import { getCurrentUser } from "@/lib/auth";
import { dbQuery } from "@/lib/db";
import { serializeListing } from "@/lib/listings";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const myListingsRows = await dbQuery<RowDataPacket[]>(
      `SELECT l.*, u.name AS seller_name, u.business_name AS seller_business_name
       FROM listings l
       JOIN users u ON u.id = l.seller_id
       WHERE l.seller_id = ?
       ORDER BY l.created_at DESC`,
      [user.id]
    );

    const savedRows = await dbQuery<RowDataPacket[]>(
      `SELECT l.*, u.name AS seller_name, u.business_name AS seller_business_name,
              1 AS is_saved,
              CASE WHEN cl.id IS NOT NULL THEN 1 ELSE 0 END AS is_revealed
       FROM saved_listings sv
       JOIN listings l ON l.id = sv.listing_id
       JOIN users u ON u.id = l.seller_id
       LEFT JOIN contact_leads cl ON cl.listing_id = l.id AND cl.buyer_id = ?
       WHERE sv.user_id = ? AND l.status = 'approved'
       ORDER BY sv.created_at DESC`,
      [user.id, user.id]
    );

    const contactedRows = await dbQuery<RowDataPacket[]>(
      `SELECT cl.id AS lead_id, cl.listing_id, cl.action_type, cl.buyer_note, cl.offer_amount, cl.created_at,
              cl.last_interaction_at, l.title, l.category, l.city, l.area, l.price, l.unit,
              l.phone, l.package_tier, u.name AS seller_name, u.business_name AS seller_business_name
       FROM contact_leads cl
       JOIN listings l ON l.id = cl.listing_id
       JOIN users u ON u.id = cl.seller_id
       WHERE cl.buyer_id = ?
       ORDER BY cl.last_interaction_at DESC`,
      [user.id]
    );

    let sellerLeadsRows: RowDataPacket[] = [];
    if (user.role !== "buyer") {
      sellerLeadsRows = await dbQuery<RowDataPacket[]>(
        `SELECT cl.id, cl.listing_id, cl.action_type, cl.buyer_note, cl.offer_amount, cl.lead_status,
                cl.reveal_count, cl.created_at, cl.last_interaction_at,
                l.title AS listing_title, l.price AS listing_price, l.unit AS listing_unit,
                b.name AS buyer_name, b.phone AS buyer_phone, b.email AS buyer_email
         FROM contact_leads cl
         JOIN listings l ON l.id = cl.listing_id
         JOIN users b ON b.id = cl.buyer_id
         WHERE cl.seller_id = ?
         ORDER BY cl.last_interaction_at DESC
         LIMIT 100`,
        [user.id]
      );
    }

    const pkgRequests = await dbQuery<RowDataPacket[]>(
      `SELECT id, requested_tier, payment_method, payment_reference, receipt_url, notes, status, created_at
       FROM package_requests
       WHERE user_id = ?
       ORDER BY created_at DESC
       LIMIT 10`,
      [user.id]
    );

    const invoiceRows = await dbQuery<RowDataPacket[]>(
      `SELECT id, invoice_no, package_tier, amount, payment_method, payment_reference,
              period_start, period_end, status, created_at
       FROM package_invoices
       WHERE user_id = ?
       ORDER BY created_at DESC
       LIMIT 24`,
      [user.id]
    );

    // Premium sellers get Lead Analytics summary on their own listings
    let sellerAnalytics = null;
    if (user.role !== "buyer" && user.packageTier === "premium") {
      const [totals] = await dbQuery<RowDataPacket[]>(
        `SELECT COUNT(*) AS totalLeads, COALESCE(SUM(reveal_count), 0) AS totalReveals
         FROM contact_leads WHERE seller_id = ?`,
        [user.id]
      );
      const listingBreakdown = await dbQuery<RowDataPacket[]>(
        `SELECT l.id, l.title, COUNT(cl.id) AS leads_count, COALESCE(SUM(cl.reveal_count), 0) AS reveals_count
         FROM listings l
         LEFT JOIN contact_leads cl ON cl.listing_id = l.id
         WHERE l.seller_id = ?
         GROUP BY l.id, l.title
         ORDER BY leads_count DESC`,
        [user.id]
      );
      sellerAnalytics = {
        totalLeads: Number(totals?.totalLeads ?? 0),
        totalReveals: Number(totals?.totalReveals ?? 0),
        byListing: listingBreakdown.map((r) => ({
          id: String(r.id),
          title: String(r.title),
          leadsCount: Number(r.leads_count),
          revealsCount: Number(r.reveals_count),
        })),
      };
    }

    return NextResponse.json({
      user,
      myListings: myListingsRows.map((r) => serializeListing(r as never, true)),
      savedListings: savedRows.map((r) => serializeListing(r as never, false)),
      contactedListings: contactedRows.map((r) => ({
        leadId: String(r.lead_id),
        listingId: String(r.listing_id),
        title: String(r.title),
        category: String(r.category),
        city: String(r.city),
        area: r.area ? String(r.area) : null,
        price: r.price == null ? null : Number(r.price),
        unit: r.unit ? String(r.unit) : null,
        phone: String(r.phone),
        packageTier: String(r.package_tier),
        sellerName: String(r.seller_business_name || r.seller_name),
        actionType: String(r.action_type),
        buyerNote: r.buyer_note ? String(r.buyer_note) : null,
        offerAmount: r.offer_amount == null ? null : Number(r.offer_amount),
        createdAt: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at),
        lastInteractionAt:
          r.last_interaction_at instanceof Date
            ? r.last_interaction_at.toISOString()
            : String(r.last_interaction_at),
      })),
      sellerLeads: sellerLeadsRows.map((r) => ({
        id: String(r.id),
        listingId: String(r.listing_id),
        listingTitle: String(r.listing_title),
        listingPrice: r.listing_price == null ? null : Number(r.listing_price),
        listingUnit: r.listing_unit ? String(r.listing_unit) : null,
        buyerName: String(r.buyer_name),
        buyerPhone: String(r.buyer_phone),
        buyerEmail: String(r.buyer_email),
        actionType: String(r.action_type),
        buyerNote: r.buyer_note ? String(r.buyer_note) : null,
        offerAmount: r.offer_amount == null ? null : Number(r.offer_amount),
        leadStatus: String(r.lead_status),
        revealCount: Number(r.reveal_count),
        createdAt: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at),
        lastInteractionAt:
          r.last_interaction_at instanceof Date
            ? r.last_interaction_at.toISOString()
            : String(r.last_interaction_at),
      })),
      packageRequests: pkgRequests,
      invoices: invoiceRows.map((r) => ({
        id: String(r.id),
        invoiceNo: String(r.invoice_no),
        packageTier: String(r.package_tier),
        amount: Number(r.amount),
        paymentMethod: r.payment_method ? String(r.payment_method) : null,
        paymentReference: r.payment_reference ? String(r.payment_reference) : null,
        periodStart:
          r.period_start instanceof Date ? r.period_start.toISOString() : String(r.period_start),
        periodEnd: r.period_end instanceof Date ? r.period_end.toISOString() : String(r.period_end),
        status: String(r.status),
        createdAt: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at),
      })),
      sellerAnalytics,
    });
  } catch (error) {
    console.error("GET /api/account/overview error:", error);
    return NextResponse.json({ error: "Could not load account data." }, { status: 500 });
  }
}
