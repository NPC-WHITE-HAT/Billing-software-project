import { redirect } from "next/navigation";
import Link from "next/link";
import { getCurrentBusinessContext } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatCurrency, formatDate } from "@/lib/utils";
import { resolveBusinessCategory } from "@/lib/categories/registry";
import { CategoryIcon } from "@/components/categories/category-icon";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { StatCard } from "@/components/ui/stat-card";
import { RevenueBarChart } from "@/components/ui/bar-chart";
import { EmptyState, PageHeader } from "@/components/ui/states";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  TrendingUp,
  Receipt,
  Users,
  Package,
  AlertTriangle,
  ArrowRight,
  Clock,
  CalendarDays,
  PlusCircle,
  ReceiptText,
  ShoppingBag,
  Wallet,
  Truck,
  Settings,
} from "lucide-react";

function isMissingTableError(
  err: { code?: string; message?: string } | null | undefined
): boolean {
  if (!err) return false;
  return (
    err.code === "PGRST205" ||
    Boolean(err.message && /could not find the table/i.test(err.message))
  );
}

function getMonthStartDateKey(now: Date, timeZone: string): string {
  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone,
      year: "numeric",
      month: "2-digit",
    }).formatToParts(now);
    const year = parts.find((p) => p.type === "year")?.value;
    const month = parts.find((p) => p.type === "month")?.value;
    if (year && month) return `${year}-${month}-01`;
  } catch {}
  return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}-01`;
}

export const metadata = {
  title: "Dashboard | QELANTO",
};

export default async function DashboardPage() {
  const context = await getCurrentBusinessContext();
  if (!context) {
    redirect("/onboarding");
  }

  const supabase = await createClient();
  const businessId = context.business.id;
  const currency = context.business.currency;
  const timezone = context.business.timezone;

  const now = new Date();
  const todayStart = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate()
  ).toISOString();
  const monthStart = new Date(
    now.getFullYear(),
    now.getMonth(),
    1
  ).toISOString();
  const monthStartDate = getMonthStartDateKey(now, timezone);

  const [
    { data: todayInvoices },
    { data: monthInvoices },
    { count: totalCustomersCount },
    { count: totalProductsCount },
    { count: totalInvoicesCount },
    { data: lowStockProducts },
    { data: recentInvoices },
    monthPurchasesRes,
    payablesRes,
    monthExpensesRes,
    suppliersCountRes,
  ] = await Promise.all([
    supabase
      .from("invoices")
      .select("grand_total")
      .eq("business_id", businessId)
      .eq("status", "completed")
      .gte("created_at", todayStart),
    supabase
      .from("invoices")
      .select("grand_total, created_at")
      .eq("business_id", businessId)
      .eq("status", "completed")
      .gte("created_at", monthStart),
    supabase
      .from("customers")
      .select("*", { count: "exact", head: true })
      .eq("business_id", businessId),
    supabase
      .from("products")
      .select("*", { count: "exact", head: true })
      .eq("business_id", businessId)
      .eq("is_active", true),
    supabase
      .from("invoices")
      .select("*", { count: "exact", head: true })
      .eq("business_id", businessId),
    supabase
      .from("products")
      .select("id, name, sku, stock_quantity, low_stock_threshold")
      .eq("business_id", businessId)
      .eq("is_active", true)
      .order("stock_quantity", { ascending: true })
      .limit(10),
    supabase
      .from("invoices")
      .select(
        "id, invoice_number, customer_name_snapshot, customer_phone_snapshot, grand_total, payment_status, created_at"
      )
      .eq("business_id", businessId)
      .order("created_at", { ascending: false })
      .limit(6),
    supabase
      .from("purchases")
      .select("grand_total")
      .eq("business_id", businessId)
      .eq("status", "received")
      .gte("purchase_date", monthStartDate),
    supabase
      .from("purchases")
      .select("grand_total, amount_paid")
      .eq("business_id", businessId)
      .eq("status", "received"),
    supabase
      .from("expenses")
      .select("amount")
      .eq("business_id", businessId)
      .gte("expense_date", monthStartDate),
    supabase
      .from("suppliers")
      .select("*", { count: "exact", head: true })
      .eq("business_id", businessId)
      .eq("status", "active"),
  ]);

  const monthPurchases = isMissingTableError(monthPurchasesRes.error)
    ? []
    : monthPurchasesRes.data || [];
  const allPayablePurchases = isMissingTableError(payablesRes.error)
    ? []
    : payablesRes.data || [];
  const monthExpenses = isMissingTableError(monthExpensesRes.error)
    ? []
    : monthExpensesRes.data || [];
  const activeSuppliersCount = isMissingTableError(suppliersCountRes.error)
    ? 0
    : suppliersCountRes.count ?? 0;

  const monthPurchasesTotal = monthPurchases.reduce(
    (sum, p) => sum + Number(p.grand_total || 0),
    0
  );
  const outstandingPayables = allPayablePurchases.reduce(
    (sum, p) =>
      sum + Math.max(Number(p.grand_total || 0) - Number(p.amount_paid || 0), 0),
    0
  );
  const monthExpensesTotal = monthExpenses.reduce(
    (sum, e) => sum + Number(e.amount || 0),
    0
  );

  const todaySales = (todayInvoices || []).reduce(
    (sum, inv) => sum + Number(inv.grand_total || 0),
    0
  );
  const todayInvoicesCount = (todayInvoices || []).length;

  const monthSales = (monthInvoices || []).reduce(
    (sum, inv) => sum + Number(inv.grand_total || 0),
    0
  );
  const monthInvoicesCount = (monthInvoices || []).length;

  const actualLowStock = (lowStockProducts || []).filter(
    (p) => p.stock_quantity <= p.low_stock_threshold
  );

  const resolvedCategory = resolveBusinessCategory({
    categorySlug: context.business.categorySlug,
    category: context.business.category,
  });

  const last7Days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() - (6 - i)
    );
    const key = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString("en-IN", { weekday: "short" });
    const dayInvoices = (monthInvoices || []).filter(
      (inv) => (inv.created_at || "").slice(0, 10) === key
    );
    const total = dayInvoices.reduce(
      (sum, inv) => sum + Number(inv.grand_total || 0),
      0
    );
    return {
      key,
      label,
      value: total,
      sublabel: `${dayInvoices.length} inv`,
    };
  });

  return (
    <div className="min-w-0 space-y-6">
      {/* Header */}
      <PageHeader
        title={
          <span className="flex flex-wrap items-center gap-2.5">
            <span>Welcome back, {context.user.fullName}</span>
            <Badge variant="brand">
              <CategoryIcon name={resolvedCategory.icon} className="h-3.5 w-3.5" />
              <span>{resolvedCategory.displayName}</span>
            </Badge>
          </span>
        }
        description={`${context.business.name} • ${currency} workspace overview`}
        actions={
          <div className="flex flex-wrap gap-2">
            <Link
              href="/billing"
              className="inline-flex h-9 items-center justify-center gap-2 rounded-lg bg-[#7C3AED] px-4 text-sm font-medium text-white shadow-2xs transition-colors hover:bg-[#6D28D9]"
            >
              <ReceiptText className="h-4 w-4" />
              <span>Open POS Terminal</span>
            </Link>
            <Link
              href="/products?action=new"
              className="inline-flex h-9 items-center justify-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3.5 text-sm font-medium text-[var(--foreground)] transition-colors hover:bg-[var(--surface-muted)]"
            >
              <PlusCircle className="h-4 w-4" />
              <span>Add Product</span>
            </Link>
            <Link
              href="/purchases?action=new"
              className="inline-flex h-9 items-center justify-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3.5 text-sm font-medium text-[var(--foreground)] transition-colors hover:bg-[var(--surface-muted)]"
            >
              <ShoppingBag className="h-4 w-4" />
              <span>Record Purchase</span>
            </Link>
            <Link
              href="/expenses?action=new"
              className="inline-flex h-9 items-center justify-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3.5 text-sm font-medium text-[var(--foreground)] transition-colors hover:bg-[var(--surface-muted)]"
            >
              <Wallet className="h-4 w-4" />
              <span>Add Expense</span>
            </Link>
            <Link
              href="/settings"
              className="inline-flex h-9 items-center justify-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3.5 text-sm font-medium text-[var(--foreground)] transition-colors hover:bg-[var(--surface-muted)]"
            >
              <Settings className="h-4 w-4" />
              <span>Settings</span>
            </Link>
          </div>
        }
      />

      {/* KPI Metrics Grid */}
      <section
        aria-label="Business metrics"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        <StatCard
          label="Today's Sales"
          value={formatCurrency(todaySales, currency)}
          tone="success"
          icon={<TrendingUp className="h-4 w-4" />}
          detail={
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5" />
              <span>{todayInvoicesCount} invoices billed today</span>
            </span>
          }
          actionLabel="Reports"
          actionHref="/reports"
        />

        <StatCard
          label="This Month"
          value={formatCurrency(monthSales, currency)}
          tone="brand"
          icon={<CalendarDays className="h-4 w-4" />}
          detail={`${monthInvoicesCount} invoices this month`}
          actionLabel="Analytics"
          actionHref="/reports?tab=sales"
        />

        <StatCard
          label="Total Customers"
          value={totalCustomersCount ?? 0}
          tone="neutral"
          icon={<Users className="h-4 w-4" />}
          detail="Registered profiles"
          actionLabel="Manage"
          actionHref="/customers"
        />

        <StatCard
          label="Active Inventory"
          value={totalProductsCount ?? 0}
          tone={actualLowStock.length > 0 ? "warning" : "neutral"}
          icon={<Package className="h-4 w-4" />}
          detail={
            <span className="inline-flex items-center gap-1.5 text-[#D97706]">
              <AlertTriangle className="h-3.5 w-3.5" />
              <span>{actualLowStock.length} low stock</span>
            </span>
          }
          actionLabel="Inventory"
          actionHref="/inventory"
        />
      </section>

      {/* Procurement, Expenses & Suppliers Pulse */}
      <section
        aria-label="Procurement and expenses metrics"
        className="grid grid-cols-1 gap-4 sm:grid-cols-3"
      >
        <StatCard
          label="Monthly Purchases"
          value={formatCurrency(monthPurchasesTotal, currency)}
          tone="brand"
          icon={<ShoppingBag className="h-4 w-4" />}
          detail={`${monthPurchases.length} orders • Payable: ${formatCurrency(
            outstandingPayables,
            currency
          )}`}
          actionLabel="Purchases"
          actionHref="/purchases"
        />

        <StatCard
          label="Monthly Expenses"
          value={formatCurrency(monthExpensesTotal, currency)}
          tone="warning"
          icon={<Wallet className="h-4 w-4" />}
          detail={`${monthExpenses.length} expense entries this month`}
          actionLabel="Expenses"
          actionHref="/expenses"
        />

        <StatCard
          label="Active Suppliers"
          value={activeSuppliersCount}
          tone="neutral"
          icon={<Truck className="h-4 w-4" />}
          detail={
            <span>
              Net Cashflow:{" "}
              <span className="font-mono font-semibold text-[var(--foreground)]">
                {formatCurrency(
                  monthSales - monthPurchasesTotal - monthExpensesTotal,
                  currency
                )}
              </span>
            </span>
          }
          actionLabel="Suppliers"
          actionHref="/suppliers"
        />
      </section>

      {/* 7-Day Revenue Trend */}
      <Card>
        <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 space-y-0">
          <div className="min-w-0">
            <CardTitle>7-Day Revenue</CardTitle>
            <CardDescription>
              Completed invoice totals over the past 7 days
            </CardDescription>
          </div>
          <Link
            href="/reports"
            className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-[var(--brand-text)] hover:underline"
          >
            Full reports <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </CardHeader>
        <CardContent>
          <RevenueBarChart data={last7Days} currency={currency} />
        </CardContent>
      </Card>

      {/* Recent Invoices & Stock Alerts */}
      <section
        aria-label="Recent activity and stock alerts"
        className="grid min-w-0 grid-cols-1 gap-5 xl:grid-cols-3"
      >
        <Card className="min-w-0 xl:col-span-2">
          <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 space-y-0">
            <div className="min-w-0">
              <CardTitle>Recent Invoices</CardTitle>
              <CardDescription>
                Latest customer billing transactions ({totalInvoicesCount ?? 0}{" "}
                total)
              </CardDescription>
            </div>
            <Link
              href="/reports"
              className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-[var(--brand-text)] hover:underline"
            >
              View all <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent className="p-0">
            {!recentInvoices || recentInvoices.length === 0 ? (
              <div className="p-5">
                <EmptyState
                  icon={<Receipt className="h-5 w-5" />}
                  title="No invoices generated yet"
                  description="Start by creating your first bill in POS Terminal."
                  action={
                    <Link
                      href="/billing"
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#7C3AED] px-3 text-xs font-medium text-white hover:bg-[#6D28D9]"
                    >
                      <PlusCircle className="h-3.5 w-3.5" /> Create Bill
                    </Link>
                  }
                />
              </div>
            ) : (
              <div className="w-full max-w-full overflow-x-auto">
                <Table className="min-w-[600px]">
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead>Invoice #</TableHead>
                      <TableHead>Customer</TableHead>
                      <TableHead>Date & Time</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                      <TableHead className="text-right">Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {recentInvoices.map((inv) => (
                      <TableRow key={inv.id}>
                        <TableCell className="font-mono font-semibold">
                          <Link
                            href={`/invoices/${inv.id}/print`}
                            className="text-[var(--brand-text)] hover:underline"
                          >
                            {inv.invoice_number}
                          </Link>
                        </TableCell>
                        <TableCell>
                          <Link
                            href={`/customers?q=${encodeURIComponent(
                              inv.customer_phone_snapshot ||
                                inv.customer_name_snapshot
                            )}`}
                            className="font-medium text-[var(--foreground)] hover:text-[var(--brand-text)] hover:underline"
                          >
                            {inv.customer_name_snapshot}
                          </Link>
                          {inv.customer_phone_snapshot && (
                            <div className="font-mono text-[11px] text-[var(--slate-secondary)]">
                              {inv.customer_phone_snapshot}
                            </div>
                          )}
                        </TableCell>
                        <TableCell className="text-xs text-[var(--slate-secondary)]">
                          {formatDate(inv.created_at, timezone)}
                        </TableCell>
                        <TableCell className="text-right font-mono font-semibold tabular-nums">
                          {formatCurrency(inv.grand_total, currency)}
                        </TableCell>
                        <TableCell className="text-right">
                          <Badge
                            variant={
                              inv.payment_status === "paid"
                                ? "success"
                                : inv.payment_status === "partial"
                                ? "warning"
                                : "neutral"
                            }
                            className="capitalize"
                          >
                            {inv.payment_status}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Low Stock Alerts */}
        <Card>
          <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 space-y-0">
            <div className="min-w-0">
              <CardTitle>Stock Alerts</CardTitle>
              <CardDescription>
                Items nearing replenishment threshold
              </CardDescription>
            </div>
            <Link
              href="/inventory"
              className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-[var(--brand-text)] hover:underline"
            >
              Inventory <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent>
            {actualLowStock.length === 0 ? (
              <EmptyState
                icon={<Package className="h-5 w-5 text-[#16A34A]" />}
                title="Stock Levels Healthy"
                description="No products are currently below their low-stock limit."
              />
            ) : (
              <div className="space-y-2.5">
                {actualLowStock.map((prod) => (
                  <div
                    key={prod.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-amber-500/25 bg-[var(--warning-subtle)] p-3"
                  >
                    <div className="min-w-0 pr-2">
                      <Link
                        href={`/inventory?q=${encodeURIComponent(prod.sku)}`}
                        className="block truncate text-sm font-medium text-[var(--foreground)] hover:text-[var(--brand-text)] hover:underline"
                      >
                        {prod.name}
                      </Link>
                      <div className="font-mono text-xs text-[var(--slate-secondary)]">
                        SKU: {prod.sku}
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      <div className="font-mono text-xs font-semibold text-[#D97706] tabular-nums">
                        {prod.stock_quantity} left
                      </div>
                      <div className="mt-0.5 flex items-center justify-end gap-2 text-[11px] text-[var(--slate-secondary)] tabular-nums">
                        <span>Min: {prod.low_stock_threshold}</span>
                        <Link
                          href={`/purchases?action=new&productId=${encodeURIComponent(prod.id)}`}
                          className="font-semibold text-[var(--brand-text)] hover:underline"
                        >
                          Order
                        </Link>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
