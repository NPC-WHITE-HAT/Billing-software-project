"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Search, Wallet, Edit2, Trash2, Loader2, X } from "lucide-react";
import { formatCurrency, formatDate } from "@/lib/utils";
import { createExpense, updateExpense, deleteExpense } from "./actions";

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
  migrationPending?: boolean;
}

export default function ExpensesView({ initialExpenses, currency, migrationPending }: Props) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<ExpenseRow | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [category, setCategory] = useState(DEFAULT_EXPENSE_CATEGORIES[0]);
  const [amount, setAmount] = useState("");
  const [expenseDate, setExpenseDate] = useState(new Date().toISOString().slice(0, 10));
  const [paymentMethod, setPaymentMethod] = useState<ExpenseRow["payment_method"]>("cash");
  const [description, setDescription] = useState("");
  const [reference, setReference] = useState("");

  const categories = useMemo(() => {
    const set = new Set([...DEFAULT_EXPENSE_CATEGORIES, ...initialExpenses.map((e) => e.category)]);
    return Array.from(set);
  }, [initialExpenses]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return initialExpenses.filter((e) => {
      if (categoryFilter !== "all" && e.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        e.category.toLowerCase().includes(q) ||
        (e.description || "").toLowerCase().includes(q) ||
        (e.reference || "").toLowerCase().includes(q)
      );
    });
  }, [initialExpenses, search, categoryFilter]);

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

    setDialogOpen(false);
    router.refresh();
  }

  async function handleDelete(id: string) {
    if (!confirm("Delete this expense record?")) return;
    const res = await deleteExpense(id);
    if (res.error) {
      alert(res.error);
      return;
    }
    router.refresh();
  }

  return (
    <div className="space-y-6">
      {migrationPending && (
        <div role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          Expenses database migration (<code className="font-mono">20261203162000_suppliers_purchases_expenses.sql</code>) is pending application.
        </div>
      )}

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Expenses</h1>
          <p className="mt-1 text-sm text-slate-500">
            Track operating costs, rent, salaries, and miscellaneous outflows
          </p>
        </div>
        <button
          type="button"
          onClick={openNew}
          disabled={migrationPending}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:opacity-50"
        >
          <Plus className="h-4 w-4" />
          Add Expense
        </button>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Filtered Total</p>
          <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">{formatCurrency(totalAmount, currency)}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Entries</p>
          <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">{filtered.length}</p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by category, description, or reference..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm outline-none focus:border-blue-500"
          />
        </div>
        <select
          aria-label="Filter expense category"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-blue-500"
        >
          <option value="all">All Categories</option>
          {categories.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center px-4">
            <Wallet className="h-10 w-10 text-slate-300" />
            <p className="mt-3 text-sm font-medium text-slate-700">No expenses recorded</p>
            <p className="mt-1 text-xs text-slate-500">Add your first operating expense to track net margins.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Description</th>
                  <th className="px-4 py-3">Method</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((e) => (
                  <tr key={e.id} className="hover:bg-slate-50/80">
                    <td className="px-4 py-3 text-slate-500">{formatDate(e.expense_date)}</td>
                    <td className="px-4 py-3 font-medium text-slate-900">{e.category}</td>
                    <td className="px-4 py-3 text-slate-600">{e.description || "—"}</td>
                    <td className="px-4 py-3 uppercase text-xs font-mono text-slate-500">{e.payment_method}</td>
                    <td className="px-4 py-3 text-right font-semibold tabular-nums">{formatCurrency(e.amount, currency)}</td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button type="button" onClick={() => openEdit(e)} className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100" aria-label="Edit">
                          <Edit2 className="h-3.5 w-3.5" />
                        </button>
                        <button type="button" onClick={() => handleDelete(e.id)} className="rounded-lg border border-slate-200 p-1.5 text-red-600 hover:bg-red-50" aria-label="Delete">
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal */}
      {dialogOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h2 className="text-lg font-semibold text-slate-900">
                {editing ? "Edit Expense" : "Add Expense"}
              </h2>
              <button type="button" onClick={() => setDialogOpen(false)} aria-label="Close">
                <X className="h-5 w-5 text-slate-400" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="mt-4 space-y-4">
              {error && <div className="rounded-xl bg-red-50 p-3 text-xs text-red-700">{error}</div>}
              <div>
                <label className="text-xs font-medium text-slate-700">Category *</label>
                <select value={category} onChange={(e) => setCategory(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm">
                  {categories.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-slate-700">Amount *</label>
                  <input type="number" required min="0.01" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-700">Date</label>
                  <input type="date" value={expenseDate} onChange={(e) => setExpenseDate(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
                </div>
              </div>
              <div>
                <label className="text-xs font-medium text-slate-700">Payment Method</label>
                <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value as ExpenseRow["payment_method"])} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm">
                  <option value="cash">Cash</option>
                  <option value="upi">UPI</option>
                  <option value="card">Card</option>
                  <option value="bank_transfer">Bank Transfer</option>
                  <option value="other">Other</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-medium text-slate-700">Description</label>
                <input value={description} onChange={(e) => setDescription(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="text-xs font-medium text-slate-700">Reference / Bill #</label>
                <input value={reference} onChange={(e) => setReference(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setDialogOpen(false)} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium">Cancel</button>
                <button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50">
                  {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                  {editing ? "Save Changes" : "Save Expense"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
