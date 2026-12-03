"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Search, ShoppingBag, Printer, XCircle, Trash2, Loader2, X } from "lucide-react";
import { formatCurrency, formatDate } from "@/lib/utils";
import { createPurchase, cancelPurchase, updatePurchasePayment } from "./actions";

export interface PurchaseRow {
  id: string;
  purchase_number: string;
  purchase_date: string;
  supplier_id: string;
  supplier_name: string;
  subtotal: number;
  discount_amount: number;
  tax_rate: number;
  tax_amount: number;
  grand_total: number;
  amount_paid: number;
  payment_status: "paid" | "partial" | "unpaid";
  status: "received" | "cancelled";
  notes: string | null;
  items: Array<{
    id: string;
    product_name_snapshot: string;
    sku_snapshot: string | null;
    quantity: number;
    unit_cost: number;
    line_total: number;
  }>;
}

interface Props {
  initialPurchases: PurchaseRow[];
  suppliers: Array<{ id: string; name: string }>;
  products: Array<{ id: string; name: string; sku: string; purchase_price: number }>;
  currency: string;
  defaultTaxRate: number;
  migrationPending?: boolean;
}

export default function PurchasesView({
  initialPurchases,
  suppliers,
  products,
  currency,
  defaultTaxRate,
  migrationPending,
}: Props) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [paymentFilter, setPaymentFilter] = useState<"all" | "paid" | "partial" | "unpaid">("all");
  const [createOpen, setCreateOpen] = useState(false);
  const [selectedPurchase, setSelectedPurchase] = useState<PurchaseRow | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  // Create form state
  const [supplierId, setSupplierId] = useState(suppliers[0]?.id || "");
  const [purchaseDate, setPurchaseDate] = useState(new Date().toISOString().slice(0, 10));
  const [discountAmount, setDiscountAmount] = useState("0");
  const [taxRate, setTaxRate] = useState(String(defaultTaxRate));
  const [amountPaid, setAmountPaid] = useState("0");
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState<Array<{ productId: string; quantity: number; unitCost: number }>>([]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return initialPurchases.filter((p) => {
      if (paymentFilter !== "all" && p.payment_status !== paymentFilter) return false;
      if (!q) return true;
      return (
        p.purchase_number.toLowerCase().includes(q) ||
        p.supplier_name.toLowerCase().includes(q)
      );
    });
  }, [initialPurchases, search, paymentFilter]);

  const subtotal = useMemo(
    () => items.reduce((s, it) => s + it.quantity * it.unitCost, 0),
    [items]
  );
  const discount = Math.min(Math.max(Number(discountAmount || 0), 0), subtotal);
  const tax = Math.round((subtotal - discount) * (Math.min(Math.max(Number(taxRate || 0), 0), 100) / 100) * 100) / 100;
  const grandTotal = Math.round((subtotal - discount + tax) * 100) / 100;

  function addItemRow() {
    if (products.length === 0) return;
    const first = products[0];
    setItems((prev) => [...prev, { productId: first.id, quantity: 1, unitCost: Number(first.purchase_price || 0) }]);
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");

    const res = await createPurchase({
      supplierId,
      purchaseDate,
      discountAmount: discount,
      taxRate: Number(taxRate || 0),
      amountPaid: Number(amountPaid || 0),
      notes,
      items,
    });

    setSaving(false);
    if (res.error) {
      setError(res.error);
      return;
    }

    setCreateOpen(false);
    setItems([]);
    router.refresh();
  }

  async function handleCancel(purchaseId: string) {
    setSaving(true);
    const res = await cancelPurchase(purchaseId);
    setSaving(false);
    if (res.error) {
      alert(res.error);
      return;
    }
    setSelectedPurchase(null);
    router.refresh();
  }

  async function handleMarkPaid(purchase: PurchaseRow) {
    setSaving(true);
    const res = await updatePurchasePayment(purchase.id, purchase.grand_total);
    setSaving(false);
    if (res.error) {
      alert(res.error);
      return;
    }
    setSelectedPurchase(null);
    router.refresh();
  }

  return (
    <div className="space-y-6">
      {migrationPending && (
        <div role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          Purchases database migration (<code className="font-mono">20261203162000_suppliers_purchases_expenses.sql</code>) is pending application.
        </div>
      )}

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Purchases & Stock Intake</h1>
          <p className="mt-1 text-sm text-slate-500">
            Record vendor purchases with automatic stock updates and atomic cancellation reversals
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setError("");
            setSupplierId(suppliers[0]?.id || "");
            if (items.length === 0 && products.length > 0) addItemRow();
            setCreateOpen(true);
          }}
          disabled={migrationPending || suppliers.length === 0 || products.length === 0}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:opacity-50"
        >
          <Plus className="h-4 w-4" />
          New Purchase
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by purchase number or supplier..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm outline-none focus:border-blue-500"
          />
        </div>
        <select
          aria-label="Filter payment status"
          value={paymentFilter}
          onChange={(e) => setPaymentFilter(e.target.value as "all" | "paid" | "partial" | "unpaid")}
          className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-blue-500"
        >
          <option value="all">All Payments</option>
          <option value="paid">Paid</option>
          <option value="partial">Partial</option>
          <option value="unpaid">Unpaid</option>
        </select>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center px-4">
            <ShoppingBag className="h-10 w-10 text-slate-300" />
            <p className="mt-3 text-sm font-medium text-slate-700">No purchase orders recorded</p>
            <p className="mt-1 text-xs text-slate-500">
              {suppliers.length === 0 ? "Add a supplier first before creating a purchase." : "Click New Purchase to record stock intake."}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">Purchase #</th>
                  <th className="px-4 py-3">Supplier</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Total</th>
                  <th className="px-4 py-3">Payment</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">View</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/80">
                    <td className="px-4 py-3 font-mono font-semibold text-slate-900">{p.purchase_number}</td>
                    <td className="px-4 py-3 text-slate-700">{p.supplier_name}</td>
                    <td className="px-4 py-3 text-slate-500">{formatDate(p.purchase_date)}</td>
                    <td className="px-4 py-3 font-semibold tabular-nums">{formatCurrency(p.grand_total, currency)}</td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${
                        p.payment_status === "paid"
                          ? "bg-emerald-50 text-emerald-700"
                          : p.payment_status === "partial"
                            ? "bg-amber-50 text-amber-700"
                            : "bg-slate-100 text-slate-700"
                      }`}>
                        {p.payment_status}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${
                        p.status === "received" ? "bg-blue-50 text-blue-700" : "bg-red-50 text-red-700"
                      }`}>
                        {p.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedPurchase(p)}
                        className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                      >
                        Details
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create Purchase Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h2 className="text-lg font-semibold text-slate-900">Record New Purchase</h2>
              <button type="button" onClick={() => setCreateOpen(false)} aria-label="Close">
                <X className="h-5 w-5 text-slate-400" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="mt-4 space-y-4">
              {error && <div className="rounded-xl bg-red-50 p-3 text-xs text-red-700">{error}</div>}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="text-xs font-medium text-slate-700">Supplier *</label>
                  <select
                    required
                    value={supplierId}
                    onChange={(e) => setSupplierId(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  >
                    {suppliers.map((s) => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-700">Purchase Date</label>
                  <input
                    type="date"
                    value={purchaseDate}
                    onChange={(e) => setPurchaseDate(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">Items</span>
                  <button
                    type="button"
                    onClick={addItemRow}
                    className="text-xs font-semibold text-blue-600 hover:underline"
                  >
                    + Add Product
                  </button>
                </div>
                {items.map((it, idx) => (
                  <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                    <select
                      value={it.productId}
                      onChange={(e) => {
                        const prod = products.find((p) => p.id === e.target.value);
                        setItems((prev) =>
                          prev.map((row, i) =>
                            i === idx
                              ? { ...row, productId: e.target.value, unitCost: Number(prod?.purchase_price || row.unitCost) }
                              : row
                          )
                        );
                      }}
                      className="col-span-6 rounded-xl border border-slate-200 px-2.5 py-2 text-xs"
                    >
                      {products.map((p) => (
                        <option key={p.id} value={p.id}>{p.name} ({p.sku})</option>
                      ))}
                    </select>
                    <input
                      type="number"
                      min={1}
                      value={it.quantity}
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((row, i) => (i === idx ? { ...row, quantity: Math.max(1, Number(e.target.value)) } : row))
                        )
                      }
                      className="col-span-2 rounded-xl border border-slate-200 px-2.5 py-2 text-xs"
                      placeholder="Qty"
                    />
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      value={it.unitCost}
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((row, i) => (i === idx ? { ...row, unitCost: Math.max(0, Number(e.target.value)) } : row))
                        )
                      }
                      className="col-span-3 rounded-xl border border-slate-200 px-2.5 py-2 text-xs"
                      placeholder="Cost"
                    />
                    <button
                      type="button"
                      onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                      className="col-span-1 text-red-500 hover:text-red-700"
                      aria-label="Remove item"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="text-xs font-medium text-slate-700">Discount</label>
                  <input type="number" min={0} step="0.01" value={discountAmount} onChange={(e) => setDiscountAmount(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-700">Tax %</label>
                  <input type="number" min={0} max={100} step="0.01" value={taxRate} onChange={(e) => setTaxRate(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-700">Amount Paid</label>
                  <input type="number" min={0} step="0.01" value={amountPaid} onChange={(e) => setAmountPaid(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
                </div>
              </div>

              <div className="rounded-xl bg-slate-50 p-3 text-sm flex justify-between font-semibold">
                <span>Grand Total:</span>
                <span className="tabular-nums">{formatCurrency(grandTotal, currency)}</span>
              </div>

              <div>
                <label className="text-xs font-medium text-slate-700">Notes</label>
                <input value={notes} onChange={(e) => setNotes(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
              </div>

              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setCreateOpen(false)} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium">Cancel</button>
                <button type="submit" disabled={saving || items.length === 0} className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50">
                  {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                  Save Purchase
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Detail / Print Modal */}
      {selectedPurchase && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <h2 className="font-mono text-lg font-bold text-slate-900">{selectedPurchase.purchase_number}</h2>
                <p className="text-xs text-slate-500">{selectedPurchase.supplier_name} &bull; {formatDate(selectedPurchase.purchase_date)}</p>
              </div>
              <button type="button" onClick={() => setSelectedPurchase(null)} aria-label="Close">
                <X className="h-5 w-5 text-slate-400" />
              </button>
            </div>
            <div className="mt-4 space-y-2 text-sm">
              {selectedPurchase.items.map((it) => (
                <div key={it.id} className="flex justify-between border-b border-slate-100 py-1.5">
                  <span>{it.product_name_snapshot} &times; {it.quantity}</span>
                  <span className="font-mono">{formatCurrency(it.line_total, currency)}</span>
                </div>
              ))}
              <div className="flex justify-between pt-2 font-bold">
                <span>Grand Total</span>
                <span>{formatCurrency(selectedPurchase.grand_total, currency)}</span>
              </div>
              <div className="flex justify-between text-xs text-slate-500">
                <span>Amount Paid</span>
                <span>{formatCurrency(selectedPurchase.amount_paid, currency)}</span>
              </div>
            </div>
            <div className="mt-6 flex flex-wrap justify-end gap-2 print:hidden">
              <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium">
                <Printer className="h-4 w-4" /> Print
              </button>
              {selectedPurchase.status === "received" && selectedPurchase.payment_status !== "paid" && (
                <button type="button" disabled={saving} onClick={() => handleMarkPaid(selectedPurchase)} className="rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700">
                  Mark Paid
                </button>
              )}
              {selectedPurchase.status === "received" && (
                <button type="button" disabled={saving} onClick={() => handleCancel(selectedPurchase.id)} className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-3 py-2 text-xs font-semibold text-white hover:bg-red-700">
                  <XCircle className="h-4 w-4" /> Cancel & Reverse Stock
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
