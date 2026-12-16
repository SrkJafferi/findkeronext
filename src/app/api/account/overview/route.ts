import { NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2/promise";
import { getCurrentUser } from "@/lib/auth";
import { maskPhone } from "@/lib/constants";
import { dbQuery } from "@/lib/db";
import { serializeListing } from "@/lib/listings";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const myListingsRows = await dbQuery<RowDataPacket[]>(
      `SELECT l.*, u.name AS seller_name, u.business_name AS seller_business_name,
              sc.name AS subcategory_name
       FROM listings l
       JOIN users u ON u.id = l.seller_id
       LEFT JOIN categories sc ON sc.id = l.subcategory
       WHERE l.seller_id = ?
       ORDER BY l.created_at DESC`,
      [user.id]
    );

    const savedRows = await dbQuery<RowDataPacket[]>(
      `SELECT l.*, u.name AS seller_name, u.business_name AS seller_business_name,
              sc.name AS subcategory_name,
              1 AS is_saved,
              CASE WHEN cl.id IS NOT NULL THEN 1 ELSE 0 END AS is_revealed
       FROM saved_listings sv
       JOIN listings l ON l.id = sv.listing_id
       JOIN users u ON u.id = l.seller_id
       LEFT JOIN categories sc ON sc.id = l.subcategory
       LEFT JOIN contact_leads cl ON cl.listing_id = l.id AND cl.buyer_id = ?
       WHERE sv.user_id = ? AND l.status = 'approved'
       ORDER BY sv.created_at DESC`,
      [user.id, user.id]
    );

    const contactedRows = await dbQuery<RowDataPacket[]>(
      `SELECT cl.id AS lead_id, cl.listing_id, cl.action_type, cl.buyer_note, cl.offer_amount,
              cl.offer_status, cl.counter_amount, cl.offer_responded_at, cl.reveal_count, cl.created_at,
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
        `SELECT cl.id, cl.listing_id, cl.action_type, cl.buyer_note, cl.offer_amount,
                cl.offer_status, cl.counter_amount, cl.offer_responded_at, cl.lead_status,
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
      `SELECT id, requested_tier, billing_cycle, payment_method, payment_reference, receipt_url, notes, status, created_at
       FROM package_requests
       WHERE user_id = ?
       ORDER BY created_at DESC
       LIMIT 10`,
      [user.id]
    );

    const invoiceRows = await dbQuery<RowDataPacket[]>(
      `SELECT id, invoice_no, package_tier, billing_cycle, amount, payment_method, payment_reference,
              period_start, period_end, status, created_at
       FROM package_invoices
       WHERE user_id = ?
       ORDER BY created_at DESC
       LIMIT 24`,
      [user.id]
    );

    let addonOrderRows: RowDataPacket[] = [];
    if (user.role !== "buyer") {
      addonOrderRows = await dbQuery<RowDataPacket[]>(
        `SELECT ao.id, ao.listing_id, ao.addon_id, ao.amount, ao.payment_method, ao.payment_reference,
                ao.receipt_url, ao.notes, ao.status, ao.created_at,
                l.title AS listing_title
         FROM addon_orders ao
         JOIN listings l ON l.id = ao.listing_id
         WHERE ao.user_id = ?
         ORDER BY ao.created_at DESC
         LIMIT 20`,
        [user.id]
      );
    }

    const savedSearchRows = await dbQuery<RowDataPacket[]>(
      `SELECT id, label, query_json, created_at FROM saved_searches
       WHERE user_id = ? ORDER BY created_at DESC LIMIT 50`,
      [user.id]
    );

    // Paid sellers (Pro Seller / Business Elite) get views, saves and lead analytics.
    let sellerAnalytics = null;
    if (user.role !== "buyer" && user.packageTier !== "basic") {
      const totalsRows = await dbQuery<RowDataPacket[]>(
        `SELECT COUNT(*) AS totalLeads,
                COALESCE(SUM(reveal_count), 0) AS totalReveals,
                COALESCE(SUM(CASE WHEN action_type = 'offer' THEN 1 ELSE 0 END), 0) AS totalOffers
         FROM contact_leads WHERE seller_id = ?`,
        [user.id]
      );
      const viewTotalsRows = await dbQuery<RowDataPacket[]>(
        `SELECT COALESCE(SUM(views_count), 0) AS totalViews,
                (SELECT COUNT(*) FROM saved_listings sv
                   JOIN listings l2 ON l2.id = sv.listing_id
                  WHERE l2.seller_id = ?) AS totalSaves
         FROM listings WHERE seller_id = ?`,
        [user.id, user.id]
      );
      const listingBreakdown = await dbQuery<RowDataPacket[]>(
        `SELECT l.id, l.title, l.views_count,
                (SELECT COUNT(*) FROM saved_listings sv WHERE sv.listing_id = l.id) AS saves_count,
                COUNT(cl.id) AS leads_count,
                COALESCE(SUM(cl.reveal_count), 0) AS reveals_count,
                COALESCE(SUM(CASE WHEN cl.action_type = 'offer' THEN 1 ELSE 0 END), 0) AS offers_count
         FROM listings l
         LEFT JOIN contact_leads cl ON cl.listing_id = l.id
         WHERE l.seller_id = ?
         GROUP BY l.id, l.title, l.views_count
         ORDER BY leads_count DESC, l.views_count DESC`,
        [user.id]
      );
      sellerAnalytics = {
        totalLeads: Number(totalsRows[0]?.totalLeads ?? 0),
        totalReveals: Number(totalsRows[0]?.totalReveals ?? 0),
        totalOffers: Number(totalsRows[0]?.totalOffers ?? 0),
        totalViews: Number(viewTotalsRows[0]?.totalViews ?? 0),
        totalSaves: Number(viewTotalsRows[0]?.totalSaves ?? 0),
        byListing: listingBreakdown.map((r) => ({
          id: String(r.id),
          title: String(r.title),
          viewsCount: Number(r.views_count) || 0,
          savesCount: Number(r.saves_count) || 0,
          leadsCount: Number(r.leads_count) || 0,
          revealsCount: Number(r.reveals_count) || 0,
          offersCount: Number(r.offers_count) || 0,
        })),
      };
    }

    return NextResponse.json({
      user,
      myListings: myListingsRows.map((r) => serializeListing(r as never, true)),
      savedListings: savedRows.map((r) => serializeListing(r as never, false)),
      contactedListings: contactedRows.map((r) => {
        const revealed = Number(r.reveal_count) > 0;
        return {
          leadId: String(r.lead_id),
          listingId: String(r.listing_id),
          title: String(r.title),
          category: String(r.category),
          city: String(r.city),
          area: r.area ? String(r.area) : null,
          price: r.price == null ? null : Number(r.price),
          unit: r.unit ? String(r.unit) : null,
          phone: revealed ? String(r.phone) : null,
          maskedPhone: maskPhone(String(r.phone)),
          packageTier: String(r.package_tier),
          sellerName: String(r.seller_business_name || r.seller_name),
          actionType: String(r.action_type),
          buyerNote: r.buyer_note ? String(r.buyer_note) : null,
          offerAmount: r.offer_amount == null ? null : Number(r.offer_amount),
          offerStatus: String(r.offer_status || "none"),
          counterAmount: r.counter_amount == null ? null : Number(r.counter_amount),
          offerRespondedAt: r.offer_responded_at
            ? r.offer_responded_at instanceof Date
              ? r.offer_responded_at.toISOString()
              : String(r.offer_responded_at)
            : null,
          createdAt:
            r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at),
          lastInteractionAt:
            r.last_interaction_at instanceof Date
              ? r.last_interaction_at.toISOString()
              : String(r.last_interaction_at),
        };
      }),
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
        offerStatus: String(r.offer_status || "none"),
        counterAmount: r.counter_amount == null ? null : Number(r.counter_amount),
        offerRespondedAt: r.offer_responded_at
          ? r.offer_responded_at instanceof Date
            ? r.offer_responded_at.toISOString()
            : String(r.offer_responded_at)
          : null,
        leadStatus: String(r.lead_status),
        revealCount: Number(r.reveal_count),
        createdAt: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at),
        lastInteractionAt:
          r.last_interaction_at instanceof Date
            ? r.last_interaction_at.toISOString()
            : String(r.last_interaction_at),
      })),
      packageRequests: pkgRequests.map((r) => ({
        id: String(r.id),
        requested_tier: String(r.requested_tier),
        billing_cycle: String(r.billing_cycle || "monthly"),
        payment_method: r.payment_method ? String(r.payment_method) : null,
        payment_reference: r.payment_reference ? String(r.payment_reference) : null,
        receipt_url: r.receipt_url ? String(r.receipt_url) : null,
        notes: r.notes ? String(r.notes) : null,
        status: String(r.status),
        created_at: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at),
      })),
      invoices: invoiceRows.map((r) => ({
        id: String(r.id),
        invoiceNo: String(r.invoice_no),
        packageTier: String(r.package_tier),
        billingCycle: String(r.billing_cycle || "monthly"),
        amount: Number(r.amount),
        paymentMethod: r.payment_method ? String(r.payment_method) : null,
        paymentReference: r.payment_reference ? String(r.payment_reference) : null,
        periodStart:
          r.period_start instanceof Date ? r.period_start.toISOString() : String(r.period_start),
        periodEnd: r.period_end instanceof Date ? r.period_end.toISOString() : String(r.period_end),
        status: String(r.status),
        createdAt: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at),
      })),
      addonOrders: addonOrderRows.map((r) => ({
        id: String(r.id),
        listingId: String(r.listing_id),
        listingTitle: String(r.listing_title),
        addonId: String(r.addon_id),
        amount: Number(r.amount),
        paymentMethod: r.payment_method ? String(r.payment_method) : null,
        paymentReference: r.payment_reference ? String(r.payment_reference) : null,
        receiptUrl: r.receipt_url ? String(r.receipt_url) : null,
        notes: r.notes ? String(r.notes) : null,
        status: String(r.status),
        createdAt: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at),
      })),
      savedSearches: savedSearchRows.map((r) => {
        let query: Record<string, unknown> = {};
        try {
          query = JSON.parse(String(r.query_json)) as Record<string, unknown>;
        } catch {
          query = {};
        }
        return {
          id: String(r.id),
          label: String(r.label),
          query,
          createdAt:
            r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at),
        };
      }),
      sellerAnalytics,
    });
  } catch (error) {
    console.error("GET /api/account/overview error:", error);
    return NextResponse.json({ error: "Could not load account data." }, { status: 500 });
  }
}
