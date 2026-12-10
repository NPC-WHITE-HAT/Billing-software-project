import { requireBusinessContext } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import ExpensesView, { type ExpenseRow } from "./expenses-view";

export const metadata = {
  title: "Expenses | Qelanto Business OS",
};

interface ExpensesPageProps {
  searchParams?: Promise<{
    q?: string;
    action?: string;
  }>;
}

export default async function ExpensesPage({
  searchParams,
}: ExpensesPageProps) {
  const resolvedParams = searchParams ? await searchParams : {};
  const context = await requireBusinessContext("/expenses");
  const supabase = await createClient();

  const { data: expenses, error } = await supabase
    .from("expenses")
    .select("id, category, amount, expense_date, payment_method, description, reference")
    .eq("business_id", context.business.id)
    .order("expense_date", { ascending: false })
    .limit(200);

  const migrationPending = Boolean(
    error &&
      (error.code === "PGRST205" ||
        error.message.toLowerCase().includes("could not find the table"))
  );

  const rows: ExpenseRow[] = (expenses || []).map((e) => ({
    id: e.id,
    category: e.category,
    amount: Number(e.amount || 0),
    expense_date: e.expense_date,
    payment_method: (e.payment_method as ExpenseRow["payment_method"]) || "cash",
    description: e.description,
    reference: e.reference,
  }));

  return (
    <ExpensesView
      initialExpenses={rows}
      currency={context.business.currency}
      timezone={context.business.timezone}
      migrationPending={migrationPending}
      initialSearch={resolvedParams.q || ""}
      initialAction={resolvedParams.action}
    />
  );
}
