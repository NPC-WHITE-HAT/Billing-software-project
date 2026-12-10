import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { AuthShell } from "@/components/auth/auth-shell";
import { AlertCircle, CheckCircle2, ArrowRight } from "lucide-react";

export const metadata = {
  title: "Workspace Connectivity | QELANTO",
};

export default async function SupabaseTestPage() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();

  return (
    <AuthShell
      title="Connectivity Diagnostics"
      subtitle="Supabase authentication & workspace session verification"
    >
      {error ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-lg border border-[#DC2626]/25 bg-[var(--danger-subtle)] p-3.5 text-xs text-[#DC2626]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error.message}</span>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-start gap-2.5 rounded-lg border border-[#16A34A]/25 bg-[var(--success-subtle)] p-3.5 text-xs text-[#16A34A]">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <div className="font-semibold">
                Supabase client initialized successfully
              </div>
              <div className="mt-0.5 text-[var(--slate-secondary)]">
                {data?.claims
                  ? "Authenticated user session detected."
                  : "No active browser session found."}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <Link
              href={data?.claims ? "/dashboard" : "/login"}
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg bg-[#7C3AED] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#6D28D9]"
            >
              <span>{data?.claims ? "Open Dashboard" : "Sign In"}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <Link
              href="/"
              className="inline-flex h-10 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)] px-4 text-xs font-semibold text-[var(--foreground)] transition-colors hover:bg-[var(--surface-muted)]"
            >
              Return Home
            </Link>
          </div>
        </div>
      )}
    </AuthShell>
  );
}
