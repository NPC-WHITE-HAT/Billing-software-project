"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  LayoutDashboard,
  ReceiptText,
  Package,
  Boxes,
  ShoppingBag,
  Users,
  Truck,
  Wallet,
  BarChart3,
  Settings,
  Tags,
  PlusCircle,
  Search,
  CornerDownLeft,
} from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

interface CommandItem {
  id: string;
  label: string;
  hint: string;
  href: string;
  group: "Navigate" | "Quick Actions";
  icon: React.ComponentType<{ className?: string }>;
  keywords: string;
}

const COMMANDS: CommandItem[] = [
  {
    id: "nav-dashboard",
    label: "Dashboard Overview",
    hint: "KPIs, sales, cashflow & stock alerts",
    href: "/dashboard",
    group: "Navigate",
    icon: LayoutDashboard,
    keywords: "home overview kpi dashboard",
  },
  {
    id: "nav-billing",
    label: "POS Billing Terminal",
    hint: "Counter checkout, discounts & WhatsApp receipts",
    href: "/billing",
    group: "Navigate",
    icon: ReceiptText,
    keywords: "pos invoice checkout billing sale",
  },
  {
    id: "nav-products",
    label: "Products & Catalog",
    hint: "Manage items, pricing, SKUs & categories",
    href: "/products",
    group: "Navigate",
    icon: Package,
    keywords: "items catalog sku products pricing",
  },
  {
    id: "nav-inventory",
    label: "Inventory & Audit Trail",
    hint: "Stock levels, adjustments & negative-stock policy",
    href: "/inventory",
    group: "Navigate",
    icon: Boxes,
    keywords: "stock quantity restock audit inventory",
  },
  {
    id: "nav-purchases",
    label: "Purchases & Stock Intake",
    hint: "Supplier orders & payable balances",
    href: "/purchases",
    group: "Navigate",
    icon: ShoppingBag,
    keywords: "po purchase supplier stock intake",
  },
  {
    id: "nav-customers",
    label: "Customers",
    hint: "Profiles, billing history & WhatsApp consent",
    href: "/customers",
    group: "Navigate",
    icon: Users,
    keywords: "clients buyers customers directory",
  },
  {
    id: "nav-suppliers",
    label: "Suppliers",
    hint: "Vendor directory & outstanding payables",
    href: "/suppliers",
    group: "Navigate",
    icon: Truck,
    keywords: "vendors distributors suppliers payable",
  },
  {
    id: "nav-expenses",
    label: "Expenses",
    hint: "Rent, salaries, utilities & operating costs",
    href: "/expenses",
    group: "Navigate",
    icon: Wallet,
    keywords: "costs outflows cashflow expenses",
  },
  {
    id: "nav-reports",
    label: "Reports & Analytics",
    hint: "Sales, invoices, stock valuation & cashflow exports",
    href: "/reports",
    group: "Navigate",
    icon: BarChart3,
    keywords: "analytics export csv gst tax reports",
  },
  {
    id: "nav-settings",
    label: "Store & Account Settings",
    hint: "Tax rate, currency, invoice prefix & WhatsApp API",
    href: "/settings",
    group: "Navigate",
    icon: Settings,
    keywords: "config tax currency prefix whatsapp settings",
  },
  {
    id: "act-new-product",
    label: "Add New Product",
    hint: "Open new item form in Catalog",
    href: "/products?action=new",
    group: "Quick Actions",
    icon: PlusCircle,
    keywords: "create add product",
  },
  {
    id: "act-categories",
    label: "Manage Product Categories",
    hint: "Add, edit, or restore industry categories",
    href: "/products?action=categories",
    group: "Quick Actions",
    icon: Tags,
    keywords: "categories industry labels",
  },
  {
    id: "act-new-purchase",
    label: "Record New Purchase Order",
    hint: "Log supplier stock intake",
    href: "/purchases?action=new",
    group: "Quick Actions",
    icon: ShoppingBag,
    keywords: "new po stock intake purchase",
  },
  {
    id: "act-new-expense",
    label: "Record Operating Expense",
    hint: "Log business expense entry",
    href: "/expenses?action=new",
    group: "Quick Actions",
    icon: Wallet,
    keywords: "add expense payment",
  },
];

export function CommandPalette({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const [query, setQuery] = React.useState("");
  const [activeIndex, setActiveIndex] = React.useState(0);

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return COMMANDS;
    return COMMANDS.filter(
      (c) =>
        c.label.toLowerCase().includes(q) ||
        c.hint.toLowerCase().includes(q) ||
        c.keywords.toLowerCase().includes(q)
    );
  }, [query]);

  const safeIndex =
    filtered.length === 0 ? 0 : Math.min(activeIndex, filtered.length - 1);

  function handleSelect(item: CommandItem) {
    setQuery("");
    setActiveIndex(0);
    onClose();
    router.push(item.href);
  }

  function handleClose() {
    setQuery("");
    setActiveIndex(0);
    onClose();
  }

  return (
    <Dialog open={open} onClose={handleClose} maxWidthClass="max-w-lg">
      <div className="flex items-center gap-2.5 border-b border-[var(--border)] px-4 py-3">
        <Search className="h-4 w-4 shrink-0 text-[var(--slate-secondary)]" />
        <input
          type="text"
          autoFocus
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setActiveIndex(0);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setActiveIndex((prev) =>
                filtered.length ? (prev + 1) % filtered.length : 0
              );
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setActiveIndex((prev) =>
                filtered.length
                  ? (prev - 1 + filtered.length) % filtered.length
                  : 0
              );
            } else if (e.key === "Enter" && filtered[safeIndex]) {
              e.preventDefault();
              handleSelect(filtered[safeIndex]);
            }
          }}
          placeholder="Jump to a page or quick action..."
          aria-label="Quick command search"
          className="w-full bg-transparent text-sm text-[var(--foreground)] placeholder:text-[var(--slate-secondary)] focus:outline-none"
        />
        <kbd className="rounded border border-[var(--border)] bg-[var(--surface-muted)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--slate-secondary)]">
          ESC
        </kbd>
      </div>

      <div className="max-h-80 overflow-y-auto p-2">
        {filtered.length === 0 ? (
          <div className="py-10 text-center text-xs text-[var(--slate-secondary)]">
            No matching modules or actions.
          </div>
        ) : (
          <div className="space-y-1">
            {filtered.map((item, idx) => {
              const Icon = item.icon;
              const isSelected = idx === safeIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => handleSelect(item)}
                  className={cn(
                    "flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left transition-colors cursor-pointer",
                    isSelected
                      ? "bg-[var(--brand-subtle)] text-[var(--foreground)]"
                      : "text-[var(--foreground)] hover:bg-[var(--surface-muted)]"
                  )}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div
                      className={cn(
                        "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--border)]",
                        isSelected
                          ? "bg-[#7C3AED] border-[#7C3AED] text-white"
                          : "bg-[var(--surface-muted)] text-[var(--slate-secondary)]"
                      )}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium">
                        {item.label}
                      </div>
                      <div className="truncate text-xs text-[var(--slate-secondary)]">
                        {item.hint}
                      </div>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className="hidden rounded bg-[var(--surface-muted)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--slate-secondary)] sm:inline">
                      {item.group}
                    </span>
                    {isSelected && (
                      <CornerDownLeft className="h-3.5 w-3.5 text-[var(--brand-text)]" />
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </Dialog>
  );
}
