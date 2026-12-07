import { requireBusinessContext } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/ui/states";
import CustomerTable from "./customer-table";

export const metadata = {
  title: "Customers | QELANTO",
};

export default async function CustomersPage() {
  const context = await requireBusinessContext("/customers");

  const supabase = await createClient();
  const businessId = context.business.id;

  const { data: customers } = await supabase
    .from("customers")
    .select("id, name, phone, email, address, whatsapp_consent")
    .eq("business_id", businessId)
    .order("name", { ascending: true });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Customers"
        description="Manage customer profiles, purchase history, and WhatsApp receipt consent"
      />

      <CustomerTable
        initialCustomers={customers || []}
        businessName={context.business.name}
        currency={context.business.currency}
        timezone={context.business.timezone}
      />
    </div>
  );
}
