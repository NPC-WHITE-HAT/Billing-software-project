import { redirect } from "next/navigation";
import { getCurrentBusinessContext } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getWhatsAppSetupStatus } from "@/lib/whatsapp/client";
import { PageHeader } from "@/components/ui/states";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ShieldCheck, User } from "lucide-react";
import BranchManager from "./branch-manager";
import SettingsForm from "./settings-form";

export const metadata = {
  title: "Settings | QELANTO",
};

export default async function SettingsPage() {
  const context = await getCurrentBusinessContext();
  if (!context) {
    redirect("/onboarding");
  }
  if (context.membership.role !== "owner") {
    redirect("/dashboard");
  }

  const whatsappStatus = getWhatsAppSetupStatus();
  const supabase = await createClient();
  const { data: branches } = await supabase
    .from("branches")
    .select("id, name, is_main, phone, address")
    .eq("business_id", context.business.id)
    .order("is_main", { ascending: false });

  const branchList = branches || [];

  return (
    <div className="min-w-0 space-y-6">
      <PageHeader
        title="Business Settings"
        description="Manage business identity, account profile, branches, tax configuration, invoice numbering, and cloud integrations"
      />

      {/* Account & Branches Summary */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2 text-base">
                <User className="h-4 w-4 text-[var(--brand-text)]" />
                Account &amp; Workspace Role
              </CardTitle>
              <Badge variant="brand" className="capitalize">
                <ShieldCheck className="h-3 w-3" />
                {context.membership.role}
              </Badge>
            </div>
            <CardDescription>
              Authenticated workspace administrator details
            </CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
            <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-muted)]/40 p-3">
              <div className="text-[var(--slate-secondary)]">Account Holder</div>
              <div className="mt-1 font-semibold text-[var(--foreground)]">
                {context.user.fullName}
              </div>
            </div>
            <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-muted)]/40 p-3">
              <div className="text-[var(--slate-secondary)]">Login Email</div>
              <div className="mt-1 truncate font-mono text-[var(--foreground)]">
                {context.user.email}
              </div>
            </div>
          </CardContent>
        </Card>

        <BranchManager
          initialBranches={branchList}
          businessName={context.business.name}
          currency={context.business.currency}
        />
      </div>

      <SettingsForm
        initialData={{
          businessName: context.business.name,
          category: context.business.category,
          phone: context.business.phone || "",
          email: context.business.email || "",
          address: context.business.address || "",
          city: context.business.city || "",
          state: context.business.state || "",
          pincode: context.business.pincode || "",
          gstin: context.business.gstin || "",
          currency: context.business.currency,
          timezone: context.business.timezone,
          invoicePrefix: context.settings.invoicePrefix,
          invoiceSequence: context.settings.invoiceSequence,
          taxRate: context.settings.taxRate,
          taxLabel: context.settings.taxLabel,
          allowNegativeStock: context.settings.allowNegativeStock,
          whatsappConfigured: whatsappStatus.configured,
          whatsappStatus,
        }}
      />
    </div>
  );
}
