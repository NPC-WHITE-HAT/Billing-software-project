"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { formatCurrency } from "@/lib/utils";
import ProductDialog, { type ProductItem } from "./product-dialog";
import CategoryManagerDialog from "./category-manager-dialog";
import {
  archiveProduct,
  bulkImportProducts,
  type ProductImportMeta,
} from "./actions";
import {
  getBusinessCategories,
  type CategoryRecord,
} from "./category-actions";
import ExcelImportModal from "@/components/import/excel-import-modal";
import { parseProductSpreadsheet } from "@/lib/import/spreadsheet";
import type { BulkProductInput } from "@/lib/import/schemas";
import {
  resolveBusinessCategory,
  type BusinessCategorySlug,
} from "@/lib/categories/registry";
import {
  Plus,
  Edit,
  Trash2,
  Package,
  AlertTriangle,
  CheckCircle2,
  FileSpreadsheet,
  ArrowUpDown,
  Tags,
  BarChart3,
  ReceiptText,
} from "lucide-react";
import { SearchInput } from "@/components/ui/search-input";
import { Select } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/states";
import { ConfirmDialog } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";
import {
  Pagination,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

interface ProductRow extends ProductItem {
  category?: {
    id: string;
    name: string;
  } | null;
}

interface Props {
  initialProducts: ProductRow[];
  categories: CategoryRecord[];
  businessName: string;
  currency?: string;
  categorySlug?: BusinessCategorySlug;
  canManageCategories?: boolean;
  initialSearch?: string;
  initialAction?: string;
  initialCategoryId?: string;
}

type SortKey = "name" | "price_asc" | "price_desc" | "stock_asc";

const PAGE_SIZE = 20;

export default function ProductTable({
  initialProducts,
  categories,
  businessName,
  currency = "INR",
  categorySlug,
  canManageCategories = true,
  initialSearch = "",
  initialAction,
  initialCategoryId,
}: Props) {
  const router = useRouter();
  const { toast } = useToast();
  const categoryDef = resolveBusinessCategory({ categorySlug });

  const [searchTerm, setSearchTerm] = useState(initialSearch);
  const [selectedCategory, setSelectedCategory] = useState(() =>
    initialCategoryId && categories.some((c) => c.id === initialCategoryId)
      ? initialCategoryId
      : "all"
  );
  const [stockFilter, setStockFilter] = useState("all");
  const [sortBy, setSortBy] = useState<SortKey>("name");
  const [page, setPage] = useState(1);

  const [categoriesList, setCategoriesList] =
    useState<CategoryRecord[]>(categories);
  const [isDialogOpen, setIsDialogOpen] = useState(
    () => initialAction === "new"
  );
  const [isCategoryManagerOpen, setIsCategoryManagerOpen] = useState(
    () => initialAction === "categories"
  );
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [productToEdit, setProductToEdit] = useState<ProductItem | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<{
    id: string;
    name: string;
  } | null>(null);
  const [deleting, setDeleting] = useState(false);

  const filteredProducts = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    const list = initialProducts.filter((item) => {
      const searchMatch =
        !query ||
        item.name.toLowerCase().includes(query) ||
        item.sku.toLowerCase().includes(query);

      const catMatch =
        selectedCategory === "all" || item.category_id === selectedCategory;

      let stockMatch = true;
      if (stockFilter === "low") {
        stockMatch = item.stock_quantity <= item.low_stock_threshold;
      } else if (stockFilter === "out") {
        stockMatch = item.stock_quantity <= 0;
      }

      return searchMatch && catMatch && stockMatch;
    });

    const sorted = [...list];
    if (sortBy === "name") {
      sorted.sort((a, b) => a.name.localeCompare(b.name));
    } else if (sortBy === "price_asc") {
      sorted.sort((a, b) => a.selling_price - b.selling_price);
    } else if (sortBy === "price_desc") {
      sorted.sort((a, b) => b.selling_price - a.selling_price);
    } else if (sortBy === "stock_asc") {
      sorted.sort((a, b) => a.stock_quantity - b.stock_quantity);
    }
    return sorted;
  }, [initialProducts, searchTerm, selectedCategory, stockFilter, sortBy]);

  const paginatedProducts = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return filteredProducts.slice(start, start + PAGE_SIZE);
  }, [filteredProducts, page]);

  async function confirmArchive() {
    if (!archiveTarget) return;
    setDeleting(true);
    try {
      const res = await archiveProduct(archiveTarget.id);
      if (res && "error" in res && res.error) {
        toast({
          title: "Could not archive product",
          description: String(res.error),
          variant: "error",
        });
      } else {
        toast({
          title: "Product archived",
          description: `"${archiveTarget.name}" removed from active catalog.`,
          variant: "success",
        });
      }
    } catch {
      toast({
        title: "Archive failed",
        description: "Please try again.",
        variant: "error",
      });
    } finally {
      setDeleting(false);
      setArchiveTarget(null);
    }
  }

  function handleOpenCreate() {
    setProductToEdit(null);
    setIsDialogOpen(true);
  }

  async function handleOpenCategoryManager() {
    setIsCategoryManagerOpen(true);
    try {
      const res = await getBusinessCategories();
      if (res.categories) {
        setCategoriesList(res.categories);
      }
    } catch {
      // Keep current list on transient network issue; user can click Refresh inside dialog
    }
  }

  function handleOpenEdit(prod: ProductRow) {
    setProductToEdit({
      id: prod.id,
      name: prod.name,
      sku: prod.sku,
      category_id: prod.category_id,
      selling_price: prod.selling_price,
      purchase_price: prod.purchase_price,
      stock_quantity: prod.stock_quantity,
      low_stock_threshold: prod.low_stock_threshold,
    });
    setIsDialogOpen(true);
  }

  const starterCategoryName =
    categoryDef.defaultStarterProductCategories[0]?.name || "General";

  return (
    <div className="min-w-0 space-y-4">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2.5">
          <SearchInput
            id="products-search"
            aria-label="Search products by name or SKU"
            value={searchTerm}
            onChange={(val) => {
              setSearchTerm(val);
              setPage(1);
            }}
            placeholder="Search by product name or SKU..."
            className="w-full sm:max-w-xs"
          />

          <div className="w-full sm:w-44">
            <Select
              id="products-category-filter"
              aria-label="Filter by product category"
              value={selectedCategory}
              onChange={(e) => {
                setSelectedCategory(e.target.value);
                setPage(1);
              }}
            >
              <option value="all">All Categories</option>
              {categoriesList.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          </div>

          <div className="w-full sm:w-40">
            <Select
              id="products-stock-filter"
              aria-label="Filter by stock status"
              value={stockFilter}
              onChange={(e) => {
                setStockFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="all">All Stock</option>
              <option value="low">Low Stock</option>
              <option value="out">Out of Stock</option>
            </Select>
          </div>

          <div className="w-full sm:w-44">
            <Select
              id="products-sort"
              aria-label="Sort products"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortKey)}
            >
              <option value="name">Sort: Name (A–Z)</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="stock_asc">Stock: Lowest First</option>
            </Select>
          </div>
        </div>

        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <Button
            variant="outline"
            onClick={handleOpenCategoryManager}
            leftIcon={<Tags className="h-4 w-4 text-[var(--brand-text)]" />}
          >
            Categories ({categoriesList.length})
          </Button>
          <Button
            variant="outline"
            onClick={() => setIsImportOpen(true)}
            leftIcon={<FileSpreadsheet className="h-4 w-4 text-[#16A34A]" />}
          >
            Import Excel
          </Button>
          <Button
            variant="primary"
            onClick={handleOpenCreate}
            leftIcon={<Plus className="h-4 w-4" />}
          >
            Add Product
          </Button>
        </div>
      </div>

      {/* Product Table */}
      {filteredProducts.length === 0 ? (
        <EmptyState
          icon={<Package className="h-5 w-5" />}
          title="No products found"
          description={
            searchTerm || selectedCategory !== "all" || stockFilter !== "all"
              ? "Try adjusting your search or filter criteria."
              : "Add your first product to start building your catalog."
          }
          action={
            !searchTerm && (
              <Button
                variant="primary"
                size="sm"
                onClick={handleOpenCreate}
                leftIcon={<Plus className="h-4 w-4" />}
              >
                Add First Product
              </Button>
            )
          }
        />
      ) : (
        <TableContainer>
          <Table className="min-w-[720px]">
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Product & Category</TableHead>
                <TableHead>SKU / Code</TableHead>
                <TableHead className="text-right">
                  <span className="inline-flex items-center gap-1">
                    Selling Price
                    <ArrowUpDown className="h-3 w-3 opacity-50" />
                  </span>
                </TableHead>
                <TableHead className="text-right">Purchase Cost</TableHead>
                <TableHead className="text-center">Stock Level</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginatedProducts.map((p) => {
                const isLow = p.stock_quantity <= p.low_stock_threshold;
                const isOut = p.stock_quantity <= 0;

                return (
                  <TableRow key={p.id}>
                    <TableCell>
                      <div className="font-medium text-[var(--foreground)]">
                        {p.name}
                      </div>
                      <div className="text-xs text-[var(--slate-secondary)]">
                        {p.category?.name || "Uncategorized"}
                      </div>
                    </TableCell>
                    <TableCell className="font-mono text-xs font-medium text-[var(--brand-text)]">
                      <Link
                        href={`/inventory?q=${encodeURIComponent(p.sku)}`}
                        title="View stock history in Inventory"
                        className="hover:underline"
                      >
                        {p.sku}
                      </Link>
                    </TableCell>
                    <TableCell className="text-right font-mono font-semibold tabular-nums">
                      {formatCurrency(p.selling_price, currency)}
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs text-[var(--slate-secondary)] tabular-nums">
                      {p.purchase_price
                        ? formatCurrency(p.purchase_price, currency)
                        : "-"}
                    </TableCell>
                    <TableCell className="text-center">
                      {isOut ? (
                        <Badge variant="danger">
                          <AlertTriangle className="h-3 w-3" /> Out of stock (0)
                        </Badge>
                      ) : isLow ? (
                        <Badge variant="warning">
                          <AlertTriangle className="h-3 w-3" /> Low (
                          {p.stock_quantity})
                        </Badge>
                      ) : (
                        <Badge variant="success">
                          <CheckCircle2 className="h-3 w-3" /> {p.stock_quantity}{" "}
                          in stock
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Link
                          href={`/billing?productId=${encodeURIComponent(p.id)}`}
                          title="Add to POS Bill"
                          aria-label={`Bill ${p.name}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--slate-secondary)] transition-colors hover:bg-[var(--surface-muted)] hover:text-[var(--brand-text)]"
                        >
                          <ReceiptText className="h-4 w-4" />
                        </Link>
                        <Link
                          href={`/reports?tab=products&productId=${encodeURIComponent(p.id)}`}
                          title="View Product Sales Report"
                          aria-label={`Report for ${p.name}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--slate-secondary)] transition-colors hover:bg-[var(--surface-muted)] hover:text-[var(--brand-text)]"
                        >
                          <BarChart3 className="h-4 w-4" />
                        </Link>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleOpenEdit(p)}
                          title="Edit Product"
                          aria-label={`Edit ${p.name}`}
                        >
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() =>
                            setArchiveTarget({ id: p.id, name: p.name })
                          }
                          title="Archive Product"
                          aria-label={`Archive ${p.name}`}
                          className="hover:bg-[var(--danger-subtle)] hover:text-[#DC2626]"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>

          <Pagination
            page={page}
            pageSize={PAGE_SIZE}
            totalItems={filteredProducts.length}
            onPageChange={setPage}
          />
        </TableContainer>
      )}

      {/* Create / Edit Dialog */}
      <ProductDialog
        isOpen={isDialogOpen}
        onClose={() => setIsDialogOpen(false)}
        productToEdit={productToEdit}
        categories={categoriesList}
        currency={currency}
        categorySlug={categorySlug}
        canManageCategories={canManageCategories}
        onOpenCategoryManager={handleOpenCategoryManager}
        onCategoryAdded={(newCat) => {
          setCategoriesList((prev) => [...prev, newCat]);
          router.refresh();
        }}
      />

      {/* Category Management Dialog */}
      <CategoryManagerDialog
        isOpen={isCategoryManagerOpen}
        onClose={() => setIsCategoryManagerOpen(false)}
        businessName={businessName}
        categorySlug={categorySlug}
        categories={categoriesList}
        canManageCategories={canManageCategories}
        onCategoriesUpdated={(nextCategories) => {
          setCategoriesList(nextCategories);
          if (
            selectedCategory !== "all" &&
            !nextCategories.some((c) => c.id === selectedCategory)
          ) {
            setSelectedCategory("all");
          }
          router.refresh();
        }}
      />

      {/* Archive Confirmation Dialog */}
      <ConfirmDialog
        open={Boolean(archiveTarget)}
        onClose={() => setArchiveTarget(null)}
        onConfirm={confirmArchive}
        title="Archive product"
        description={
          archiveTarget
            ? `Are you sure you want to remove "${archiveTarget.name}" from active products?`
            : ""
        }
        confirmLabel="Archive"
        loading={deleting}
      />

      {/* Bulk Excel Import */}
      <ExcelImportModal<BulkProductInput, ProductImportMeta>
        isOpen={isImportOpen}
        onClose={() => setIsImportOpen(false)}
        businessName={businessName}
        title="Bulk Import Products (Excel / CSV)"
        subtitle="Upload your existing product catalog with SKUs, prices, and opening stock"
        entityPluralLabel="products"
        duplicateKeyLabel="SKUs"
        templateFileName="qelanto-products-template.xlsx"
        templateSheetName="Products"
        templateHeaders={[
          "Product Name",
          "SKU",
          "Category",
          "Selling Price",
          "Purchase Cost",
          "Stock Quantity",
          "Low Stock Alert",
        ]}
        sampleRows={[
          [
            categoryDef.exampleProductPlaceholder,
            categoryDef.exampleSkuPlaceholder,
            starterCategoryName,
            1299,
            750,
            25,
            5,
          ],
        ]}
        previewColumns={[
          {
            key: "name",
            label: "Product Name",
            render: (r) => <span className="font-medium">{r.name}</span>,
          },
          {
            key: "sku",
            label: "SKU",
            render: (r) => (
              <span className="font-mono text-[var(--brand-text)]">{r.sku}</span>
            ),
          },
          {
            key: "category",
            label: "Category",
            render: (r) => r.categoryName || "Uncategorized",
          },
          {
            key: "price",
            label: "Selling Price",
            align: "right",
            render: (r) => (
              <span className="font-mono tabular-nums">
                {formatCurrency(r.sellingPrice, currency)}
              </span>
            ),
          },
          {
            key: "stock",
            label: "Stock",
            align: "center",
            render: (r) => (
              <span className="font-mono tabular-nums">{r.stockQuantity}</span>
            ),
          },
        ]}
        parseFile={parseProductSpreadsheet}
        onConfirmImport={bulkImportProducts}
        onImportSuccess={(result) => {
          const created = result.meta?.createdCategories || [];
          if (created.length > 0) {
            setCategoriesList((prev) => {
              const existingIds = new Set(prev.map((c) => c.id));
              return [
                ...prev,
                ...created
                  .filter((c) => !existingIds.has(c.id))
                  .map((c) => ({
                    id: c.id,
                    name: c.name,
                    description: null,
                    is_default: false,
                    sort_order: 100,
                    product_count: 0,
                  })),
              ];
            });
            router.refresh();
          }
        }}
      />
    </div>
  );
}
