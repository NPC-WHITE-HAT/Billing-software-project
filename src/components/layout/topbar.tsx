"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ReceiptText,
  Clock,
  Sun,
  Moon,
  Menu,
  ChevronDown,
  Settings,
  LogOut,
  Search,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { DEFAULT_BUSINESS_TIMEZONE } from "@/lib/categories/registry";
import { useTheme } from "@/components/theme/theme-provider";
import { Breadcrumbs, type BreadcrumbItem } from "@/components/ui/states";
import { createClient } from "@/lib/supabase/client";
import { CommandPalette } from "./command-palette";

interface TopbarProps {
  businessName: string;
  currency: string;
  timezone?: string;
  user: {
    fullName: string;
    email: string;
  };
  role: string;
  onOpenMobileMenu?: () => void;
}

const ROUTE_TITLES: Record<string, string> = {
  "/dashboard": "Dashboard",
  "/billing": "POS / Billing",
  "/products": "Products",
  "/inventory": "Inventory",
  "/purchases": "Purchases",
  "/customers": "Customers",
  "/suppliers": "Suppliers",
  "/expenses": "Expenses",
  "/reports": "Reports & Sales",
  "/settings": "Settings",
};

function getBreadcrumbs(pathname: string): BreadcrumbItem[] {
  const base: BreadcrumbItem[] = [{ label: "QELANTO", href: "/dashboard" }];
  const matchedKey = Object.keys(ROUTE_TITLES).find(
    (key) => pathname === key || (key !== "/dashboard" && pathname.startsWith(key))
  );
  if (matchedKey) {
    base.push({ label: ROUTE_TITLES[matchedKey] });
  }
  return base;
}

export default function Topbar({
  businessName,
  currency,
  timezone = DEFAULT_BUSINESS_TIMEZONE,
  user,
  role,
  onOpenMobileMenu,
}: TopbarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const supabase = createClient();
  const { isDark, toggleTheme } = useTheme();
  const [time, setTime] = useState<string>("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "F2") {
        e.preventDefault();
        router.push("/billing");
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [router]);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  useEffect(() => {
    const updateTime = () => {
      try {
        setTime(
          new Intl.DateTimeFormat("en-IN", {
            timeZone: timezone || DEFAULT_BUSINESS_TIMEZONE,
            hour: "2-digit",
            minute: "2-digit",
            hour12: true,
            timeZoneName: "short",
          }).format(new Date())
        );
      } catch {
        setTime(
          new Intl.DateTimeFormat("en-IN", {
            timeZone: DEFAULT_BUSINESS_TIMEZONE,
            hour: "2-digit",
            minute: "2-digit",
            hour12: true,
            timeZoneName: "short",
          }).format(new Date())
        );
      }
    };
    updateTime();
    const interval = setInterval(updateTime, 60_000);
    return () => clearInterval(interval);
  }, [timezone]);

  async function handleLogout() {
    setMenuOpen(false);
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  const breadcrumbs = getBreadcrumbs(pathname);
  const initials =
    user.fullName
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() || "")
      .join("") || "Q";

  return (
    <header className="sticky top-0 z-20 flex h-14 w-full min-w-0 items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface)] px-4 sm:gap-3 sm:px-6">
      {/* Left: Mobile Menu + Breadcrumbs + Business Pill */}
      <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
        {onOpenMobileMenu && (
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open navigation menu"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--foreground)] hover:bg-[var(--surface-muted)] lg:hidden cursor-pointer"
          >
            <Menu className="h-4 w-4" />
          </button>
        )}

        <div className="hidden min-w-0 sm:block">
          <Breadcrumbs items={breadcrumbs} />
        </div>

        <div className="flex min-w-0 items-center gap-2 sm:hidden">
          <span className="truncate text-sm font-semibold text-[var(--foreground)]">
            {businessName}
          </span>
        </div>

        <span className="hidden rounded-md border border-[var(--border)] bg-[var(--surface-muted)] px-2 py-0.5 font-mono text-[11px] font-medium text-[var(--slate-secondary)] md:inline-block">
          {currency}
        </span>
      </div>

      {/* Right: Quick Command + Clock + Theme Toggle + POS CTA + Profile Menu */}
      <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
        <button
          type="button"
          onClick={() => setPaletteOpen(true)}
          aria-label="Open quick navigation command menu"
          className="hidden h-9 items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)]/60 px-2.5 text-xs text-[var(--slate-secondary)] transition-colors hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)] md:flex cursor-pointer"
        >
          <Search className="h-3.5 w-3.5" />
          <span className="hidden lg:inline">Quick jump...</span>
          <kbd className="rounded border border-[var(--border)] bg-[var(--surface)] px-1.5 py-0.5 font-mono text-[10px]">
            Ctrl K
          </kbd>
        </button>

        {time && (
          <div className="hidden items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] px-2.5 py-1.5 font-mono text-xs text-[var(--slate-secondary)] xl:flex">
            <Clock className="h-3.5 w-3.5" />
            <span>{time}</span>
          </div>
        )}

        <button
          type="button"
          onClick={toggleTheme}
          aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
          title={isDark ? "Switch to light mode" : "Switch to dark mode"}
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--slate-secondary)] transition-colors hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)] cursor-pointer"
        >
          {isDark ? (
            <Sun className="h-4 w-4 text-amber-400" />
          ) : (
            <Moon className="h-4 w-4" />
          )}
        </button>

        <Link
          href="/billing"
          className="flex shrink-0 items-center gap-1.5 rounded-lg bg-[#7C3AED] px-3 py-2 text-xs font-semibold text-white shadow-2xs transition-colors hover:bg-[#6D28D9]"
        >
          <ReceiptText className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">New Bill</span>
          <kbd className="hidden rounded bg-[#5B21B6] px-1 py-0.5 font-mono text-[10px] text-[#EDE9FE] md:inline">
            F2
          </kbd>
        </Link>

        {/* User Profile Dropdown */}
        <div className="relative" ref={menuRef}>
          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-expanded={menuOpen}
            aria-haspopup="menu"
            className="flex items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-1.5 text-left transition-colors hover:bg-[var(--surface-muted)] cursor-pointer"
          >
            <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[#292347] text-[11px] font-semibold text-[#F4F2FA] dark:bg-[#7C3AED]">
              {initials}
            </span>
            <ChevronDown className="h-3.5 w-3.5 text-[var(--slate-secondary)]" />
          </button>

          {menuOpen && (
            <div
              role="menu"
              className="absolute right-0 mt-2 w-56 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-1.5 shadow-lg z-40"
            >
              <div className="border-b border-[var(--border)] px-3 py-2">
                <p className="truncate text-xs font-semibold text-[var(--foreground)]">
                  {user.fullName}
                </p>
                <p className="truncate text-[11px] text-[var(--slate-secondary)]">
                  {user.email}
                </p>
                <p className="mt-0.5 text-[10px] font-medium uppercase tracking-wider text-[var(--brand-text)]">
                  {role}
                </p>
              </div>
              <Link
                href="/settings"
                role="menuitem"
                onClick={() => setMenuOpen(false)}
                className="mt-1 flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-[var(--foreground)] transition-colors hover:bg-[var(--surface-muted)]"
              >
                <Settings className="h-3.5 w-3.5 text-[var(--slate-secondary)]" />
                Settings
              </Link>
              <button
                type="button"
                role="menuitem"
                onClick={handleLogout}
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-[#DC2626] transition-colors hover:bg-[var(--danger-subtle)] cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign out
              </button>
            </div>
          )}
        </div>
      </div>

      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </header>
  );
}
