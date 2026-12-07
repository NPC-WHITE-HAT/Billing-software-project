"use client";

import { useState, useMemo } from "react";
import { formatDate } from "@/lib/utils";
import RestockModal from "./restock-modal";
import { updateNegativeStockSetting } from "./actions";
import {
  Boxes,
  AlertTriangle,
  History,
  PlusCircle,
  XCircle,
  ArrowUpRight,
  ArrowDownRight,
  ShieldAlert,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SearchInput } from "@/components/ui/search-input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EmptyState } from "@/components/ui/states";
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

export interface InventoryProduct {
  id: string;
  name: string;
  sku: string;
  category_name?: string;
  selling_price: number;
  stock_quantity: number;
  low_stock_threshold: number;
}

export interface InventoryMovement {
  id: string;
  product_id: string;
  type: string;
  quantity_delta: number;
  previous_stock: number;
  new_stock: number;
  notes: string | null;
  created_at: string;
  product_name?: string;
  product_sku?: string;
}

interface Props {
  products: InventoryProduct[];
  movements: InventoryMovement[];
  allowNegativeStock: boolean;
  userRole: string;
  timezone?: string;
}

const PAGE_SIZE = 20;

export default function InventoryView({
  products,
  movements,
  allowNegativeStock: initialAllowNeg,
  userRole,
  timezone,
}: Props) {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState<"levels" | "movements">("levels");
  const [searchTerm, setSearchTerm] = useState("");
  const [page, setPage] = useState(1);
  const [selectedProduct, setSelectedProduct] =
    useState<InventoryProduct | null>(null);
  const [isRestockOpen, setIsRestockOpen] = useState(false);

  const [allowNegStock, setAllowNegStock] = useState(initialAllowNeg);
  const [togglingPolicy, setTogglingPolicy] = useState(false);

  const totalUnits = useMemo(
    () => products.reduce((sum, p) => sum + Math.max(0, p.stock_quantity), 0),
    [products]
  );

  const lowStockCount = useMemo(
    () =>
      products.filter(
        (p) => p.stock_quantity <= p.low_stock_threshold && p.stock_quantity > 0
      ).length,
    [products]
  );

  const outOfStockCount = useMemo(
    () => products.filter((p) => p.stock_quantity <= 0).length,
    [products]
  );

  const filteredProducts = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return products.filter(
      (p) =>
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q)
    );
  }, [products, searchTerm]);

  const filteredMovements = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return movements.filter(
      (m) =>
        !q ||
        (m.product_name || "").toLowerCase().includes(q) ||
        (m.product_sku || "").toLowerCase().includes(q) ||
        (m.notes || "").toLowerCase().includes(q)
    );
  }, [movements, searchTerm]);

  const paginatedProducts = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return filteredProducts.slice(start, start + PAGE_SIZE);
  }, [filteredProducts, page]);

  const paginatedMovements = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return filteredMovements.slice(start, start + PAGE_SIZE);
  }, [filteredMovements, page]);

  async function handleToggleNegativeStock() {
    setTogglingPolicy(true);
    try {
      const nextVal = !allowNegStock;
      const res = await updateNegativeStockSetting(nextVal);
      if (res.success) {
        setAllowNegStock(nextVal);
        toast({
          title: "Inventory policy updated",
          description: nextVal
            ? "Negative stock billing is now allowed."
            : "Negative stock billing is now prevented.",
          variant: "success",
        });
      } else {
        toast({
          title: "Failed to update policy",
          description: res.error || "Please try again.",
          variant: "error",
        });
      }
    } catch {
      toast({
        title: "Error updating policy",
        variant: "error",
      });
    } finally {
      setTogglingPolicy(false);
    }
  }

  function handleOpenRestock(p: InventoryProduct) {
    setSelectedProduct(p);
    setIsRestockOpen(true);
  }

  return (
    <div className="space-y-6">
      {/* Metric Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium uppercase tracking-wider text-[var(--slate-secondary)]">
                Total In-Stock Units
              </span>
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--brand-subtle)] text-[#2563EB]">
                <Boxes className="h-4 w-4" />
              </div>
            </div>
            <div className="mt-3 font-mono text-2xl font-semibold text-[var(--foreground)] tabular-nums">
              {totalUnits}
            </div>
            <div className="mt-1 text-xs text-[var(--slate-secondary)]">
              Across {products.length} product SKUs
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium uppercase tracking-wider text-[var(--slate-secondary)]">
                Low Stock Alerts
              </span>
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--warning-subtle)] text-[#D97706]">
                <AlertTriangle className="h-4 w-4" />
              </div>
            </div>
            <div className="mt-3 font-mono text-2xl font-semibold text-[#D97706] tabular-nums">
              {lowStockCount}
            </div>
            <div className="mt-1 text-xs text-[var(--slate-secondary)]">
              Below safety threshold
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium uppercase tracking-wider text-[var(--slate-secondary)]">
                Out of Stock
              </span>
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--danger-subtle)] text-[#DC2626]">
                <XCircle className="h-4 w-4" />
              </div>
            </div>
            <div className="mt-3 font-mono text-2xl font-semibold text-[#DC2626] tabular-nums">
              {outOfStockCount}
            </div>
            <div className="mt-1 text-xs text-[var(--slate-secondary)]">
              Immediate restock needed
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium uppercase tracking-wider text-[var(--slate-secondary)]">
                Negative Stock Policy
              </span>
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--surface-muted)] text-[var(--foreground)]">
                <ShieldAlert className="h-4 w-4" />
              </div>
            </div>
            <div className="mt-3 flex items-center justify-between gap-2">
              <Badge variant={allowNegStock ? "warning" : "success"}>
                {allowNegStock ? "Allowed" : "Prevented"}
              </Badge>
              {(userRole === "owner" || userRole === "admin") && (
                <Button
                  variant="ghost"
                  size="sm"
                  loading={togglingPolicy}
                  onClick={handleToggleNegativeStock}
                  className="h-7 px-2 text-xs"
                >
                  {allowNegStock ? "Enforce" : "Allow"}
                </Button>
              )}
            </div>
            <div className="mt-1.5 text-xs text-[var(--slate-secondary)]">
              {allowNegStock
                ? "Cashiers can bill when count is 0"
                : "Invoicing blocked if stock < qty"}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Tabs + Search */}
      <Tabs
        value={activeTab}
        onValueChange={(val) => {
          setActiveTab(val as "levels" | "movements");
          setPage(1);
        }}
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <TabsList>
            <TabsTrigger value="levels">
              <Boxes className="h-3.5 w-3.5" />
              <span>Stock Levels ({filteredProducts.length})</span>
            </TabsTrigger>
            <TabsTrigger value="movements">
              <History className="h-3.5 w-3.5" />
              <span>Audit Trail ({filteredMovements.length})</span>
            </TabsTrigger>
          </TabsList>

          <SearchInput
            id="inventory-search"
            aria-label="Search inventory or movements"
            value={searchTerm}
            onChange={(val) => {
              setSearchTerm(val);
              setPage(1);
            }}
            placeholder={
              activeTab === "levels"
                ? "Search product or SKU..."
                : "Filter movements by product or note..."
            }
            className="w-full sm:max-w-xs"
          />
        </div>

        <TabsContent value="levels">
          {filteredProducts.length === 0 ? (
            <EmptyState
              icon={<Boxes className="h-5 w-5" />}
              title="No matching inventory items"
              description="Try adjusting your search query."
            />
          ) : (
            <TableContainer>
              <Table className="min-w-[700px]">
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead>Product</TableHead>
                    <TableHead>SKU</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead className="text-center">Current Stock</TableHead>
                    <TableHead className="text-center">Min Threshold</TableHead>
                    <TableHead className="text-center">Status</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paginatedProducts.map((p) => {
                    const isOut = p.stock_quantity <= 0;
                    const isLow = p.stock_quantity <= p.low_stock_threshold;

                    return (
                      <TableRow key={p.id}>
                        <TableCell className="font-medium">
                          {p.name}
                        </TableCell>
                        <TableCell className="font-mono text-xs text-[#2563EB]">
                          {p.sku}
                        </TableCell>
                        <TableCell className="text-xs text-[var(--slate-secondary)]">
                          {p.category_name || "General"}
                        </TableCell>
                        <TableCell className="text-center font-mono font-semibold tabular-nums">
                          {p.stock_quantity}
                        </TableCell>
                        <TableCell className="text-center font-mono text-xs text-[var(--slate-secondary)] tabular-nums">
                          {p.low_stock_threshold}
                        </TableCell>
                        <TableCell className="text-center">
                          {isOut ? (
                            <Badge variant="danger">Out of stock</Badge>
                          ) : isLow ? (
                            <Badge variant="warning">Low stock</Badge>
                          ) : (
                            <Badge variant="success">In stock</Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleOpenRestock(p)}
                            leftIcon={<PlusCircle className="h-3.5 w-3.5 text-[#2563EB]" />}
                          >
                            Adjust
                          </Button>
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
        </TabsContent>

        <TabsContent value="movements">
          {filteredMovements.length === 0 ? (
            <EmptyState
              icon={<History className="h-5 w-5" />}
              title="No stock movements recorded"
              description="Movements are automatically logged on every invoice sale, purchase, and manual adjustment."
            />
          ) : (
            <TableContainer>
              <Table className="min-w-[740px]">
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead>Date & Time</TableHead>
                    <TableHead>Product & SKU</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead className="text-center">Change</TableHead>
                    <TableHead className="text-center">
                      Previous &rarr; New
                    </TableHead>
                    <TableHead>Notes / Reference</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paginatedMovements.map((m) => {
                    const isPositive = m.quantity_delta > 0;
                    return (
                      <TableRow key={m.id}>
                        <TableCell className="text-xs text-[var(--slate-secondary)] whitespace-nowrap">
                          {formatDate(m.created_at, timezone)}
                        </TableCell>
                        <TableCell>
                          <div className="font-medium text-[var(--foreground)]">
                            {m.product_name || "Unknown Product"}
                          </div>
                          {m.product_sku && (
                            <div className="font-mono text-[11px] text-[var(--slate-secondary)]">
                              {m.product_sku}
                            </div>
                          )}
                        </TableCell>
                        <TableCell>
                          <Badge variant="neutral" className="capitalize">
                            {m.type}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-center font-mono font-semibold tabular-nums">
                          <span
                            className={`inline-flex items-center gap-0.5 ${
                              isPositive ? "text-[#16A34A]" : "text-[#DC2626]"
                            }`}
                          >
                            {isPositive ? (
                              <ArrowUpRight className="h-3.5 w-3.5" />
                            ) : (
                              <ArrowDownRight className="h-3.5 w-3.5" />
                            )}
                            {isPositive
                              ? `+${m.quantity_delta}`
                              : m.quantity_delta}
                          </span>
                        </TableCell>
                        <TableCell className="text-center font-mono text-xs text-[var(--slate-secondary)] tabular-nums">
                          {m.previous_stock} &rarr;{" "}
                          <strong className="font-semibold text-[var(--foreground)]">
                            {m.new_stock}
                          </strong>
                        </TableCell>
                        <TableCell className="max-w-xs truncate text-xs text-[var(--slate-secondary)]">
                          {m.notes || "-"}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
              <Pagination
                page={page}
                pageSize={PAGE_SIZE}
                totalItems={filteredMovements.length}
                onPageChange={setPage}
              />
            </TableContainer>
          )}
        </TabsContent>
      </Tabs>

      <RestockModal
        isOpen={isRestockOpen}
        onClose={() => setIsRestockOpen(false)}
        product={selectedProduct}
      />
    </div>
  );
}
