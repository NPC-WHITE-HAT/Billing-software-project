import { requireBusinessContext } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import SuppliersView, { type SupplierRow } from "./suppliers-view";

export const metadata = {
  title: "Suppliers | Qelanto Business OS",
};

interface SuppliersPageProps {
  searchParams?: Promise<{
    q?: string;
    action?: string;
  }>;
}

export default async function SuppliersPage({
  searchParams,
}: SuppliersPageProps) {
  const resolvedParams = searchParams ? await searchParams : {};
  const context = await requireBusinessContext("/suppliers");
  const supabase = await createClient();
  const businessId = context.business.id;

  const { data: suppliers, error } = await supabase
    .from("suppliers")
    .select("id, name, contact_person, phone, email, address, gstin, status, notes")
    .eq("business_id", businessId)
    .order("name", { ascending: true });

  const migrationPending = Boolean(
    error &&
      (error.code === "PGRST205" ||
        error.message.toLowerCase().includes("could not find the table"))
  );

  const { data: purchases } = migrationPending
    ? { data: [] }
    : await supabase
        .from("purchases")
        .select("supplier_id, grand_total, amount_paid, status")
        .eq("business_id", businessId)
        .eq("status", "received");

  const statsMap = new Map<string, { count: number; total: number; payable: number }>();
  for (const p of purchases || []) {
    const prev = statsMap.get(p.supplier_id) || { count: 0, total: 0, payable: 0 };
    const total = Number(p.grand_total || 0);
    const paid = Number(p.amount_paid || 0);
    statsMap.set(p.supplier_id, {
      count: prev.count + 1,
      total: prev.total + total,
      payable: prev.payable + Math.max(total - paid, 0),
    });
  }

  const rows: SupplierRow[] = (suppliers || []).map((s) => {
    const st = statsMap.get(s.id) || { count: 0, total: 0, payable: 0 };
    return {
      ...s,
      status: s.status === "inactive" ? "inactive" : "active",
      purchase_count: st.count,
      total_purchased: st.total,
      outstanding_balance: st.payable,
    };
  });

  return (
    <SuppliersView
      initialSuppliers={rows}
      currency={context.business.currency}
      migrationPending={migrationPending}
      initialSearch={resolvedParams.q || ""}
      initialAction={resolvedParams.action}
    />
  );
}
