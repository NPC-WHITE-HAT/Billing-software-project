"use server";

import { createClient } from "@/lib/supabase/server";
import { getCurrentBusinessContext } from "@/lib/auth";
import { getStarterCategoriesForBusiness } from "@/lib/categories/registry";
import { revalidateCatalogPaths } from "@/lib/revalidation";

export interface CategoryRecord {
  id: string;
  name: string;
  description: string | null;
  is_default: boolean;
  sort_order: number;
  product_count: number;
}

function canManageBusinessCategories(role?: string | null): boolean {
  return role === "owner" || role === "admin";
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

function isMissingRpcError(
  err: { code?: string; message?: string } | null | undefined
): boolean {
  if (!err) return false;
  return (
    err.code === "PGRST202" ||
    Boolean(err.message && /could not find the function/i.test(err.message))
  );
}

// Cross-module catalog invalidation imported from @/lib/revalidation

export async function getBusinessCategories(): Promise<{
  categories?: CategoryRecord[];
  error?: string;
}> {
  const context = await getCurrentBusinessContext();
  if (!context) {
    return { error: "Unauthorized." };
  }

  const supabase = await createClient();
  const businessId = context.business.id;

  let catRows: Array<{
    id: string;
    name: string;
    description?: string | null;
    is_default?: boolean | null;
    sort_order?: number | null;
  }> = [];

  const primaryRes = await supabase
    .from("categories")
    .select("id, name, description, is_default, sort_order")
    .eq("business_id", businessId)
    .order("sort_order", { ascending: true })
    .order("name", { ascending: true });

  if (primaryRes.error) {
    if (!isMissingColumnError(primaryRes.error)) {
      return { error: primaryRes.error.message };
    }

    const fallbackRes = await supabase
      .from("categories")
      .select("id, name, description")
      .eq("business_id", businessId)
      .order("name", { ascending: true });

    if (fallbackRes.error) {
      return { error: fallbackRes.error.message };
    }
    catRows = fallbackRes.data || [];
  } else {
    catRows = primaryRes.data || [];
  }

  const { data: productRows, error: prodErr } = await supabase
    .from("products")
    .select("category_id")
    .eq("business_id", businessId);

  if (prodErr) {
    return { error: prodErr.message };
  }

  const counts = new Map<string, number>();
  for (const prod of productRows || []) {
    if (prod.category_id) {
      counts.set(prod.category_id, (counts.get(prod.category_id) || 0) + 1);
    }
  }

  const formatted: CategoryRecord[] = catRows.map((c) => ({
    id: c.id,
    name: c.name,
    description: c.description ?? null,
    is_default: Boolean(c.is_default),
    sort_order: typeof c.sort_order === "number" ? c.sort_order : 100,
    product_count: counts.get(c.id) || 0,
  }));

  formatted.sort(
    (a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name)
  );

  return { categories: formatted };
}

export async function createCategory(name: string, description?: string) {
  const context = await getCurrentBusinessContext();
  if (!context) {
    return { error: "Unauthorized." };
  }
  if (!canManageBusinessCategories(context.membership?.role)) {
    return { error: "Only business owners and admins can manage categories." };
  }

  const supabase = await createClient();
  const businessId = context.business.id;

  const trimmed = name.trim();
  if (trimmed.length < 2) {
    return { error: "Category name must be at least 2 characters." };
  }
  if (trimmed.length > 80) {
    return { error: "Category name must be 80 characters or less." };
  }

  const { data: existingCats, error: listErr } = await supabase
    .from("categories")
    .select("id, name")
    .eq("business_id", businessId);

  if (listErr) {
    return { error: listErr.message };
  }

  const duplicate = (existingCats || []).find(
    (c) => c.name.trim().toLowerCase() === trimmed.toLowerCase()
  );
  if (duplicate) {
    return {
      error: `Category "${duplicate.name}" already exists for this business.`,
    };
  }

  const desc = description?.trim() || null;

  let insertRes = await supabase
    .from("categories")
    .insert({
      business_id: businessId,
      name: trimmed,
      description: desc,
      is_default: false,
      sort_order: 100,
    })
    .select("id, name, description, is_default, sort_order")
    .single();

  if (insertRes.error && isMissingColumnError(insertRes.error)) {
    insertRes = await supabase
      .from("categories")
      .insert({
        business_id: businessId,
        name: trimmed,
        description: desc,
      })
      .select("id, name, description")
      .single();
  }

  if (insertRes.error || !insertRes.data) {
    return { error: insertRes.error?.message || "Failed to create category." };
  }

  revalidateCatalogPaths();

  const row = insertRes.data as {
    id: string;
    name: string;
    description?: string | null;
    is_default?: boolean | null;
    sort_order?: number | null;
  };

  return {
    success: true,
    category: {
      id: row.id,
      name: row.name,
      description: row.description ?? null,
      is_default: Boolean(row.is_default),
      sort_order: typeof row.sort_order === "number" ? row.sort_order : 100,
      product_count: 0,
    } satisfies CategoryRecord,
  };
}

export async function updateCategory(
  id: string,
  name: string,
  description?: string
) {
  const context = await getCurrentBusinessContext();
  if (!context) {
    return { error: "Unauthorized." };
  }
  if (!canManageBusinessCategories(context.membership?.role)) {
    return { error: "Only business owners and admins can manage categories." };
  }

  const trimmed = name.trim();
  if (trimmed.length < 2) {
    return { error: "Category name must be at least 2 characters." };
  }
  if (trimmed.length > 80) {
    return { error: "Category name must be 80 characters or less." };
  }

  const supabase = await createClient();
  const businessId = context.business.id;

  const { data: targetCat, error: fetchErr } = await supabase
    .from("categories")
    .select("id, name")
    .eq("id", id)
    .eq("business_id", businessId)
    .maybeSingle();

  if (fetchErr || !targetCat) {
    return { error: "Category not found for this business." };
  }

  const { data: siblingCats, error: siblingErr } = await supabase
    .from("categories")
    .select("id, name")
    .eq("business_id", businessId);

  if (siblingErr) {
    return { error: siblingErr.message };
  }

  const duplicate = (siblingCats || []).find(
    (c) =>
      c.id !== id && c.name.trim().toLowerCase() === trimmed.toLowerCase()
  );
  if (duplicate) {
    return { error: `Another category named "${duplicate.name}" already exists.` };
  }

  const desc = description?.trim() || null;

  const { data: updated, error: updateErr } = await supabase
    .from("categories")
    .update({
      name: trimmed,
      description: desc,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .eq("business_id", businessId)
    .select("id, name, description")
    .single();

  if (updateErr || !updated) {
    return { error: updateErr?.message || "Failed to update category." };
  }

  revalidateCatalogPaths();

  return { success: true, category: updated };
}

export async function deleteCategory(
  id: string,
  reassignToCategoryId?: string | null
) {
  const context = await getCurrentBusinessContext();
  if (!context) {
    return { error: "Unauthorized." };
  }
  if (!canManageBusinessCategories(context.membership?.role)) {
    return { error: "Only business owners and admins can delete categories." };
  }

  const supabase = await createClient();
  const businessId = context.business.id;

  const { data: targetCat, error: fetchErr } = await supabase
    .from("categories")
    .select("id, name")
    .eq("id", id)
    .eq("business_id", businessId)
    .maybeSingle();

  if (fetchErr || !targetCat) {
    return { error: "Category not found for this business." };
  }

  const { data: assignedProducts, error: prodErr } = await supabase
    .from("products")
    .select("id")
    .eq("business_id", businessId)
    .eq("category_id", id);

  if (prodErr) {
    return { error: prodErr.message };
  }

  const assignedCount = (assignedProducts || []).length;
  const replacementId = reassignToCategoryId?.trim() || null;

  if (assignedCount > 0) {
    if (!replacementId) {
      return {
        error: `Cannot delete "${targetCat.name}" while ${assignedCount} product${assignedCount === 1 ? " is" : "s are"} assigned to it. Reassign products to another category first.`,
        requiresReassignment: true,
        assignedCount,
      };
    }

    if (replacementId === id) {
      return { error: "Replacement category must be different." };
    }

    const { data: validCat, error: validErr } = await supabase
      .from("categories")
      .select("id")
      .eq("id", replacementId)
      .eq("business_id", businessId)
      .maybeSingle();

    if (validErr || !validCat?.id) {
      return { error: "Replacement category does not belong to this business." };
    }
  }

  const rpcRes = await supabase.rpc("delete_business_category_atomic", {
    p_category_id: id,
    p_reassign_to_category_id: replacementId,
  });

  if (rpcRes.error) {
    if (!isMissingRpcError(rpcRes.error)) {
      return { error: rpcRes.error.message };
    }

    if (assignedCount > 0 && replacementId) {
      const { error: reassignErr } = await supabase
        .from("products")
        .update({
          category_id: replacementId,
          updated_at: new Date().toISOString(),
        })
        .eq("business_id", businessId)
        .eq("category_id", id);

      if (reassignErr) {
        return { error: reassignErr.message };
      }
    }

    const { error: delErr } = await supabase
      .from("categories")
      .delete()
      .eq("id", id)
      .eq("business_id", businessId);

    if (delErr) {
      return { error: delErr.message };
    }
  }

  revalidateCatalogPaths();

  return {
    success: true,
    deletedId: id,
    reassignedCount: assignedCount,
  };
}

export async function restoreIndustryDefaultCategories() {
  const context = await getCurrentBusinessContext();
  if (!context) {
    return { error: "Unauthorized." };
  }
  if (!canManageBusinessCategories(context.membership?.role)) {
    return { error: "Only business owners and admins can manage categories." };
  }

  const supabase = await createClient();
  const businessId = context.business.id;

  const rpcRes = await supabase.rpc("restore_business_default_categories", {
    p_business_id: businessId,
  });

  let seededCount = 0;

  if (rpcRes.error) {
    if (!isMissingRpcError(rpcRes.error)) {
      return { error: rpcRes.error.message };
    }

    const starters = getStarterCategoriesForBusiness({
      categorySlug: context.business.categorySlug,
      category: context.business.category,
    });

    const { data: existingCats, error: listErr } = await supabase
      .from("categories")
      .select("id, name")
      .eq("business_id", businessId);

    if (listErr) {
      return { error: listErr.message };
    }

    const existingLower = new Set(
      (existingCats || []).map((c) => c.name.trim().toLowerCase())
    );

    const missing = starters
      .map((s, idx) => ({
        business_id: businessId,
        name: s.name.trim(),
        description: s.description.trim() || null,
        is_default: true,
        sort_order: idx + 1,
      }))
      .filter((row) => !existingLower.has(row.name.toLowerCase()));

    if (missing.length > 0) {
      let insertRes = await supabase
        .from("categories")
        .insert(missing)
        .select("id");

      if (insertRes.error && isMissingColumnError(insertRes.error)) {
        insertRes = await supabase
          .from("categories")
          .insert(
            missing.map(({ business_id, name, description }) => ({
              business_id,
              name,
              description,
            }))
          )
          .select("id");
      }

      if (insertRes.error) {
        return { error: insertRes.error.message };
      }
      seededCount = insertRes.data?.length || missing.length;
    }
  } else {
    seededCount = Number(rpcRes.data?.seeded_count || 0);
  }

  revalidateCatalogPaths();

  return { success: true, seededCount };
}
