import type { Metadata } from "next";
import Link from "next/link";
import {
  PublicFooter,
  PublicHeader,
} from "@/components/marketing/public-chrome";

export const metadata: Metadata = {
  title: "Terms of Service | QELANTO Business OS",
  description: "Workspace usage and operational terms for QELANTO.",
};

export default function TermsOfServicePage() {
  return (
    <div className="flex min-h-screen flex-col bg-[var(--background)] text-[var(--foreground)]">
      <PublicHeader />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-12 sm:px-6 sm:py-16">
        <div className="space-y-2 border-b border-[var(--border)] pb-6">
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--brand-text)]">
            Legal &amp; Governance
          </p>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Terms of Service
          </h1>
          <p className="text-xs text-[var(--slate-secondary)]">
            QELANTO Business OS &bull; Operational Workspace Terms
          </p>
        </div>

        <div className="mt-8 space-y-6 text-sm leading-relaxed text-[var(--slate-secondary)]">
          <section className="space-y-2">
            <h2 className="text-base font-semibold text-[var(--foreground)]">
              1. Account Responsibility
            </h2>
            <p>
              Business owners are responsible for maintaining authorized user
              access, configuring accurate regional tax rates, invoice prefixes,
              and currency settings, and safeguarding workspace login
              credentials.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-[var(--foreground)]">
              2. Financial &amp; Regulatory Records
            </h2>
            <p>
              QELANTO provides invoicing, inventory movement tracking, supplier
              procurement, and expense ledgers as operational software tools. Each
              business remains responsible for compliance with local tax, GST/VAT,
              and accounting retention requirements.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-[var(--foreground)]">
              3. Optional External Integrations
            </h2>
            <p>
              Optional cloud messaging features such as Meta WhatsApp Cloud Graph
              API require the store owner&apos;s own verified Meta configuration
              and adhere to customer messaging consent preferences.
            </p>
          </section>
        </div>

        <div className="mt-10 border-t border-[var(--border)] pt-6">
          <Link
            href="/"
            className="text-xs font-semibold text-[var(--brand-text)] hover:underline"
          >
            &larr; Return to QELANTO Home
          </Link>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
