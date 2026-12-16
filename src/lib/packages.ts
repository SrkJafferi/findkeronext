import crypto from "node:crypto";
import type { RowDataPacket } from "mysql2/promise";
import { PACKAGES, type BillingCycle, type PackageTier } from "@/lib/constants";
import { dbExecute, dbQuery } from "@/lib/db";
import { createNotification } from "@/lib/notifications";

export const PACKAGE_PERIOD_DAYS = 30;
export const PACKAGE_ANNUAL_DAYS = 365;

export function billingDays(cycle: BillingCycle): number {
  return cycle === "annual" ? PACKAGE_ANNUAL_DAYS : PACKAGE_PERIOD_DAYS;
}

export function generateInvoiceNo(): string {
  const year = new Date().getFullYear();
  const random = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `FK-${year}-${random}`;
}

export async function applyPackagePurchase(opts: {
  userId: string;
  tier: PackageTier;
  billingCycle?: BillingCycle;
  requestId?: string | null;
  paymentMethod?: string | null;
  paymentReference?: string | null;
}): Promise<{
  periodStart: Date;
  periodEnd: Date;
  invoiceNo: string;
  invoiceId: string;
  billingCycle: BillingCycle;
  amount: number;
}> {
  const cycle: BillingCycle = opts.billingCycle === "annual" ? "annual" : "monthly";
  const days = billingDays(cycle);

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
  const periodEnd = new Date(periodStart.getTime() + days * 86400000);

  await dbExecute(
    `UPDATE users
     SET package_tier = ?, package_status = 'active', requested_package = NULL,
         package_started_at = COALESCE(package_started_at, NOW()), package_expires_at = ?,
         verified = CASE WHEN ? <> 'basic' THEN 1 ELSE verified END
     WHERE id = ?`,
    [opts.tier, periodEnd, opts.tier, opts.userId]
  );
  await dbExecute(
    `UPDATE listings
     SET package_tier = ?, verified = CASE WHEN ? <> 'basic' THEN 1 ELSE verified END
     WHERE seller_id = ? AND status IN ('approved', 'pending', 'sold')`,
    [opts.tier, opts.tier, opts.userId]
  );

  const amount =
    cycle === "annual" ? PACKAGES[opts.tier].priceAnnual : PACKAGES[opts.tier].priceMonthly;
  const invoiceId = crypto.randomUUID();
  const invoiceNo = generateInvoiceNo();
  await dbExecute(
    `INSERT INTO package_invoices
      (id, invoice_no, user_id, request_id, package_tier, billing_cycle, amount, payment_method, payment_reference, period_start, period_end, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'paid')`,
    [
      invoiceId,
      invoiceNo,
      opts.userId,
      opts.requestId ?? null,
      opts.tier,
      cycle,
      amount,
      opts.paymentMethod ?? null,
      opts.paymentReference ?? null,
      periodStart,
      periodEnd,
    ]
  );

  return { periodStart, periodEnd, invoiceNo, invoiceId, billingCycle: cycle, amount };
}

declare global {
  var __fkExpirySweepAt: number | undefined;
}

// Lazy public-side expiry sweep: downgrades expired paid sellers regardless of whether they log in.
export async function expireDuePackages(force = false): Promise<void> {
  const now = Date.now();
  if (!force && globalThis.__fkExpirySweepAt && now - globalThis.__fkExpirySweepAt < 60000) {
    return;
  }
  globalThis.__fkExpirySweepAt = now;
  try {
    const rows = await dbQuery<
      (RowDataPacket & { id: string; package_tier: PackageTier })[]
    >(
      `SELECT id, package_tier FROM users
       WHERE role = 'seller' AND package_tier <> 'basic'
         AND package_expires_at IS NOT NULL AND package_expires_at <= NOW()`
    );
    for (const row of rows) {
      await dbExecute(
        `UPDATE users
         SET package_tier = 'basic', package_status = 'active', requested_package = NULL,
             package_started_at = NULL, package_expires_at = NULL
         WHERE id = ? AND package_tier <> 'basic' AND package_expires_at <= NOW()`,
        [row.id]
      );
      await dbExecute(
        "UPDATE listings SET package_tier = 'basic' WHERE seller_id = ? AND package_tier <> 'basic'",
        [row.id]
      );
      const pkgName = PACKAGES[row.package_tier]?.name ?? row.package_tier;
      await createNotification({
        userId: row.id,
        type: "package",
        title: `${pkgName} package expired`,
        message: `Your ${pkgName} package has expired and your account is now on Basic (1 listing, 1 photo). Renew anytime to restore your listings and priority placement.`,
        link: "/account?tab=packages",
      });
    }
  } catch (error) {
    console.error("expireDuePackages error:", error);
  }
}
