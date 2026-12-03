"use server";

import { createClient } from "@/lib/supabase/server";
import { getCurrentBusinessContext } from "@/lib/auth";
import { revalidatePath } from "next/cache";

export interface PurchaseItemInput {
  productId: string;
  quantity: number;
  unitCost: number;
}

export interface CreatePurchaseInput {
  supplierId: string;
  purchaseDate: string;
  discountAmount: number;
  taxRate: number;
  amountPaid: number;
  notes?: string;
  items: PurchaseItemInput[];
}

export async function createPurchase(input: CreatePurchaseInput) {
  const context = await getCurrentBusinessContext();
  if (!context) return { error: "Unauthorized." };

  if (!input.supplierId) return { error: "Please select a supplier." };
  if (!input.items || input.items.length === 0) {
    return { error: "Add at least one product item." };
  }

  const supabase = await createClient();
  const businessId = context.business.id;

  const { data, error } = await supabase.rpc("create_purchase_atomic", {
    p_business_id: businessId,
    p_supplier_id: input.supplierId,
    p_purchase_date: input.purchaseDate || new Date().toISOString().slice(0, 10),
    p_discount_amount: Math.max(Number(input.discountAmount || 0), 0),
    p_tax_rate: Math.min(Math.max(Number(input.taxRate || 0), 0), 100),
    p_amount_paid: Math.max(Number(input.amountPaid || 0), 0),
    p_notes: input.notes?.trim() || null,
    p_items: input.items.map((item) => ({
      product_id: item.productId,
      quantity: Math.max(Math.floor(Number(item.quantity)), 1),
      unit_cost: Math.max(Number(item.unitCost), 0),
    })),
  });

  if (error || !data?.success) {
    return { error: error?.message || "Failed to record purchase." };
  }

  revalidatePath("/purchases");
  revalidatePath("/suppliers");
  revalidatePath("/products");
  revalidatePath("/inventory");
  revalidatePath("/dashboard");
  return { success: true, data };
}

export async function updatePurchasePayment(purchaseId: string, amountPaid: number) {
  const context = await getCurrentBusinessContext();
  if (!context) return { error: "Unauthorized." };

  const supabase = await createClient();
  const businessId = context.business.id;

  const { data: purchase, error: fetchErr } = await supabase
    .from("purchases")
    .select("id, grand_total, status")
    .eq("id", purchaseId)
    .eq("business_id", businessId)
    .single();

  if (fetchErr || !purchase) return { error: "Purchase not found." };
  if (purchase.status === "cancelled") {
    return { error: "Cannot update payment on a cancelled purchase." };
  }

  const grandTotal = Number(purchase.grand_total || 0);
  const clampedPaid = Math.min(Math.max(Number(amountPaid || 0), 0), grandTotal);
  const paymentStatus =
    clampedPaid >= grandTotal && grandTotal > 0
      ? "paid"
      : clampedPaid > 0
        ? "partial"
        : "unpaid";

  const { error } = await supabase
    .from("purchases")
    .update({
      amount_paid: clampedPaid,
      payment_status: paymentStatus,
      updated_at: new Date().toISOString(),
    })
    .eq("id", purchaseId)
    .eq("business_id", businessId);

  if (error) return { error: error.message };

  revalidatePath("/purchases");
  revalidatePath("/suppliers");
  return { success: true };
}

export async function cancelPurchase(purchaseId: string) {
  const context = await getCurrentBusinessContext();
  if (!context) return { error: "Unauthorized." };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("cancel_purchase_atomic", {
    p_business_id: context.business.id,
    p_purchase_id: purchaseId,
  });

  if (error || !data?.success) {
    return { error: error?.message || "Failed to cancel purchase." };
  }

  revalidatePath("/purchases");
  revalidatePath("/suppliers");
  revalidatePath("/products");
  revalidatePath("/inventory");
  revalidatePath("/dashboard");
  return { success: true };
}
