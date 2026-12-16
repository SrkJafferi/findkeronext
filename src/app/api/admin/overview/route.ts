import { NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2/promise";
import { getCurrentUser } from "@/lib/auth";
import { dbQuery } from "@/lib/db";
import { serializeListing } from "@/lib/listings";
import { getAllTaxonomy } from "@/lib/taxonomy";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user || user.role !== "admin") {
      return NextResponse.json({ error: "Admin access required." }, { status: 403 });
    }

    const listingsRows = await dbQuery<RowDataPacket[]>(
      `SELECT l.*, u.name AS seller_name, u.email AS seller_email, u.business_name AS seller_business_name,
              sc.name AS subcategory_name
       FROM listings l
       JOIN users u ON u.id = l.seller_id
       LEFT JOIN categories sc ON sc.id = l.subcategory
       ORDER BY l.created_at DESC
       LIMIT 1000`
    );

    const leadsRows = await dbQuery<RowDataPacket[]>(
      `SELECT cl.*,
              l.title AS listing_title, l.category AS listing_category, l.city AS listing_city,
              l.price AS listing_price, l.package_tier AS listing_package,
              b.name AS buyer_name, b.email AS buyer_email, b.phone AS buyer_phone, b.city AS buyer_city,
              s.name AS seller_name, s.business_name AS seller_business_name, s.email AS seller_email, s.phone AS seller_phone
       FROM contact_leads cl
       JOIN listings l ON l.id = cl.listing_id
       JOIN users b ON b.id = cl.buyer_id
       JOIN users s ON s.id = cl.seller_id
       ORDER BY cl.last_interaction_at DESC
       LIMIT 500`
    );

    const usersRows = await dbQuery<RowDataPacket[]>(
      `SELECT u.id, u.name, u.email, u.phone, u.city, u.role, u.package_tier,
              u.package_status, u.requested_package, u.business_name, u.verified, u.created_at,
              (SELECT COUNT(*) FROM listings l WHERE l.seller_id = u.id) AS listings_count,
              (SELECT COUNT(*) FROM contact_leads cl WHERE cl.buyer_id = u.id) AS buyer_reveals_count,
              (SELECT COUNT(*) FROM contact_leads cl WHERE cl.seller_id = u.id) AS seller_leads_count
       FROM users u
       ORDER BY u.created_at DESC
       LIMIT 500`
    );

    const packageRequestsRows = await dbQuery<RowDataPacket[]>(
      `SELECT pr.*, u.name AS user_name, u.email AS user_email, u.phone AS user_phone,
              u.business_name, u.package_tier AS current_tier
       FROM package_requests pr
       JOIN users u ON u.id = pr.user_id
       ORDER BY FIELD(pr.status, 'pending', 'approved', 'rejected'), pr.created_at DESC
       LIMIT 200`
    );

    const reportsRows = await dbQuery<RowDataPacket[]>(
      `SELECT r.id, r.listing_id, r.reason, r.details, r.status, r.created_at, r.resolved_at,
              l.title AS listing_title, l.status AS listing_status, l.city AS listing_city,
              l.category AS listing_category,
              u.name AS reporter_name, u.email AS reporter_email
       FROM listing_reports r
       JOIN listings l ON l.id = r.listing_id
       LEFT JOIN users u ON u.id = r.reporter_id
       ORDER BY FIELD(r.status, 'open', 'reviewed', 'dismissed'), r.created_at DESC
       LIMIT 200`
    );

    const adsRows = await dbQuery<RowDataPacket[]>(
      `SELECT id, title, description, cta_text, link_url, image_url, placement, is_active, created_at
       FROM advertisements
       ORDER BY placement ASC, created_at DESC
       LIMIT 100`
    );

    const addonOrderRows = await dbQuery<RowDataPacket[]>(
      `SELECT ao.id, ao.user_id, ao.listing_id, ao.addon_id, ao.amount, ao.payment_method,
              ao.payment_reference, ao.receipt_url, ao.notes, ao.status, ao.created_at,
              l.title AS listing_title,
              u.name AS user_name, u.email AS user_email, u.business_name
       FROM addon_orders ao
       JOIN listings l ON l.id = ao.listing_id
       JOIN users u ON u.id = ao.user_id
       ORDER BY FIELD(ao.status, 'pending', 'approved', 'rejected'), ao.created_at DESC
       LIMIT 200`
    );

    const invoiceRows = await dbQuery<RowDataPacket[]>(
      `SELECT pi.id, pi.invoice_no, pi.user_id, pi.package_tier, pi.billing_cycle, pi.amount,
              pi.payment_method, pi.payment_reference, pi.period_start, pi.period_end, pi.status,
              pi.created_at, u.name AS user_name, u.email AS user_email, u.business_name
       FROM package_invoices pi
       JOIN users u ON u.id = pi.user_id
       ORDER BY pi.created_at DESC
       LIMIT 500`
    );

    const reviewRows = await dbQuery<RowDataPacket[]>(
      `SELECT r.id, r.listing_id, r.user_id, r.reviewer_name, r.rating, r.comment,
              r.status, r.seller_reply, r.seller_replied_at, r.created_at,
              l.title AS listing_title, l.city AS listing_city,
              u.email AS reviewer_email
       FROM listing_reviews r
       JOIN listings l ON l.id = r.listing_id
       LEFT JOIN users u ON u.id = r.user_id
       ORDER BY FIELD(r.status, 'pending', 'approved', 'rejected'), r.created_at DESC
       LIMIT 300`
    );

    const taxonomy = await getAllTaxonomy();

    return NextResponse.json({
      categories: taxonomy.categories,
      cities: taxonomy.cities,
      attributes: taxonomy.attributes,
      listings: listingsRows.map((r) => serializeListing(r as never, true, true)),
      leads: leadsRows.map((r) => ({
        id: String(r.id),
        listingId: String(r.listing_id),
        listingTitle: String(r.listing_title),
        listingCategory: String(r.listing_category),
        listingCity: String(r.listing_city),
        listingPrice: r.listing_price == null ? null : Number(r.listing_price),
        listingPackage: String(r.listing_package),
        buyerId: String(r.buyer_id),
        buyerName: String(r.buyer_name),
        buyerEmail: String(r.buyer_email),
        buyerPhone: String(r.buyer_phone),
        buyerCity: String(r.buyer_city),
        sellerId: String(r.seller_id),
        sellerName: String(r.seller_business_name || r.seller_name),
        sellerEmail: String(r.seller_email),
        sellerPhone: String(r.seller_phone),
        actionType: String(r.action_type),
        buyerNote: r.buyer_note ? String(r.buyer_note) : null,
        offerAmount: r.offer_amount == null ? null : Number(r.offer_amount),
        leadStatus: String(r.lead_status),
        adminNote: r.admin_note ? String(r.admin_note) : null,
        revealCount: Number(r.reveal_count),
        createdAt: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at),
        lastInteractionAt:
          r.last_interaction_at instanceof Date
            ? r.last_interaction_at.toISOString()
            : String(r.last_interaction_at),
      })),
      users: usersRows.map((r) => ({
        id: String(r.id),
        name: String(r.name),
        email: String(r.email),
        phone: String(r.phone),
        city: String(r.city),
        role: String(r.role),
        packageTier: String(r.package_tier),
        packageStatus: String(r.package_status),
        requestedPackage: r.requested_package ? String(r.requested_package) : null,
        businessName: r.business_name ? String(r.business_name) : null,
        verified: Boolean(r.verified),
        listingsCount: Number(r.listings_count),
        buyerRevealsCount: Number(r.buyer_reveals_count),
        sellerLeadsCount: Number(r.seller_leads_count),
        createdAt: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at),
      })),
      packageRequests: packageRequestsRows.map((r) => ({
        id: String(r.id),
        userId: String(r.user_id),
        userName: String(r.user_name),
        userEmail: String(r.user_email),
        userPhone: String(r.user_phone),
        businessName: r.business_name ? String(r.business_name) : null,
        currentTier: String(r.current_tier),
        requestedTier: String(r.requested_tier),
        billingCycle: String(r.billing_cycle || "monthly"),
        paymentMethod: r.payment_method ? String(r.payment_method) : null,
        paymentReference: r.payment_reference ? String(r.payment_reference) : null,
        receiptUrl: r.receipt_url ? String(r.receipt_url) : null,
        notes: r.notes ? String(r.notes) : null,
        status: String(r.status),
        createdAt: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at),
      })),
      reports: reportsRows.map((r) => ({
        id: String(r.id),
        listingId: String(r.listing_id),
        listingTitle: String(r.listing_title),
        listingStatus: String(r.listing_status),
        listingCity: String(r.listing_city),
        listingCategory: String(r.listing_category),
        reporterName: r.reporter_name ? String(r.reporter_name) : "Deleted User",
        reporterEmail: r.reporter_email ? String(r.reporter_email) : "",
        reason: String(r.reason),
        details: r.details ? String(r.details) : null,
        status: String(r.status),
        createdAt: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at),
        resolvedAt:
          r.resolved_at == null
            ? null
            : r.resolved_at instanceof Date
              ? r.resolved_at.toISOString()
              : String(r.resolved_at),
      })),
      ads: adsRows.map((r) => ({
        id: String(r.id),
        title: String(r.title),
        description: r.description ? String(r.description) : null,
        ctaText: r.cta_text ? String(r.cta_text) : null,
        linkUrl: String(r.link_url),
        imageUrl: r.image_url ? String(r.image_url) : null,
        placement: String(r.placement),
        isActive: Boolean(r.is_active),
        createdAt: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at),
      })),
      addonOrders: addonOrderRows.map((r) => ({
        id: String(r.id),
        userId: String(r.user_id),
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
        userName: String(r.user_name),
        userEmail: String(r.user_email),
        businessName: r.business_name ? String(r.business_name) : null,
      })),
      invoices: invoiceRows.map((r) => ({
        id: String(r.id),
        invoiceNo: String(r.invoice_no),
        userId: String(r.user_id),
        userName: String(r.user_name),
        userEmail: String(r.user_email),
        businessName: r.business_name ? String(r.business_name) : null,
        packageTier: String(r.package_tier),
        billingCycle: String(r.billing_cycle || "monthly"),
        amount: Number(r.amount),
        paymentMethod: r.payment_method ? String(r.payment_method) : null,
        paymentReference: r.payment_reference ? String(r.payment_reference) : null,
        periodStart: r.period_start instanceof Date ? r.period_start.toISOString() : String(r.period_start),
        periodEnd: r.period_end instanceof Date ? r.period_end.toISOString() : String(r.period_end),
        status: String(r.status),
        createdAt: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at),
      })),
      reviews: reviewRows.map((r) => ({
        id: String(r.id),
        listingId: String(r.listing_id),
        listingTitle: String(r.listing_title),
        listingCity: String(r.listing_city),
        userId: r.user_id ? String(r.user_id) : null,
        reviewerName: String(r.reviewer_name),
        reviewerEmail: r.reviewer_email ? String(r.reviewer_email) : "",
        rating: Number(r.rating),
        comment: String(r.comment),
        status: String(r.status),
        sellerReply: r.seller_reply ? String(r.seller_reply) : null,
        sellerRepliedAt:
          r.seller_replied_at instanceof Date
            ? r.seller_replied_at.toISOString()
            : r.seller_replied_at
              ? String(r.seller_replied_at)
              : null,
        createdAt: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at),
      })),
    });
  } catch (error) {
    console.error("GET /api/admin/overview error:", error);
    return NextResponse.json({ error: "Could not load admin dashboard." }, { status: 500 });
  }
}
