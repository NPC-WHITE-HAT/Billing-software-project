"use server";

import { createClient } from "@/lib/supabase/server";
import { getCurrentBusinessContext } from "@/lib/auth";
import { revalidatePath } from "next/cache";
import {
  MAX_IMPORT_ROWS,
  bulkCustomerRowSchema,
  validateAndDeduplicateRows,
  type BulkImportSummary,
} from "@/lib/import/schemas";

export interface CustomerFormData {
  name: string;
  phone: string;
  email?: string;
  address?: string;
  whatsappConsent: boolean;
}

export async function createCustomer(data: CustomerFormData) {
  const context = await getCurrentBusinessContext();
  if (!context) {
    return { error: "Unauthorized." };
  }

  const supabase = await createClient();
  const businessId = context.business.id;

  if (!data.name || data.name.trim().length < 2) {
    return { error: "Customer name must be at least 2 characters." };
  }

  const phone = data.phone.trim().replace(/\s+/g, "");
  if (!phone || phone.length < 7) {
    return { error: "Please enter a valid phone number." };
  }

  // Check phone uniqueness within business
  const { data: existing } = await supabase
    .from("customers")
    .select("id")
    .eq("business_id", businessId)
    .eq("phone", phone)
    .maybeSingle();

  if (existing) {
    return { error: `Customer with phone number ${phone} is already registered.` };
  }

  const { data: customer, error } = await supabase
    .from("customers")
    .insert({
      business_id: businessId,
      name: data.name.trim(),
      phone,
      email: data.email?.trim() || null,
      address: data.address?.trim() || null,
      whatsapp_consent: Boolean(data.whatsappConsent),
    })
    .select()
    .single();

  if (error || !customer) {
    return { error: error?.message || "Failed to create customer." };
  }

  revalidatePath("/customers");
  revalidatePath("/billing");
  return { success: true, customer };
}

export async function updateCustomer(id: string, data: CustomerFormData) {
  const context = await getCurrentBusinessContext();
  if (!context) {
    return { error: "Unauthorized." };
  }

  const supabase = await createClient();
  const businessId = context.business.id;

  if (!data.name || data.name.trim().length < 2) {
    return { error: "Customer name must be at least 2 characters." };
  }

  const phone = data.phone.trim().replace(/\s+/g, "");
  if (!phone || phone.length < 7) {
    return { error: "Please enter a valid phone number." };
  }

  // Check phone conflict
  const { data: conflict } = await supabase
    .from("customers")
    .select("id")
    .eq("business_id", businessId)
    .eq("phone", phone)
    .neq("id", id)
    .maybeSingle();

  if (conflict) {
    return { error: `Phone number ${phone} is already used by another customer.` };
  }

  const { error } = await supabase
    .from("customers")
    .update({
      name: data.name.trim(),
      phone,
      email: data.email?.trim() || null,
      address: data.address?.trim() || null,
      whatsapp_consent: Boolean(data.whatsappConsent),
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .eq("business_id", businessId);

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/customers");
  revalidatePath("/billing");
  return { success: true };
}

export async function getCustomerInvoices(customerId: string) {
  const context = await getCurrentBusinessContext();
  if (!context) {
    return { error: "Unauthorized." };
  }

  const supabase = await createClient();
  const businessId = context.business.id;

  const { data: invoices, error } = await supabase
    .from("invoices")
    .select("id, invoice_number, subtotal, discount_amount, tax_amount, grand_total, payment_status, created_at, items:invoice_items(*)")
    .eq("business_id", businessId)
    .eq("customer_id", customerId)
    .order("created_at", { ascending: false });

  if (error) {
    return { error: error.message };
  }

  return { success: true, invoices: invoices || [] };
}

/**
 * Bulk-imports customers strictly for the authenticated user's resolved business.
 * Never reads or accepts a tenant/business identifier from client payloads.
 */
export async function bulkImportCustomers(
  rawItems: unknown[],
  duplicateMode: "skip" | "update" = "skip"
): Promise<BulkImportSummary> {
  const context = await getCurrentBusinessContext();
  if (!context) {
    return { error: "Unauthorized: Business context missing." };
  }

  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    return { error: "No customer rows provided for import." };
  }

  if (rawItems.length > MAX_IMPORT_ROWS) {
    return { error: `Maximum ${MAX_IMPORT_ROWS} rows allowed per upload.` };
  }

  const mode: "skip" | "update" = duplicateMode === "update" ? "update" : "skip";
  const businessId = context.business.id;
  const supabase = await createClient();

  const { validRows, failedRows } = validateAndDeduplicateRows(
    rawItems,
    bulkCustomerRowSchema,
    (item) => item.phone,
    (raw, parsed) => {
      if (parsed) return `${parsed.name} (${parsed.phone})`;
      const obj = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
      return String(obj.name || obj.phone || "Unknown row");
    }
  );

  if (validRows.length === 0) {
    return {
      success: false,
      error: "No valid customer rows found in upload.",
      insertedCount: 0,
      updatedCount: 0,
      skippedCount: 0,
      failedRows,
    };
  }

  // Load existing customers strictly scoped to this shopkeeper's business_id
  const { data: existingCustomers, error: fetchError } = await supabase
    .from("customers")
    .select("id, phone")
    .eq("business_id", businessId);

  if (fetchError) {
    return { error: `Failed to inspect existing customers: ${fetchError.message}` };
  }

  const existingByPhone = new Map<string, string>(
    (existingCustomers || []).map((c) => [c.phone.trim(), c.id])
  );

  const toInsert: Array<{
    business_id: string;
    name: string;
    phone: string;
    email: string | null;
    address: string | null;
    whatsapp_consent: boolean;
  }> = [];

  const toUpdate: Array<{
    existingId: string;
    row: (typeof validRows)[number];
  }> = [];

  let skippedCount = 0;

  for (const row of validRows) {
    const existingId = existingByPhone.get(row.phone);
    if (existingId) {
      if (mode === "update") {
        toUpdate.push({ existingId, row });
      } else {
        skippedCount++;
      }
      continue;
    }

    toInsert.push({
      business_id: businessId,
      name: row.name,
      phone: row.phone,
      email: row.email,
      address: row.address,
      whatsapp_consent: row.whatsappConsent,
    });
  }

  let insertedCount = 0;
  let updatedCount = 0;

  if (toInsert.length > 0) {
    const { data: insertedRows, error: insertError } = await supabase
      .from("customers")
      .insert(toInsert)
      .select("id");

    if (insertError) {
      return { error: `Failed to insert customers: ${insertError.message}` };
    }
    insertedCount = insertedRows?.length || 0;
  }

  const nowIso = new Date().toISOString();
  for (const item of toUpdate) {
    const { error: updateError } = await supabase
      .from("customers")
      .update({
        name: item.row.name,
        email: item.row.email,
        address: item.row.address,
        whatsapp_consent: item.row.whatsappConsent,
        updated_at: nowIso,
      })
      .eq("id", item.existingId)
      .eq("business_id", businessId);

    if (updateError) {
      failedRows.push({
        rowNumber: 0,
        label: `${item.row.name} (${item.row.phone})`,
        reason: updateError.message,
      });
      continue;
    }
    updatedCount++;
  }

  revalidatePath("/customers");
  revalidatePath("/billing");
  revalidatePath("/dashboard");

  return {
    success: true,
    insertedCount,
    updatedCount,
    skippedCount,
    failedRows,
  };
}

