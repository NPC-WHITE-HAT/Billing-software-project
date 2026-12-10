import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentBusinessContext } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { resolveBusinessCategory } from "@/lib/categories/registry";
import { ErrorState, PageHeader } from "@/components/ui/states";
import { Badge } from "@/components/ui/badge";
import { CategoryIcon } from "@/components/categories/category-icon";
import { isWhatsAppConfigured } from "@/lib/whatsapp/client";
import PosTerminal from "./pos-terminal";

export const metadata = {
  title: "POS / Billing | QELANTO",
};

interface BillingPageProps {
  searchParams?: Promise<{
    customerId?: string;
    productId?: string;
  }>;
}

export default async function BillingPage({ searchParams }: BillingPageProps) {
  const resolvedParams = searchParams ? await searchParams : {};
  const context = await getCurrentBusinessContext();
  if (!context) {
    redirect("/onboarding");
  }

  const supabase = await createClient();
  const businessId = context.business.id;
  const resolvedCategory = resolveBusinessCategory({
    categorySlug: context.business.categorySlug,
    category: context.business.category,
  });

  const [{ data: products, error: productsError }, { data: customers }] =
    await Promise.all([
      supabase
        .from("products")
        .select(
          "id, name, sku, category_id, selling_price, stock_quantity, category:categories!qelanto_products_category_business_fk(name)"
        )
        .eq("business_id", businessId)
        .eq("is_active", true)
        .order("name", { ascending: true }),
      supabase
        .from("customers")
        .select("id, name, phone, email, address, whatsapp_consent")
        .eq("business_id", businessId)
        .order("name", { ascending: true }),
    ]);

  if (productsError) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="POS Terminal"
          description={resolvedCategory.defaultDashboardConfig.terminalSubtitle}
        />
        <ErrorState
          title="Unable to load products for POS"
          description={
            process.env.NODE_ENV === "development"
              ? productsError.message
              : "Please refresh the page or check your connection."
          }
        />
      </div>
    );
  }

  const formattedProducts = (products || []).map((p) => {
    const cat = Array.isArray(p.category) ? p.category[0] : p.category;
    return {
      id: p.id,
      name: p.name,
      sku: p.sku,
      category_id: p.category_id,
      category_name: cat?.name || "General",
      selling_price: Number(p.selling_price),
      stock_quantity: Number(p.stock_quantity),
    };
  });

  const whatsappConfigured = isWhatsAppConfigured();

  return (
    <div className="min-w-0 space-y-4">
      <PageHeader
        title={
          <span className="flex flex-wrap items-center gap-2.5">
            <span>POS Terminal</span>
            <Badge variant="brand">
              <CategoryIcon name={resolvedCategory.icon} className="h-3.5 w-3.5" />
              <span>{resolvedCategory.displayName}</span>
            </Badge>
          </span>
        }
        description={`${context.business.name} • ${resolvedCategory.defaultDashboardConfig.terminalSubtitle}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/products"
              className="inline-flex h-8 items-center rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-medium text-[var(--foreground)] transition-colors hover:bg-[var(--surface-muted)]"
            >
              Products
            </Link>
            <Link
              href="/customers"
              className="inline-flex h-8 items-center rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-medium text-[var(--foreground)] transition-colors hover:bg-[var(--surface-muted)]"
            >
              Customers
            </Link>
            <Link
              href="/reports"
              className="inline-flex h-8 items-center rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-medium text-[var(--foreground)] transition-colors hover:bg-[var(--surface-muted)]"
            >
              Invoices
            </Link>
            <Link
              href="/settings"
              className="inline-flex h-8 items-center rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-medium text-[var(--foreground)] transition-colors hover:bg-[var(--surface-muted)]"
            >
              Tax &amp; Rules
            </Link>
          </div>
        }
      />

      <PosTerminal
        initialProducts={formattedProducts}
        initialCustomers={customers || []}
        taxRate={context.settings.taxRate}
        taxLabel={context.settings.taxLabel}
        currency={context.business.currency}
        allowNegativeStock={context.settings.allowNegativeStock}
        whatsappConfigured={whatsappConfigured}
        initialCustomerId={resolvedParams.customerId}
        initialProductId={resolvedParams.productId}
      />
    </div>
  );
}
