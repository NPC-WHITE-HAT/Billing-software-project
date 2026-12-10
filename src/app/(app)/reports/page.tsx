import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentBusinessContext } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { ErrorState, PageHeader } from "@/components/ui/states";
import ReportsView, {
  CustomerOption,
  ExpenseReportItem,
  InvoiceReportItem,
  InvoiceReportLineItem,
  PaymentReportItem,
  ProductOption,
  PurchaseReportItem,
  StockReportItem,
} from "./reports-view";

export const metadata = {
  title: "Sales Reports & Analytics | Qelanto Business OS",
};

const PAGE_SIZE = 1000;

interface PageResult<T> {
  data: T[] | null;
  error: { message: string } | null;
}

async function fetchAllPages<T>(
  loadPage: (from: number, to: number) => PromiseLike<PageResult<T>>
): Promise<{ data: T[]; error: string | null }> {
  const allRows: T[] = [];

  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await loadPage(from, from + PAGE_SIZE - 1);
    if (error) {
      return { data: [], error: error.message };
    }

    const rows = data || [];
    allRows.push(...rows);
    if (rows.length < PAGE_SIZE) {
      return { data: allRows, error: null };
    }
  }
}

function isMissingTableError(message: string | null | undefined): boolean {
  return Boolean(
    message &&
      (/could not find the table/i.test(message) || /PGRST205/i.test(message))
  );
}

interface ReportsPageProps {
  searchParams?: Promise<{
    tab?: string;
    customerId?: string;
    productId?: string;
  }>;
}

export default async function ReportsPage({ searchParams }: ReportsPageProps) {
  const resolvedParams = searchParams ? await searchParams : {};
  const context = await getCurrentBusinessContext();
  if (!context) {
    redirect("/onboarding");
  }

  const supabase = await createClient();
  const businessId = context.business.id;

  const [
    invoiceResult,
    itemResult,
    paymentResult,
    customerResult,
    productResult,
    purchaseResult,
    expenseResult,
  ] = await Promise.all([
    fetchAllPages((from, to) =>
      supabase
        .from("invoices")
        .select(
          "id, invoice_number, customer_id, customer_name_snapshot, customer_phone_snapshot, subtotal, discount_amount, tax_amount, grand_total, payment_status, created_at"
        )
        .eq("business_id", businessId)
        .eq("status", "completed")
        .order("created_at", { ascending: false })
        .order("id", { ascending: true })
        .range(from, to)
    ),
    fetchAllPages((from, to) =>
      supabase
        .from("invoice_items")
        .select(
          "id, invoice_id, product_id, product_name_snapshot, sku_snapshot, quantity, unit_price, total_price, invoice:invoices!inner(business_id)"
        )
        .eq("invoice.business_id", businessId)
        .order("created_at", { ascending: true })
        .order("id", { ascending: true })
        .range(from, to)
    ),
    fetchAllPages((from, to) =>
      supabase
        .from("payments")
        .select("id, invoice_id, payment_method, amount, paid_at, created_at")
        .eq("business_id", businessId)
        .order("paid_at", { ascending: true })
        .order("id", { ascending: true })
        .range(from, to)
    ),
    fetchAllPages((from, to) =>
      supabase
        .from("customers")
        .select("id, name, phone")
        .eq("business_id", businessId)
        .order("name", { ascending: true })
        .order("id", { ascending: true })
        .range(from, to)
    ),
    fetchAllPages((from, to) =>
      supabase
        .from("products")
        .select(
          "id, name, sku, stock_quantity, selling_price, purchase_price, low_stock_threshold, is_active"
        )
        .eq("business_id", businessId)
        .order("name", { ascending: true })
        .order("id", { ascending: true })
        .range(from, to)
    ),
    fetchAllPages((from, to) =>
      supabase
        .from("purchases")
        .select(
          "id, purchase_number, purchase_date, supplier_id, subtotal, discount_amount, tax_amount, grand_total, amount_paid, payment_status, status, supplier:suppliers(name)"
        )
        .eq("business_id", businessId)
        .order("purchase_date", { ascending: false })
        .order("id", { ascending: true })
        .range(from, to)
    ),
    fetchAllPages((from, to) =>
      supabase
        .from("expenses")
        .select(
          "id, category, amount, expense_date, payment_method, description, reference"
        )
        .eq("business_id", businessId)
        .order("expense_date", { ascending: false })
        .order("id", { ascending: true })
        .range(from, to)
    ),
  ]);

  const queryError = [
    invoiceResult.error,
    itemResult.error,
    paymentResult.error,
    customerResult.error,
    productResult.error,
  ].find((error): error is string => error !== null);

  if (queryError) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Reports & Analytics"
          description="Filter sales, review financial performance, and export matching records"
        />
        <ErrorState title="Unable to load sales reports" description={queryError} />
      </div>
    );
  }

  const payments: PaymentReportItem[] = paymentResult.data.map((payment) => ({
    invoice_id: payment.invoice_id,
    payment_method: payment.payment_method,
    amount: Number(payment.amount || 0),
  }));
  const paymentMethodsByInvoice = new Map<string, Set<string>>();
  for (const payment of paymentResult.data) {
    const methods = paymentMethodsByInvoice.get(payment.invoice_id) || new Set();
    methods.add(payment.payment_method);
    paymentMethodsByInvoice.set(payment.invoice_id, methods);
  }

  const invoices: InvoiceReportItem[] = invoiceResult.data.map((invoice) => ({
    id: invoice.id,
    invoice_number: invoice.invoice_number,
    customer_id: invoice.customer_id,
    customer_name: invoice.customer_name_snapshot,
    customer_phone: invoice.customer_phone_snapshot,
    subtotal: Number(invoice.subtotal || 0),
    discount_amount: Number(invoice.discount_amount || 0),
    tax_amount: Number(invoice.tax_amount || 0),
    grand_total: Number(invoice.grand_total || 0),
    payment_method:
      Array.from(paymentMethodsByInvoice.get(invoice.id) || []).join(", ") ||
      "unknown",
    payment_status: invoice.payment_status,
    created_at: invoice.created_at,
  }));

  const invoiceItems: InvoiceReportLineItem[] = itemResult.data.map((item) => ({
    id: item.id,
    invoice_id: item.invoice_id,
    product_id: item.product_id,
    product_name: item.product_name_snapshot,
    sku: item.sku_snapshot,
    quantity: Number(item.quantity || 0),
    unit_price: Number(item.unit_price || 0),
    total_price: Number(item.total_price || 0),
  }));

  const customerMap = new Map<string, CustomerOption>();
  for (const customer of customerResult.data) {
    customerMap.set(customer.id, {
      id: customer.id,
      name: customer.name,
      phone: customer.phone,
    });
  }
  for (const invoice of invoices) {
    if (!invoice.customer_id) {
      const id = `snapshot:${invoice.customer_phone || ""}:${invoice.customer_name}`;
      if (!customerMap.has(id)) {
        customerMap.set(id, {
          id,
          name: invoice.customer_name,
          phone: invoice.customer_phone,
        });
      }
    }
  }

  const productMap = new Map<string, ProductOption>();
  for (const product of productResult.data) {
    productMap.set(product.id, {
      id: product.id,
      name: product.name,
      sku: product.sku,
    });
  }
  for (const item of invoiceItems) {
    if (!item.product_id) {
      const id = `sku:${item.sku}`;
      if (!productMap.has(id)) {
        productMap.set(id, {
          id,
          name: item.product_name,
          sku: item.sku,
        });
      }
    }
  }

  const stockReport: StockReportItem[] = productResult.data
    .filter((product) => product.is_active)
    .map((product) => ({
      id: product.id,
      name: product.name,
      sku: product.sku,
      stock_quantity: Number(product.stock_quantity || 0),
      selling_price: Number(product.selling_price || 0),
      purchase_price: Number(product.purchase_price || 0),
      low_stock_threshold: Number(product.low_stock_threshold || 0),
    }));

  const purchaseRows = isMissingTableError(purchaseResult.error)
    ? []
    : purchaseResult.data;
  const expenseRows = isMissingTableError(expenseResult.error)
    ? []
    : expenseResult.data;

  const purchases: PurchaseReportItem[] = (purchaseRows || []).map((row) => {
    const raw = row as Record<string, unknown>;
    const rel = raw.supplier as
      | { name?: string }
      | Array<{ name?: string }>
      | null;
    const supplierName = Array.isArray(rel)
      ? rel[0]?.name || "Unknown Supplier"
      : rel?.name || "Unknown Supplier";
    return {
      id: String(raw.id),
      purchase_number: String(raw.purchase_number),
      purchase_date: String(raw.purchase_date),
      supplier_name: supplierName,
      grand_total: Number(raw.grand_total || 0),
      amount_paid: Number(raw.amount_paid || 0),
      payment_status: String(raw.payment_status || "unpaid"),
      status: String(raw.status || "received"),
    };
  });

  const expenses: ExpenseReportItem[] = (expenseRows || []).map((row) => {
    const raw = row as Record<string, unknown>;
    return {
      id: String(raw.id),
      category: String(raw.category || "Miscellaneous"),
      amount: Number(raw.amount || 0),
      expense_date: String(raw.expense_date),
      payment_method: String(raw.payment_method || "cash"),
      description: raw.description ? String(raw.description) : null,
      reference: raw.reference ? String(raw.reference) : null,
    };
  });

  return (
    <div className="min-w-0 space-y-6">
      <PageHeader
        title="Reports & Analytics"
        description="Filter sales, purchases, expenses, and inventory performance with live module links"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/billing"
              className="inline-flex h-8 items-center rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-medium text-[var(--foreground)] transition-colors hover:bg-[var(--surface-muted)]"
            >
              POS Terminal
            </Link>
            <Link
              href="/purchases"
              className="inline-flex h-8 items-center rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-medium text-[var(--foreground)] transition-colors hover:bg-[var(--surface-muted)]"
            >
              Purchases
            </Link>
            <Link
              href="/expenses"
              className="inline-flex h-8 items-center rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-medium text-[var(--foreground)] transition-colors hover:bg-[var(--surface-muted)]"
            >
              Expenses
            </Link>
            <Link
              href="/inventory"
              className="inline-flex h-8 items-center rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-medium text-[var(--foreground)] transition-colors hover:bg-[var(--surface-muted)]"
            >
              Inventory
            </Link>
          </div>
        }
      />

      <ReportsView
        invoices={invoices}
        invoiceItems={invoiceItems}
        payments={payments}
        purchases={purchases}
        expenses={expenses}
        customers={Array.from(customerMap.values()).sort((a, b) =>
          a.name.localeCompare(b.name)
        )}
        products={Array.from(productMap.values()).sort((a, b) =>
          a.name.localeCompare(b.name)
        )}
        stockReport={stockReport}
        currency={context.business.currency}
        timezone={context.business.timezone}
        initialTab={resolvedParams.tab}
        initialCustomerId={resolvedParams.customerId}
        initialProductId={resolvedParams.productId}
      />
    </div>
  );
}
