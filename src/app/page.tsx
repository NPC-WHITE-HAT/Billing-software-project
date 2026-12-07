import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { getCurrentUser, getCurrentBusinessContext } from "@/lib/auth";
import { BUSINESS_CATEGORY_REGISTRY } from "@/lib/categories/registry";
import { CategoryIcon } from "@/components/categories/category-icon";
import {
  ArrowRight,
  Zap,
  FileSpreadsheet,
  MessageSquare,
  ShieldCheck,
  BarChart3,
  Boxes,
} from "lucide-react";

export const metadata: Metadata = {
  title: "QELANTO — Business Operating System for Retail & Commerce",
  description:
    "Multi-industry POS billing, inventory control, supplier purchases, and WhatsApp invoicing for modern retail businesses.",
  icons: {
    icon: "/logo.jpg",
    shortcut: "/logo.jpg",
    apple: "/logo.jpg",
  },
};

export default async function HomePage() {
  const user = await getCurrentUser();

  if (user) {
    const biz = await getCurrentBusinessContext();
    if (biz) {
      redirect("/dashboard");
    } else {
      redirect("/onboarding");
    }
  }

  return (
    <main className="min-h-screen bg-[var(--background)] text-[var(--foreground)] flex flex-col justify-between">
      {/* Header */}
      <header className="sticky top-0 z-20 border-b border-[var(--border)] bg-[var(--surface)]/95 backdrop-blur-xs">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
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
            <div>
              <span className="text-sm font-bold tracking-tight text-[var(--foreground)]">
                QELANTO
              </span>
              <span className="ml-1.5 hidden text-xs font-medium text-[var(--slate-secondary)] sm:inline">
                Business OS
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-2.5">
            <Link
              href="/login"
              className="rounded-lg px-3.5 py-2 text-sm font-medium text-[var(--slate-secondary)] transition-colors hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)]"
            >
              Sign in
            </Link>
            <Link
              href="/register"
              className="rounded-lg bg-[#2563EB] px-4 py-2 text-sm font-semibold text-white shadow-2xs transition-colors hover:bg-[#1D4ED8]"
            >
              Get Started
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
        <div className="mx-auto max-w-3xl text-center">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-[#2563EB]/20 bg-[var(--brand-subtle)] px-3.5 py-1 text-xs font-semibold text-[#2563EB]">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>Multi-Industry Business Operating System</span>
          </div>

          <h1 className="text-3xl font-bold tracking-tight text-[var(--foreground)] sm:text-5xl sm:leading-[1.12]">
            Fast, reliable POS billing &amp; inventory for modern commerce
          </h1>

          <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-[var(--slate-secondary)] sm:text-lg">
            Streamline counter checkout, automate real-time stock deductions,
            manage suppliers and expenses, and share verified digital invoices
            over WhatsApp.
          </p>

          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link
              href="/register"
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-6 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#1D4ED8] sm:w-auto"
            >
              <span>Create Business Account</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/login"
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-6 text-sm font-semibold text-[var(--foreground)] transition-colors hover:bg-[var(--surface-muted)] sm:w-auto"
            >
              <span>Sign in to Workspace</span>
            </Link>
          </div>
        </div>

        {/* Core Capabilities */}
        <div className="mt-20 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5">
            <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--brand-subtle)] text-[#2563EB]">
              <Zap className="h-4 w-4" />
            </div>
            <h2 className="text-sm font-semibold text-[var(--foreground)]">
              High-Speed POS
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[var(--slate-secondary)]">
              Keyboard-first search, barcode scanning, line discounts, tax
              calculations, and instant payment tracking.
            </p>
          </div>

          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5">
            <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--success-subtle)] text-[#16A34A]">
              <Boxes className="h-4 w-4" />
            </div>
            <h2 className="text-sm font-semibold text-[var(--foreground)]">
              Live Stock Auditing
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[var(--slate-secondary)]">
              Atomic stock deduction on every sale, negative-stock guardrails,
              low-stock alerts, and movement ledger.
            </p>
          </div>

          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5">
            <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--brand-subtle)] text-[#2563EB]">
              <BarChart3 className="h-4 w-4" />
            </div>
            <h2 className="text-sm font-semibold text-[var(--foreground)]">
              Purchases &amp; Expenses
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[var(--slate-secondary)]">
              Record vendor purchases, track supplier payables, monitor
              operating expenses, and export financial reports.
            </p>
          </div>

          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5">
            <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--success-subtle)] text-[#16A34A]">
              <MessageSquare className="h-4 w-4" />
            </div>
            <h2 className="text-sm font-semibold text-[var(--foreground)]">
              WhatsApp &amp; Excel Ready
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[var(--slate-secondary)]">
              Share secure public invoice links via WhatsApp and bulk-import
              products or customers from spreadsheets.
            </p>
          </div>
        </div>

        {/* Supported Industries (from canonical registry) */}
        <div className="mt-20 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#2563EB]">
                Built for 13 Retail &amp; Commerce Verticals
              </p>
              <h2 className="mt-1 text-xl font-semibold text-[var(--foreground)]">
                Tailored workflows for your industry
              </h2>
            </div>
            <div className="flex items-center gap-1.5 text-xs text-[var(--slate-secondary)]">
              <FileSpreadsheet className="h-4 w-4 text-[#16A34A]" />
              <span>Pre-configured units, prefixes &amp; starter categories</span>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {BUSINESS_CATEGORY_REGISTRY.map((cat) => (
              <div
                key={cat.slug}
                className="flex items-start gap-3 rounded-xl border border-[var(--border)] bg-[var(--background)] p-3.5"
              >
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--brand-subtle)] text-[#2563EB]">
                  <CategoryIcon name={cat.icon} className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[var(--foreground)]">
                    {cat.displayName}
                  </div>
                  <p className="mt-0.5 line-clamp-2 text-xs text-[var(--slate-secondary)]">
                    {cat.description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-[var(--border)] bg-[var(--surface)] py-6 text-center text-xs text-[var(--slate-secondary)]">
        &copy; {new Date().getFullYear()} QELANTO Business OS. All rights
        reserved.
      </footer>
    </main>
  );
}
