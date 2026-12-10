"use client";

import { useState, type FormEvent } from "react";
import { createProduct, updateProduct } from "./actions";
import { createCategory, type CategoryRecord } from "./category-actions";
import { AlertCircle, Layers, Plus } from "lucide-react";
import {
  resolveBusinessCategory,
  type BusinessCategorySlug,
} from "@/lib/categories/registry";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { FormField, Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { useToast } from "@/components/ui/toast";

export type CategoryOption = Pick<CategoryRecord, "id" | "name"> &
  Partial<CategoryRecord>;

export interface ProductItem {
  id: string;
  name: string;
  sku: string;
  category_id: string | null;
  selling_price: number;
  purchase_price: number;
  stock_quantity: number;
  low_stock_threshold: number;
}

interface Props {
  isOpen: boolean;
  onClose: () => void;
  productToEdit?: ProductItem | null;
  categories: CategoryOption[];
  currency?: string;
  categorySlug?: BusinessCategorySlug;
  canManageCategories?: boolean;
  onCategoryAdded?: (newCat: CategoryRecord) => void;
  onOpenCategoryManager?: () => void;
}

function ProductFormInner({
  productToEdit,
  categories,
  currency = "INR",
  categorySlug,
  canManageCategories = true,
  onClose,
  onCategoryAdded,
  onOpenCategoryManager,
}: {
  productToEdit?: ProductItem | null;
  categories: CategoryOption[];
  currency?: string;
  categorySlug?: BusinessCategorySlug;
  canManageCategories?: boolean;
  onClose: () => void;
  onCategoryAdded?: (newCat: CategoryRecord) => void;
  onOpenCategoryManager?: () => void;
}) {
  const isEditing = Boolean(productToEdit);
  const { toast } = useToast();
  const categoryDef = resolveBusinessCategory({ categorySlug });

  const [name, setName] = useState(productToEdit?.name || "");
  const [sku, setSku] = useState(productToEdit?.sku || "");
  const [categoryId, setCategoryId] = useState(
    productToEdit?.category_id || (categories.length > 0 ? categories[0].id : "")
  );
  const [sellingPrice, setSellingPrice] = useState(
    productToEdit ? String(productToEdit.selling_price) : ""
  );
  const [purchasePrice, setPurchasePrice] = useState(
    productToEdit ? String(productToEdit.purchase_price || 0) : ""
  );
  const [stockQuantity, setStockQuantity] = useState(
    productToEdit ? String(productToEdit.stock_quantity) : "10"
  );
  const [lowStockThreshold, setLowStockThreshold] = useState(
    productToEdit
      ? String(productToEdit.low_stock_threshold)
      : String(categoryDef.defaultInventoryCapabilities.defaultLowStockThreshold)
  );

  const [isCreatingCat, setIsCreatingCat] = useState(false);
  const [newCatName, setNewCatName] = useState("");
  const [catLoading, setCatLoading] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleCreateCategorySubmit() {
    if (!newCatName.trim()) return;
    setCatLoading(true);
    try {
      const res = await createCategory(newCatName.trim());
      if (res.error) {
        setError(res.error);
      } else if (res.category) {
        onCategoryAdded?.(res.category);
        setCategoryId(res.category.id);
        setIsCreatingCat(false);
        setNewCatName("");
        toast({
          title: "Category created",
          description: `"${res.category.name}" is ready to use.`,
          variant: "success",
        });
      }
    } catch {
      setError("Failed to create category");
    } finally {
      setCatLoading(false);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const payload = {
        name,
        sku,
        categoryId: categoryId || null,
        sellingPrice: parseFloat(sellingPrice) || 0,
        purchasePrice: parseFloat(purchasePrice) || 0,
        stockQuantity: parseInt(stockQuantity, 10) || 0,
        lowStockThreshold: parseInt(lowStockThreshold, 10) || 5,
      };

      const res =
        isEditing && productToEdit
          ? await updateProduct(productToEdit.id, payload)
          : await createProduct(payload);

      if (res.error) {
        setError(res.error);
        setLoading(false);
        return;
      }

      toast({
        title: isEditing ? "Product updated" : "Product created",
        description: `${name} (${sku}) saved.`,
        variant: "success",
      });
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Error saving product");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col overflow-hidden">
      <DialogHeader
        title={isEditing ? "Edit Product" : "Add New Product"}
        description={`Configured for ${categoryDef.displayName}`}
        onClose={onClose}
      />

      <DialogContent className="space-y-4">
        {error && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-lg border border-[#DC2626]/25 bg-[var(--danger-subtle)] p-3 text-xs text-[#DC2626]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField
            label="Product Name"
            htmlFor="product-name"
            required
            className="sm:col-span-2"
          >
            <Input
              id="product-name"
              name="name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={categoryDef.exampleProductPlaceholder}
            />
          </FormField>

          <FormField label="SKU / Barcode" htmlFor="product-sku" required>
            <Input
              id="product-sku"
              name="sku"
              required
              value={sku}
              onChange={(e) => setSku(e.target.value.toUpperCase())}
              placeholder={categoryDef.exampleSkuPlaceholder}
              className="font-mono"
            />
          </FormField>

          <div className="space-y-1">
            <div className="mb-1.5 flex items-center justify-between">
              <label
                htmlFor={isCreatingCat ? "product-new-category" : "product-category"}
                className="text-xs font-medium text-[var(--foreground)]"
              >
                Category
              </label>
              {canManageCategories && (
                <button
                  type="button"
                  onClick={() => setIsCreatingCat(!isCreatingCat)}
                  className="inline-flex items-center gap-0.5 text-xs font-medium text-[var(--brand-text)] hover:underline cursor-pointer"
                >
                  <Plus className="h-3 w-3" /> New
                </button>
              )}
            </div>

            {isCreatingCat ? (
              <div className="flex items-center gap-1.5">
                <Input
                  id="product-new-category"
                  name="newCategory"
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  placeholder="Category name"
                />
                <Button
                  type="button"
                  size="sm"
                  loading={catLoading}
                  onClick={handleCreateCategorySubmit}
                >
                  Add
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => setIsCreatingCat(false)}
                >
                  Cancel
                </Button>
              </div>
            ) : categories.length === 0 ? (
              <div className="rounded-lg border border-dashed border-[var(--border)] bg-[var(--surface-muted)]/60 px-3 py-2 text-xs text-[var(--slate-secondary)] space-y-1.5">
                <div className="flex items-center gap-1.5 font-medium text-[var(--foreground)]">
                  <Layers className="h-3.5 w-3.5 text-[var(--brand-text)]" />
                  <span>No {categoryDef.displayName} categories yet</span>
                </div>
                {canManageCategories && (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setIsCreatingCat(true)}
                      className="font-medium text-[var(--brand-text)] hover:underline cursor-pointer"
                    >
                      + Create custom
                    </button>
                    {onOpenCategoryManager && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenCategoryManager();
                        }}
                        className="font-medium text-[var(--brand-text)] hover:underline cursor-pointer"
                      >
                        Manage / Restore defaults
                      </button>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <Select
                id="product-category"
                name="categoryId"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
              >
                <option value="">-- No Category --</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            )}
          </div>

          <FormField
            label={`Selling Price (${currency})`}
            htmlFor="product-selling-price"
            required
          >
            <Input
              id="product-selling-price"
              name="sellingPrice"
              type="number"
              step="0.01"
              min="0"
              required
              value={sellingPrice}
              onChange={(e) => setSellingPrice(e.target.value)}
              placeholder="799.00"
              className="font-mono tabular-nums"
            />
          </FormField>

          <FormField
            label={`Purchase Cost (${currency})`}
            htmlFor="product-purchase-price"
          >
            <Input
              id="product-purchase-price"
              name="purchasePrice"
              type="number"
              step="0.01"
              min="0"
              value={purchasePrice}
              onChange={(e) => setPurchasePrice(e.target.value)}
              placeholder="450.00"
              className="font-mono tabular-nums"
            />
          </FormField>

          <FormField
            label="Stock Quantity"
            htmlFor="product-stock-quantity"
            required
          >
            <Input
              id="product-stock-quantity"
              name="stockQuantity"
              type="number"
              step="1"
              min="0"
              required
              value={stockQuantity}
              onChange={(e) => setStockQuantity(e.target.value)}
              placeholder="10"
              className="font-mono tabular-nums"
            />
          </FormField>

          <FormField
            label="Low Stock Alert Threshold"
            htmlFor="product-low-stock-threshold"
            required
          >
            <Input
              id="product-low-stock-threshold"
              name="lowStockThreshold"
              type="number"
              step="1"
              min="1"
              required
              value={lowStockThreshold}
              onChange={(e) => setLowStockThreshold(e.target.value)}
              placeholder="5"
              className="font-mono tabular-nums"
            />
          </FormField>
        </div>
      </DialogContent>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" loading={loading}>
          {isEditing ? "Save Changes" : "Create Product"}
        </Button>
      </DialogFooter>
    </form>
  );
}

export default function ProductDialog({
  isOpen,
  onClose,
  productToEdit,
  categories,
  currency,
  categorySlug,
  canManageCategories = true,
  onCategoryAdded,
  onOpenCategoryManager,
}: Props) {
  return (
    <Dialog open={isOpen} onClose={onClose} maxWidthClass="max-w-lg">
      <ProductFormInner
        key={`${productToEdit?.id || "new-product"}-${categories.length}`}
        productToEdit={productToEdit}
        categories={categories}
        currency={currency}
        categorySlug={categorySlug}
        canManageCategories={canManageCategories}
        onClose={onClose}
        onCategoryAdded={onCategoryAdded}
        onOpenCategoryManager={onOpenCategoryManager}
      />
    </Dialog>
  );
}
