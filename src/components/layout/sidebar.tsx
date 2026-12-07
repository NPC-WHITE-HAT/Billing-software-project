"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  ReceiptText,
  Package,
  Users,
  Boxes,
  BarChart3,
  Settings,
  LogOut,
  Truck,
  ShoppingBag,
  Wallet,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  resolveBusinessCategory,
  type BusinessCategorySlug,
} from "@/lib/categories/registry";
import { CategoryIcon } from "@/components/categories/category-icon";
import { cn } from "@/lib/utils";

export interface SidebarProps {
  business: {
    name: string;
    category: string;
    categorySlug?: BusinessCategorySlug;
  };
  user: {
    fullName: string;
    email: string;
  };
  role: string;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
  onNavigate?: () => void;
}

interface NavGroup {
  label: string;
  items: {
    href: string;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: string;
  }[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: "Overview",
    items: [{ href: "/dashboard", label: "Dashboard", icon: LayoutDashboard }],
  },
  {
    label: "Business Operations",
    items: [
      { href: "/billing", label: "POS / Billing", icon: ReceiptText, badge: "F2" },
      { href: "/products", label: "Products", icon: Package },
      { href: "/inventory", label: "Inventory", icon: Boxes },
      { href: "/purchases", label: "Purchases", icon: ShoppingBag },
    ],
  },
  {
    label: "Relationships",
    items: [
      { href: "/customers", label: "Customers", icon: Users },
      { href: "/suppliers", label: "Suppliers", icon: Truck },
    ],
  },
  {
    label: "Management",
    items: [
      { href: "/expenses", label: "Expenses", icon: Wallet },
      { href: "/reports", label: "Reports & Sales", icon: BarChart3 },
    ],
  },
  {
    label: "Configuration",
    items: [{ href: "/settings", label: "Settings", icon: Settings }],
  },
];

export default function Sidebar({
  business,
  user,
  role,
  collapsed = false,
  onToggleCollapse,
  onNavigate,
}: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const supabase = createClient();

  const resolvedCategory = resolveBusinessCategory({
    categorySlug: business.categorySlug,
    category: business.category,
  });

  async function handleLogout() {
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="flex h-full flex-col justify-between bg-[var(--surface)] text-[var(--foreground)]">
      {/* Top Brand + Category + Navigation */}
      <div className="flex min-h-0 flex-1 flex-col">
        {/* Brand Header */}
        <div
          className={cn(
            "flex items-center border-b border-[var(--border)] px-4 py-3.5",
            collapsed ? "justify-center" : "justify-between gap-2"
          )}
        >
          <Link
            href="/dashboard"
            onClick={onNavigate}
            className="flex min-w-0 items-center gap-2.5"
          >
            <div className="h-9 w-9 shrink-0 overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--surface)]">
              <Image
                src="/logo.jpg"
                alt="QELANTO"
                width={36}
                height={36}
                className="h-full w-full object-cover"
              />
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#2563EB]">
                  QELANTO
                </div>
                <div className="max-w-[140px] truncate text-sm font-semibold text-[var(--foreground)]">
                  {business.name}
                </div>
              </div>
            )}
          </Link>

          {onToggleCollapse && !collapsed && (
            <button
              type="button"
              onClick={onToggleCollapse}
              title="Collapse sidebar"
              aria-label="Collapse sidebar"
              className="hidden rounded-lg p-1.5 text-[var(--slate-secondary)] transition-colors hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)] lg:inline-flex cursor-pointer"
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Business Category Badge */}
        {!collapsed ? (
          <div className="border-b border-[var(--border)] px-4 py-2.5">
            <div className="flex items-center gap-2 rounded-lg bg-[var(--surface-muted)] px-2.5 py-1.5 text-xs font-medium text-[var(--slate-secondary)]">
              <CategoryIcon
                name={resolvedCategory.icon}
                className="h-3.5 w-3.5 shrink-0 text-[#2563EB]"
              />
              <span className="truncate">{resolvedCategory.displayName}</span>
            </div>
          </div>
        ) : (
          onToggleCollapse && (
            <div className="flex justify-center border-b border-[var(--border)] py-2">
              <button
                type="button"
                onClick={onToggleCollapse}
                title="Expand sidebar"
                aria-label="Expand sidebar"
                className="rounded-lg p-1.5 text-[var(--slate-secondary)] transition-colors hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)] cursor-pointer"
              >
                <PanelLeftOpen className="h-4 w-4" />
              </button>
            </div>
          )
        )}

        {/* Navigation Groups */}
        <nav
          aria-label="Main navigation"
          className="flex-1 space-y-4 overflow-y-auto px-3 py-4"
        >
          {NAV_GROUPS.map((group) => (
            <div key={group.label} className="space-y-1">
              {!collapsed && (
                <div className="px-2.5 pb-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--slate-secondary)]">
                  {group.label}
                </div>
              )}
              {group.items.map((item) => {
                const Icon = item.icon;
                const isActive =
                  pathname === item.href ||
                  (item.href !== "/dashboard" && pathname.startsWith(item.href));

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    prefetch={true}
                    onClick={onNavigate}
                    title={collapsed ? item.label : undefined}
                    aria-current={isActive ? "page" : undefined}
                    className={cn(
                      "flex items-center rounded-lg text-sm font-medium transition-colors",
                      collapsed
                        ? "justify-center p-2.5"
                        : "justify-between gap-2.5 px-2.5 py-2",
                      isActive
                        ? "bg-[#2563EB] text-white shadow-2xs"
                        : "text-[var(--slate-secondary)] hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)]"
                    )}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <Icon
                        className={cn(
                          "h-4 w-4 shrink-0",
                          isActive ? "text-white" : "text-[var(--slate-secondary)]"
                        )}
                      />
                      {!collapsed && <span className="truncate">{item.label}</span>}
                    </div>
                    {!collapsed && item.badge && (
                      <kbd
                        className={cn(
                          "rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold",
                          isActive
                            ? "bg-blue-700 text-blue-100"
                            : "border border-[var(--border)] bg-[var(--surface-muted)] text-[var(--slate-secondary)]"
                        )}
                      >
                        {item.badge}
                      </kbd>
                    )}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>
      </div>

      {/* User Card & Sign Out */}
      <div className="border-t border-[var(--border)] bg-[var(--surface-muted)]/50 p-3">
        {collapsed ? (
          <button
            type="button"
            onClick={handleLogout}
            title="Sign out"
            aria-label="Sign out"
            className="flex w-full items-center justify-center rounded-lg p-2 text-[var(--slate-secondary)] transition-colors hover:bg-[var(--danger-subtle)] hover:text-[#DC2626] cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
          </button>
        ) : (
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0 flex-1">
              <div className="truncate text-xs font-semibold text-[var(--foreground)]">
                {user.fullName}
              </div>
              <div className="truncate text-[11px] capitalize text-[var(--slate-secondary)]">
                {role} &bull; {user.email}
              </div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              title="Sign out"
              aria-label="Sign out"
              className="rounded-lg p-2 text-[var(--slate-secondary)] transition-colors hover:bg-[var(--danger-subtle)] hover:text-[#DC2626] cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
