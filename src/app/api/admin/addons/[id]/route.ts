import { NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2/promise";
import { getCurrentUser } from "@/lib/auth";
import { getAddon } from "@/lib/constants";
import { dbExecute, dbQuery } from "@/lib/db";
import { createNotification } from "@/lib/notifications";

interface AddonOrderRow extends RowDataPacket {
  id: string;
  user_id: string;
  listing_id: string;
  addon_id: string;
  status: string;
  listing_title: string;
  boost_until: Date | string | null;
  spotlight_until: Date | string | null;
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const admin = await getCurrentUser();
    if (!admin || admin.role !== "admin") {
      return NextResponse.json({ error: "Admin access required." }, { status: 403 });
    }

    let body: Record<string, unknown> = {};
    try {
      body = (await req.json()) as Record<string, unknown>;
    } catch {
      body = {};
    }
    const action = body.requestAction;
    if (action !== "approved" && action !== "rejected") {
      return NextResponse.json({ error: "Invalid action." }, { status: 400 });
    }

    const rows = await dbQuery<AddonOrderRow[]>(
      `SELECT ao.id, ao.user_id, ao.listing_id, ao.addon_id, ao.status,
              l.title AS listing_title, l.boost_until, l.spotlight_until
       FROM addon_orders ao
       JOIN listings l ON l.id = ao.listing_id
       WHERE ao.id = ?
       LIMIT 1`,
      [id]
    );
    const order = rows[0];
    if (!order) {
      return NextResponse.json({ error: "Add-on order not found." }, { status: 404 });
    }

    if (action === "rejected") {
      await dbExecute(
        "UPDATE addon_orders SET status = 'rejected', reviewed_at = NOW() WHERE id = ?",
        [id]
      );
      await createNotification({
        userId: order.user_id,
        type: "package",
        title: "Add-on order rejected",
        message: `Your add-on payment for "${order.listing_title}" could not be verified. Please submit a new order with a valid receipt.`,
        link: "/account?tab=packages",
      });
      return NextResponse.json({ ok: true });
    }

    if (order.status === "approved") {
      return NextResponse.json({ ok: true, message: "Add-on order was already approved." });
    }

    const addon = getAddon(order.addon_id);
    if (!addon) {
      return NextResponse.json({ error: "Add-on is no longer available." }, { status: 400 });
    }

    const now = new Date();
    if (addon.type === "boost") {
      const currentEnd = order.boost_until ? new Date(order.boost_until) : null;
      const base =
        currentEnd && currentEnd.getTime() > now.getTime() ? currentEnd : now;
      const newEnd = new Date(base.getTime() + addon.days * 86400000);
      await dbExecute("UPDATE listings SET boost_until = ? WHERE id = ?", [
        newEnd,
        order.listing_id,
      ]);
    } else {
      const currentEnd = order.spotlight_until ? new Date(order.spotlight_until) : null;
      const base =
        currentEnd && currentEnd.getTime() > now.getTime() ? currentEnd : now;
      const newEnd = new Date(base.getTime() + addon.days * 86400000);
      await dbExecute("UPDATE listings SET spotlight_until = ? WHERE id = ?", [
        newEnd,
        order.listing_id,
      ]);
    }

    await dbExecute(
      "UPDATE addon_orders SET status = 'approved', reviewed_at = NOW() WHERE id = ?",
      [id]
    );

    const endRef =
      addon.type === "boost"
        ? order.boost_until
        : order.spotlight_until;
    void endRef;
    const newEnd =
      addon.type === "boost"
        ? (await dbQuery<RowDataPacket[]>("SELECT boost_until FROM listings WHERE id = ?", [order.listing_id]))[0]?.boost_until
        : (await dbQuery<RowDataPacket[]>("SELECT spotlight_until FROM listings WHERE id = ?", [order.listing_id]))[0]?.spotlight_until;
    const endLabel = newEnd
      ? new Date(newEnd instanceof Date ? newEnd : String(newEnd)).toLocaleDateString("en-GB", {
          day: "numeric",
          month: "short",
          year: "numeric",
        })
      : "";

    await createNotification({
      userId: order.user_id,
      type: "package",
      title: `${addon.name} activated`,
      message: `Your ${addon.name} is now active for "${order.listing_title}"${endLabel ? ` until ${endLabel}` : ""}.`,
      link: "/account",
    });

    return NextResponse.json({ ok: true, message: `${addon.name} activated.` });
  } catch (error) {
    console.error("PATCH /api/admin/addons/[id] error:", error);
    return NextResponse.json({ error: "Could not update add-on order." }, { status: 500 });
  }
}
