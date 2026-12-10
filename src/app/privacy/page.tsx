import type { Metadata } from "next";
import Link from "next/link";
import {
  PublicFooter,
  PublicHeader,
} from "@/components/marketing/public-chrome";

export const metadata: Metadata = {
  title: "Privacy Policy | QELANTO Business OS",
  description: "Data isolation and privacy practices for QELANTO workspaces.",
};

export default function PrivacyPolicyPage() {
  return (
    <div className="flex min-h-screen flex-col bg-[var(--background)] text-[var(--foreground)]">
      <PublicHeader />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-12 sm:px-6 sm:py-16">
        <div className="space-y-2 border-b border-[var(--border)] pb-6">
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--brand-text)]">
            Legal &amp; Governance
          </p>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Privacy Policy
          </h1>
          <p className="text-xs text-[var(--slate-secondary)]">
            QELANTO Business OS &bull; Tenant Isolation &amp; Data Handling
          </p>
        </div>

        <div className="mt-8 space-y-6 text-sm leading-relaxed text-[var(--slate-secondary)]">
          <section className="space-y-2">
            <h2 className="text-base font-semibold text-[var(--foreground)]">
              1. Workspace Data Ownership &amp; Tenant Isolation
            </h2>
            <p>
              Business owners retain full ownership of their catalog items,
              customer profiles, invoices, supplier purchase orders, and expense
              ledgers. All workspace data is scoped strictly to your business
              identifier via database Row-Level Security (RLS) policies and
              authenticated session checks.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-[var(--foreground)]">
              2. Customer Contact &amp; WhatsApp Receipt Consent
            </h2>
            <p>
              QELANTO records explicit WhatsApp consent flags per customer record
              and generates public invoice viewing links using hashed SHA-256
              access tokens that owners and admins can regenerate or revoke at any
              time.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-[var(--foreground)]">
              3. Security &amp; Access Controls
            </h2>
            <p>
              Sensitive credentials and API tokens are stored in protected server
              environment configuration and never exposed to unauthenticated browser
              clients.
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
