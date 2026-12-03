"use server";

import { createClient } from "@/lib/supabase/server";
import { getCurrentBusinessContext } from "@/lib/auth";
import { revalidatePath } from "next/cache";

export interface ExpenseFormData {
  category: string;
  amount: number;
  expenseDate: string;
  paymentMethod: "cash" | "upi" | "card" | "bank_transfer" | "other";
  description?: string;
  reference?: string;
}

export async function createExpense(data: ExpenseFormData) {
  const context = await getCurrentBusinessContext();
  if (!context) return { error: "Unauthorized." };

  const category = data.category?.trim() || "";
  const amount = Number(data.amount || 0);
  if (category.length < 2) return { error: "Expense category is required." };
  if (!Number.isFinite(amount) || amount <= 0) {
    return { error: "Expense amount must be greater than zero." };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("expenses").insert({
    business_id: context.business.id,
    category,
    amount,
    expense_date: data.expenseDate || new Date().toISOString().slice(0, 10),
    payment_method: data.paymentMethod || "cash",
    description: data.description?.trim() || null,
    reference: data.reference?.trim() || null,
    created_by: context.user.id,
  });

  if (error) return { error: error.message };

  revalidatePath("/expenses");
  revalidatePath("/dashboard");
  return { success: true };
}

export async function updateExpense(id: string, data: ExpenseFormData) {
  const context = await getCurrentBusinessContext();
  if (!context) return { error: "Unauthorized." };

  const category = data.category?.trim() || "";
  const amount = Number(data.amount || 0);
  if (category.length < 2) return { error: "Expense category is required." };
  if (!Number.isFinite(amount) || amount <= 0) {
    return { error: "Expense amount must be greater than zero." };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("expenses")
    .update({
      category,
      amount,
      expense_date: data.expenseDate || new Date().toISOString().slice(0, 10),
      payment_method: data.paymentMethod || "cash",
      description: data.description?.trim() || null,
      reference: data.reference?.trim() || null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .eq("business_id", context.business.id);

  if (error) return { error: error.message };

  revalidatePath("/expenses");
  revalidatePath("/dashboard");
  return { success: true };
}

export async function deleteExpense(id: string) {
  const context = await getCurrentBusinessContext();
  if (!context) return { error: "Unauthorized." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("expenses")
    .delete()
    .eq("id", id)
    .eq("business_id", context.business.id);

  if (error) return { error: error.message };

  revalidatePath("/expenses");
  revalidatePath("/dashboard");
  return { success: true };
}
