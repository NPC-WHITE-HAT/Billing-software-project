import { requireBusinessContext } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { resolveBusinessCategory } from "@/lib/categories/registry";
import { PageHeader, ErrorState } from "@/components/ui/states";
import ProductTable from "./product-table";

export const metadata = {
  title: "Products | QELANTO",
};

export default async function ProductsPage() {
  const context = await requireBusinessContext("/products");

  const supabase = await createClient();
  const businessId = context.business.id;
  const resolvedCategory = resolveBusinessCategory({
    categorySlug: context.business.categorySlug,
    category: context.business.category,
  });

  const [{ data: categories }, { data: products, error: productsError }] =
    await Promise.all([
      supabase
        .from("categories")
        .select("id, name")
        .eq("business_id", businessId)
        .order("name", { ascending: true }),
      supabase
        .from("products")
        .select(
          "id, name, sku, category_id, selling_price, purchase_price, stock_quantity, low_stock_threshold, category:categories!qelanto_products_category_business_fk(id, name)"
        )
        .eq("business_id", businessId)
        .eq("is_active", true)
        .order("name", { ascending: true }),
    ]);

  if (productsError) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Products"
          description={`Catalog management for ${resolvedCategory.displayName}`}
        />
        <ErrorState
          title="Unable to load products"
          description={
            process.env.NODE_ENV === "development"
              ? productsError.message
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
    <div className="space-y-6">
      <PageHeader
        title="Products & Catalog"
        description={`Manage ${resolvedCategory.displayName.toLowerCase()} items, pricing, SKUs, and stock thresholds`}
      />

      <ProductTable
        initialProducts={formattedProducts}
        categories={categories || []}
        businessName={context.business.name}
        currency={context.business.currency}
        categorySlug={context.business.categorySlug}
      />
    </div>
  );
}
