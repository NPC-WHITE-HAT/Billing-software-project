"use server";

import { createClient } from "@/lib/supabase/server";
import { getCurrentBusinessContext } from "@/lib/auth";
import { revalidateSettingsPaths } from "@/lib/revalidation";

export interface BranchInput {
  name: string;
  phone?: string;
  address?: string;
}

function isMissingColumnError(
  err: { code?: string; message?: string } | null | undefined
): boolean {
  if (!err) return false;
  return (
    err.code === "42703" ||
    err.code === "PGRST204" ||
    Boolean(
      err.message &&
        (/column .* does not exist/i.test(err.message) ||
          /could not find the '.*' column/i.test(err.message))
    )
  );
}

export async function createBranch(data: BranchInput) {
  const context = await getCurrentBusinessContext();
  if (!context) {
    return { error: "Unauthorized." };
  }
  if (context.membership.role !== "owner") {
    return { error: "Only the business owner can manage store branches." };
  }

  const name = data.name?.trim() || "";
  if (name.length < 2) {
    return { error: "Branch name must be at least 2 characters." };
  }

  const supabase = await createClient();
  const businessId = context.business.id;
  const payload = {
    business_id: businessId,
    name,
    phone: data.phone?.trim() || null,
    address: data.address?.trim() || null,
  };

  let res = await supabase
    .from("branches")
    .insert({ ...payload, is_main: false, is_primary: false })
    .select("id, name, is_main, phone, address")
    .single();

  if (res.error && isMissingColumnError(res.error)) {
    res = await supabase
      .from("branches")
      .insert({ ...payload, is_main: false })
      .select("id, name, is_main, phone, address")
      .single();
  }

  if (res.error || !res.data) {
    return { error: res.error?.message || "Failed to create branch." };
  }

  revalidateSettingsPaths();
  return { success: true, branch: res.data };
}

export async function updateBranch(branchId: string, data: BranchInput) {
  const context = await getCurrentBusinessContext();
  if (!context) {
    return { error: "Unauthorized." };
  }
  if (context.membership.role !== "owner") {
    return { error: "Only the business owner can update branch details." };
  }

  const name = data.name?.trim() || "";
  if (name.length < 2) {
    return { error: "Branch name must be at least 2 characters." };
  }

  const supabase = await createClient();
  const businessId = context.business.id;

  const { data: branch, error } = await supabase
    .from("branches")
    .update({
      name,
      phone: data.phone?.trim() || null,
      address: data.address?.trim() || null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", branchId)
    .eq("business_id", businessId)
    .select("id, name, is_main, phone, address")
    .single();

  if (error || !branch) {
    return { error: error?.message || "Failed to update branch." };
  }

  revalidateSettingsPaths();
  return { success: true, branch };
}

export async function deleteBranch(branchId: string) {
  const context = await getCurrentBusinessContext();
  if (!context) {
    return { error: "Unauthorized." };
  }
  if (context.membership.role !== "owner") {
    return { error: "Only the business owner can remove branches." };
  }

  const supabase = await createClient();
  const businessId = context.business.id;

  const { data: target, error: fetchErr } = await supabase
    .from("branches")
    .select("id, is_main, name")
    .eq("id", branchId)
    .eq("business_id", businessId)
    .maybeSingle();

  if (fetchErr || !target) {
    return { error: "Branch not found." };
  }

  if (target.is_main) {
    return { error: "The primary branch cannot be removed." };
  }

  const { count: linkedInvoices, error: countErr } = await supabase
    .from("invoices")
    .select("id", { head: true, count: "exact" })
    .eq("business_id", businessId)
    .eq("branch_id", branchId);

  if (countErr) {
    return { error: "Unable to verify linked invoices before removal." };
  }

  if ((linkedInvoices || 0) > 0) {
    return {
      error: `Cannot remove "${target.name}" because it has ${linkedInvoices} recorded invoice(s).`,
    };
  }

  const { error: delErr } = await supabase
    .from("branches")
    .delete()
    .eq("id", branchId)
    .eq("business_id", businessId);

  if (delErr) {
    return { error: delErr.message };
  }

  revalidateSettingsPaths();
  return { success: true };
}
