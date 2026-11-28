import { createHash } from "node:crypto";
import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { formatCurrency, formatDate } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata: Metadata = {
  title: "Customer Invoice | Qelanto",
  description: "View your customer invoice.",
  referrer: "no-referrer",
  robots: {
    index: false,
    follow: false,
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
    <main className="min-h-screen bg-slate-50 px-3 py-6 sm:px-6 sm:py-10">
      <article className="mx-auto w-full max-w-3xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <header className="border-b border-slate-200 px-5 py-6 sm:px-8">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-blue-700">
                Tax invoice
              </p>
              <h1 className="mt-2 break-words text-2xl font-bold text-slate-950">
                {invoice.business.name}
              </h1>
              {address && (
                <p className="mt-2 whitespace-pre-line text-sm leading-6 text-slate-600">
                  {address}
                </p>
              )}
              {invoice.business.phone && (
                <p className="mt-1 text-sm text-slate-600">
                  {invoice.business.phone}
                </p>
              )}
              {invoice.business.gstin && (
                <p className="mt-1 text-xs font-medium text-slate-600">
                  GSTIN: {invoice.business.gstin}
                </p>
              )}
            </div>
            <div className="shrink-0 rounded-xl bg-slate-50 px-4 py-3 sm:text-right">
              <p className="text-xs font-medium text-slate-500">Invoice number</p>
              <p className="mt-1 break-all font-mono text-sm font-bold text-slate-900">
                {invoice.invoiceNumber}
              </p>
              <p className="mt-2 text-xs text-slate-600">
                {formatDate(invoice.invoiceDate)}
              </p>
            </div>
          </div>
        </header>

        <section className="border-b border-slate-200 px-5 py-5 sm:px-8">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Billed to
          </p>
          <p className="mt-1 text-sm font-semibold text-slate-900">
            {invoice.customerName}
          </p>
        </section>

        <section className="px-5 py-5 sm:px-8">
          <h2 className="mb-3 text-sm font-bold text-slate-900">Items</h2>
          <div className="hidden overflow-x-auto sm:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th scope="col" className="py-3 pr-4 font-semibold">Item</th>
                  <th scope="col" className="px-3 py-3 text-right font-semibold">Qty</th>
                  <th scope="col" className="px-3 py-3 text-right font-semibold">Unit price</th>
                  <th scope="col" className="py-3 pl-3 text-right font-semibold">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {invoice.items.map((item, index) => (
                  <tr key={`${index}-${item.name}`}>
                    <td className="py-3 pr-4 font-medium text-slate-900">
                      {item.name}
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums text-slate-700">
                      {item.quantity}
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums text-slate-700">
                      {formatCurrency(item.unitPrice)}
                    </td>
                    <td className="py-3 pl-3 text-right font-semibold tabular-nums text-slate-900">
                      {formatCurrency(item.totalPrice)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <ul className="space-y-3 sm:hidden">
            {invoice.items.map((item, index) => (
              <li
                key={`${index}-${item.name}`}
                className="rounded-xl border border-slate-200 p-3"
              >
                <p className="break-words text-sm font-semibold text-slate-900">
                  {item.name}
                </p>
                <div className="mt-2 grid grid-cols-3 gap-2 text-xs">
                  <div>
                    <p className="text-slate-500">Qty</p>
                    <p className="mt-0.5 font-medium text-slate-800">
                      {item.quantity}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Unit price</p>
                    <p className="mt-0.5 font-medium text-slate-800">
                      {formatCurrency(item.unitPrice)}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Total</p>
                    <p className="mt-0.5 font-semibold text-slate-900">
                      {formatCurrency(item.totalPrice)}
                    </p>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className="border-t border-slate-200 bg-slate-50/70 px-5 py-5 sm:px-8">
          <dl className="ml-auto w-full max-w-sm space-y-2 text-sm">
            <div className="flex justify-between gap-4 text-slate-600">
              <dt>Subtotal</dt>
              <dd className="font-medium tabular-nums text-slate-900">
                {formatCurrency(invoice.subtotal)}
              </dd>
            </div>
            {invoice.discountAmount > 0 && (
              <div className="flex justify-between gap-4 text-slate-600">
                <dt>Discount</dt>
                <dd className="font-medium tabular-nums text-slate-900">
                  -{formatCurrency(invoice.discountAmount)}
                </dd>
              </div>
            )}
            {invoice.taxAmount > 0 && (
              <div className="flex justify-between gap-4 text-slate-600">
                <dt>Tax</dt>
                <dd className="font-medium tabular-nums text-slate-900">
                  {formatCurrency(invoice.taxAmount)}
                </dd>
              </div>
            )}
            <div className="flex justify-between gap-4 border-t border-slate-300 pt-3 text-base font-bold text-slate-950">
              <dt>Total</dt>
              <dd className="tabular-nums">{formatCurrency(invoice.grandTotal)}</dd>
            </div>
          </dl>
        </section>

        <footer className="border-t border-slate-200 px-5 py-4 text-center text-xs text-slate-500 sm:px-8">
          This invoice was shared securely by {invoice.business.name}.
        </footer>
      </article>
    </main>
  );
}
