"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus, Wallet, Edit2, Trash2, AlertCircle } from "lucide-react";
import { formatCurrency, formatDate } from "@/lib/utils";
import { createExpense, updateExpense, deleteExpense } from "./actions";
import { StatCard } from "@/components/ui/stat-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SearchInput } from "@/components/ui/search-input";
import { Select } from "@/components/ui/select";
import { FormField, Input } from "@/components/ui/input";
import { EmptyState, PageHeader } from "@/components/ui/states";
import {
  ConfirmDialog,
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

export interface ExpenseRow {
  id: string;
  category: string;
  amount: number;
  expense_date: string;
  payment_method: "cash" | "upi" | "card" | "bank_transfer" | "other";
  description: string | null;
  reference: string | null;
}

const DEFAULT_EXPENSE_CATEGORIES = [
  "Rent & Utilities",
  "Staff Salaries",
  "Logistics & Freight",
  "Packaging & Supplies",
  "Marketing",
  "Maintenance & Repairs",
  "Miscellaneous",
];

interface Props {
  initialExpenses: ExpenseRow[];
  currency: string;
  timezone?: string;
  migrationPending?: boolean;
  initialSearch?: string;
  initialAction?: string;
}

const PAGE_SIZE = 20;

export default function ExpensesView({
  initialExpenses,
  currency,
  timezone,
  migrationPending,
  initialSearch = "",
  initialAction,
}: Props) {
  const router = useRouter();
  const { toast } = useToast();

  const [search, setSearch] = useState(initialSearch);
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [page, setPage] = useState(1);

  const [dialogOpen, setDialogOpen] = useState(
    () => initialAction === "new" && !migrationPending
  );
  const [editing, setEditing] = useState<ExpenseRow | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ExpenseRow | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");

  const [category, setCategory] = useState(DEFAULT_EXPENSE_CATEGORIES[0]);
  const [amount, setAmount] = useState("");
  const [expenseDate, setExpenseDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [paymentMethod, setPaymentMethod] =
    useState<ExpenseRow["payment_method"]>("cash");
  const [description, setDescription] = useState("");
  const [reference, setReference] = useState("");

  const categories = useMemo(() => {
    const set = new Set([
      ...DEFAULT_EXPENSE_CATEGORIES,
      ...initialExpenses.map((e) => e.category),
    ]);
    return Array.from(set);
  }, [initialExpenses]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return initialExpenses.filter((e) => {
      if (categoryFilter !== "all" && e.category !== categoryFilter)
        return false;
      if (!q) return true;
      return (
        e.category.toLowerCase().includes(q) ||
        (e.description || "").toLowerCase().includes(q) ||
        (e.reference || "").toLowerCase().includes(q)
      );
    });
  }, [initialExpenses, search, categoryFilter]);

  const paginated = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, page]);

  const totalAmount = useMemo(
    () => filtered.reduce((sum, e) => sum + e.amount, 0),
    [filtered]
  );

  function openNew() {
    setEditing(null);
    setCategory(DEFAULT_EXPENSE_CATEGORIES[0]);
    setAmount("");
    setExpenseDate(new Date().toISOString().slice(0, 10));
    setPaymentMethod("cash");
    setDescription("");
    setReference("");
    setError("");
    setDialogOpen(true);
  }

  function openEdit(row: ExpenseRow) {
    setEditing(row);
    setCategory(row.category);
    setAmount(String(row.amount));
    setExpenseDate(row.expense_date);
    setPaymentMethod(row.payment_method);
    setDescription(row.description || "");
    setReference(row.reference || "");
    setError("");
    setDialogOpen(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");

    const payload = {
      category,
      amount: Number(amount),
      expenseDate,
      paymentMethod,
      description,
      reference,
    };

    const res = editing
      ? await updateExpense(editing.id, payload)
      : await createExpense(payload);

    setSaving(false);
    if (res.error) {
      setError(res.error);
      return;
    }

    toast({
      title: editing ? "Expense updated" : "Expense recorded",
      description: `${category} · ${formatCurrency(Number(amount), currency)}`,
      variant: "success",
    });
    setDialogOpen(false);
    router.refresh();
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    const res = await deleteExpense(deleteTarget.id);
    setDeleting(false);
    if (res.error) {
      toast({
        title: "Delete failed",
        description: res.error,
        variant: "error",
      });
    } else {
      toast({
        title: "Expense deleted",
        variant: "info",
      });
      router.refresh();
    }
    setDeleteTarget(null);
  }

  return (
    <div className="min-w-0 space-y-6">
      {migrationPending && (
        <div
          role="alert"
          className="rounded-xl border border-[#D97706]/30 bg-[var(--warning-subtle)] p-4 text-sm text-[#D97706]"
        >
          Expenses database migration (
          <code className="font-mono">
            20261203162000_suppliers_purchases_expenses.sql
          </code>
          ) is pending application.
        </div>
      )}

      <PageHeader
        title="Expenses"
        description="Track operating costs, rent, salaries, and miscellaneous outflows"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/reports?tab=expenses"
              className="inline-flex h-9 items-center rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-medium text-[var(--foreground)] transition-colors hover:bg-[var(--surface-muted)]"
            >
              Cashflow Report
            </Link>
            <Link
              href="/purchases"
              className="inline-flex h-9 items-center rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-medium text-[var(--foreground)] transition-colors hover:bg-[var(--surface-muted)]"
            >
              Purchases
            </Link>
            <Button
              variant="primary"
              onClick={openNew}
              disabled={migrationPending}
              leftIcon={<Plus className="h-4 w-4" />}
            >
              Add Expense
            </Button>
          </div>
        }
      />

      {/* Summary */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <StatCard
          label="Filtered Total"
          value={formatCurrency(totalAmount, currency)}
          tone="warning"
          icon={<Wallet className="h-4 w-4" />}
          actionLabel="Cashflow Report"
          actionHref="/reports?tab=expenses"
        />
        <StatCard
          label="Entries"
          value={filtered.length}
          tone="neutral"
          detail="Matching current filters"
        />
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <SearchInput
          value={search}
          onChange={(val) => {
            setSearch(val);
            setPage(1);
          }}
          placeholder="Search by category, description, or reference..."
          className="w-full sm:max-w-sm"
        />
        <div className="w-full sm:w-52">
          <Select
            aria-label="Filter expense category"
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="all">All Categories</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {/* Table */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={<Wallet className="h-5 w-5" />}
          title="No expenses recorded"
          description="Add your first operating expense to track net margins."
          action={
            !search && (
              <Button
                variant="primary"
                size="sm"
                onClick={openNew}
                disabled={migrationPending}
                leftIcon={<Plus className="h-4 w-4" />}
              >
                Add Expense
              </Button>
            )
          }
        />
      ) : (
        <TableContainer>
          <Table className="min-w-[680px]">
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Date</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Description</TableHead>
                <TableHead>Method</TableHead>
                <TableHead className="text-right">Amount</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginated.map((e) => (
                <TableRow key={e.id}>
                  <TableCell className="text-xs text-[var(--slate-secondary)]">
                    {formatDate(e.expense_date, timezone)}
                  </TableCell>
                  <TableCell className="font-medium text-[var(--foreground)]">
                    {e.category}
                  </TableCell>
                  <TableCell className="text-xs text-[var(--slate-secondary)]">
                    {e.description || "—"}
                  </TableCell>
                  <TableCell>
                    <Badge variant="neutral" className="font-mono uppercase">
                      {e.payment_method}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right font-mono font-semibold tabular-nums">
                    {formatCurrency(e.amount, currency)}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="inline-flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => openEdit(e)}
                        aria-label="Edit expense"
                      >
                        <Edit2 className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => setDeleteTarget(e)}
                        aria-label="Delete expense"
                        className="hover:bg-[var(--danger-subtle)] hover:text-[#DC2626]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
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

      {/* Create / Edit Modal */}
      <Dialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleSubmit} className="flex flex-col overflow-hidden">
          <DialogHeader
            title={editing ? "Edit Expense" : "Add Expense"}
            onClose={() => setDialogOpen(false)}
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
            <FormField label="Category" required>
              <Select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                {categories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </Select>
            </FormField>
            <div className="grid grid-cols-2 gap-3">
              <FormField label="Amount" required>
                <Input
                  type="number"
                  required
                  min="0.01"
                  step="0.01"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="font-mono tabular-nums"
                />
              </FormField>
              <FormField label="Date">
                <Input
                  type="date"
                  value={expenseDate}
                  onChange={(e) => setExpenseDate(e.target.value)}
                />
              </FormField>
            </div>
            <FormField label="Payment Method">
              <Select
                value={paymentMethod}
                onChange={(e) =>
                  setPaymentMethod(
                    e.target.value as ExpenseRow["payment_method"]
                  )
                }
              >
                <option value="cash">Cash</option>
                <option value="upi">UPI</option>
                <option value="card">Card</option>
                <option value="bank_transfer">Bank Transfer</option>
                <option value="other">Other</option>
              </Select>
            </FormField>
            <FormField label="Description">
              <Input
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </FormField>
            <FormField label="Reference / Bill #">
              <Input
                value={reference}
                onChange={(e) => setReference(e.target.value)}
              />
            </FormField>
          </DialogContent>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              {editing ? "Save Changes" : "Save Expense"}
            </Button>
          </DialogFooter>
        </form>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
        title="Delete expense"
        description={
          deleteTarget
            ? `Delete "${deleteTarget.category}" (${formatCurrency(deleteTarget.amount, currency)})?`
            : ""
        }
        confirmLabel="Delete"
        loading={deleting}
      />
    </div>
  );
}
