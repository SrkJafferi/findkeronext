import { NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2/promise";
import { getCurrentUser } from "@/lib/auth";
import { formatRs } from "@/lib/constants";
import { dbExecute, dbQuery } from "@/lib/db";
import { createNotification } from "@/lib/notifications";
import { checkRateLimit, tooManyRequests } from "@/lib/rate-limit";

interface LeadRow extends RowDataPacket {
  id: string;
  listing_id: string;
  seller_id: string;
  buyer_id: string;
  action_type: string;
  offer_amount: number | null;
  offer_status: string;
  counter_amount: number | null;
  lead_status: string;
  listing_title: string;
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const limit = checkRateLimit(`lead-action:user:${user.id}`, 120, 60 * 60 * 1000);
    if (!limit.allowed) {
      return tooManyRequests(limit.retryAfterSeconds, "Too many lead actions.");
    }

    let body: Record<string, unknown> = {};
    try {
      body = (await req.json()) as Record<string, unknown>;
    } catch {
      body = {};
    }
    const action = String(body.action ?? "");

    const rows = await dbQuery<LeadRow[]>(
      `SELECT cl.id, cl.listing_id, cl.seller_id, cl.buyer_id, cl.action_type, cl.offer_amount,
              cl.offer_status, cl.counter_amount, cl.lead_status, l.title AS listing_title
       FROM contact_leads cl
       JOIN listings l ON l.id = cl.listing_id
       WHERE cl.id = ?
       LIMIT 1`,
      [id]
    );
    const lead = rows[0];
    if (!lead) {
      return NextResponse.json({ error: "Lead not found." }, { status: 404 });
    }

    const isSeller = lead.seller_id === user.id;
    const isBuyer = lead.buyer_id === user.id;
    const isAdmin = user.role === "admin";

    if (isSeller || isAdmin) {
      if (action === "set_status") {
        const nextStatus = body.leadStatus;
        if (nextStatus !== "new" && nextStatus !== "contacted" && nextStatus !== "closed") {
          return NextResponse.json({ error: "Invalid lead status." }, { status: 400 });
        }
        await dbExecute("UPDATE contact_leads SET lead_status = ? WHERE id = ?", [nextStatus, id]);
        return NextResponse.json({ ok: true, message: "Lead status updated." });
      }

      if (action === "accept" || action === "reject" || action === "counter") {
        if (lead.offer_amount == null) {
          return NextResponse.json(
            { error: "This lead does not contain a price offer." },
            { status: 400 }
          );
        }
        if (lead.offer_status === "accepted" || lead.offer_status === "rejected") {
          return NextResponse.json(
            { error: "This offer has already been closed." },
            { status: 400 }
          );
        }
        const offerAmount = Number(lead.offer_amount);

        if (action === "counter") {
          const amount = Math.round(Number(body.amount));
          if (!Number.isFinite(amount) || amount <= 0) {
            return NextResponse.json(
              { error: "Please enter a valid counter offer amount in Rs." },
              { status: 400 }
            );
          }
          await dbExecute(
            `UPDATE contact_leads
             SET offer_status = 'countered', counter_amount = ?, offer_responded_at = NOW(),
                 lead_status = 'contacted', last_interaction_at = NOW()
             WHERE id = ?`,
            [amount, id]
          );
          await createNotification({
            userId: lead.buyer_id,
            type: "offer",
            title: `Counter offer on "${lead.listing_title}"`,
            message: `Seller countered your offer of ${formatRs(offerAmount)} with ${formatRs(amount)}. Open your account to accept the counter offer.`,
            link: "/account?tab=contacted",
          });
          return NextResponse.json({
            ok: true,
            offerStatus: "countered",
            counterAmount: amount,
            message: `Counter offer of ${formatRs(amount)} sent to buyer.`,
          });
        }

        const status = action === "accept" ? "accepted" : "rejected";
        await dbExecute(
          `UPDATE contact_leads
           SET offer_status = ?, offer_responded_at = NOW(), lead_status = 'contacted',
               last_interaction_at = NOW()
           WHERE id = ?`,
          [status, id]
        );
        await createNotification({
          userId: lead.buyer_id,
          type: "offer",
          title:
            status === "accepted"
              ? `Offer accepted on "${lead.listing_title}"`
              : `Offer declined on "${lead.listing_title}"`,
          message:
            status === "accepted"
              ? `Seller accepted your offer of ${formatRs(offerAmount)}. Contact the seller to finalize the deal.`
              : `Seller declined your offer of ${formatRs(offerAmount)} on "${lead.listing_title}".`,
          link: "/account?tab=contacted",
        });
        return NextResponse.json({
          ok: true,
          offerStatus: status,
          message:
            status === "accepted"
              ? "Offer accepted. Buyer has been notified."
              : "Offer rejected. Buyer has been notified.",
        });
      }

      return NextResponse.json({ error: "Invalid action." }, { status: 400 });
    }

    if (isBuyer) {
      if (action === "accept_counter") {
        if (lead.offer_status !== "countered" || lead.counter_amount == null) {
          return NextResponse.json(
            { error: "There is no counter offer to accept." },
            { status: 400 }
          );
        }
        await dbExecute(
          `UPDATE contact_leads
           SET offer_status = 'accepted', offer_responded_at = NOW(), lead_status = 'contacted',
               last_interaction_at = NOW()
           WHERE id = ?`,
          [id]
        );
        await createNotification({
          userId: lead.seller_id,
          type: "offer",
          title: `Counter offer accepted on "${lead.listing_title}"`,
          message: `Buyer accepted your counter offer of ${formatRs(Number(lead.counter_amount))}. Contact the buyer to finalize the deal.`,
          link: "/account?tab=leads",
        });
        return NextResponse.json({
          ok: true,
          offerStatus: "accepted",
          message: "Counter offer accepted. Seller has been notified.",
        });
      }
      return NextResponse.json({ error: "Invalid action." }, { status: 400 });
    }

    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  } catch (error) {
    console.error("PATCH /api/leads/[id] error:", error);
    return NextResponse.json({ error: "Could not update lead." }, { status: 500 });
  }
}
