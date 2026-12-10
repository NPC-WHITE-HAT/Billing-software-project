import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentBusinessContext } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/ui/states";
import InventoryView, {
  InventoryProduct,
  InventoryMovement,
} from "./inventory-view";

export const metadata = {
  title: "Inventory | QELANTO",
};

interface InventoryPageProps {
  searchParams?: Promise<{
    q?: string;
    tab?: string;
  }>;
}

export default async function InventoryPage({
  searchParams,
}: InventoryPageProps) {
  const resolvedParams = searchParams ? await searchParams : {};
  const context = await getCurrentBusinessContext();
  if (!context) {
    redirect("/onboarding");
  }

  const supabase = await createClient();
  const businessId = context.business.id;

  const [{ data: products }, { data: movements }] = await Promise.all([
    supabase
      .from("products")
      .select(
        "id, name, sku, category_id, selling_price, stock_quantity, low_stock_threshold, category:categories!qelanto_products_category_business_fk(name)"
      )
      .eq("business_id", businessId)
      .eq("is_active", true)
      .order("stock_quantity", { ascending: true }),
    supabase
      .from("inventory_movements")
      .select(
        "id, product_id, type, quantity_delta, previous_stock, new_stock, notes, created_at, product:products(name, sku)"
      )
      .eq("business_id", businessId)
      .order("created_at", { ascending: false })
      .limit(100),
  ]);

  const formattedProducts: InventoryProduct[] = (products || []).map((p) => {
    const cat = Array.isArray(p.category) ? p.category[0] : p.category;
    return {
      id: p.id,
      name: p.name,
      sku: p.sku,
      category_name: cat?.name || "General",
      selling_price: Number(p.selling_price),
      stock_quantity: Number(p.stock_quantity),
      low_stock_threshold: Number(p.low_stock_threshold),
    };
  });

  const formattedMovements: InventoryMovement[] = (movements || []).map((m) => {
    const prod = Array.isArray(m.product) ? m.product[0] : m.product;
    return {
      id: m.id,
      product_id: m.product_id,
      type: m.type,
      quantity_delta: m.quantity_delta,
      previous_stock: m.previous_stock,
      new_stock: m.new_stock,
      notes: m.notes,
      created_at: m.created_at,
      product_name: prod?.name,
      product_sku: prod?.sku,
    };
  });

  return (
    <div className="min-w-0 space-y-6">
      <PageHeader
        title="Inventory & Stock Control"
        description="Track live stock levels, replenish inventory batches, and inspect automated movement trails"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/products"
              className="inline-flex h-8 items-center rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-medium text-[var(--foreground)] transition-colors hover:bg-[var(--surface-muted)]"
            >
              Product Catalog
            </Link>
            <Link
              href="/purchases?action=new"
              className="inline-flex h-8 items-center rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-medium text-[var(--foreground)] transition-colors hover:bg-[var(--surface-muted)]"
            >
              Record Purchase
            </Link>
            <Link
              href="/reports?tab=stock"
              className="inline-flex h-8 items-center rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-medium text-[var(--foreground)] transition-colors hover:bg-[var(--surface-muted)]"
            >
              Stock Valuation
            </Link>
          </div>
        }
      />

      <InventoryView
        products={formattedProducts}
        movements={formattedMovements}
        allowNegativeStock={context.settings.allowNegativeStock}
        userRole={context.membership.role}
        timezone={context.business.timezone}
        initialSearch={resolvedParams.q || ""}
        initialTab={resolvedParams.tab}
      />
    </div>
  );
}
