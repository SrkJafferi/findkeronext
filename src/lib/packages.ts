import crypto from "node:crypto";
import type { RowDataPacket } from "mysql2/promise";
import { PACKAGES, type PackageTier } from "@/lib/constants";
import { dbExecute, dbQuery } from "@/lib/db";

export const PACKAGE_PERIOD_DAYS = 30;

export function generateInvoiceNo(): string {
  const year = new Date().getFullYear();
  const random = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `FK-${year}-${random}`;
}

export async function applyPackagePurchase(opts: {
  userId: string;
  tier: PackageTier;
  requestId?: string | null;
  paymentMethod?: string | null;
  paymentReference?: string | null;
}): Promise<{ periodStart: Date; periodEnd: Date; invoiceNo: string; invoiceId: string }> {
  const rows = await dbQuery<
    (RowDataPacket & {
      package_tier: PackageTier;
      package_started_at: Date | null;
      package_expires_at: Date | null;
    })[]
  >(
    "SELECT package_tier, package_started_at, package_expires_at FROM users WHERE id = ? LIMIT 1",
    [opts.userId]
  );
  const existing = rows[0];
  const now = new Date();
  let periodStart = now;
  if (
    existing?.package_expires_at &&
    existing.package_tier !== "basic" &&
    new Date(existing.package_expires_at).getTime() > now.getTime()
  ) {
    periodStart = new Date(existing.package_expires_at);
  }
  const periodEnd = new Date(periodStart.getTime() + PACKAGE_PERIOD_DAYS * 86400000);

  await dbExecute(
    `UPDATE users
     SET package_tier = ?, package_status = 'active', requested_package = NULL,
         package_started_at = COALESCE(package_started_at, NOW()), package_expires_at = ?
     WHERE id = ?`,
    [opts.tier, periodEnd, opts.userId]
  );
  await dbExecute(
    "UPDATE listings SET package_tier = ? WHERE seller_id = ? AND status IN ('approved', 'pending', 'sold')",
    [opts.tier, opts.userId]
  );

  const invoiceId = crypto.randomUUID();
  const invoiceNo = generateInvoiceNo();
  await dbExecute(
    `INSERT INTO package_invoices
      (id, invoice_no, user_id, request_id, package_tier, amount, payment_method, payment_reference, period_start, period_end, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'paid')`,
    [
      invoiceId,
      invoiceNo,
      opts.userId,
      opts.requestId ?? null,
      opts.tier,
      PACKAGES[opts.tier].priceMonthly,
      opts.paymentMethod ?? null,
      opts.paymentReference ?? null,
      periodStart,
      periodEnd,
    ]
  );

  return { periodStart, periodEnd, invoiceNo, invoiceId };
}
