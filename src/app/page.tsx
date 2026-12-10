import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Link from "next/link";
import { getCurrentUser, getCurrentBusinessContext } from "@/lib/auth";
import { BUSINESS_CATEGORY_REGISTRY } from "@/lib/categories/registry";
import { CategoryIcon } from "@/components/categories/category-icon";
import {
  PublicFooter,
  PublicHeader,
} from "@/components/marketing/public-chrome";
import {
  ArrowRight,
  BarChart3,
  Boxes,
  CheckCircle2,
  ChevronDown,
  FileSpreadsheet,
  Lock,
  MessageSquare,
  ReceiptText,
  ShieldCheck,
  ShoppingBag,
  Users,
  Wallet,
  Zap,
} from "lucide-react";

export const metadata: Metadata = {
  title: "QELANTO — Enterprise Multi-Industry Business Operating System",
  description:
    "POS billing, industry-specific catalog templates, live inventory tracking, supplier procurement, expenses, financial reports, and WhatsApp digital invoices.",
  icons: {
    icon: "/logo.jpg",
    shortcut: "/logo.jpg",
    apple: "/logo.jpg",
  },
};

const CORE_MODULES = [
  {
    icon: Zap,
    title: "High-Speed POS Terminal",
    description:
      "Search by SKU or product name, apply line-item or bill discounts, compute configurable tax rates, and log Cash, UPI, or Card settlements.",
    tone: "text-[var(--brand-text)] bg-[var(--brand-subtle)]",
  },
  {
    icon: Boxes,
    title: "Real-Time Stock & Audit Trail",
    description:
      "Every completed invoice and stock intake automatically adjusts product quantities with configurable negative-stock policy enforcement.",
    tone: "text-[#16A34A] bg-[var(--success-subtle)]",
  },
  {
    icon: ShoppingBag,
    title: "Suppliers & Purchase Intake",
    description:
      "Manage vendor GSTINs, record multi-line stock receipts, track paid/partial/unpaid payables, and reverse inventory atomically upon cancellation.",
    tone: "text-[var(--brand-text)] bg-[var(--brand-subtle)]",
  },
  {
    icon: Wallet,
    title: "Expenses & Operating Outflows",
    description:
      "Log rent, payroll, freight, packaging, and utility outlays by payment mode so net operating cashflow stays visible alongside sales.",
    tone: "text-[#D97706] bg-[var(--warning-subtle)]",
  },
  {
    icon: Users,
    title: "Customer Profiles & Ledger",
    description:
      "Maintain customer contact records, WhatsApp consent flags, lifetime spend, order history, and one-click invoice reprints or POS billing.",
    tone: "text-[var(--brand-text)] bg-[var(--brand-subtle)]",
  },
  {
    icon: BarChart3,
    title: "Financial & Stock Valuation Reports",
    description:
      "Cross-filter sales, payment splits, best-selling items, supplier payables, operating expenses, and export verified CSV datasets.",
    tone: "text-[#16A34A] bg-[var(--success-subtle)]",
  },
  {
    icon: MessageSquare,
    title: "Public Invoices & WhatsApp",
    description:
      "Issue revocable hashed customer links (/i/token) printable anytime, shared via instant wa.me links or Meta WhatsApp Cloud Graph API v21.0.",
    tone: "text-[var(--brand-text)] bg-[var(--brand-subtle)]",
  },
  {
    icon: FileSpreadsheet,
    title: "Shop-Isolated Excel Migration",
    description:
      "Validate and bulk-import up to 1,000 products or customer rows per spreadsheet with duplicate skip/update strategies scoped strictly to your tenant.",
    tone: "text-[#16A34A] bg-[var(--success-subtle)]",
  },
];

const WORKFLOW_STEPS = [
  {
    step: "01",
    title: "Create Your Owner Workspace",
    description:
      "Register your owner account and configure your primary store branch, tax settings, currency, and timezone.",
  },
  {
    step: "02",
    title: "Select Your Business Vertical",
    description:
      "Pick from 14 retail, clinic, and commerce categories to seed relevant product groups and default measurement units.",
  },
  {
    step: "03",
    title: "Load Catalog & Suppliers",
    description:
      "Add items manually, customize categories, import spreadsheets via Excel/CSV, and record opening supplier stock intake.",
  },
  {
    step: "04",
    title: "Bill Customers & Track Net Cashflow",
    description:
      "Generate invoices in seconds, share public receipts, and monitor daily revenue, supplier payables, and expenses in real time.",
  },
];

const FAQS = [
  {
    q: "How is business data isolated between different stores or tenants?",
    a: "Every business record (products, categories, customers, suppliers, invoices, purchases, and expenses) is bound to a dedicated business_id and enforced via PostgreSQL Row-Level Security (RLS) and server-side authenticated workspace context checks.",
  },
  {
    q: "What happens to inventory when an invoice or purchase is processed?",
    a: "POS sales deduct inventory atomically with movement ledger entries. Purchase orders add received stock, and cancelling a purchase reverses the added stock atomically without duplicate deductions.",
  },
  {
    q: "Can we customize currencies, tax labels, and invoice numbering?",
    a: "Yes. Workspace owners can configure currency (INR, USD, EUR, GBP, AED, SGD, and more), IANA timezone, tax percentage and tax label (such as GST or VAT), invoice prefix, and negative-stock allowance directly in Settings.",
  },
  {
    q: "Do we need paid WhatsApp third-party middleware to send invoices?",
    a: "No middleware is required. QELANTO supports both one-click manual WhatsApp links with a secure hashed public invoice URL and optional direct Meta WhatsApp Cloud API integration when you provide your own Phone Number ID and Access Token.",
  },
];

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
    <div className="flex min-h-screen flex-col bg-[var(--background)] text-[var(--foreground)]">
      <PublicHeader />

      <main className="flex-1">
        {/* Hero & Architectural Overview */}
        <section
          id="overview"
          className="border-b border-[var(--border)] bg-[var(--surface)]"
        >
          <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-12 px-4 py-16 sm:px-6 sm:py-20 lg:grid-cols-12 lg:px-8 lg:py-24">
            <div className="space-y-6 lg:col-span-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#7C3AED]/25 bg-[var(--brand-subtle)] px-3 py-1 text-xs font-semibold text-[var(--brand-text)]">
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>Multi-Tenant Retail &amp; Commerce Business OS</span>
              </div>

              <h1 className="text-3xl font-bold tracking-tight text-[var(--foreground)] sm:text-5xl sm:leading-[1.08]">
                Operational billing, inventory, and cashflow in one structured
                system.
              </h1>

              <p className="max-w-xl text-base leading-relaxed text-[var(--slate-secondary)] sm:text-lg">
                QELANTO gives retail stores, clinics, wholesalers, and service
                counters a unified workspace for POS invoicing, industry-specific
                catalogs, supplier purchases, expense tracking, and verified
                customer receipts.
              </p>

              <div className="flex flex-col gap-3 sm:flex-row">
                <Link
                  href="/register"
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-[#7C3AED] px-6 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#6D28D9]"
                >
                  <span>Create Business Account</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/login"
                  className="inline-flex h-11 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)] px-6 text-sm font-semibold text-[var(--foreground)] transition-colors hover:bg-[var(--surface-muted)]"
                >
                  Sign in to Workspace
                </Link>
              </div>

              <div className="grid grid-cols-3 gap-4 border-t border-[var(--border)] pt-6">
                <div>
                  <div className="font-mono text-xl font-bold text-[var(--foreground)] tabular-nums">
                    {BUSINESS_CATEGORY_REGISTRY.length}
                  </div>
                  <div className="text-xs text-[var(--slate-secondary)]">
                    Configured verticals
                  </div>
                </div>
                <div>
                  <div className="font-mono text-xl font-bold text-[var(--foreground)] tabular-nums">
                    100%
                  </div>
                  <div className="text-xs text-[var(--slate-secondary)]">
                    Tenant RLS isolation
                  </div>
                </div>
                <div>
                  <div className="font-mono text-xl font-bold text-[var(--foreground)] tabular-nums">
                    Atomic
                  </div>
                  <div className="text-xs text-[var(--slate-secondary)]">
                    Stock &amp; PO updates
                  </div>
                </div>
              </div>
            </div>

            {/* Midnight Workspace Architecture Preview Frame */}
            <div className="lg:col-span-6">
              <div className="overflow-hidden rounded-2xl border border-[#292347] bg-[#111322] text-[#F4F2FA] shadow-xl">
                <div className="flex items-center justify-between border-b border-[#292347] bg-[#191B2E] px-4 py-2.5">
                  <div className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#3E3766]" />
                    <span className="h-2.5 w-2.5 rounded-full bg-[#3E3766]" />
                    <span className="h-2.5 w-2.5 rounded-full bg-[#3E3766]" />
                  </div>
                  <span className="font-mono text-[11px] font-medium text-[#A78BFA]">
                    QELANTO Workspace Architecture
                  </span>
                  <span className="rounded bg-[#7C3AED]/20 px-2 py-0.5 text-[10px] font-semibold text-[#A78BFA]">
                    Live Ledger Sync
                  </span>
                </div>

                <div className="space-y-3 p-5">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-xl border border-[#292347] bg-[#191B2E] p-3.5">
                      <div className="flex items-center justify-between text-xs font-medium text-[#A9A2BD]">
                        <span>Counter Checkout</span>
                        <ReceiptText className="h-3.5 w-3.5 text-[#A78BFA]" />
                      </div>
                      <div className="mt-2 text-sm font-semibold text-[#F4F2FA]">
                        POS &rarr; Invoice &rarr; Stock
                      </div>
                      <p className="mt-1 text-[11px] text-[#A9A2BD]">
                        Atomic billing sequence + Cash/UPI/Card settlement
                      </p>
                    </div>
                    <div className="rounded-xl border border-[#292347] bg-[#191B2E] p-3.5">
                      <div className="flex items-center justify-between text-xs font-medium text-[#A9A2BD]">
                        <span>Vendor Intake</span>
                        <ShoppingBag className="h-3.5 w-3.5 text-[#22C55E]" />
                      </div>
                      <div className="mt-2 text-sm font-semibold text-[#F4F2FA]">
                        PO &rarr; Payables &rarr; Batch
                      </div>
                      <p className="mt-1 text-[11px] text-[#A9A2BD]">
                        Supplier balances + reversible cancellation ledger
                      </p>
                    </div>
                  </div>

                  <div className="rounded-xl border border-[#292347] bg-[#191B2E] p-4">
                    <div className="flex items-center justify-between border-b border-[#292347] pb-2.5 text-xs font-semibold text-[#F4F2FA]">
                      <span>Connected Module Data Flow</span>
                      <span className="font-mono text-[11px] text-[#A78BFA]">
                        Shared PostgreSQL Schema
                      </span>
                    </div>
                    <ul className="mt-3 space-y-2 text-xs text-[#A9A2BD]">
                      <li className="flex items-center gap-2">
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#22C55E]" />
                        <span>
                          Onboarding auto-seeds industry categories per{" "}
                          <code className="font-mono text-[#F4F2FA]">
                            business_id
                          </code>
                        </span>
                      </li>
                      <li className="flex items-center gap-2">
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#22C55E]" />
                        <span>
                          Every bill logs{" "}
                          <code className="font-mono text-[#F4F2FA]">
                            inventory_movements
                          </code>{" "}
                          and customer history
                        </span>
                      </li>
                      <li className="flex items-center gap-2">
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#22C55E]" />
                        <span>
                          Public receipt links use hashed SHA-256 tokens with
                          revocation controls
                        </span>
                      </li>
                      <li className="flex items-center gap-2">
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#22C55E]" />
                        <span>
                          Dashboard &amp; Reports reconcile Sales, Purchases &amp;
                          Expenses in your store currency
                        </span>
                      </li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Core Modules Grid */}
        <section id="features" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--brand-text)]">
              Integrated Modules
            </p>
            <h2 className="mt-1.5 text-2xl font-semibold tracking-tight text-[var(--foreground)] sm:text-3xl">
              Built to connect every department on one database
            </h2>
            <p className="mt-2 text-sm text-[var(--slate-secondary)]">
              Stop stitching spreadsheets together. Sales, catalog management,
              inventory control, supplier procurement, expenses, and reporting share
              one live source of truth.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {CORE_MODULES.map((mod) => {
              const Icon = mod.icon;
              return (
                <div
                  key={mod.title}
                  className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 transition-colors hover:border-[var(--border-strong)]"
                >
                  <div
                    className={`mb-3.5 flex h-9 w-9 items-center justify-center rounded-lg ${mod.tone}`}
                  >
                    <Icon className="h-4 w-4" />
                  </div>
                  <h3 className="text-sm font-semibold text-[var(--foreground)]">
                    {mod.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[var(--slate-secondary)]">
                    {mod.description}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Workflow Steps */}
        <section
          id="workflow"
          className="border-y border-[var(--border)] bg-[var(--surface)]"
        >
          <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--brand-text)]">
                How QELANTO Works
              </p>
              <h2 className="mt-1.5 text-2xl font-semibold tracking-tight text-[var(--foreground)] sm:text-3xl">
                From signup to your first printed invoice in minutes
              </h2>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
              {WORKFLOW_STEPS.map((item) => (
                <div
                  key={item.step}
                  className="rounded-xl border border-[var(--border)] bg-[var(--background)] p-5"
                >
                  <span className="font-mono text-xs font-bold text-[var(--brand-text)]">
                    STEP {item.step}
                  </span>
                  <h3 className="mt-2 text-sm font-semibold text-[var(--foreground)]">
                    {item.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[var(--slate-secondary)]">
                    {item.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Supported Industries */}
        <section
          id="industries"
          className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--brand-text)]">
                {BUSINESS_CATEGORY_REGISTRY.length} Supported Industry Verticals
              </p>
              <h2 className="mt-1 text-2xl font-semibold tracking-tight text-[var(--foreground)] sm:text-3xl">
                Dynamic product categories tailored to your trade
              </h2>
            </div>
            <Link
              href="/register"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--brand-text)] hover:underline"
            >
              <span>Configure during onboarding</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {BUSINESS_CATEGORY_REGISTRY.map((cat) => (
              <div
                key={cat.slug}
                className="flex items-start gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4"
              >
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--brand-subtle)] text-[var(--brand-text)]">
                  <CategoryIcon name={cat.icon} className="h-4 w-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <div className="truncate text-sm font-semibold text-[var(--foreground)]">
                      {cat.displayName}
                    </div>
                    <span className="shrink-0 rounded border border-[var(--border)] bg-[var(--surface-muted)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--slate-secondary)]">
                      {cat.defaultProductUnit}
                    </span>
                  </div>
                  <p className="mt-1 line-clamp-2 text-xs text-[var(--slate-secondary)]">
                    {cat.description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Platform Capabilities & Security */}
        <section
          id="platform"
          className="border-y border-[var(--border)] bg-[var(--surface)]"
        >
          <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <div className="rounded-xl border border-[var(--border)] bg-[var(--background)] p-6">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--brand-text)]">
                  <Lock className="h-3.5 w-3.5" />
                  <span>Included Workspace Architecture</span>
                </div>
                <h3 className="mt-2 text-lg font-semibold text-[var(--foreground)]">
                  Core Business OS Capabilities
                </h3>
                <p className="mt-1 text-xs text-[var(--slate-secondary)]">
                  Available in every QELANTO workspace without hidden feature locks.
                </p>
                <ul className="mt-4 space-y-2.5 text-xs text-[var(--foreground)]">
                  {[
                    "Multi-tenant isolation powered by PostgreSQL Row-Level Security",
                    "POS checkout with cart edits, discounts, tax rates & split payments",
                    "Dynamic category seeding & product catalog CRUD with reassignment guards",
                    "Inventory movement audit log & owner negative-stock guardrails",
                    "Suppliers directory, atomic purchase orders & cancellation stock reversal",
                    "Operating expenses & filtered CSV exports for invoices, products & stock",
                  ].map((line) => (
                    <li key={line} className="flex items-start gap-2">
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#16A34A]" />
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-xl border border-[var(--border)] bg-[var(--background)] p-6">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#16A34A]">
                  <MessageSquare className="h-3.5 w-3.5" />
                  <span>Customer Delivery &amp; Integrations</span>
                </div>
                <h3 className="mt-2 text-lg font-semibold text-[var(--foreground)]">
                  Flexible Receipt &amp; Cloud Connections
                </h3>
                <p className="mt-1 text-xs text-[var(--slate-secondary)]">
                  Start immediately with built-in links or enable Meta WhatsApp Cloud API.
                </p>
                <ul className="mt-4 space-y-2.5 text-xs text-[var(--foreground)]">
                  {[
                    "Print-optimized tax invoices (/invoices/[id]/print) with PDF saving",
                    "Hashed SHA-256 public invoice links (/i/[token]) with explicit revocation",
                    "Built-in wa.me WhatsApp sharing immediately after POS checkout",
                    "Optional Meta WhatsApp Cloud Graph API v21.0 automated PDF dispatch",
                    "Bulk spreadsheet (.xlsx / .csv) product and customer onboarding templates",
                    "Configurable store currency, IANA timezone & tax labeling",
                  ].map((line) => (
                    <li key={line} className="flex items-start gap-2">
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--brand-text)]" />
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="text-center">
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--brand-text)]">
              Questions &amp; Answers
            </p>
            <h2 className="mt-1.5 text-2xl font-semibold tracking-tight text-[var(--foreground)] sm:text-3xl">
              Operational details at a glance
            </h2>
          </div>

          <div className="mt-8 space-y-3">
            {FAQS.map((item) => (
              <details
                key={item.q}
                className="group rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 open:border-[var(--border-strong)]"
              >
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-semibold text-[var(--foreground)]">
                  <span>{item.q}</span>
                  <ChevronDown className="h-4 w-4 shrink-0 text-[var(--slate-secondary)] transition-transform group-open:rotate-180" />
                </summary>
                <p className="mt-2.5 border-t border-[var(--border)] pt-2.5 text-xs leading-relaxed text-[var(--slate-secondary)]">
                  {item.a}
                </p>
              </details>
            ))}
          </div>
        </section>

        {/* Contact / Workspace CTA */}
        <section
          id="contact"
          className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8"
        >
          <div className="flex flex-col items-start justify-between gap-6 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-10 lg:flex-row lg:items-center">
            <div className="max-w-2xl space-y-2">
              <h2 className="text-xl font-semibold tracking-tight text-[var(--foreground)] sm:text-2xl">
                Ready to standardize billing and inventory for your store?
              </h2>
              <p className="text-sm text-[var(--slate-secondary)]">
                Create an owner account to configure your business profile in under
                two minutes, or sign in to resume operations.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link
                href="/register"
                className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#7C3AED] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#6D28D9]"
              >
                <span>Create Business Account</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/login"
                className="inline-flex h-10 items-center rounded-lg border border-[var(--border)] bg-[var(--surface)] px-5 text-sm font-semibold text-[var(--foreground)] transition-colors hover:bg-[var(--surface-muted)]"
              >
                Sign in
              </Link>
            </div>
          </div>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
}
