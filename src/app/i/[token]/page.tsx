import { createHash } from "node:crypto";
import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { formatCurrency, formatDate } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata: Metadata = {
  title: "Invoice",
  description: "Customer invoice.",
  referrer: "no-referrer",
  robots: {
    index: false,
    follow: false,
  },
  openGraph: {
    title: "Invoice",
    description: "Customer invoice.",
  },
};

interface PageProps {
  params: Promise<{ token: string }>;
}

interface PublicInvoiceItem {
  name: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
}

interface PublicInvoice {
  invoiceNumber: string;
  invoiceDate: string;
  business: {
    name: string;
    phone: string | null;
    address: string | null;
    city: string | null;
    state: string | null;
    pincode: string | null;
    gstin: string | null;
  };
  customerName: string;
  items: PublicInvoiceItem[];
  subtotal: number;
  discountAmount: number;
  taxAmount: number;
  grandTotal: number;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isText(value: unknown): value is string {
  return typeof value === "string";
}

function optionalText(value: unknown): string | null | undefined {
  if (value === null || typeof value === "string") return value;
  return undefined;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function parsePublicInvoice(value: unknown): PublicInvoice | null {
  if (!isRecord(value) || !isRecord(value.business) || !Array.isArray(value.items)) {
    return null;
  }

  const business = value.business;
  if (
    !isText(value.invoice_number) ||
    !isText(value.invoice_date) ||
    !isText(value.customer_name) ||
    !isText(business.name) ||
    !isFiniteNumber(value.subtotal) ||
    !isFiniteNumber(value.discount_amount) ||
    !isFiniteNumber(value.tax_amount) ||
    !isFiniteNumber(value.grand_total)
  ) {
    return null;
  }

  const phone = optionalText(business.phone);
  const address = optionalText(business.address);
  const city = optionalText(business.city);
  const state = optionalText(business.state);
  const pincode = optionalText(business.pincode);
  const gstin = optionalText(business.gstin);
  if (
    phone === undefined ||
    address === undefined ||
    city === undefined ||
    state === undefined ||
    pincode === undefined ||
    gstin === undefined
  ) {
    return null;
  }

  const items: PublicInvoiceItem[] = [];
  for (const item of value.items) {
    if (
      !isRecord(item) ||
      !isText(item.name) ||
      !isFiniteNumber(item.quantity) ||
      !isFiniteNumber(item.unit_price) ||
      !isFiniteNumber(item.total_price)
    ) {
      return null;
    }

    items.push({
      name: item.name,
      quantity: item.quantity,
      unitPrice: item.unit_price,
      totalPrice: item.total_price,
    });
  }

  return {
    invoiceNumber: value.invoice_number,
    invoiceDate: value.invoice_date,
    business: {
      name: business.name,
      phone,
      address,
      city,
      state,
      pincode,
      gstin,
    },
    customerName: value.customer_name,
    items,
    subtotal: value.subtotal,
    discountAmount: value.discount_amount,
    taxAmount: value.tax_amount,
    grandTotal: value.grand_total,
  };
}

function InvoiceUnavailable({ temporary = false }: { temporary?: boolean }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-10">
      <section
        role="status"
        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-7 text-center shadow-sm"
      >
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-amber-50 text-amber-700">
          <span aria-hidden="true" className="text-xl font-bold">
            !
          </span>
        </div>
        <h1 className="text-xl font-bold text-slate-900">
          {temporary ? "Invoice temporarily unavailable" : "Invoice link unavailable"}
        </h1>
        <p className="mt-2 text-sm leading-6 text-slate-600">
          {temporary
            ? "We could not load this invoice right now. Please try again later."
            : "This link is invalid or is no longer available. Ask the business for a new invoice link."}
        </p>
      </section>
    </main>
  );
}

export default async function PublicInvoicePage({ params }: PageProps) {
  const { token } = await params;

  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) {
    return <InvoiceUnavailable />;
  }

  const tokenHash = createHash("sha256").update(token, "utf8").digest("hex");
  let invoiceData: unknown;
  let lookupFailed = false;

  try {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc(
      "get_public_invoice_by_token_hash",
      { p_token_hash: tokenHash }
    );

    if (error) {
      console.error("[public-invoice] lookup failed", {
        code: error.code,
      });
      lookupFailed = true;
    } else {
      invoiceData = data;
    }
  } catch (error: unknown) {
    console.error("[public-invoice] lookup failed", {
      name: error instanceof Error ? error.name : "UnknownError",
    });
    lookupFailed = true;
  }

  if (lookupFailed) {
    return <InvoiceUnavailable temporary />;
  }

  const invoice = parsePublicInvoice(invoiceData);
  if (!invoice) {
    return <InvoiceUnavailable />;
  }

  const address = [
    invoice.business.address,
    invoice.business.city,
    invoice.business.state,
    invoice.business.pincode,
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <main className="min-h-screen bg-slate-100 text-slate-900 print:bg-white print:text-black py-8 px-4 flex flex-col items-center">
      <article className="w-full max-w-2xl bg-white border border-slate-300 print:border-none p-6 sm:p-8 rounded-2xl shadow-lg print:shadow-none print:p-0">
        {/* Header */}
        <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between border-b border-slate-300 pb-6">
          <div className="min-w-0">
            <h1 className="text-2xl font-black tracking-tight text-slate-900 break-words">
              {invoice.business.name}
            </h1>
            {address && (
              <p className="text-xs text-slate-600 mt-1 max-w-xs leading-relaxed">
                {address}
              </p>
            )}
            <p className="text-xs text-slate-600 mt-0.5">
              Phone: {invoice.business.phone || "-"}
            </p>
            {invoice.business.gstin && (
              <p className="text-xs font-mono font-bold text-slate-800 mt-1">
                GSTIN: {invoice.business.gstin}
              </p>
            )}
          </div>

          <div className="shrink-0 sm:text-right">
            <span className="inline-block px-3 py-1 rounded-md bg-[#111322] text-white print:bg-black text-xs font-bold uppercase tracking-wider">
              INVOICE
            </span>
            <div className="mt-2 font-mono font-bold text-sm text-[#7C3AED] print:text-slate-900 break-all">
              {invoice.invoiceNumber}
            </div>
            <div className="text-xs text-slate-500 mt-0.5">
              Date: {formatDate(invoice.invoiceDate)}
            </div>
          </div>
        </header>

        {/* Customer Info */}
        <section className="py-4 border-b border-slate-200 text-xs">
          <span className="font-semibold text-slate-500 uppercase tracking-wider block mb-0.5">
            Billed To:
          </span>
          <div className="font-bold text-sm text-slate-900">
            {invoice.customerName}
          </div>
        </section>

        {/* Items Table */}
        <section className="py-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b-2 border-slate-900 text-[11px] uppercase tracking-wider font-bold text-slate-800">
                <th scope="col" className="py-2 w-8">#</th>
                <th scope="col" className="py-2 pr-3">Item Description</th>
                <th scope="col" className="py-2 px-2 text-right">Qty</th>
                <th scope="col" className="py-2 px-2 text-right">Price</th>
                <th scope="col" className="py-2 pl-2 text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {invoice.items.map((item, index) => (
                <tr key={`${index}-${item.name}`}>
                  <td className="py-2.5 text-slate-500">{index + 1}</td>
                  <td className="py-2.5 pr-3 font-semibold text-slate-900">
                    {item.name}
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono font-semibold tabular-nums">
                    {item.quantity}
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono tabular-nums">
                    {formatCurrency(item.unitPrice)}
                  </td>
                  <td className="py-2.5 pl-2 text-right font-mono font-bold text-slate-900 tabular-nums">
                    {formatCurrency(item.totalPrice)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        {/* Totals Section */}
        <section className="border-t-2 border-slate-900 pt-4 flex justify-end">
          <dl className="w-full sm:w-64 space-y-1.5 text-xs text-slate-700">
            <div className="flex justify-between">
              <dt>Subtotal:</dt>
              <dd className="font-mono font-semibold tabular-nums">
                {formatCurrency(invoice.subtotal)}
              </dd>
            </div>

            {invoice.discountAmount > 0 && (
              <div className="flex justify-between text-emerald-700">
                <dt>Discount Applied:</dt>
                <dd className="font-mono font-semibold tabular-nums">
                  - {formatCurrency(invoice.discountAmount)}
                </dd>
              </div>
            )}

            {invoice.taxAmount > 0 && (
              <div className="flex justify-between text-slate-600">
                <dt>GST:</dt>
                <dd className="font-mono font-semibold tabular-nums">
                  + {formatCurrency(invoice.taxAmount)}
                </dd>
              </div>
            )}

            <div className="border-t border-slate-300 pt-2 flex justify-between items-baseline text-sm font-bold text-slate-900">
              <dt>Grand Total:</dt>
              <dd className="text-lg font-black font-mono tabular-nums">
                {formatCurrency(invoice.grandTotal)}
              </dd>
            </div>
          </dl>
        </section>

        {/* Footer Notes */}
        <footer className="mt-8 pt-6 border-t border-slate-200 text-center text-[11px] text-slate-500 space-y-1">
          <p className="font-semibold text-slate-700">
            Thank you for shopping with us!
          </p>
          <p>
            This is a computer-generated invoice. For exchange queries, please present this invoice within 7 days.
          </p>
        </footer>
      </article>
    </main>
  );
}
