import Link from "next/link";
import { requireBusinessContext } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/ui/states";
import CustomerTable from "./customer-table";

export const metadata = {
  title: "Customers | QELANTO",
};

interface CustomersPageProps {
  searchParams?: Promise<{
    q?: string;
  }>;
}

export default async function CustomersPage({
  searchParams,
}: CustomersPageProps) {
  const resolvedParams = searchParams ? await searchParams : {};
  const context = await requireBusinessContext("/customers");

  const supabase = await createClient();
  const businessId = context.business.id;

  const { data: customers } = await supabase
    .from("customers")
    .select("id, name, phone, email, address, whatsapp_consent")
    .eq("business_id", businessId)
    .order("name", { ascending: true });

  return (
    <div className="min-w-0 space-y-6">
      <PageHeader
        title="Customers"
        description="Manage customer profiles, purchase history, and WhatsApp receipt consent"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/billing"
              className="inline-flex h-8 items-center rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-medium text-[var(--foreground)] transition-colors hover:bg-[var(--surface-muted)]"
            >
              Open POS
            </Link>
            <Link
              href="/reports?tab=sales"
              className="inline-flex h-8 items-center rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-medium text-[var(--foreground)] transition-colors hover:bg-[var(--surface-muted)]"
            >
              Customer Sales Report
            </Link>
          </div>
        }
      />

      <CustomerTable
        initialCustomers={customers || []}
        businessName={context.business.name}
        currency={context.business.currency}
        timezone={context.business.timezone}
        initialSearch={resolvedParams.q || ""}
      />
    </div>
  );
}
