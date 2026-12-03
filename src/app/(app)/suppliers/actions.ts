"use server";

import { createClient } from "@/lib/supabase/server";
import { getCurrentBusinessContext } from "@/lib/auth";
import { revalidatePath } from "next/cache";

export interface SupplierFormData {
  name: string;
  contactPerson?: string;
  phone: string;
  email?: string;
  address?: string;
  gstin?: string;
  status: "active" | "inactive";
  notes?: string;
}

export async function createSupplier(data: SupplierFormData) {
  const context = await getCurrentBusinessContext();
  if (!context) return { error: "Unauthorized." };

  const name = data.name?.trim() || "";
  const phone = (data.phone || "").trim().replace(/\s+/g, "");
  if (name.length < 2) return { error: "Supplier name must be at least 2 characters." };
  if (phone.length < 7) return { error: "Please enter a valid supplier phone number." };

  const supabase = await createClient();
  const businessId = context.business.id;

  const { data: existing } = await supabase
    .from("suppliers")
    .select("id")
    .eq("business_id", businessId)
    .eq("phone", phone)
    .maybeSingle();

  if (existing) {
    return { error: `Supplier with phone ${phone} already exists.` };
  }

  const { data: supplier, error } = await supabase
    .from("suppliers")
    .insert({
      business_id: businessId,
      name,
      contact_person: data.contactPerson?.trim() || null,
      phone,
      email: data.email?.trim() || null,
      address: data.address?.trim() || null,
      gstin: data.gstin?.trim().toUpperCase() || null,
      status: data.status === "inactive" ? "inactive" : "active",
      notes: data.notes?.trim() || null,
    })
    .select()
    .single();

  if (error || !supplier) {
    return { error: error?.message || "Failed to create supplier." };
  }

  revalidatePath("/suppliers");
  revalidatePath("/purchases");
  return { success: true, supplier };
}

export async function updateSupplier(id: string, data: SupplierFormData) {
  const context = await getCurrentBusinessContext();
  if (!context) return { error: "Unauthorized." };

  const name = data.name?.trim() || "";
  const phone = (data.phone || "").trim().replace(/\s+/g, "");
  if (name.length < 2) return { error: "Supplier name must be at least 2 characters." };
  if (phone.length < 7) return { error: "Please enter a valid supplier phone number." };

  const supabase = await createClient();
  const businessId = context.business.id;

  const { data: supplier, error } = await supabase
    .from("suppliers")
    .update({
      name,
      contact_person: data.contactPerson?.trim() || null,
      phone,
      email: data.email?.trim() || null,
      address: data.address?.trim() || null,
      gstin: data.gstin?.trim().toUpperCase() || null,
      status: data.status === "inactive" ? "inactive" : "active",
      notes: data.notes?.trim() || null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .eq("business_id", businessId)
    .select()
    .single();

  if (error || !supplier) {
    return { error: error?.message || "Failed to update supplier." };
  }

  revalidatePath("/suppliers");
  revalidatePath("/purchases");
  return { success: true, supplier };
}
