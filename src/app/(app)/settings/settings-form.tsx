"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { updateStoreSettings } from "./actions";
import {
  Building2,
  FileText,
  MessageSquare,
  CheckCircle2,
  AlertCircle,
  Percent,
  Tags,
  Boxes,
  ReceiptText,
  BarChart3,
  ArrowRight,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { FormField, Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/toast";

import type { WhatsAppSetupStatus } from "@/lib/whatsapp/client";

interface Props {
  initialData: {
    businessName: string;
    category: string;
    phone: string;
    email: string;
    address: string;
    city: string;
    state: string;
    pincode: string;
    gstin: string;
    currency: string;
    timezone: string;
    invoicePrefix: string;
    invoiceSequence: number;
    taxRate: number;
    taxLabel: string;
    allowNegativeStock: boolean;
    whatsappConfigured: boolean;
    whatsappStatus?: WhatsAppSetupStatus;
  };
}

export default function SettingsForm({ initialData }: Props) {
  const { toast } = useToast();
  const [businessName, setBusinessName] = useState(initialData.businessName);
  const [phone, setPhone] = useState(initialData.phone);
  const [email, setEmail] = useState(initialData.email);
  const [address, setAddress] = useState(initialData.address);
  const [city, setCity] = useState(initialData.city);
  const [state, setState] = useState(initialData.state);
  const [pincode, setPincode] = useState(initialData.pincode);
  const [gstin, setGstin] = useState(initialData.gstin);
  const [invoicePrefix, setInvoicePrefix] = useState(initialData.invoicePrefix);
  const [taxRate, setTaxRate] = useState(String(initialData.taxRate));
  const [taxLabel, setTaxLabel] = useState(initialData.taxLabel);
  const [allowNegativeStock, setAllowNegativeStock] = useState(
    initialData.allowNegativeStock
  );

  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSuccess(false);
    setError("");
    setLoading(true);

    try {
      const res = await updateStoreSettings({
        businessName,
        phone,
        email,
        address,
        city,
        state,
        pincode,
        gstin,
        invoicePrefix,
        taxRate: parseFloat(taxRate) || 0,
        taxLabel,
        allowNegativeStock,
      });

      if (res.error) {
        setError(res.error);
      } else {
        setSuccess(true);
        toast({
          title: "Settings saved",
          description: "Your business preferences have been updated.",
          variant: "success",
        });
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to save settings.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="max-w-4xl space-y-6">
      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-lg border border-[#DC2626]/25 bg-[var(--danger-subtle)] p-3.5 text-xs text-[#DC2626]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-lg border border-[#16A34A]/25 bg-[var(--success-subtle)] p-3.5 text-xs text-[#16A34A]"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>Business settings updated successfully.</span>
        </div>
      )}

      {/* Store Profile & Tax Info */}
      <Card>
        <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 space-y-0">
          <div className="flex min-w-0 items-center gap-2">
            <Building2 className="h-4 w-4 text-[var(--brand-text)]" />
            <div>
              <CardTitle>Business Profile & Tax Info</CardTitle>
              <CardDescription>
                {initialData.category} &bull; {initialData.currency} &bull;{" "}
                {initialData.timezone}
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField
            label="Business Name"
            htmlFor="settings-business-name"
            required
          >
            <Input
              id="settings-business-name"
              name="businessName"
              autoComplete="organization"
              required
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
            />
          </FormField>

          <FormField label="Business Phone" htmlFor="settings-phone" required>
            <Input
              id="settings-phone"
              name="phone"
              type="tel"
              autoComplete="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="font-mono"
            />
          </FormField>

          <FormField label="Business Email" htmlFor="settings-email">
            <Input
              id="settings-email"
              name="email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </FormField>

          <FormField label="GSTIN" htmlFor="settings-gstin">
            <Input
              id="settings-gstin"
              name="gstin"
              autoComplete="off"
              value={gstin}
              onChange={(e) => setGstin(e.target.value.toUpperCase())}
              placeholder="33AAAAA0000A1Z5"
              className="font-mono uppercase"
            />
          </FormField>

          <FormField
            label="Street Address"
            htmlFor="settings-address"
            className="sm:col-span-2"
          >
            <Input
              id="settings-address"
              name="address"
              autoComplete="street-address"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
            />
          </FormField>

          <FormField label="City" htmlFor="settings-city">
            <Input
              id="settings-city"
              name="city"
              autoComplete="address-level2"
              value={city}
              onChange={(e) => setCity(e.target.value)}
            />
          </FormField>

          <div className="space-y-1">
            <label
              htmlFor="settings-state"
              className="mb-1.5 block text-xs font-medium text-[var(--foreground)]"
            >
              State &amp; PIN
            </label>
            <div className="grid grid-cols-2 gap-2">
              <Input
                id="settings-state"
                name="state"
                autoComplete="address-level1"
                aria-label="State"
                value={state}
                onChange={(e) => setState(e.target.value)}
                placeholder="State"
              />
              <Input
                id="settings-pincode"
                name="pincode"
                autoComplete="postal-code"
                aria-label="PIN code"
                value={pincode}
                onChange={(e) => setPincode(e.target.value)}
                placeholder="PIN"
                className="font-mono"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Invoicing & Inventory Rules */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <FileText className="h-4 w-4 text-[var(--brand-text)]" />
            <CardTitle>Invoicing &amp; Inventory Rules</CardTitle>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <FormField
              label="Invoice Prefix"
              htmlFor="settings-invoice-prefix"
              hint={`Next invoice: ${invoicePrefix}-${String(
                initialData.invoiceSequence
              ).padStart(6, "0")}`}
              required
            >
              <Input
                id="settings-invoice-prefix"
                name="invoicePrefix"
                required
                maxLength={8}
                value={invoicePrefix}
                onChange={(e) =>
                  setInvoicePrefix(e.target.value.toUpperCase())
                }
                className="font-mono uppercase"
              />
            </FormField>

            <FormField label="Tax Rate (%)" htmlFor="settings-tax-rate">
              <div className="relative">
                <Percent
                  className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[var(--slate-secondary)]"
                  aria-hidden="true"
                />
                <Input
                  id="settings-tax-rate"
                  name="taxRate"
                  type="number"
                  step="0.01"
                  min="0"
                  max="100"
                  value={taxRate}
                  onChange={(e) => setTaxRate(e.target.value)}
                  className="pl-9 font-mono tabular-nums"
                />
              </div>
            </FormField>

            <FormField label="Tax Label" htmlFor="settings-tax-label">
              <Input
                id="settings-tax-label"
                name="taxLabel"
                value={taxLabel}
                onChange={(e) => setTaxLabel(e.target.value)}
                placeholder="GST"
              />
            </FormField>
          </div>

          <label
            htmlFor="settings-allow-negative-stock"
            className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]/60 p-4"
          >
            <div>
              <span className="block text-xs font-semibold text-[var(--foreground)]">
                Allow Negative Stock Invoicing
              </span>
              <span className="text-xs text-[var(--slate-secondary)]">
                When disabled, cashiers cannot bill items whose stock count is
                zero.
              </span>
            </div>
            <input
              id="settings-allow-negative-stock"
              name="allowNegativeStock"
              type="checkbox"
              checked={allowNegativeStock}
              onChange={(e) => setAllowNegativeStock(e.target.checked)}
              className="h-5 w-5 rounded accent-[#7C3AED] cursor-pointer"
            />
          </label>
        </CardContent>
      </Card>

      {/* WhatsApp Cloud Integration */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <MessageSquare className="h-4 w-4 text-[#16A34A]" />
              <div>
                <CardTitle>Meta WhatsApp Cloud API Status</CardTitle>
                <CardDescription>
                  Server environment configuration for automated PDF &amp; invoice
                  link dispatch
                </CardDescription>
              </div>
            </div>
            <Badge variant="neutral" className="font-mono">
              v21.0 Cloud Graph
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-col gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]/50 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Badge
                  variant={initialData.whatsappConfigured ? "success" : "warning"}
                >
                  {initialData.whatsappConfigured
                    ? "Connected"
                    : "Configuration Pending"}
                </Badge>
              </div>
              <p className="text-xs text-[var(--slate-secondary)]">
                {initialData.whatsappConfigured
                  ? "Automated PDF & utility template delivery is enabled in POS Billing."
                  : "Add WHATSAPP_PHONE_NUMBER_ID and WHATSAPP_ACCESS_TOKEN in Vercel Environment Variables (and .env.local for local dev), then redeploy/restart."}
              </p>
            </div>
          </div>

          {initialData.whatsappStatus && (
            <div className="space-y-3 rounded-xl border border-[var(--border)] p-4">
              <div className="text-xs font-semibold text-[var(--foreground)]">
                Environment Readiness Checklist
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {[
                  {
                    key: "WHATSAPP_PHONE_NUMBER_ID",
                    ok: initialData.whatsappStatus.phoneNumberIdSet,
                    required: true,
                  },
                  {
                    key: "WHATSAPP_ACCESS_TOKEN",
                    ok: initialData.whatsappStatus.accessTokenSet,
                    required: true,
                  },
                  {
                    key: "WHATSAPP_WEBHOOK_VERIFY_TOKEN",
                    ok: initialData.whatsappStatus.webhookVerifyTokenSet,
                    required: false,
                  },
                  {
                    key: "WHATSAPP_APP_SECRET",
                    ok: initialData.whatsappStatus.appSecretSet,
                    required: false,
                  },
                  {
                    key: "SUPABASE_SERVICE_ROLE_KEY",
                    ok: initialData.whatsappStatus.serviceRoleKeySet,
                    required: false,
                  },
                  {
                    key: "WHATSAPP_BUSINESS_ACCOUNT_ID",
                    ok: initialData.whatsappStatus.businessAccountIdSet,
                    required: false,
                  },
                ].map((item) => (
                  <div
                    key={item.key}
                    className="flex items-center justify-between gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)]/40 px-3 py-2 text-xs"
                  >
                    <span className="truncate font-mono text-[11px] text-[var(--foreground)]">
                      {item.key}
                    </span>
                    <Badge
                      variant={
                        item.ok
                          ? "success"
                          : item.required
                            ? "warning"
                            : "neutral"
                      }
                    >
                      {item.ok
                        ? "Configured"
                        : item.required
                          ? "Required"
                          : "Webhook / Optional"}
                    </Badge>
                  </div>
                ))}
              </div>
              <div className="space-y-1 border-t border-[var(--border)] pt-3 text-[11px] text-[var(--slate-secondary)]">
                <div>
                  <span className="font-semibold text-[var(--foreground)]">
                    Template:
                  </span>{" "}
                  <code className="font-mono">
                    {initialData.whatsappStatus.templateName}
                  </code>{" "}
                  (Meta Utility, language <code className="font-mono">en</code>,
                  Header: <code className="font-mono">DOCUMENT</code>, Body:{" "}
                  <code className="font-mono">{"{{1}} {{2}} {{3}}"}</code> =
                  Customer Name, Invoice Number, Total)
                </div>
                <div>
                  <span className="font-semibold text-[var(--foreground)]">
                    Webhook Endpoint:
                  </span>{" "}
                  <code className="font-mono">/api/whatsapp/webhook</code>
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Connected Store Workflows</CardTitle>
          <CardDescription>
            Jump directly to related catalog, stock policy, POS, and reporting configuration screens.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          <Link
            href="/products?action=categories"
            className="flex items-center justify-between rounded-lg border border-[var(--border)] bg-[var(--surface-muted)]/40 px-3 py-2.5 text-xs font-medium text-[var(--foreground)] transition-colors hover:bg-[var(--surface-muted)]"
          >
            <span className="flex items-center gap-2">
              <Tags className="h-4 w-4 text-[var(--brand-text)]" />
              Product Categories
            </span>
            <ArrowRight className="h-3.5 w-3.5 text-[var(--slate-secondary)]" />
          </Link>
          <Link
            href="/inventory"
            className="flex items-center justify-between rounded-lg border border-[var(--border)] bg-[var(--surface-muted)]/40 px-3 py-2.5 text-xs font-medium text-[var(--foreground)] transition-colors hover:bg-[var(--surface-muted)]"
          >
            <span className="flex items-center gap-2">
              <Boxes className="h-4 w-4 text-[#16A34A]" />
              Stock Policy &amp; Audit
            </span>
            <ArrowRight className="h-3.5 w-3.5 text-[var(--slate-secondary)]" />
          </Link>
          <Link
            href="/billing"
            className="flex items-center justify-between rounded-lg border border-[var(--border)] bg-[var(--surface-muted)]/40 px-3 py-2.5 text-xs font-medium text-[var(--foreground)] transition-colors hover:bg-[var(--surface-muted)]"
          >
            <span className="flex items-center gap-2">
              <ReceiptText className="h-4 w-4 text-[var(--brand-text)]" />
              POS Billing Counter
            </span>
            <ArrowRight className="h-3.5 w-3.5 text-[var(--slate-secondary)]" />
          </Link>
          <Link
            href="/reports"
            className="flex items-center justify-between rounded-lg border border-[var(--border)] bg-[var(--surface-muted)]/40 px-3 py-2.5 text-xs font-medium text-[var(--foreground)] transition-colors hover:bg-[var(--surface-muted)]"
          >
            <span className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-[#D97706]" />
              Reports &amp; Cashflow
            </span>
            <ArrowRight className="h-3.5 w-3.5 text-[var(--slate-secondary)]" />
          </Link>
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button type="submit" variant="primary" size="lg" loading={loading}>
          Save Settings
        </Button>
      </div>
    </form>
  );
}
