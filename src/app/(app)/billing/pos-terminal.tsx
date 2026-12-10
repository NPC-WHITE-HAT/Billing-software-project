"use client";

import { useState, useMemo, useEffect, useRef } from "react";
import { cn, formatCurrency } from "@/lib/utils";
import { processInvoiceCreation } from "./actions";
import InvoiceSuccessModal from "./invoice-success-modal";
import CustomerDialog, { CustomerItem } from "../customers/customer-dialog";
import {
  Search,
  ShoppingCart,
  Trash2,
  Plus,
  Minus,
  CreditCard,
  Banknote,
  QrCode,
  AlertCircle,
  UserPlus,
  User,
  Percent,
  Check,
  Package,
  MessageSquare,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { useToast } from "@/components/ui/toast";

export interface PosProduct {
  id: string;
  name: string;
  sku: string;
  category_id: string | null;
  category_name?: string;
  selling_price: number;
  stock_quantity: number;
}

export interface CartItem {
  productId: string;
  name: string;
  sku: string;
  quantity: number;
  unitPrice: number;
  stockAvailable: number;
}

interface Props {
  initialProducts: PosProduct[];
  initialCustomers: CustomerItem[];
  taxRate: number;
  taxLabel: string;
  currency?: string;
  allowNegativeStock: boolean;
  whatsappConfigured?: boolean;
  initialCustomerId?: string;
  initialProductId?: string;
}

export default function PosTerminal({
  initialProducts,
  initialCustomers,
  taxRate,
  taxLabel,
  currency = "INR",
  allowNegativeStock,
  whatsappConfigured = false,
  initialCustomerId,
  initialProductId,
}: Props) {
  const { toast } = useToast();
  const [products] = useState<PosProduct[]>(initialProducts);
  const [customers, setCustomers] = useState<CustomerItem[]>(initialCustomers);

  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");

  const [cart, setCart] = useState<CartItem[]>(() => {
    if (!initialProductId) return [];
    const target = initialProducts.find((p) => p.id === initialProductId);
    if (!target) return [];
    if (!allowNegativeStock && target.stock_quantity <= 0) return [];
    return [
      {
        productId: target.id,
        name: target.name,
        sku: target.sku,
        quantity: 1,
        unitPrice: target.selling_price,
        stockAvailable: target.stock_quantity,
      },
    ];
  });
  const [discountAmount, setDiscountAmount] = useState<string>("0");
  const [notes, setNotes] = useState("");

  const [selectedCustomerId, setSelectedCustomerId] = useState<string>(() => {
    if (!initialCustomerId) return "";
    return initialCustomers.some((c) => c.id === initialCustomerId)
      ? initialCustomerId
      : "";
  });
  const [walkinName, setWalkinName] = useState("Walk-in Customer");
  const [walkinPhone, setWalkinPhone] = useState("");
  const [isNewCustomerOpen, setIsNewCustomerOpen] = useState(false);

  const [paymentMethod, setPaymentMethod] = useState<"cash" | "upi" | "card">(
    "cash"
  );
  const [paymentReference, setPaymentReference] = useState("");

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submissionError, setSubmissionError] = useState("");
  const [completedInvoice, setCompletedInvoice] = useState<{
    invoiceId: string;
    invoiceNumber: string;
    grandTotal: number;
    customerName: string;
    customerPhone: string;
    hasWhatsappConsent: boolean;
    hasCustomerRecord: boolean;
    items: Array<{ name: string; quantity: number; lineTotal: number }>;
  } | null>(null);

  const searchInputRef = useRef<HTMLInputElement>(null);

  const categories = useMemo(() => {
    const map = new Map<string, string>();
    products.forEach((p) => {
      if (p.category_id && p.category_name) {
        map.set(p.category_id, p.category_name);
      }
    });
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return products.filter((p) => {
      const matchSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q);
      const matchCat =
        selectedCategory === "all" || p.category_id === selectedCategory;
      return matchSearch && matchCat;
    });
  }, [products, searchTerm, selectedCategory]);

  const selectedCustomer = useMemo(
    () => customers.find((c) => c.id === selectedCustomerId) || null,
    [customers, selectedCustomerId]
  );

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "F2") {
        e.preventDefault();
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  function addToCart(product: PosProduct) {
    if (!allowNegativeStock && product.stock_quantity <= 0) {
      toast({
        title: "Out of stock",
        description: `${product.name} has 0 stock remaining.`,
        variant: "error",
      });
      return;
    }

    setCart((prev) => {
      const existing = prev.find((item) => item.productId === product.id);
      if (existing) {
        if (!allowNegativeStock && existing.quantity >= product.stock_quantity) {
          toast({
            title: "Stock limit reached",
            description: `Maximum available stock is ${product.stock_quantity}.`,
            variant: "error",
          });
          return prev;
        }
        return prev.map((item) =>
          item.productId === product.id
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }
      return [
        ...prev,
        {
          productId: product.id,
          name: product.name,
          sku: product.sku,
          quantity: 1,
          unitPrice: product.selling_price,
          stockAvailable: product.stock_quantity,
        },
      ];
    });
  }

  function handleSearchKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter" && searchTerm.trim()) {
      const exactSku = products.find(
        (p) => p.sku.toLowerCase() === searchTerm.trim().toLowerCase()
      );
      const target =
        exactSku || (filteredProducts.length === 1 ? filteredProducts[0] : null);
      if (target) {
        e.preventDefault();
        addToCart(target);
        setSearchTerm("");
      }
    }
  }

  function updateQuantity(productId: string, newQty: number) {
    if (newQty <= 0) {
      removeFromCart(productId);
      return;
    }
    setCart((prev) =>
      prev.map((item) => {
        if (item.productId === productId) {
          if (!allowNegativeStock && newQty > item.stockAvailable) {
            toast({
              title: "Stock limit reached",
              description: `Maximum available stock is ${item.stockAvailable}.`,
              variant: "error",
            });
            return { ...item, quantity: item.stockAvailable };
          }
          return { ...item, quantity: newQty };
        }
        return item;
      })
    );
  }

  function removeFromCart(productId: string) {
    setCart((prev) => prev.filter((item) => item.productId !== productId));
  }

  function clearCart() {
    setCart([]);
    setDiscountAmount("0");
    setNotes("");
    setPaymentReference("");
    setSubmissionError("");
  }

  // Preserved POS calculations
  const subtotal = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0),
    [cart]
  );
  const discount = Math.max(
    0,
    Math.min(subtotal, parseFloat(discountAmount) || 0)
  );
  const taxableAmount = Math.max(0, subtotal - discount);
  const taxAmount = Math.round(taxableAmount * (taxRate / 100) * 100) / 100;
  const grandTotal = Math.round((taxableAmount + taxAmount) * 100) / 100;

  async function handleCheckout() {
    if (cart.length === 0) {
      setSubmissionError("Cart is empty. Add products before checkout.");
      return;
    }

    const custName = selectedCustomer
      ? selectedCustomer.name
      : walkinName.trim() || "Walk-in Customer";
    const rawPhone = selectedCustomer
      ? selectedCustomer.phone
      : walkinPhone.trim();
    const cleanPhone = rawPhone.replace(/\D/g, "");

    if (cleanPhone.length !== 10) {
      setSubmissionError(
        "Valid 10-digit customer mobile number is mandatory to create invoice."
      );
      return;
    }

    setSubmissionError("");
    setIsSubmitting(true);

    const hasConsent = selectedCustomer
      ? selectedCustomer.whatsapp_consent
      : false;

    try {
      const res = await processInvoiceCreation({
        customerId: selectedCustomer?.id || null,
        customerName: custName,
        customerPhone: cleanPhone,
        items: cart.map((i) => ({
          productId: i.productId,
          name: i.name,
          sku: i.sku,
          quantity: i.quantity,
          unitPrice: i.unitPrice,
        })),
        paymentMethod,
        paymentReference: paymentReference.trim() || null,
        discountAmount: discount,
        notes: notes.trim() || null,
      });

      if (res.error) {
        setSubmissionError(res.error);
        setIsSubmitting(false);
        return;
      }

      setCompletedInvoice({
        invoiceId: res.invoiceId!,
        invoiceNumber: res.invoiceNumber!,
        grandTotal: res.grandTotal!,
        customerName: custName,
        customerPhone: cleanPhone,
        hasWhatsappConsent: hasConsent,
        hasCustomerRecord: Boolean(selectedCustomer),
        items: cart.map((i) => ({
          name: i.name,
          quantity: i.quantity,
          lineTotal: i.quantity * i.unitPrice,
        })),
      });

      clearCart();
    } catch (err: unknown) {
      setSubmissionError(
        err instanceof Error ? err.message : "Failed to process transaction."
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-12 lg:items-start">
      {/* Mobile Sticky Cart Summary */}
      <a
        href="#pos-current-sale"
        className="sticky top-14 z-10 flex min-h-12 items-center justify-between gap-3 rounded-xl bg-[#7C3AED] px-4 py-2.5 text-white shadow-sm lg:hidden"
        aria-label={`View cart with ${cart.length} items, total ${formatCurrency(grandTotal, currency)}`}
      >
        <span className="flex min-w-0 items-center gap-2 text-sm font-semibold">
          <ShoppingCart className="h-4 w-4 shrink-0" />
          <span className="truncate">Cart &middot; {cart.length} items</span>
        </span>
        <span className="shrink-0 font-mono text-sm font-bold tabular-nums">
          {formatCurrency(grandTotal, currency)}{" "}
          <span className="ml-1 font-sans font-medium opacity-90">View</span>
        </span>
      </a>

      {/* LEFT COLUMN: Product Catalog (7 cols) */}
      <section
        aria-label="Product catalog"
        className="flex h-[min(62dvh,560px)] min-h-[380px] min-w-0 flex-col overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)] shadow-2xs lg:col-span-7 lg:h-[calc(100dvh-11.5rem)] lg:max-h-[760px] lg:min-h-[400px]"
      >
        <div className="min-w-0 space-y-3 border-b border-[var(--border)] p-4">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--slate-secondary)]"
              aria-hidden="true"
            />
            <input
              id="pos-product-search"
              name="productSearch"
              ref={searchInputRef}
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              onKeyDown={handleSearchKeyDown}
              placeholder="Search products by name, SKU, or scan barcode... (F2)"
              aria-label="Search products by name, SKU, or barcode"
              className="h-10 w-full rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] pl-9 pr-12 text-sm text-[var(--foreground)] placeholder:text-[var(--slate-secondary)] focus:border-[#7C3AED] focus:bg-[var(--surface)] focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/20"
            />
            <kbd className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 rounded border border-[var(--border)] bg-[var(--surface)] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[var(--slate-secondary)]">
              F2
            </kbd>
          </div>

          <div className="flex w-full max-w-full items-center gap-1.5 overflow-x-auto pb-0.5 text-xs">
            <button
              type="button"
              onClick={() => setSelectedCategory("all")}
              className={cn(
                "shrink-0 rounded-lg border px-3 py-1.5 font-medium transition-colors cursor-pointer",
                selectedCategory === "all"
                  ? "border-[#7C3AED] bg-[#7C3AED] text-white"
                  : "border-[var(--border)] bg-[var(--surface)] text-[var(--slate-secondary)] hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)]"
              )}
            >
              All ({products.length})
            </button>
            {categories.map((c) => (
              <button
                type="button"
                key={c.id}
                onClick={() => setSelectedCategory(c.id)}
                className={cn(
                  "shrink-0 rounded-lg border px-3 py-1.5 font-medium transition-colors cursor-pointer",
                  selectedCategory === c.id
                    ? "border-[#7C3AED] bg-[#7C3AED] text-white"
                    : "border-[var(--border)] bg-[var(--surface)] text-[var(--slate-secondary)] hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)]"
                )}
              >
                {c.name}
              </button>
            ))}
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-3 sm:p-4">
          {filteredProducts.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center p-8 text-center">
              <Package className="mb-2 h-9 w-9 text-[var(--slate-secondary)] opacity-40" />
              <p className="text-sm font-medium text-[var(--foreground)]">
                No matching products
              </p>
              <p className="mt-1 text-xs text-[var(--slate-secondary)]">
                Try another search term or category filter.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3">
              {filteredProducts.map((p) => {
                const inCart = cart.find((i) => i.productId === p.id);
                const isOutOfStock = p.stock_quantity <= 0;
                const isLowStock =
                  p.stock_quantity > 0 && p.stock_quantity <= 5;

                return (
                  <button
                    key={p.id}
                    type="button"
                    disabled={!allowNegativeStock && isOutOfStock}
                    onClick={() => addToCart(p)}
                    className={cn(
                      "group relative flex min-h-28 flex-col justify-between rounded-xl border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED]",
                      inCart
                        ? "border-[#7C3AED] bg-[var(--brand-subtle)]"
                        : "border-[var(--border)] bg-[var(--surface)] hover:border-[#7C3AED]/40 hover:bg-[var(--surface-hover)]",
                      !allowNegativeStock && isOutOfStock
                        ? "cursor-not-allowed opacity-55"
                        : "cursor-pointer"
                    )}
                  >
                    {inCart && (
                      <span
                        className="absolute right-2 top-2 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#7C3AED] px-1.5 font-mono text-[11px] font-bold text-white"
                        aria-label={`${inCart.quantity} in cart`}
                      >
                        {inCart.quantity}
                      </span>
                    )}

                    <div className="pr-5">
                      <div className="line-clamp-2 text-sm font-semibold leading-snug text-[var(--foreground)]">
                        {p.name}
                      </div>
                      <div className="mt-1 font-mono text-[11px] text-[var(--slate-secondary)]">
                        {p.sku}
                      </div>
                    </div>

                    <div className="mt-3 flex items-end justify-between gap-2 border-t border-[var(--border)] pt-2">
                      <span className="font-mono text-sm font-semibold text-[var(--foreground)] tabular-nums">
                        {formatCurrency(p.selling_price, currency)}
                      </span>
                      <span
                        className={cn(
                          "rounded px-1.5 py-0.5 text-[10px] font-semibold tabular-nums",
                          isOutOfStock
                            ? "bg-[var(--danger-subtle)] text-[#DC2626]"
                            : isLowStock
                            ? "bg-[var(--warning-subtle)] text-[#D97706]"
                            : "bg-[var(--surface-muted)] text-[var(--slate-secondary)]"
                        )}
                      >
                        {isOutOfStock
                          ? "Out"
                          : isLowStock
                          ? `${p.stock_quantity} left`
                          : `${p.stock_quantity}`}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* RIGHT COLUMN: Cart & Checkout (5 cols) */}
      <section
        id="pos-current-sale"
        aria-label="Current sale"
        className="scroll-mt-4 flex min-h-[460px] min-w-0 flex-col overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)] shadow-2xs lg:sticky lg:top-[4.5rem] lg:col-span-5 lg:h-[calc(100dvh-11.5rem)] lg:max-h-[760px] lg:min-h-[400px]"
      >
        {/* Customer Selector */}
        <div className="shrink-0 border-b border-[var(--border)] bg-[var(--surface-muted)]/60 p-3">
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--slate-secondary)]">
              <User className="h-3.5 w-3.5 text-[var(--brand-text)]" /> Customer
            </span>
            <button
              type="button"
              onClick={() => setIsNewCustomerOpen(true)}
              className="inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-[var(--brand-text)] transition-colors hover:bg-[var(--brand-subtle)] cursor-pointer"
            >
              <UserPlus className="h-3.5 w-3.5" /> New Customer
            </button>
          </div>

          <div className="space-y-2">
            <Select
              id="pos-customer-select"
              name="customerId"
              value={selectedCustomerId}
              onChange={(e) => setSelectedCustomerId(e.target.value)}
              aria-label="Select customer"
            >
              <option value="">Walk-in Customer</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.phone})
                </option>
              ))}
            </Select>

            {!selectedCustomer ? (
              <div className="space-y-1.5">
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
                  <Input
                    id="pos-walkin-name"
                    name="walkinName"
                    value={walkinName}
                    onChange={(e) => setWalkinName(e.target.value)}
                    placeholder="Customer Name"
                    aria-label="Walk-in customer name"
                  />
                  <div className="relative">
                    <Input
                      id="pos-walkin-phone"
                      name="walkinPhone"
                      type="tel"
                      value={walkinPhone}
                      maxLength={10}
                      onChange={(e) => {
                        const digits = e.target.value
                          .replace(/\D/g, "")
                          .slice(0, 10);
                        setWalkinPhone(digits);
                      }}
                      placeholder="Mobile (10 digits) *"
                      aria-label="Customer mobile number mandatory"
                      className={cn(
                        walkinPhone.length === 10 && "border-[#16A34A]"
                      )}
                    />
                    {walkinPhone.length === 10 && (
                      <Check className="pointer-events-none absolute right-2.5 top-2.5 h-4 w-4 text-[#16A34A]" />
                    )}
                  </div>
                </div>

                {walkinPhone.length > 0 && (
                  <div className="flex items-center gap-1.5 text-[11px]">
                    {walkinPhone.length === 10 ? (
                      <span className="flex items-center gap-1 font-medium text-[#16A34A]">
                        <MessageSquare className="h-3.5 w-3.5" />
                        <span>
                          Ready for instant digital receipt (+91 {walkinPhone})
                        </span>
                      </span>
                    ) : (
                      <span className="flex items-center gap-1 font-medium text-[#D97706]">
                        <AlertCircle className="h-3.5 w-3.5" />
                        <span>
                          Enter 10-digit mobile ({10 - walkinPhone.length} more
                          needed)
                        </span>
                      </span>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className="flex items-center justify-between gap-2 rounded-lg border border-[#16A34A]/25 bg-[var(--success-subtle)] px-3 py-2 text-xs">
                <div className="min-w-0">
                  <div className="truncate font-semibold text-[var(--foreground)]">
                    {selectedCustomer.name}
                  </div>
                  <div className="font-mono text-[11px] text-[#16A34A]">
                    {selectedCustomer.phone}
                  </div>
                </div>
                <span className="shrink-0 rounded bg-[#16A34A]/15 px-2 py-0.5 text-[10px] font-semibold text-[#16A34A]">
                  Verified
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Cart Items */}
        <div className="min-h-0 flex-1 overflow-y-auto p-3">
          {cart.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center py-10 text-center">
              <ShoppingCart className="mb-2 h-9 w-9 text-[var(--slate-secondary)] opacity-40" />
              <p className="text-sm font-medium text-[var(--foreground)]">
                Cart is empty
              </p>
              <p className="mt-1 max-w-[220px] text-xs text-[var(--slate-secondary)]">
                Select products on the left or scan a barcode to start billing.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {cart.map((item) => (
                <div
                  key={item.productId}
                  className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3"
                >
                  <div className="mb-2.5 flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="line-clamp-2 text-sm font-medium text-[var(--foreground)]">
                        {item.name}
                      </div>
                      <div className="font-mono text-[11px] text-[var(--slate-secondary)]">
                        {item.sku}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeFromCart(item.productId)}
                      aria-label={`Remove ${item.name} from cart`}
                      className="rounded-md p-1.5 text-[var(--slate-secondary)] transition-colors hover:bg-[var(--danger-subtle)] hover:text-[#DC2626] cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          updateQuantity(item.productId, item.quantity - 1)
                        }
                        aria-label={`Decrease ${item.name} quantity`}
                        className="flex h-7 w-7 items-center justify-center rounded-md border border-[var(--border)] bg-[var(--surface)] text-[var(--foreground)] hover:bg-[var(--surface-muted)] cursor-pointer"
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <input
                        id={`pos-item-qty-${item.productId}`}
                        type="number"
                        min="1"
                        value={item.quantity}
                        onChange={(e) =>
                          updateQuantity(
                            item.productId,
                            parseInt(e.target.value, 10) || 1
                          )
                        }
                        aria-label={`${item.name} quantity`}
                        className="h-7 w-12 rounded-md border border-[var(--border)] bg-[var(--surface-muted)] text-center font-mono text-xs font-semibold text-[var(--foreground)] tabular-nums focus:border-[#7C3AED] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          updateQuantity(item.productId, item.quantity + 1)
                        }
                        aria-label={`Increase ${item.name} quantity`}
                        className="flex h-7 w-7 items-center justify-center rounded-md border border-[var(--border)] bg-[var(--surface)] text-[var(--foreground)] hover:bg-[var(--surface-muted)] cursor-pointer"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>

                    <div className="text-right">
                      <div className="text-[11px] text-[var(--slate-secondary)] tabular-nums">
                        {formatCurrency(item.unitPrice, currency)} ea
                      </div>
                      <div className="font-mono text-sm font-semibold text-[var(--foreground)] tabular-nums">
                        {formatCurrency(item.quantity * item.unitPrice, currency)}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Totals & Checkout */}
        <div className="shrink-0 space-y-3 border-t border-[var(--border)] bg-[var(--surface-muted)]/50 p-3">
          {submissionError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-[#DC2626]/25 bg-[var(--danger-subtle)] p-2.5 text-xs text-[#DC2626]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{submissionError}</span>
            </div>
          )}

          <div className="space-y-1.5 text-xs">
            <div className="flex items-center justify-between text-[var(--slate-secondary)]">
              <span>
                Subtotal ({cart.reduce((s, i) => s + i.quantity, 0)} items)
              </span>
              <span className="font-mono font-semibold text-[var(--foreground)] tabular-nums">
                {formatCurrency(subtotal, currency)}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2 text-[var(--slate-secondary)]">
              <span className="flex items-center gap-1">
                <Percent className="h-3.5 w-3.5" /> Discount ({currency})
              </span>
              <input
                id="pos-discount-amount"
                type="number"
                min="0"
                step="1"
                value={discountAmount}
                onChange={(e) => setDiscountAmount(e.target.value)}
                aria-label="Discount amount"
                className="h-7 w-24 rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 text-right font-mono text-xs text-[var(--foreground)] tabular-nums focus:border-[#7C3AED] focus:outline-none"
              />
            </div>

            {taxRate > 0 && (
              <div className="flex items-center justify-between text-[var(--slate-secondary)]">
                <span>
                  {taxLabel} ({taxRate}%)
                </span>
                <span className="font-mono text-[var(--foreground)] tabular-nums">
                  {formatCurrency(taxAmount, currency)}
                </span>
              </div>
            )}

            <div className="flex items-baseline justify-between border-t border-[var(--border)] pt-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-[var(--foreground)]">
                Grand Total
              </span>
              <span className="font-mono text-xl font-bold text-[var(--foreground)] tabular-nums">
                {formatCurrency(grandTotal, currency)}
              </span>
            </div>
          </div>

          {/* Payment Method */}
          <div className="space-y-1.5">
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: "cash", label: "Cash", icon: Banknote },
                  { id: "upi", label: "UPI / QR", icon: QrCode },
                  { id: "card", label: "Card", icon: CreditCard },
                ] as const
              ).map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setPaymentMethod(id)}
                  aria-pressed={paymentMethod === id}
                  className={cn(
                    "flex items-center justify-center gap-1.5 rounded-lg border px-2 py-2 text-xs font-medium transition-colors cursor-pointer",
                    paymentMethod === id
                      ? "border-[#7C3AED] bg-[var(--brand-subtle)] text-[var(--brand-text)]"
                      : "border-[var(--border)] bg-[var(--surface)] text-[var(--slate-secondary)] hover:text-[var(--foreground)]"
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{label}</span>
                </button>
              ))}
            </div>

            {paymentMethod !== "cash" && (
              <Input
                id="pos-payment-reference"
                value={paymentReference}
                onChange={(e) => setPaymentReference(e.target.value)}
                placeholder={
                  paymentMethod === "upi"
                    ? "UPI UTR / Ref Number"
                    : "Card Auth Code / Ref Number"
                }
              />
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              onClick={clearCart}
              disabled={cart.length === 0 || isSubmitting}
            >
              Reset
            </Button>
            <Button
              variant="primary"
              size="lg"
              className="min-w-0 flex-1 font-semibold tabular-nums"
              disabled={cart.length === 0}
              loading={isSubmitting}
              onClick={handleCheckout}
            >
              Complete Sale &middot; {formatCurrency(grandTotal, currency)}
            </Button>
          </div>
        </div>
      </section>

      {completedInvoice && (
        <InvoiceSuccessModal
          isOpen={Boolean(completedInvoice)}
          onClose={() => setCompletedInvoice(null)}
          invoiceId={completedInvoice.invoiceId}
          invoiceNumber={completedInvoice.invoiceNumber}
          grandTotal={completedInvoice.grandTotal}
          currency={currency}
          customerName={completedInvoice.customerName}
          customerPhone={completedInvoice.customerPhone}
          hasWhatsappConsent={completedInvoice.hasWhatsappConsent}
          hasCustomerRecord={completedInvoice.hasCustomerRecord}
          whatsappConfigured={whatsappConfigured}
          items={completedInvoice.items}
        />
      )}

      <CustomerDialog
        isOpen={isNewCustomerOpen}
        onClose={() => setIsNewCustomerOpen(false)}
        onCreated={(newCust) => {
          setCustomers((prev) => [newCust, ...prev]);
          setSelectedCustomerId(newCust.id);
        }}
      />
    </div>
  );
}
