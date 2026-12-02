"use server";

import { createClient } from "@/lib/supabase/server";
import { getCurrentBusinessContext } from "@/lib/auth";
import { revalidatePath } from "next/cache";
import {
  MAX_IMPORT_ROWS,
  bulkProductRowSchema,
  validateAndDeduplicateRows,
  type BulkImportSummary,
} from "@/lib/import/schemas";

export interface ProductFormData {
  name: string;
  sku: string;
  categoryId?: string | null;
  sellingPrice: number;
  purchasePrice?: number;
  stockQuantity: number;
  lowStockThreshold?: number;
}

export async function createProduct(data: ProductFormData) {
  const context = await getCurrentBusinessContext();
  if (!context) {
    return { error: "Unauthorized: Business context missing." };
  }

  const supabase = await createClient();
  const businessId = context.business.id;
  const userId = context.user.id;

  if (!data.name || data.name.trim().length < 2) {
    return { error: "Product name must be at least 2 characters." };
  }

  const sku = (data.sku || "").trim().toUpperCase();
  if (!sku) {
    return { error: "Product SKU / Barcode is required." };
  }

  const sellingPrice = Number(data.sellingPrice);
  if (isNaN(sellingPrice) || sellingPrice < 0) {
    return { error: "Valid selling price is required." };
  }

  const purchasePrice = Number(data.purchasePrice || 0);
  const stockQuantity = Math.floor(Number(data.stockQuantity || 0));
  const lowStockThreshold = Math.floor(Number(data.lowStockThreshold ?? 5));

  // Check SKU uniqueness in this business
  const { data: existingSku } = await supabase
    .from("products")
    .select("id")
    .eq("business_id", businessId)
    .eq("sku", sku)
    .maybeSingle();

  if (existingSku) {
    return { error: `A product with SKU "${sku}" already exists.` };
  }

  // Insert product
  const { data: product, error: insertError } = await supabase
    .from("products")
    .insert({
      business_id: businessId,
      name: data.name.trim(),
      sku,
      category_id: data.categoryId || null,
      selling_price: sellingPrice,
      purchase_price: purchasePrice,
      stock_quantity: stockQuantity,
      low_stock_threshold: lowStockThreshold,
      is_active: true,
    })
    .select()
    .single();

  if (insertError || !product) {
    return { error: insertError?.message || "Failed to create product." };
  }

  // Record initial stock movement if initial stock > 0
  if (stockQuantity > 0) {
    await supabase.from("inventory_movements").insert({
      business_id: businessId,
      product_id: product.id,
      type: "restock",
      quantity_delta: stockQuantity,
      previous_stock: 0,
      new_stock: stockQuantity,
      notes: "Initial inventory setup",
      created_by: userId,
    });
  }

  revalidatePath("/products");
  revalidatePath("/dashboard");
  revalidatePath("/inventory");
  revalidatePath("/billing");

  return { success: true, product };
}

export async function updateProduct(id: string, data: ProductFormData) {
  const context = await getCurrentBusinessContext();
  if (!context) {
    return { error: "Unauthorized: Business context missing." };
  }

  const supabase = await createClient();
  const businessId = context.business.id;
  const userId = context.user.id;

  if (!data.name || data.name.trim().length < 2) {
    return { error: "Product name must be at least 2 characters." };
  }

  const sku = (data.sku || "").trim().toUpperCase();
  if (!sku) {
    return { error: "Product SKU is required." };
  }

  // Check SKU conflict with another product
  const { data: conflict } = await supabase
    .from("products")
    .select("id")
    .eq("business_id", businessId)
    .eq("sku", sku)
    .neq("id", id)
    .maybeSingle();

  if (conflict) {
    return { error: `SKU "${sku}" is already in use by another product.` };
  }

  // Fetch current product to check stock change
  const { data: currentProduct, error: fetchError } = await supabase
    .from("products")
    .select("*")
    .eq("id", id)
    .eq("business_id", businessId)
    .single();

  if (fetchError || !currentProduct) {
    return { error: "Product not found." };
  }

  const sellingPrice = Number(data.sellingPrice);
  const purchasePrice = Number(data.purchasePrice || 0);
  const newStock = Math.floor(Number(data.stockQuantity || 0));
  const lowStockThreshold = Math.floor(Number(data.lowStockThreshold ?? 5));
  const currentStock = Number(currentProduct.stock_quantity || 0);

  const { error: updateError } = await supabase
    .from("products")
    .update({
      name: data.name.trim(),
      sku,
      category_id: data.categoryId || null,
      selling_price: sellingPrice,
      purchase_price: purchasePrice,
      stock_quantity: newStock,
      low_stock_threshold: lowStockThreshold,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .eq("business_id", businessId);

  if (updateError) {
    return { error: updateError.message };
  }

  // If manual stock quantity was modified, record an adjustment
  if (newStock !== currentStock) {
    const delta = newStock - currentStock;
    await supabase.from("inventory_movements").insert({
      business_id: businessId,
      product_id: id,
      type: "adjustment",
      quantity_delta: delta,
      previous_stock: currentStock,
      new_stock: newStock,
      notes: "Manual stock adjustment in product editor",
      created_by: userId,
    });
  }

  revalidatePath("/products");
  revalidatePath("/dashboard");
  revalidatePath("/inventory");
  revalidatePath("/billing");

  return { success: true };
}

export async function archiveProduct(id: string) {
  const context = await getCurrentBusinessContext();
  if (!context) {
    return { error: "Unauthorized." };
  }

  const supabase = await createClient();
  const businessId = context.business.id;

  const { error } = await supabase
    .from("products")
    .update({ is_active: false, updated_at: new Date().toISOString() })
    .eq("id", id)
    .eq("business_id", businessId);

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/products");
  revalidatePath("/dashboard");
  revalidatePath("/inventory");
  revalidatePath("/billing");

  return { success: true };
}

export async function createCategory(name: string, description?: string) {
  const context = await getCurrentBusinessContext();
  if (!context) {
    return { error: "Unauthorized." };
  }

  const supabase = await createClient();
  const businessId = context.business.id;

  const trimmed = name.trim();
  if (!trimmed) {
    return { error: "Category name is required." };
  }

  const { data, error } = await supabase
    .from("categories")
    .insert({
      business_id: businessId,
      name: trimmed,
      description: description?.trim() || null,
    })
    .select()
    .single();

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/products");
  return { success: true, category: data };
}

export interface ProductImportMeta {
  createdCategories: Array<{ id: string; name: string }>;
}

/**
 * Bulk-imports products strictly for the authenticated user's resolved business.
 * Never reads or accepts a tenant/business identifier from client payloads.
 */
export async function bulkImportProducts(
  rawItems: unknown[],
  duplicateMode: "skip" | "update" = "skip"
): Promise<BulkImportSummary<ProductImportMeta>> {
  const context = await getCurrentBusinessContext();
  if (!context) {
    return { error: "Unauthorized: Business context missing." };
  }

  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    return { error: "No product rows provided for import." };
  }

  if (rawItems.length > MAX_IMPORT_ROWS) {
    return { error: `Maximum ${MAX_IMPORT_ROWS} rows allowed per upload.` };
  }

  const mode: "skip" | "update" = duplicateMode === "update" ? "update" : "skip";
  const businessId = context.business.id;
  const userId = context.user.id;
  const supabase = await createClient();

  const { validRows, failedRows } = validateAndDeduplicateRows(
    rawItems,
    bulkProductRowSchema,
    (item) => item.sku,
    (raw, parsed) => {
      if (parsed) return `${parsed.name} (${parsed.sku})`;
      const obj = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
      return String(obj.sku || obj.name || "Unknown row");
    }
  );

  if (validRows.length === 0) {
    return {
      success: false,
      error: "No valid product rows found in upload.",
      insertedCount: 0,
      updatedCount: 0,
      skippedCount: 0,
      failedRows,
    };
  }

  // Load existing categories & products strictly scoped to this shopkeeper's business_id
  const [categoriesRes, existingProductsRes] = await Promise.all([
    supabase
      .from("categories")
      .select("id, name")
      .eq("business_id", businessId),
    supabase
      .from("products")
      .select("id, sku, stock_quantity")
      .eq("business_id", businessId),
  ]);

  if (categoriesRes.error || existingProductsRes.error) {
    return {
      error:
        categoriesRes.error?.message ||
        existingProductsRes.error?.message ||
        "Failed to inspect existing shop catalog.",
    };
  }

  const categoryIdByLower = new Map<string, string>(
    (categoriesRes.data || []).map((c) => [c.name.trim().toLowerCase(), c.id])
  );

  const missingCategories = new Map<string, string>();
  for (const row of validRows) {
    if (!row.categoryName) continue;
    const lower = row.categoryName.toLowerCase();
    if (!categoryIdByLower.has(lower) && !missingCategories.has(lower)) {
      missingCategories.set(lower, row.categoryName);
    }
  }

  const createdCategories: Array<{ id: string; name: string }> = [];
  if (missingCategories.size > 0) {
    const { data: insertedCats, error: catInsertError } = await supabase
      .from("categories")
      .insert(
        Array.from(missingCategories.values()).map((name) => ({
          business_id: businessId,
          name,
        }))
      )
      .select("id, name");

    if (catInsertError) {
      return { error: `Failed to create categories: ${catInsertError.message}` };
    }

    for (const cat of insertedCats || []) {
      categoryIdByLower.set(cat.name.trim().toLowerCase(), cat.id);
      createdCategories.push({ id: cat.id, name: cat.name });
    }
  }

  const existingBySku = new Map<string, { id: string; stock_quantity: number }>(
    (existingProductsRes.data || []).map((p) => [
      p.sku.trim().toUpperCase(),
      { id: p.id, stock_quantity: Number(p.stock_quantity || 0) },
    ])
  );

  const toInsert: Array<{
    business_id: string;
    name: string;
    sku: string;
    category_id: string | null;
    selling_price: number;
    purchase_price: number;
    stock_quantity: number;
    low_stock_threshold: number;
    is_active: boolean;
  }> = [];

  const toUpdate: Array<{
    existingId: string;
    previousStock: number;
    row: (typeof validRows)[number];
    categoryId: string | null;
  }> = [];

  let skippedCount = 0;

  for (const row of validRows) {
    const categoryId = row.categoryName
      ? (categoryIdByLower.get(row.categoryName.toLowerCase()) ?? null)
      : null;
    const existing = existingBySku.get(row.sku);

    if (existing) {
      if (mode === "update") {
        toUpdate.push({
          existingId: existing.id,
          previousStock: existing.stock_quantity,
          row,
          categoryId,
        });
      } else {
        skippedCount++;
      }
      continue;
    }

    toInsert.push({
      business_id: businessId,
      name: row.name,
      sku: row.sku,
      category_id: categoryId,
      selling_price: row.sellingPrice,
      purchase_price: row.purchasePrice,
      stock_quantity: row.stockQuantity,
      low_stock_threshold: row.lowStockThreshold,
      is_active: true,
    });
  }

  let insertedCount = 0;
  let updatedCount = 0;
  const movementsToInsert: Array<{
    business_id: string;
    product_id: string;
    type: "restock" | "adjustment";
    quantity_delta: number;
    previous_stock: number;
    new_stock: number;
    notes: string;
    created_by: string;
  }> = [];

  if (toInsert.length > 0) {
    const { data: insertedProducts, error: insertError } = await supabase
      .from("products")
      .insert(toInsert)
      .select("id, stock_quantity");

    if (insertError) {
      return { error: `Failed to insert products: ${insertError.message}` };
    }

    insertedCount = insertedProducts?.length || 0;
    for (const prod of insertedProducts || []) {
      const stock = Number(prod.stock_quantity || 0);
      if (stock > 0) {
        movementsToInsert.push({
          business_id: businessId,
          product_id: prod.id,
          type: "restock",
          quantity_delta: stock,
          previous_stock: 0,
          new_stock: stock,
          notes: "Initial stock via Excel import",
          created_by: userId,
        });
      }
    }
  }

  const nowIso = new Date().toISOString();
  for (const item of toUpdate) {
    const { error: updateError } = await supabase
      .from("products")
      .update({
        name: item.row.name,
        category_id: item.categoryId,
        selling_price: item.row.sellingPrice,
        purchase_price: item.row.purchasePrice,
        stock_quantity: item.row.stockQuantity,
        low_stock_threshold: item.row.lowStockThreshold,
        is_active: true,
        updated_at: nowIso,
      })
      .eq("id", item.existingId)
      .eq("business_id", businessId);

    if (updateError) {
      failedRows.push({
        rowNumber: 0,
        label: `${item.row.name} (${item.row.sku})`,
        reason: updateError.message,
      });
      continue;
    }

    updatedCount++;
    if (item.row.stockQuantity !== item.previousStock) {
      movementsToInsert.push({
        business_id: businessId,
        product_id: item.existingId,
        type: "adjustment",
        quantity_delta: item.row.stockQuantity - item.previousStock,
        previous_stock: item.previousStock,
        new_stock: item.row.stockQuantity,
        notes: "Stock updated via Excel import",
        created_by: userId,
      });
    }
  }

  if (movementsToInsert.length > 0) {
    await supabase.from("inventory_movements").insert(movementsToInsert);
  }

  revalidatePath("/products");
  revalidatePath("/dashboard");
  revalidatePath("/inventory");
  revalidatePath("/billing");

  return {
    success: true,
    insertedCount,
    updatedCount,
    skippedCount,
    failedRows,
    meta: { createdCategories },
  };
}

