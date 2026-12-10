"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { getCustomerInvoices } from "./actions";
import { CustomerItem } from "./customer-dialog";
import { formatCurrency, formatDate } from "@/lib/utils";
import {
  Loader2,
  Receipt,
  Clock,
  PackageCheck,
  Printer,
  ReceiptText,
  BarChart3,
} from "lucide-react";
import { Dialog, DialogContent, DialogHeader } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/states";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  customer: CustomerItem | null;
  currency?: string;
  timezone?: string;
}

interface InvoiceItemSnapshot {
  id: string;
  product_name_snapshot: string;
  sku_snapshot: string;
  quantity: number;
  unit_price: number;
  total_price: number;
}

interface CustomerInvoice {
  id: string;
  invoice_number: string;
  subtotal: number;
  discount_amount: number;
  tax_amount: number;
  grand_total: number;
  payment_status: string;
  created_at: string;
  items: InvoiceItemSnapshot[];
}

function CustomerHistoryInner({
  customer,
  currency = "INR",
  timezone,
  onClose,
}: {
  customer: CustomerItem;
  currency?: string;
  timezone?: string;
  onClose: () => void;
}) {
  const [loading, setLoading] = useState(true);
  const [invoices, setInvoices] = useState<CustomerInvoice[]>([]);

  useEffect(() => {
    let isMounted = true;
    async function fetchHistory() {
      try {
        const res = await getCustomerInvoices(customer.id);
        if (isMounted && res.success && res.invoices) {
          setInvoices(res.invoices as unknown as CustomerInvoice[]);
        }
      } catch (err) {
        console.error("Failed to load customer invoices:", err);
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    }

    fetchHistory();
    return () => {
      isMounted = false;
    };
  }, [customer.id]);

  const totalSpent = invoices.reduce(
    (sum, inv) => sum + Number(inv.grand_total || 0),
    0
  );

  return (
    <>
      <DialogHeader
        title={`${customer.name} · ${customer.phone}`}
        description="Customer purchase history"
        onClose={onClose}
      />

      <div className="grid grid-cols-2 border-b border-[var(--border)] bg-[var(--surface-muted)]/60 p-4 text-center">
        <div>
          <div className="text-xs text-[var(--slate-secondary)]">Total Orders</div>
          <div className="font-mono text-lg font-semibold text-[var(--foreground)] tabular-nums">
            {invoices.length}
          </div>
        </div>
        <div>
          <div className="text-xs text-[var(--slate-secondary)]">
            Lifetime Spent
          </div>
          <div className="font-mono text-lg font-semibold text-[#16A34A] tabular-nums">
            {formatCurrency(totalSpent, currency)}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface)] px-4 py-2.5">
        <Link
          href={`/billing?customerId=${encodeURIComponent(customer.id)}`}
          onClick={onClose}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#7C3AED] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#6D28D9]"
        >
          <ReceiptText className="h-3.5 w-3.5" />
          New Bill in POS
        </Link>
        <Link
          href={`/reports?tab=sales&customerId=${encodeURIComponent(customer.id)}`}
          onClick={onClose}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs font-medium text-[var(--foreground)] transition-colors hover:bg-[var(--surface-muted)]"
        >
          <BarChart3 className="h-3.5 w-3.5 text-[var(--brand-text)]" />
          View in Reports
        </Link>
      </div>

      <DialogContent>
        {loading ? (
          <div className="flex flex-col items-center justify-center gap-2 py-12 text-[var(--slate-secondary)]">
            <Loader2 className="h-6 w-6 animate-spin text-[var(--brand-text)]" />
            <span className="text-xs">Loading billing records...</span>
          </div>
        ) : invoices.length === 0 ? (
          <EmptyState
            icon={<Receipt className="h-5 w-5" />}
            title="No previous invoices"
            description="No invoices have been billed to this customer yet."
          />
        ) : (
          <div className="space-y-3">
            {invoices.map((inv) => (
              <div
                key={inv.id}
                className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4"
              >
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <Link
                      href={`/invoices/${inv.id}/print`}
                      className="font-mono text-sm font-semibold text-[var(--brand-text)] hover:underline"
                    >
                      {inv.invoice_number}
                    </Link>
                    <div className="mt-0.5 flex items-center gap-1.5 text-xs text-[var(--slate-secondary)]">
                      <Clock className="h-3.5 w-3.5" />
                      <span>{formatDate(inv.created_at, timezone)}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 text-right">
                    <div>
                      <div className="font-mono text-base font-semibold text-[var(--foreground)] tabular-nums">
                        {formatCurrency(inv.grand_total, currency)}
                      </div>
                      <Badge variant="success" className="mt-0.5 capitalize">
                        {inv.payment_status}
                      </Badge>
                    </div>
                    <Link
                      href={`/invoices/${inv.id}/print`}
                      title="View or Print Invoice"
                      className="inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--border)] px-2.5 text-xs font-medium text-[var(--foreground)] transition-colors hover:bg-[var(--surface-muted)]"
                    >
                      <Printer className="h-3.5 w-3.5" />
                      <span>Print</span>
                    </Link>
                  </div>
                </div>

                {inv.items && inv.items.length > 0 && (
                  <div className="mt-3 space-y-1.5 border-t border-[var(--border)] pt-3">
                    <div className="flex items-center gap-1 text-[11px] font-semibold uppercase text-[var(--slate-secondary)]">
                      <PackageCheck className="h-3.5 w-3.5" /> Items Purchased
                    </div>
                    <div className="grid grid-cols-1 gap-1.5 text-xs sm:grid-cols-2">
                      {inv.items.map((item) => (
                        <div
                          key={item.id}
                          className="flex items-center justify-between rounded-lg bg-[var(--surface-muted)] px-2.5 py-1.5"
                        >
                          <span className="truncate pr-2 text-[var(--foreground)]">
                            {item.product_name_snapshot}{" "}
                            <span className="text-[var(--slate-secondary)]">
                              x{item.quantity}
                            </span>
                          </span>
                          <span className="font-mono font-medium text-[var(--foreground)] tabular-nums">
                            {formatCurrency(item.total_price, currency)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </DialogContent>
    </>
  );
}

export default function CustomerHistoryModal({
  isOpen,
  onClose,
  customer,
  currency,
  timezone,
}: Props) {
  return (
    <Dialog
      open={isOpen && Boolean(customer)}
      onClose={onClose}
      maxWidthClass="max-w-2xl"
    >
      {customer && (
        <CustomerHistoryInner
          key={customer.id}
          customer={customer}
          currency={currency}
          timezone={timezone}
          onClose={onClose}
        />
      )}
    </Dialog>
  );
}
