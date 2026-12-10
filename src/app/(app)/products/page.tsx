import Link from "next/link";
import { requireBusinessContext } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { resolveBusinessCategory } from "@/lib/categories/registry";
import { PageHeader, ErrorState } from "@/components/ui/states";
import { getBusinessCategories } from "./category-actions";
import ProductTable from "./product-table";

export const metadata = {
  title: "Products | QELANTO",
};

interface ProductsPageProps {
  searchParams?: Promise<{
    q?: string;
    action?: string;
    categoryId?: string;
  }>;
}

export default async function ProductsPage({
  searchParams,
}: ProductsPageProps) {
  const resolvedParams = searchParams ? await searchParams : {};
  const context = await requireBusinessContext("/products");

  const supabase = await createClient();
  const businessId = context.business.id;
  const resolvedCategory = resolveBusinessCategory({
    categorySlug: context.business.categorySlug,
    category: context.business.category,
  });

  const [{ categories, error: categoriesError }, { data: products, error: productsError }] =
    await Promise.all([
      getBusinessCategories(),
      supabase
        .from("products")
        .select(
          "id, name, sku, category_id, selling_price, purchase_price, stock_quantity, low_stock_threshold, category:categories!qelanto_products_category_business_fk(id, name)"
        )
        .eq("business_id", businessId)
        .eq("is_active", true)
        .order("name", { ascending: true }),
    ]);

  if (productsError || categoriesError) {
    const loadMessage = productsError?.message || categoriesError;
    return (
      <div className="space-y-6">
        <PageHeader
          title="Products"
          description={`Catalog management for ${resolvedCategory.displayName}`}
        />
        <ErrorState
          title="Unable to load products"
          description={
            process.env.NODE_ENV === "development" && loadMessage
              ? loadMessage
              : "Please refresh the page or try again in a moment."
          }
        />
      </div>
    );
  }

  const formattedProducts = (products || []).map((p) => {
    const cat = Array.isArray(p.category) ? p.category[0] : p.category;
    return {
      ...p,
      selling_price: Number(p.selling_price),
      purchase_price: Number(p.purchase_price || 0),
      stock_quantity: Number(p.stock_quantity),
      low_stock_threshold: Number(p.low_stock_threshold),
      category: cat || null,
    };
  });

  return (
    <div className="min-w-0 space-y-6">
      <PageHeader
        title="Products & Catalog"
        description={`Manage ${resolvedCategory.displayName.toLowerCase()} items, pricing, SKUs, and stock thresholds`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/inventory"
              className="inline-flex h-8 items-center rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-medium text-[var(--foreground)] transition-colors hover:bg-[var(--surface-muted)]"
            >
              Stock Ledger
            </Link>
            <Link
              href="/purchases?action=new"
              className="inline-flex h-8 items-center rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-medium text-[var(--foreground)] transition-colors hover:bg-[var(--surface-muted)]"
            >
              Stock Intake
            </Link>
            <Link
              href="/reports?tab=products"
              className="inline-flex h-8 items-center rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-medium text-[var(--foreground)] transition-colors hover:bg-[var(--surface-muted)]"
            >
              Sales Report
            </Link>
          </div>
        }
      />

      <ProductTable
        initialProducts={formattedProducts}
        categories={categories || []}
        businessName={context.business.name}
        currency={context.business.currency}
        categorySlug={context.business.categorySlug}
        canManageCategories={
          context.membership.role === "owner" ||
          context.membership.role === "admin"
        }
        initialSearch={resolvedParams.q || ""}
        initialAction={resolvedParams.action}
        initialCategoryId={resolvedParams.categoryId}
      />
    </div>
  );
}
