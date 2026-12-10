"use client";

import { useState, type FormEvent } from "react";
import { adjustStock } from "./actions";
import { AlertCircle, Plus, Minus, ArrowRight } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { FormField, Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";

interface ProductQuickItem {
  id: string;
  name: string;
  sku: string;
  stock_quantity: number;
}

interface Props {
  isOpen: boolean;
  onClose: () => void;
  product: ProductQuickItem | null;
}

export default function RestockModal({ isOpen, onClose, product }: Props) {
  const { toast } = useToast();
  const [mode, setMode] = useState<"restock" | "adjustment">("restock");
  const [quantity, setQuantity] = useState("10");
  const [adjustmentDirection, setAdjustmentDirection] = useState<
    "add" | "subtract"
  >("add");
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!product) return;

    setError("");
    const qty = parseInt(quantity, 10);
    if (isNaN(qty) || qty <= 0) {
      setError("Please enter a valid quantity.");
      return;
    }

    const delta =
      mode === "restock" || adjustmentDirection === "add" ? qty : -qty;

    setLoading(true);
    try {
      const res = await adjustStock({
        productId: product.id,
        quantityDelta: delta,
        type: mode === "restock" ? "restock" : "adjustment",
        notes: notes || undefined,
      });

      if (res.error) {
        setError(res.error);
        setLoading(false);
        return;
      }

      toast({
        title: "Stock updated",
        description: `${product.name} adjusted by ${delta > 0 ? `+${delta}` : delta}.`,
        variant: "success",
      });
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Stock update failed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Dialog open={isOpen && Boolean(product)} onClose={onClose} maxWidthClass="max-w-md">
      {product && (
        <form onSubmit={handleSubmit} className="flex flex-col overflow-hidden">
          <DialogHeader
            title="Adjust Inventory"
            description={`${product.name} (${product.sku})`}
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

            <div className="flex items-center justify-between rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] px-3.5 py-2.5 text-xs">
              <span className="text-[var(--slate-secondary)]">
                Current In-Stock Quantity
              </span>
              <span className="font-mono text-base font-semibold text-[var(--foreground)] tabular-nums">
                {product.stock_quantity}
              </span>
            </div>

            <div>
              <span className="mb-1.5 block text-xs font-medium text-[var(--foreground)]">
                Adjustment Type
              </span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setMode("restock")}
                  className={cn(
                    "rounded-lg border py-2 text-xs font-medium transition-colors cursor-pointer",
                    mode === "restock"
                      ? "border-[#16A34A] bg-[var(--success-subtle)] text-[#16A34A]"
                      : "border-[var(--border)] bg-[var(--surface)] text-[var(--slate-secondary)] hover:text-[var(--foreground)]"
                  )}
                >
                  + Restock / New Batch
                </button>
                <button
                  type="button"
                  onClick={() => setMode("adjustment")}
                  className={cn(
                    "rounded-lg border py-2 text-xs font-medium transition-colors cursor-pointer",
                    mode === "adjustment"
                      ? "border-[#7C3AED] bg-[var(--brand-subtle)] text-[var(--brand-text)]"
                      : "border-[var(--border)] bg-[var(--surface)] text-[var(--slate-secondary)] hover:text-[var(--foreground)]"
                  )}
                >
                  Manual Audit / Damage
                </button>
              </div>
            </div>

            {mode === "adjustment" && (
              <div>
                <span className="mb-1.5 block text-xs font-medium text-[var(--foreground)]">
                  Direction
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setAdjustmentDirection("add")}
                    className={cn(
                      "flex items-center justify-center gap-1.5 rounded-lg border py-2 text-xs font-medium transition-colors cursor-pointer",
                      adjustmentDirection === "add"
                        ? "border-[#7C3AED] bg-[var(--brand-subtle)] text-[var(--foreground)]"
                        : "border-[var(--border)] text-[var(--slate-secondary)]"
                    )}
                  >
                    <Plus className="h-3.5 w-3.5 text-[#16A34A]" /> Add to Stock
                  </button>
                  <button
                    type="button"
                    onClick={() => setAdjustmentDirection("subtract")}
                    className={cn(
                      "flex items-center justify-center gap-1.5 rounded-lg border py-2 text-xs font-medium transition-colors cursor-pointer",
                      adjustmentDirection === "subtract"
                        ? "border-[#DC2626] bg-[var(--danger-subtle)] text-[var(--foreground)]"
                        : "border-[var(--border)] text-[var(--slate-secondary)]"
                    )}
                  >
                    <Minus className="h-3.5 w-3.5 text-[#DC2626]" /> Deduct
                  </button>
                </div>
              </div>
            )}

            <FormField label="Quantity" htmlFor="restock-qty" required>
              <Input
                id="restock-qty"
                type="number"
                min="1"
                required
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                placeholder="e.g. 10"
                className="font-mono tabular-nums"
              />
            </FormField>

            <FormField label="Audit Notes (Optional)" htmlFor="restock-notes">
              <Input
                id="restock-notes"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. Received from supplier / Physical count adjustment"
              />
            </FormField>
          </DialogContent>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button
              type="submit"
              loading={loading}
              rightIcon={<ArrowRight className="h-3.5 w-3.5" />}
            >
              Apply Stock Update
            </Button>
          </DialogFooter>
        </form>
      )}
    </Dialog>
  );
}
