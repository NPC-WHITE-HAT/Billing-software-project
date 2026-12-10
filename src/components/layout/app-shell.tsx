"use client";

import { useCallback, useState, useSyncExternalStore } from "react";
import Sidebar from "./sidebar";
import Topbar from "./topbar";
import { Drawer } from "@/components/ui/drawer";
import type { BusinessCategorySlug } from "@/lib/categories/registry";
import { cn } from "@/lib/utils";

interface AppShellProps {
  business: {
    name: string;
    category: string;
    categorySlug?: BusinessCategorySlug;
    currency: string;
    timezone: string;
  };
  user: {
    fullName: string;
    email: string;
  };
  role: string;
  children: React.ReactNode;
}

const SIDEBAR_COLLAPSED_KEY = "qelanto-sidebar-collapsed";
const SIDEBAR_CHANGE_EVENT = "qelanto-sidebar-change";

function getSidebarSnapshot(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === "true";
  } catch {
    return false;
  }
}

function getServerSidebarSnapshot(): boolean {
  return false;
}

function subscribeSidebar(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const onStorage = (e: StorageEvent) => {
    if (e.key === SIDEBAR_COLLAPSED_KEY) callback();
  };
  const onCustom = () => callback();
  window.addEventListener("storage", onStorage);
  window.addEventListener(SIDEBAR_CHANGE_EVENT, onCustom);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(SIDEBAR_CHANGE_EVENT, onCustom);
  };
}

export function AppShell({
  business,
  user,
  role,
  children,
}: AppShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const collapsed = useSyncExternalStore(
    subscribeSidebar,
    getSidebarSnapshot,
    getServerSidebarSnapshot
  );

  const toggleCollapse = useCallback(() => {
    if (typeof window === "undefined") return;
    const next = !getSidebarSnapshot();
    try {
      window.localStorage.setItem(SIDEBAR_COLLAPSED_KEY, String(next));
    } catch {}
    window.dispatchEvent(new Event(SIDEBAR_CHANGE_EVENT));
  }, []);

  return (
    <div className="authenticated-ui flex min-h-screen w-full min-w-0 bg-[var(--background)] text-[var(--foreground)]">
      {/* Desktop Collapsible Sidebar */}
      <aside
        className={cn(
          "hidden shrink-0 border-r border-[var(--sidebar-border)] bg-[var(--sidebar-bg)] transition-[width] duration-200 lg:sticky lg:top-0 lg:block lg:h-screen",
          collapsed ? "lg:w-[72px]" : "lg:w-64"
        )}
      >
        <Sidebar
          business={business}
          user={user}
          role={role}
          collapsed={collapsed}
          onToggleCollapse={toggleCollapse}
        />
      </aside>

      {/* Mobile Navigation Drawer */}
      <Drawer
        open={mobileOpen}
        onClose={() => setMobileOpen(false)}
        side="left"
        className="border-[var(--sidebar-border)] bg-[var(--sidebar-bg)] p-0"
      >
        <Sidebar
          business={business}
          user={user}
          role={role}
          onNavigate={() => setMobileOpen(false)}
        />
      </Drawer>

      {/* Main Workspace */}
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar
          businessName={business.name}
          currency={business.currency}
          timezone={business.timezone}
          user={user}
          role={role}
          onOpenMobileMenu={() => setMobileOpen(true)}
        />
        <main className="w-full min-w-0 flex-1 p-4 sm:p-6">
          <div className="mx-auto w-full min-w-0 max-w-[1440px]">{children}</div>
        </main>
      </div>
    </div>
  );
}
