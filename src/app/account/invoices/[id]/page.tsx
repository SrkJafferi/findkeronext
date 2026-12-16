import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { RowDataPacket } from "mysql2/promise";
import { FindKeroLogo } from "@/components/FindKeroLogo";
import { PrintButton } from "@/components/PrintButton";
import { getCurrentUser } from "@/lib/auth";
import { PACKAGES, formatRs, type PackageTier } from "@/lib/constants";
import { dbQuery } from "@/lib/db";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Invoice | FindKero",
  robots: { index: false, follow: false },
};

function formatDate(value: Date | string): string {
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

interface InvoiceDetailRow extends RowDataPacket {
  id: string;
  invoice_no: string;
  user_id: string;
  package_tier: PackageTier;
  billing_cycle: "monthly" | "annual";
  amount: number | string;
  payment_method: string | null;
  payment_reference: string | null;
  period_start: Date | string;
  period_end: Date | string;
  status: string;
  created_at: Date | string;
  buyer_name: string;
  business_name: string | null;
  buyer_email: string;
  buyer_phone: string;
  buyer_city: string;
}

export default async function InvoicePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?next=/account%3Ftab%3Dpackages");
  }

  const rows = await dbQuery<InvoiceDetailRow[]>(
    `SELECT i.id, i.invoice_no, i.user_id, i.package_tier, i.billing_cycle, i.amount, i.payment_method,
            i.payment_reference, i.period_start, i.period_end, i.status, i.created_at,
            u.name AS buyer_name, u.business_name, u.email AS buyer_email,
            u.phone AS buyer_phone, u.city AS buyer_city
     FROM package_invoices i
     JOIN users u ON u.id = i.user_id
     WHERE i.id = ?
     LIMIT 1`,
    [id]
  );
  const invoice = rows[0];
  if (!invoice) notFound();
  if (invoice.user_id !== user.id && user.role !== "admin") notFound();

  const pkg = PACKAGES[invoice.package_tier];
  const billedTo = invoice.business_name || invoice.buyer_name;

  return (
    <div className="min-h-screen bg-[#f4f6fa] px-4 py-8 sm:py-12 print:bg-white print:p-0">
      <div className="max-w-3xl mx-auto">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5 print:hidden">
          <Link
            href="/account?tab=packages"
            className="text-sm font-semibold text-[#3b4863] hover:text-[#0f1d36]"
          >
            &larr; Back to Package &amp; Billing
          </Link>
          <PrintButton />
        </div>

        <div className="bg-white border border-[#e6e8ee] rounded-3xl p-6 sm:p-10 shadow-sm print:border-0 print:shadow-none print:rounded-none">
          <div className="flex flex-wrap items-start justify-between gap-4 pb-6 border-b border-[#e6e8ee]">
            <div>
              <FindKeroLogo />
              <p className="text-xs text-[#6c7791] mt-2">
                Pakistan&apos;s Modern Marketplace
                <br />
                support@findkero.com
              </p>
            </div>
            <div className="text-right">
              <p className="text-[11px] font-extrabold uppercase tracking-widest text-[#0f8a5f]">
                Invoice
              </p>
              <p className="font-display text-2xl font-extrabold text-[#0f1d36] mt-1">
                {invoice.invoice_no}
              </p>
              <p className="text-xs text-[#6c7791] mt-1">
                Issued {formatDate(invoice.created_at)}
              </p>
              <span
                className={`inline-block mt-2 text-[11px] font-extrabold uppercase px-2.5 py-1 rounded-full ${
                  invoice.status === "paid"
                    ? "bg-[#e8f6ef] text-[#0a6b49]"
                    : invoice.status === "pending"
                      ? "bg-[#fff4e0] text-[#b54708]"
                      : "bg-[#f4f6fa] text-[#6c7791]"
                }`}
              >
                {invoice.status}
              </span>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-6 py-6 border-b border-[#e6e8ee]">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#6c7791] mb-1.5">
                Billed To
              </p>
              <p className="font-bold text-[#0f1d36]">{billedTo}</p>
              <p className="text-sm text-[#3b4863] mt-0.5">{invoice.buyer_name}</p>
              <p className="text-xs text-[#6c7791] mt-1 leading-relaxed">
                {invoice.buyer_email}
                <br />
                {invoice.buyer_phone}
                <br />
                {invoice.buyer_city}, Pakistan
              </p>
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#6c7791] mb-1.5">
                Payment Details
              </p>
              <p className="text-sm text-[#3b4863]">
                Method: <b className="text-[#0f1d36]">{invoice.payment_method || "-"}</b>
              </p>
              <p className="text-sm text-[#3b4863] mt-1">
                Reference:{" "}
                <b className="text-[#0f1d36]">{invoice.payment_reference || "-"}</b>
              </p>
              <p className="text-xs text-[#6c7791] mt-2">
                Billing period: {formatDate(invoice.period_start)} -{" "}
                {formatDate(invoice.period_end)}
              </p>
            </div>
          </div>

          <div className="py-6">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="text-[11px] uppercase tracking-wider text-[#6c7791] border-b border-[#e6e8ee]">
                  <th className="py-2.5 font-bold">Plan</th>
                  <th className="py-2.5 font-bold">Billing Period</th>
                  <th className="py-2.5 font-bold text-right">Amount</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-b border-[#e6e8ee]">
                  <td className="py-4">
                    <b className="text-[#0f1d36]">
                      {pkg.name} Package · {invoice.billing_cycle === "annual" ? "Annual" : "Monthly"}
                    </b>
                    <span className="block text-xs text-[#6c7791] mt-0.5">
                      {pkg.tagline}
                    </span>
                  </td>
                  <td className="py-4 text-xs text-[#3b4863]">
                    {formatDate(invoice.period_start)} - {formatDate(invoice.period_end)}
                    <span className="block text-[#6c7791] mt-0.5">
                      {invoice.billing_cycle === "annual" ? "365 days" : "30 days"}
                    </span>
                  </td>
                  <td className="py-4 text-right font-bold text-[#0f1d36]">
                    {formatRs(Number(invoice.amount))}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="flex justify-end">
            <div className="w-full sm:w-64 space-y-2 text-sm">
              <div className="flex items-center justify-between text-[#6c7791]">
                <span>Subtotal</span>
                <span>{formatRs(Number(invoice.amount))}</span>
              </div>
              <div className="flex items-center justify-between font-display text-xl font-extrabold text-[#0f1d36] pt-2 border-t border-[#e6e8ee]">
                <span>Total Paid</span>
                <span>{formatRs(Number(invoice.amount))}</span>
              </div>
            </div>
          </div>

          <p className="mt-8 pt-5 border-t border-[#e6e8ee] text-xs text-[#6c7791] leading-relaxed">
            Thank you for selling on FindKero. This invoice confirms your {pkg.name} package
            subscription for the billing period shown above. For billing questions, contact
            support@findkero.com.
          </p>
        </div>
      </div>
    </div>
  );
}
