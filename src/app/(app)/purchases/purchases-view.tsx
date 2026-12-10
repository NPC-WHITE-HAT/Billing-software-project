"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Plus,
  ShoppingBag,
  Printer,
  XCircle,
  Trash2,
  AlertCircle,
} from "lucide-react";
import { formatCurrency, formatDate } from "@/lib/utils";
import {
  createPurchase,
  cancelPurchase,
  updatePurchasePayment,
} from "./actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SearchInput } from "@/components/ui/search-input";
import { Select } from "@/components/ui/select";
import { FormField, Input } from "@/components/ui/input";
import { EmptyState, PageHeader } from "@/components/ui/states";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
} from "@/components/ui/dialog";
import {
  Pagination,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useToast } from "@/components/ui/toast";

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
  products: Array<{
    id: string;
    name: string;
    sku: string;
    purchase_price: number;
  }>;
  currency: string;
  timezone?: string;
  defaultTaxRate: number;
  migrationPending?: boolean;
  initialSearch?: string;
  initialAction?: string;
  initialSupplierId?: string;
  initialProductId?: string;
}

const PAGE_SIZE = 20;

export default function PurchasesView({
  initialPurchases,
  suppliers,
  products,
  currency,
  timezone,
  defaultTaxRate,
  migrationPending,
  initialSearch = "",
  initialAction,
  initialSupplierId,
  initialProductId,
}: Props) {
  const router = useRouter();
  const { toast } = useToast();

  const [search, setSearch] = useState(initialSearch);
  const [paymentFilter, setPaymentFilter] = useState<
    "all" | "paid" | "partial" | "unpaid"
  >("all");
  const [page, setPage] = useState(1);

  const canAutoOpenNew =
    initialAction === "new" &&
    !migrationPending &&
    suppliers.length > 0 &&
    products.length > 0;

  const [createOpen, setCreateOpen] = useState(canAutoOpenNew);
  const [selectedPurchase, setSelectedPurchase] = useState<PurchaseRow | null>(
    null
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [supplierId, setSupplierId] = useState(() => {
    if (
      initialSupplierId &&
      suppliers.some((s) => s.id === initialSupplierId)
    ) {
      return initialSupplierId;
    }
    return suppliers[0]?.id || "";
  });
  const [purchaseDate, setPurchaseDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [discountAmount, setDiscountAmount] = useState("0");
  const [taxRate, setTaxRate] = useState(String(defaultTaxRate));
  const [amountPaid, setAmountPaid] = useState("0");
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState<
    Array<{ productId: string; quantity: number; unitCost: number }>
  >(() => {
    if (!canAutoOpenNew) return [];
    const targetProduct =
      (initialProductId && products.find((p) => p.id === initialProductId)) ||
      products[0];
    if (!targetProduct) return [];
    return [
      {
        productId: targetProduct.id,
        quantity: 1,
        unitCost: Number(targetProduct.purchase_price || 0),
      },
    ];
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return initialPurchases.filter((p) => {
      if (paymentFilter !== "all" && p.payment_status !== paymentFilter)
        return false;
      if (!q) return true;
      return (
        p.purchase_number.toLowerCase().includes(q) ||
        p.supplier_name.toLowerCase().includes(q)
      );
    });
  }, [initialPurchases, search, paymentFilter]);

  const paginated = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, page]);

  const subtotal = useMemo(
    () => items.reduce((s, it) => s + it.quantity * it.unitCost, 0),
    [items]
  );
  const discount = Math.min(Math.max(Number(discountAmount || 0), 0), subtotal);
  const tax =
    Math.round(
      (subtotal - discount) *
        (Math.min(Math.max(Number(taxRate || 0), 0), 100) / 100) *
        100
    ) / 100;
  const grandTotal = Math.round((subtotal - discount + tax) * 100) / 100;

  function addItemRow() {
    if (products.length === 0) return;
    const first = products[0];
    setItems((prev) => [
      ...prev,
      {
        productId: first.id,
        quantity: 1,
        unitCost: Number(first.purchase_price || 0),
      },
    ]);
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

    toast({
      title: "Purchase recorded",
      description: "Inventory stock levels updated.",
      variant: "success",
    });
    setCreateOpen(false);
    setItems([]);
    router.refresh();
  }

  async function handleCancel(purchaseId: string) {
    setSaving(true);
    const res = await cancelPurchase(purchaseId);
    setSaving(false);
    if (res.error) {
      toast({
        title: "Cancellation failed",
        description: res.error,
        variant: "error",
      });
      return;
    }
    toast({
      title: "Purchase cancelled",
      description: "Stock quantities reversed.",
      variant: "info",
    });
    setSelectedPurchase(null);
    router.refresh();
  }

  async function handleMarkPaid(purchase: PurchaseRow) {
    setSaving(true);
    const res = await updatePurchasePayment(purchase.id, purchase.grand_total);
    setSaving(false);
    if (res.error) {
      toast({
        title: "Payment update failed",
        description: res.error,
        variant: "error",
      });
      return;
    }
    toast({
      title: "Marked as paid",
      description: `${purchase.purchase_number} settled.`,
      variant: "success",
    });
    setSelectedPurchase(null);
    router.refresh();
  }

  return (
    <div className="min-w-0 space-y-6">
      {migrationPending && (
        <div
          role="alert"
          className="rounded-xl border border-[#D97706]/30 bg-[var(--warning-subtle)] p-4 text-sm text-[#D97706]"
        >
          Purchases database migration (
          <code className="font-mono">
            20261203162000_suppliers_purchases_expenses.sql
          </code>
          ) is pending application.
        </div>
      )}

      <PageHeader
        title="Purchases & Stock Intake"
        description="Record vendor purchases with automatic stock updates and atomic cancellation reversals"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/suppliers"
              className="inline-flex h-9 items-center rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-medium text-[var(--foreground)] transition-colors hover:bg-[var(--surface-muted)]"
            >
              Suppliers
            </Link>
            <Link
              href="/inventory"
              className="inline-flex h-9 items-center rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-medium text-[var(--foreground)] transition-colors hover:bg-[var(--surface-muted)]"
            >
              Inventory
            </Link>
            <Link
              href="/reports?tab=purchases"
              className="inline-flex h-9 items-center rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-medium text-[var(--foreground)] transition-colors hover:bg-[var(--surface-muted)]"
            >
              Payables Report
            </Link>
            <Button
              variant="primary"
              onClick={() => {
                setError("");
                setSupplierId(
                  (initialSupplierId &&
                  suppliers.some((s) => s.id === initialSupplierId)
                    ? initialSupplierId
                    : suppliers[0]?.id) || ""
                );
                if (items.length === 0 && products.length > 0) addItemRow();
                setCreateOpen(true);
              }}
              disabled={
                migrationPending || suppliers.length === 0 || products.length === 0
              }
              leftIcon={<Plus className="h-4 w-4" />}
            >
              New Purchase
            </Button>
          </div>
        }
      />

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <SearchInput
          value={search}
          onChange={(val) => {
            setSearch(val);
            setPage(1);
          }}
          placeholder="Search by purchase number or supplier..."
          className="w-full sm:max-w-sm"
        />
        <div className="w-full sm:w-44">
          <Select
            aria-label="Filter payment status"
            value={paymentFilter}
            onChange={(e) => {
              setPaymentFilter(
                e.target.value as "all" | "paid" | "partial" | "unpaid"
              );
              setPage(1);
            }}
          >
            <option value="all">All Payments</option>
            <option value="paid">Paid</option>
            <option value="partial">Partial</option>
            <option value="unpaid">Unpaid</option>
          </Select>
        </div>
      </div>

      {/* Table */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={<ShoppingBag className="h-5 w-5" />}
          title="No purchase orders recorded"
          description={
            suppliers.length === 0
              ? "Add a supplier first before creating a purchase."
              : products.length === 0
                ? "Add at least one active product before recording stock intake."
                : "Click New Purchase to record stock intake."
          }
          action={
            !migrationPending && suppliers.length === 0 ? (
              <Link
                href="/suppliers?action=new"
                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#7C3AED] px-3 text-xs font-medium text-white hover:bg-[#6D28D9]"
              >
                <Plus className="h-3.5 w-3.5" /> Add Supplier
              </Link>
            ) : !migrationPending && products.length === 0 ? (
              <Link
                href="/products?action=new"
                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#7C3AED] px-3 text-xs font-medium text-white hover:bg-[#6D28D9]"
              >
                <Plus className="h-3.5 w-3.5" /> Add Product
              </Link>
            ) : undefined
          }
        />
      ) : (
        <TableContainer>
          <Table className="min-w-[720px]">
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Purchase #</TableHead>
                <TableHead>Supplier</TableHead>
                <TableHead>Date</TableHead>
                <TableHead className="text-right">Total</TableHead>
                <TableHead>Payment</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">View</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginated.map((p) => (
                <TableRow key={p.id}>
                  <TableCell className="font-mono font-semibold text-[var(--brand-text)]">
                    {p.purchase_number}
                  </TableCell>
                  <TableCell className="font-medium">
                    <Link
                      href={`/suppliers?q=${encodeURIComponent(p.supplier_name)}`}
                      className="hover:text-[var(--brand-text)] hover:underline"
                    >
                      {p.supplier_name}
                    </Link>
                  </TableCell>
                  <TableCell className="text-xs text-[var(--slate-secondary)]">
                    {formatDate(p.purchase_date, timezone)}
                  </TableCell>
                  <TableCell className="text-right font-mono font-semibold tabular-nums">
                    {formatCurrency(p.grand_total, currency)}
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        p.payment_status === "paid"
                          ? "success"
                          : p.payment_status === "partial"
                          ? "warning"
                          : "neutral"
                      }
                      className="capitalize"
                    >
                      {p.payment_status}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={p.status === "received" ? "brand" : "danger"}
                      className="capitalize"
                    >
                      {p.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setSelectedPurchase(p)}
                    >
                      Details
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <Pagination
            page={page}
            pageSize={PAGE_SIZE}
            totalItems={filtered.length}
            onPageChange={setPage}
          />
        </TableContainer>
      )}

      {/* Create Purchase Modal */}
      <Dialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={handleCreate} className="flex flex-col overflow-hidden">
          <DialogHeader
            title="Record New Purchase"
            onClose={() => setCreateOpen(false)}
          />
          <DialogContent className="space-y-4">
            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-[#DC2626]/25 bg-[var(--danger-subtle)] p-3 text-xs text-[#DC2626]"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <FormField label="Supplier" required>
                <Select
                  required
                  value={supplierId}
                  onChange={(e) => setSupplierId(e.target.value)}
                >
                  {suppliers.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </Select>
              </FormField>
              <FormField label="Purchase Date">
                <Input
                  type="date"
                  value={purchaseDate}
                  onChange={(e) => setPurchaseDate(e.target.value)}
                />
              </FormField>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-[var(--slate-secondary)]">
                  Items
                </span>
                <button
                  type="button"
                  onClick={addItemRow}
                  className="text-xs font-medium text-[var(--brand-text)] hover:underline cursor-pointer"
                >
                  + Add Product
                </button>
              </div>
              {items.map((it, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-12 items-center gap-2"
                >
                  <div className="col-span-12 sm:col-span-6">
                    <Select
                      value={it.productId}
                      onChange={(e) => {
                        const prod = products.find(
                          (p) => p.id === e.target.value
                        );
                        setItems((prev) =>
                          prev.map((row, i) =>
                            i === idx
                              ? {
                                  ...row,
                                  productId: e.target.value,
                                  unitCost: Number(
                                    prod?.purchase_price || row.unitCost
                                  ),
                                }
                              : row
                          )
                        );
                      }}
                    >
                      {products.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({p.sku})
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div className="col-span-4 sm:col-span-2">
                    <Input
                      type="number"
                      min={1}
                      value={it.quantity}
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((row, i) =>
                            i === idx
                              ? {
                                  ...row,
                                  quantity: Math.max(1, Number(e.target.value)),
                                }
                              : row
                          )
                        )
                      }
                      placeholder="Qty"
                      className="font-mono tabular-nums"
                    />
                  </div>
                  <div className="col-span-6 sm:col-span-3">
                    <Input
                      type="number"
                      min={0}
                      step="0.01"
                      value={it.unitCost}
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((row, i) =>
                            i === idx
                              ? {
                                  ...row,
                                  unitCost: Math.max(0, Number(e.target.value)),
                                }
                              : row
                          )
                        )
                      }
                      placeholder="Cost"
                      className="font-mono tabular-nums"
                    />
                  </div>
                  <div className="col-span-2 flex justify-end sm:col-span-1">
                    <button
                      type="button"
                      onClick={() =>
                        setItems((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="rounded-md p-1.5 text-[var(--slate-secondary)] hover:bg-[var(--danger-subtle)] hover:text-[#DC2626] cursor-pointer"
                      aria-label="Remove item"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <FormField label="Discount">
                <Input
                  type="number"
                  min={0}
                  step="0.01"
                  value={discountAmount}
                  onChange={(e) => setDiscountAmount(e.target.value)}
                  className="font-mono tabular-nums"
                />
              </FormField>
              <FormField label="Tax %">
                <Input
                  type="number"
                  min={0}
                  max={100}
                  step="0.01"
                  value={taxRate}
                  onChange={(e) => setTaxRate(e.target.value)}
                  className="font-mono tabular-nums"
                />
              </FormField>
              <FormField label="Amount Paid">
                <Input
                  type="number"
                  min={0}
                  step="0.01"
                  value={amountPaid}
                  onChange={(e) => setAmountPaid(e.target.value)}
                  className="font-mono tabular-nums"
                />
              </FormField>
            </div>

            <div className="flex items-center justify-between rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-3 text-sm font-semibold">
              <span>Grand Total</span>
              <span className="font-mono tabular-nums">
                {formatCurrency(grandTotal, currency)}
              </span>
            </div>

            <FormField label="Notes">
              <Input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Optional invoice or delivery notes"
              />
            </FormField>
          </DialogContent>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setCreateOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" loading={saving} disabled={items.length === 0}>
              Save Purchase
            </Button>
          </DialogFooter>
        </form>
      </Dialog>

      {/* Detail / Print Modal */}
      <Dialog
        open={Boolean(selectedPurchase)}
        onClose={() => setSelectedPurchase(null)}
        maxWidthClass="max-w-lg"
      >
        {selectedPurchase && (
          <>
            <DialogHeader
              title={selectedPurchase.purchase_number}
              description={`${selectedPurchase.supplier_name} · ${formatDate(selectedPurchase.purchase_date, timezone)}`}
              onClose={() => setSelectedPurchase(null)}
            />
            <DialogContent className="space-y-3">
              <div className="divide-y divide-[var(--border)] text-sm">
                {selectedPurchase.items.map((it) => (
                  <div
                    key={it.id}
                    className="flex items-center justify-between py-2"
                  >
                    <span>
                      {it.product_name_snapshot} &times; {it.quantity}
                    </span>
                    <span className="font-mono tabular-nums">
                      {formatCurrency(it.line_total, currency)}
                    </span>
                  </div>
                ))}
              </div>
              <div className="space-y-1 border-t border-[var(--border)] pt-3">
                <div className="flex justify-between font-semibold">
                  <span>Grand Total</span>
                  <span className="font-mono tabular-nums">
                    {formatCurrency(selectedPurchase.grand_total, currency)}
                  </span>
                </div>
                <div className="flex justify-between text-xs text-[var(--slate-secondary)]">
                  <span>Amount Paid</span>
                  <span className="font-mono tabular-nums">
                    {formatCurrency(selectedPurchase.amount_paid, currency)}
                  </span>
                </div>
              </div>
            </DialogContent>
            <DialogFooter className="print:hidden">
              <Button
                variant="outline"
                size="sm"
                onClick={() => window.print()}
                leftIcon={<Printer className="h-3.5 w-3.5" />}
              >
                Print
              </Button>
              {selectedPurchase.status === "received" &&
                selectedPurchase.payment_status !== "paid" && (
                  <Button
                    variant="success"
                    size="sm"
                    loading={saving}
                    onClick={() => handleMarkPaid(selectedPurchase)}
                  >
                    Mark Paid
                  </Button>
                )}
              {selectedPurchase.status === "received" && (
                <Button
                  variant="danger"
                  size="sm"
                  loading={saving}
                  onClick={() => handleCancel(selectedPurchase.id)}
                  leftIcon={<XCircle className="h-3.5 w-3.5" />}
                >
                  Cancel & Reverse Stock
                </Button>
              )}
            </DialogFooter>
          </>
        )}
      </Dialog>
    </div>
  );
}
