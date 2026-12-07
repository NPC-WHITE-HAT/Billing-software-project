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
import { EmptyState } from "@/components/ui/states";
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
} from "lucide-react";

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

  const [
    { data: todayInvoices },
    { data: monthInvoices },
    { count: totalCustomersCount },
    { count: totalProductsCount },
    { count: totalInvoicesCount },
    { data: lowStockProducts },
    { data: recentInvoices },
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
  ]);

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
    const total = (monthInvoices || [])
      .filter((inv) => (inv.created_at || "").slice(0, 10) === key)
      .reduce((sum, inv) => sum + Number(inv.grand_total || 0), 0);
    return { key, label, total };
  });
  const maxDayTotal = Math.max(...last7Days.map((d) => d.total), 1);

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <Card>
        <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div className="min-w-0 space-y-1.5">
            <Badge variant="brand">
              <CategoryIcon name={resolvedCategory.icon} className="h-3.5 w-3.5" />
              <span>{resolvedCategory.displayName}</span>
            </Badge>
            <h1 className="text-xl font-semibold tracking-tight text-[var(--foreground)] sm:text-2xl">
              Welcome back, {context.user.fullName}
            </h1>
            <p className="text-xs text-[var(--slate-secondary)] sm:text-sm">
              {context.business.name} &bull; {currency}
            </p>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row">
            <Link
              href="/billing"
              className="inline-flex h-9 items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-4 text-sm font-medium text-white shadow-2xs transition-colors hover:bg-[#1D4ED8]"
            >
              <ReceiptText className="h-4 w-4" />
              <span>Open POS Terminal</span>
            </Link>
            <Link
              href="/products"
              className="inline-flex h-9 items-center justify-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-4 text-sm font-medium text-[var(--foreground)] transition-colors hover:bg-[var(--surface-muted)]"
            >
              <PlusCircle className="h-4 w-4" />
              <span>Add Product</span>
            </Link>
          </div>
        </CardContent>
      </Card>

      {/* KPI Metrics Grid */}
      <section
        aria-label="Business metrics"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium uppercase tracking-wider text-[var(--slate-secondary)]">
                Today&apos;s Sales
              </span>
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--success-subtle)] text-[#16A34A]">
                <TrendingUp className="h-4 w-4" />
              </div>
            </div>
            <div className="mt-3 text-2xl font-semibold tracking-tight text-[var(--foreground)] tabular-nums">
              {formatCurrency(todaySales, currency)}
            </div>
            <div className="mt-2 flex items-center gap-1.5 text-xs text-[var(--slate-secondary)]">
              <Clock className="h-3.5 w-3.5" />
              <span>{todayInvoicesCount} invoices billed today</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium uppercase tracking-wider text-[var(--slate-secondary)]">
                This Month
              </span>
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--brand-subtle)] text-[#2563EB]">
                <CalendarDays className="h-4 w-4" />
              </div>
            </div>
            <div className="mt-3 text-2xl font-semibold tracking-tight text-[var(--foreground)] tabular-nums">
              {formatCurrency(monthSales, currency)}
            </div>
            <div className="mt-2 text-xs text-[var(--slate-secondary)]">
              {monthInvoicesCount} invoices this month
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium uppercase tracking-wider text-[var(--slate-secondary)]">
                Total Customers
              </span>
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--surface-muted)] text-[var(--foreground)]">
                <Users className="h-4 w-4" />
              </div>
            </div>
            <div className="mt-3 text-2xl font-semibold tracking-tight text-[var(--foreground)] tabular-nums">
              {totalCustomersCount ?? 0}
            </div>
            <div className="mt-2 text-xs text-[var(--slate-secondary)]">
              Registered customer profiles
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium uppercase tracking-wider text-[var(--slate-secondary)]">
                Active Inventory
              </span>
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--surface-muted)] text-[var(--foreground)]">
                <Package className="h-4 w-4" />
              </div>
            </div>
            <div className="mt-3 text-2xl font-semibold tracking-tight text-[var(--foreground)] tabular-nums">
              {totalProductsCount ?? 0}
            </div>
            <div className="mt-2 flex items-center gap-1.5 text-xs text-[#D97706]">
              <AlertTriangle className="h-3.5 w-3.5" />
              <span>{actualLowStock.length} items low in stock</span>
            </div>
          </CardContent>
        </Card>
      </section>

      {/* 7-Day Revenue Trend */}
      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <div>
            <CardTitle>7-Day Revenue</CardTitle>
            <CardDescription>
              Completed invoice totals over the past 7 days
            </CardDescription>
          </div>
          <Link
            href="/reports"
            className="inline-flex items-center gap-1 text-xs font-medium text-[#2563EB] hover:underline"
          >
            Full reports <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </CardHeader>
        <CardContent>
          <div className="grid h-32 grid-cols-7 items-end gap-2 pt-2 sm:gap-4">
            {last7Days.map((day) => {
              const pct = Math.max(
                Math.round((day.total / maxDayTotal) * 100),
                day.total > 0 ? 12 : 4
              );
              return (
                <div
                  key={day.key}
                  className="flex h-full flex-col items-center justify-end gap-1.5"
                >
                  <div className="flex w-full max-w-[36px] flex-1 items-end">
                    <div
                      title={`${day.label}: ${formatCurrency(day.total, currency)}`}
                      style={{ height: `${pct}%` }}
                      className={`w-full rounded-t-md transition-all ${
                        day.total > 0
                          ? "bg-[#2563EB]"
                          : "bg-[var(--surface-muted)]"
                      }`}
                    />
                  </div>
                  <span className="text-[11px] font-medium text-[var(--slate-secondary)]">
                    {day.label}
                  </span>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Recent Invoices & Stock Alerts */}
      <section
        aria-label="Recent activity and stock alerts"
        className="grid grid-cols-1 gap-5 xl:grid-cols-3"
      >
        <Card className="min-w-0 xl:col-span-2">
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle>Recent Invoices</CardTitle>
              <CardDescription>
                Latest customer billing transactions ({totalInvoicesCount ?? 0}{" "}
                total)
              </CardDescription>
            </div>
            <Link
              href="/reports"
              className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-[#2563EB] hover:underline"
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
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#2563EB] px-3 text-xs font-medium text-white hover:bg-[#1D4ED8]"
                    >
                      <PlusCircle className="h-3.5 w-3.5" /> Create Bill
                    </Link>
                  }
                />
              </div>
            ) : (
              <div className="overflow-x-auto">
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
                            className="text-[#2563EB] hover:underline"
                          >
                            {inv.invoice_number}
                          </Link>
                        </TableCell>
                        <TableCell>
                          <div className="font-medium text-[var(--foreground)]">
                            {inv.customer_name_snapshot}
                          </div>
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
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle>Stock Alerts</CardTitle>
              <CardDescription>
                Items nearing replenishment threshold
              </CardDescription>
            </div>
            <Link
              href="/inventory"
              className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-[#2563EB] hover:underline"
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
                    className="flex items-center justify-between rounded-lg border border-amber-500/25 bg-[var(--warning-subtle)] p-3"
                  >
                    <div className="min-w-0 pr-2">
                      <div className="truncate text-sm font-medium text-[var(--foreground)]">
                        {prod.name}
                      </div>
                      <div className="font-mono text-xs text-[var(--slate-secondary)]">
                        SKU: {prod.sku}
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      <div className="font-mono text-xs font-semibold text-[#D97706] tabular-nums">
                        {prod.stock_quantity} left
                      </div>
                      <div className="text-[11px] text-[var(--slate-secondary)] tabular-nums">
                        Min: {prod.low_stock_threshold}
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
