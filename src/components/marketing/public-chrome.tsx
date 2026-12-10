"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Menu, Moon, Sun, X } from "lucide-react";
import { useTheme } from "@/components/theme/theme-provider";

const NAV_LINKS = [
  { href: "/#overview", label: "Overview" },
  { href: "/#features", label: "Modules" },
  { href: "/#industries", label: "Industries" },
  { href: "/#workflow", label: "Workflow" },
  { href: "/#platform", label: "Platform" },
  { href: "/#faq", label: "FAQ" },
];

export function PublicHeader() {
  const { isDark, toggleTheme } = useTheme();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--surface)]/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link href="/" className="flex shrink-0 items-center gap-2.5">
          <div className="h-9 w-9 overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--surface)]">
            <Image
              src="/logo.jpg"
              alt="QELANTO Logo"
              width={36}
              height={36}
              className="h-full w-full object-cover"
              priority
            />
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-sm font-bold tracking-tight text-[var(--foreground)]">
              QELANTO
            </span>
            <span className="hidden text-xs font-medium text-[var(--slate-secondary)] sm:inline">
              Business OS
            </span>
          </div>
        </Link>

        <nav
          aria-label="Primary navigation"
          className="hidden items-center gap-1 lg:flex"
        >
          {NAV_LINKS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="rounded-lg px-3 py-1.5 text-sm font-medium text-[var(--slate-secondary)] transition-colors hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)]"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--slate-secondary)] transition-colors hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)] cursor-pointer"
          >
            {isDark ? (
              <Sun className="h-4 w-4 text-amber-400" />
            ) : (
              <Moon className="h-4 w-4" />
            )}
          </button>

          <Link
            href="/login"
            className="hidden rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-xs font-semibold text-[var(--foreground)] transition-colors hover:bg-[var(--surface-muted)] sm:inline-flex"
          >
            Sign in
          </Link>
          <Link
            href="/register"
            className="inline-flex rounded-lg bg-[#7C3AED] px-3.5 py-2 text-xs font-semibold text-white shadow-2xs transition-colors hover:bg-[#6D28D9]"
          >
            Create Workspace
          </Link>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-label="Toggle public navigation"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--foreground)] hover:bg-[var(--surface-muted)] lg:hidden cursor-pointer"
          >
            {mobileOpen ? (
              <X className="h-4 w-4" />
            ) : (
              <Menu className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="border-t border-[var(--border)] bg-[var(--surface)] px-4 py-3 lg:hidden">
          <nav aria-label="Mobile navigation" className="grid grid-cols-2 gap-1.5">
            {NAV_LINKS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="rounded-lg px-3 py-2 text-sm font-medium text-[var(--foreground)] hover:bg-[var(--surface-muted)]"
              >
                {item.label}
              </Link>
            ))}
          </nav>
          <div className="mt-3 grid grid-cols-2 gap-2 border-t border-[var(--border)] pt-3 sm:hidden">
            <Link
              href="/login"
              onClick={() => setMobileOpen(false)}
              className="inline-flex items-center justify-center rounded-lg border border-[var(--border)] py-2 text-xs font-semibold text-[var(--foreground)]"
            >
              Sign in
            </Link>
            <Link
              href="/register"
              onClick={() => setMobileOpen(false)}
              className="inline-flex items-center justify-center rounded-lg bg-[#7C3AED] py-2 text-xs font-semibold text-white"
            >
              Create Workspace
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}

export function PublicFooter() {
  return (
    <footer className="border-t border-[var(--border)] bg-[var(--surface)]">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-4">
          <div className="space-y-3 md:col-span-1">
            <Link href="/" className="flex items-center gap-2.5">
              <div className="h-8 w-8 overflow-hidden rounded-lg border border-[var(--border)]">
                <Image
                  src="/logo.jpg"
                  alt="QELANTO"
                  width={32}
                  height={32}
                  className="h-full w-full object-cover"
                />
              </div>
              <span className="text-sm font-bold tracking-tight text-[var(--foreground)]">
                QELANTO Business OS
              </span>
            </Link>
            <p className="text-xs leading-relaxed text-[var(--slate-secondary)]">
              Unified POS billing, live inventory ledger, supplier procurement,
              operating expense control, and verified WhatsApp invoicing.
            </p>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--foreground)]">
              Product
            </h3>
            <ul className="mt-3 space-y-2 text-xs text-[var(--slate-secondary)]">
              <li>
                <Link href="/#overview" className="hover:text-[var(--foreground)]">
                  Workspace Overview
                </Link>
              </li>
              <li>
                <Link href="/#features" className="hover:text-[var(--foreground)]">
                  Core Modules
                </Link>
              </li>
              <li>
                <Link href="/#industries" className="hover:text-[var(--foreground)]">
                  Industry Solutions
                </Link>
              </li>
              <li>
                <Link href="/#workflow" className="hover:text-[var(--foreground)]">
                  How It Works
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--foreground)]">
              Access
            </h3>
            <ul className="mt-3 space-y-2 text-xs text-[var(--slate-secondary)]">
              <li>
                <Link href="/register" className="hover:text-[var(--foreground)]">
                  Create Business Account
                </Link>
              </li>
              <li>
                <Link href="/login" className="hover:text-[var(--foreground)]">
                  Sign in to Workspace
                </Link>
              </li>
              <li>
                <Link
                  href="/forgot-password"
                  className="hover:text-[var(--foreground)]"
                >
                  Password Recovery
                </Link>
              </li>
              <li>
                <Link href="/#contact" className="hover:text-[var(--foreground)]">
                  Onboarding Help
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--foreground)]">
              Platform &amp; Legal
            </h3>
            <ul className="mt-3 space-y-2 text-xs text-[var(--slate-secondary)]">
              <li>
                <Link href="/#platform" className="hover:text-[var(--foreground)]">
                  Security &amp; Tenant Isolation
                </Link>
              </li>
              <li>
                <Link href="/#faq" className="hover:text-[var(--foreground)]">
                  Frequently Asked Questions
                </Link>
              </li>
              <li>
                <Link href="/privacy" className="hover:text-[var(--foreground)]">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link href="/terms" className="hover:text-[var(--foreground)]">
                  Terms of Service
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-[var(--border)] pt-6 text-xs text-[var(--slate-secondary)] sm:flex-row">
          <span>
            &copy; {new Date().getFullYear()} QELANTO Business OS. All rights
            reserved.
          </span>
          <span>PostgreSQL RLS &bull; Next.js App Router &bull; Multi-Tenant</span>
        </div>
      </div>
    </footer>
  );
}
