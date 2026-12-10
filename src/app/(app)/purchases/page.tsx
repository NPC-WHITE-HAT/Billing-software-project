import { requireBusinessContext } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import PurchasesView, { type PurchaseRow } from "./purchases-view";

export const metadata = {
  title: "Purchases | Qelanto Business OS",
};

interface PurchasesPageProps {
  searchParams?: Promise<{
    q?: string;
    action?: string;
    supplierId?: string;
    productId?: string;
  }>;
}

export default async function PurchasesPage({
  searchParams,
}: PurchasesPageProps) {
  const resolvedParams = searchParams ? await searchParams : {};
  const context = await requireBusinessContext("/purchases");
  const supabase = await createClient();
  const businessId = context.business.id;

  const { data: purchases, error } = await supabase
    .from("purchases")
    .select(
      "id, purchase_number, purchase_date, supplier_id, subtotal, discount_amount, tax_rate, tax_amount, grand_total, amount_paid, payment_status, status, notes, supplier:suppliers(name), items:purchase_items(id, product_name_snapshot, sku_snapshot, quantity, unit_cost, line_total)"
    )
    .eq("business_id", businessId)
    .order("purchase_date", { ascending: false })
    .limit(100);

  const migrationPending = Boolean(
    error &&
      (error.code === "PGRST205" ||
        error.message.toLowerCase().includes("could not find the table"))
  );

  const [{ data: suppliers }, { data: products }] = migrationPending
    ? [{ data: [] }, { data: [] }]
    : await Promise.all([
        supabase
          .from("suppliers")
          .select("id, name")
          .eq("business_id", businessId)
          .eq("status", "active")
          .order("name", { ascending: true }),
        supabase
          .from("products")
          .select("id, name, sku, purchase_price")
          .eq("business_id", businessId)
          .eq("is_active", true)
          .order("name", { ascending: true }),
      ]);

  const rows: PurchaseRow[] = (purchases || []).map((p) => {
    const sup = Array.isArray(p.supplier) ? p.supplier[0] : p.supplier;
    return {
      id: p.id,
      purchase_number: p.purchase_number,
      purchase_date: p.purchase_date,
      supplier_id: p.supplier_id,
      supplier_name: sup?.name || "Unknown Supplier",
      subtotal: Number(p.subtotal || 0),
      discount_amount: Number(p.discount_amount || 0),
      tax_rate: Number(p.tax_rate || 0),
      tax_amount: Number(p.tax_amount || 0),
      grand_total: Number(p.grand_total || 0),
      amount_paid: Number(p.amount_paid || 0),
      payment_status: (p.payment_status as "paid" | "partial" | "unpaid") || "unpaid",
      status: (p.status as "received" | "cancelled") || "received",
      notes: p.notes,
      items: Array.isArray(p.items)
        ? p.items.map((it) => ({
            id: it.id,
            product_name_snapshot: it.product_name_snapshot,
            sku_snapshot: it.sku_snapshot,
            quantity: Number(it.quantity),
            unit_cost: Number(it.unit_cost),
            line_total: Number(it.line_total),
          }))
        : [],
    };
  });

  return (
    <PurchasesView
      initialPurchases={rows}
      suppliers={suppliers || []}
      products={(products || []).map((p) => ({
        id: p.id,
        name: p.name,
        sku: p.sku,
        purchase_price: Number(p.purchase_price || 0),
      }))}
      currency={context.business.currency}
      timezone={context.business.timezone}
      defaultTaxRate={context.settings.taxRate}
      migrationPending={migrationPending}
      initialSearch={resolvedParams.q || ""}
      initialAction={resolvedParams.action}
      initialSupplierId={resolvedParams.supplierId}
      initialProductId={resolvedParams.productId}
    />
  );
}
