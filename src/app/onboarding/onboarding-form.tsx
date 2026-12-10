"use client";

import { useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { createBusinessOnboarding } from "./actions";
import { createClient } from "@/lib/supabase/client";
import { useTheme } from "@/components/theme/theme-provider";
import {
  BUSINESS_CATEGORY_REGISTRY,
  DEFAULT_BUSINESS_CURRENCY,
  DEFAULT_BUSINESS_TIMEZONE,
  SUPPORTED_CURRENCIES,
  SUPPORTED_TIMEZONES,
  getBusinessCategoryBySlug,
  type BusinessCategorySlug,
} from "@/lib/categories/registry";
import { CategoryIcon } from "@/components/categories/category-icon";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { FormField, Input } from "@/components/ui/input";
import { SearchInput } from "@/components/ui/search-input";
import { Select } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import {
  AlertCircle,
  ArrowRight,
  Boxes,
  Building2,
  Check,
  CheckCircle2,
  FileText,
  Layers,
  LogOut,
  MapPin,
  Moon,
  Percent,
  Phone,
  Sun,
  Tags,
} from "lucide-react";

interface Props {
  userEmail: string;
}

const TAX_PRESET_CHIPS = [0, 5, 12, 18, 28] as const;

function formatModuleBadge(moduleKey: string): string {
  return moduleKey
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

export default function OnboardingForm({ userEmail }: Props) {
  const router = useRouter();
  const { isDark, toggleTheme } = useTheme();

  const [selectedSlug, setSelectedSlug] = useState<BusinessCategorySlug | null>(
    null
  );
  const [industryQuery, setIndustryQuery] = useState("");

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState(userEmail);
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [pincode, setPincode] = useState("");
  const [gstin, setGstin] = useState("");
  const [currency, setCurrency] = useState<string>(DEFAULT_BUSINESS_CURRENCY);
  const [timezone, setTimezone] = useState<string>(DEFAULT_BUSINESS_TIMEZONE);
  const [invoicePrefix, setInvoicePrefix] = useState("INV");
  const [prefixCustomized, setPrefixCustomized] = useState(false);
  const [taxRate, setTaxRate] = useState("0");

  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [success, setSuccess] = useState(false);

  const selectedCategory = useMemo(() => {
    return selectedSlug ? getBusinessCategoryBySlug(selectedSlug) : null;
  }, [selectedSlug]);

  const filteredCategories = useMemo(() => {
    const q = industryQuery.trim().toLowerCase();
    if (!q) return BUSINESS_CATEGORY_REGISTRY;
    return BUSINESS_CATEGORY_REGISTRY.filter(
      (cat) =>
        cat.displayName.toLowerCase().includes(q) ||
        cat.description.toLowerCase().includes(q) ||
        cat.exampleBusinessName.toLowerCase().includes(q)
    );
  }, [industryQuery]);

  function handleSelectCategory(slug: BusinessCategorySlug) {
    setSelectedSlug(slug);
    setErrorMessage("");
    const def = getBusinessCategoryBySlug(slug);
    if (!prefixCustomized) {
      setInvoicePrefix(def.suggestedInvoicePrefix);
    }
  }

  async function handleSignOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setErrorMessage("");

    if (!selectedSlug || !selectedCategory) {
      setErrorMessage(
        "Please select your business category before completing setup."
      );
      return;
    }

    if (!name.trim() || name.trim().length < 2) {
      setErrorMessage("Please enter a valid business or store name.");
      return;
    }

    if (!phone.trim() || phone.trim().length < 7) {
      setErrorMessage("Please enter a valid contact phone number.");
      return;
    }

    const parsedTax = parseFloat(taxRate);
    if (
      taxRate.trim() !== "" &&
      (!Number.isFinite(parsedTax) || parsedTax < 0 || parsedTax > 100)
    ) {
      setErrorMessage("Default tax rate must be between 0 and 100%.");
      return;
    }

    setLoading(true);

    try {
      const res = await createBusinessOnboarding({
        name,
        categorySlug: selectedCategory.slug,
        category: selectedCategory.displayName,
        phone,
        email,
        address,
        city,
        state,
        pincode,
        gstin,
        invoicePrefix,
        taxRate: Number.isFinite(parsedTax) ? parsedTax : 0,
        currency,
        timezone,
      });

      if (res.error) {
        setErrorMessage(res.error);
        setLoading(false);
        return;
      }

      setSuccess(true);
      router.push("/dashboard");
      router.refresh();
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "Failed to set up business workspace."
      );
      setLoading(false);
    }
  }

  return (
    <div className="space-y-4">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-xs font-medium text-[var(--slate-secondary)] hover:text-[var(--foreground)]"
        >
          <span className="h-6 w-6 overflow-hidden rounded-md border border-[var(--border)] bg-[var(--surface)]">
            <Image
              src="/logo.jpg"
              alt="QELANTO"
              width={24}
              height={24}
              className="h-full w-full object-cover"
            />
          </span>
          <span>QELANTO Business OS</span>
        </Link>

        <div className="flex items-center gap-2">
          <span className="hidden text-xs text-[var(--slate-secondary)] sm:inline">
            Signed in as{" "}
            <strong className="font-medium text-[var(--foreground)]">
              {userEmail}
            </strong>
          </span>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--slate-secondary)] transition-colors hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)] cursor-pointer"
          >
            {isDark ? (
              <Sun className="h-3.5 w-3.5 text-amber-400" />
            ) : (
              <Moon className="h-3.5 w-3.5" />
            )}
          </button>
          <Button
            variant="outline"
            size="sm"
            onClick={handleSignOut}
            leftIcon={<LogOut className="h-3.5 w-3.5" />}
          >
            Sign out
          </Button>
        </div>
      </div>

      <Card className="shadow-sm">
        <CardContent className="p-5 sm:p-8">
          {/* Header */}
          <div className="mb-8 border-b border-[var(--border)] pb-6 text-center">
            <div className="mb-3 inline-flex h-14 w-14 items-center justify-center overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)] shadow-xs">
              <Image
                src="/logo.jpg"
                alt="Qelanto Logo"
                width={56}
                height={56}
                className="h-full w-full object-cover"
                priority
              />
            </div>
            <p className="text-xs font-bold uppercase tracking-widest text-[var(--brand-text)]">
              Workspace Initialization
            </p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[var(--foreground)] sm:text-3xl">
              Set Up Your Business Workspace
            </h1>
            <p className="mx-auto mt-1.5 max-w-xl text-sm text-[var(--slate-secondary)]">
              Choose your industry vertical to configure tailored product
              defaults, stock tracking policies, and starter product categories.
            </p>
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="mb-6 flex items-start gap-3 rounded-xl border border-[#DC2626]/25 bg-[var(--danger-subtle)] p-4 text-sm text-[#DC2626]"
            >
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {success && (
            <div
              role="status"
              className="mb-6 flex items-start gap-3 rounded-xl border border-[#16A34A]/25 bg-[var(--success-subtle)] p-4 text-sm text-[#16A34A]"
            >
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
              <span>
                Workspace created successfully! Launching your dashboard...
              </span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-8">
            {/* Step 1: Industry Selection */}
            <section
              aria-labelledby="onboarding-category-heading"
              className="space-y-4"
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2
                    id="onboarding-category-heading"
                    className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--brand-text)]"
                  >
                    <Layers className="h-4 w-4" />
                    <span>1. Select Business Category *</span>
                  </h2>
                  <p className="mt-0.5 text-xs text-[var(--slate-secondary)]">
                    All {BUSINESS_CATEGORY_REGISTRY.length} supported retail,
                    clinic, food, pharmacy, wholesale, and specialty verticals
                  </p>
                </div>

                <SearchInput
                  value={industryQuery}
                  onChange={setIndustryQuery}
                  placeholder="Filter industries..."
                  aria-label="Filter business categories"
                  className="w-full sm:w-64"
                />
              </div>

              {filteredCategories.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[var(--border)] bg-[var(--surface-muted)]/40 p-6 text-center text-xs text-[var(--slate-secondary)]">
                  No business categories match &ldquo;{industryQuery}&rdquo;. Try
                  another keyword or choose Other Retail.
                </div>
              ) : (
                <div
                  role="radiogroup"
                  aria-label="Business category"
                  className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3"
                >
                  {filteredCategories.map((cat) => {
                    const isSelected = selectedSlug === cat.slug;
                    return (
                      <button
                        key={cat.slug}
                        type="button"
                        role="radio"
                        aria-checked={isSelected}
                        onClick={() => handleSelectCategory(cat.slug)}
                        className={cn(
                          "group relative flex flex-col justify-between rounded-xl border p-4 text-left transition-colors cursor-pointer",
                          isSelected
                            ? "border-[#7C3AED] bg-[var(--brand-subtle)] ring-2 ring-[#7C3AED]/20"
                            : "border-[var(--border)] bg-[var(--surface)] hover:border-[#7C3AED]/50 hover:bg-[var(--surface-hover)]"
                        )}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div
                            className={cn(
                              "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border transition-colors",
                              isSelected
                                ? "border-[#7C3AED] bg-[#7C3AED] text-white"
                                : "border-[var(--border)] bg-[var(--surface-muted)] text-[var(--foreground)] group-hover:text-[var(--brand-text)]"
                            )}
                          >
                            <CategoryIcon name={cat.icon} className="h-4 w-4" />
                          </div>
                          {isSelected && (
                            <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#7C3AED] text-white">
                              <Check className="h-3 w-3" />
                            </span>
                          )}
                        </div>

                        <div className="mt-3">
                          <div className="text-sm font-semibold text-[var(--foreground)]">
                            {cat.displayName}
                          </div>
                          <p className="mt-1 text-xs leading-relaxed text-[var(--slate-secondary)]">
                            {cat.description}
                          </p>
                        </div>

                        <div className="mt-3 border-t border-[var(--border)] pt-2 text-[11px] font-medium text-[var(--slate-secondary)]">
                          {cat.exampleBusinessName}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Dynamic Industry Setup Summary Card */}
              {selectedCategory ? (
                <div className="rounded-xl border border-[#7C3AED]/25 bg-[var(--surface-muted)]/50 p-4 sm:p-5">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#7C3AED] text-white">
                        <CategoryIcon
                          name={selectedCategory.icon}
                          className="h-4 w-4"
                        />
                      </div>
                      <div>
                        <h3 className="text-sm font-semibold text-[var(--foreground)]">
                          {selectedCategory.displayName} Configuration Preview
                        </h3>
                        <p className="text-xs text-[var(--slate-secondary)]">
                          Applied automatically on workspace creation
                        </p>
                      </div>
                    </div>
                    <Badge variant="brand" className="w-fit font-mono">
                      Default Unit: {selectedCategory.defaultProductUnit}
                    </Badge>
                  </div>

                  <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
                    {/* Inventory Capabilities */}
                    <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3">
                      <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--slate-secondary)]">
                        <Boxes className="h-3.5 w-3.5 text-[var(--brand-text)]" />
                        <span>Inventory &amp; Stock Mode</span>
                      </div>
                      <ul className="space-y-1 text-xs text-[var(--slate-secondary)]">
                        <li>
                          &bull; Quantities:{" "}
                          <span className="font-medium text-[var(--foreground)]">
                            {selectedCategory.defaultInventoryCapabilities
                              .allowDecimalQuantity
                              ? `Decimal (${selectedCategory.supportedUnits.join(", ")})`
                              : `Whole units (${selectedCategory.supportedUnits.join(", ")})`}
                          </span>
                        </li>
                        <li>
                          &bull; Low-stock threshold:{" "}
                          <span className="font-mono font-medium text-[var(--foreground)]">
                            {
                              selectedCategory.defaultInventoryCapabilities
                                .defaultLowStockThreshold
                            }{" "}
                            {selectedCategory.defaultProductUnit}
                          </span>
                        </li>
                        {selectedCategory.defaultInventoryCapabilities
                          .supportVariants && (
                          <li>
                            &bull; Variant / size / shade attributes recommended
                          </li>
                        )}
                        {selectedCategory.defaultInventoryCapabilities
                          .supportBatchExpiry && (
                          <li>
                            &bull; Batch &amp; expiry tracking recommended
                          </li>
                        )}
                        {selectedCategory.defaultInventoryCapabilities
                          .supportSerialNumbers && (
                          <li>
                            &bull; Serial / IMEI unit tracking recommended
                          </li>
                        )}
                      </ul>
                    </div>

                    {/* Product Attributes */}
                    <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3">
                      <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--slate-secondary)]">
                        <Tags className="h-3.5 w-3.5 text-[var(--brand-text)]" />
                        <span>Key Product Attributes</span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {selectedCategory.defaultProductAttributes.map(
                          (attr) => (
                            <span
                              key={attr.key}
                              title={attr.placeholder}
                              className="rounded-md border border-[var(--border)] bg-[var(--surface-muted)] px-2 py-0.5 text-[11px] font-medium text-[var(--foreground)]"
                            >
                              {attr.label}
                            </span>
                          )
                        )}
                      </div>
                      <div className="mt-2.5 text-[11px] text-[var(--slate-secondary)]">
                        Modules:{" "}
                        {selectedCategory.defaultIndustryModules
                          .map(formatModuleBadge)
                          .join(", ")}
                      </div>
                    </div>

                    {/* Starter Categories */}
                    <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3">
                      <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--slate-secondary)]">
                        <Layers className="h-3.5 w-3.5 text-[var(--brand-text)]" />
                        <span>Starter Product Categories</span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {selectedCategory.defaultStarterProductCategories.map(
                          (starter) => (
                            <Badge
                              key={starter.name}
                              variant="success"
                              title={starter.description}
                            >
                              {starter.name}
                            </Badge>
                          )
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-[var(--border)] bg-[var(--surface-muted)]/40 px-4 py-3 text-xs text-[var(--slate-secondary)]">
                  Select a category above to preview starter product categories,
                  default stock unit, and recommended setup options.
                </div>
              )}
            </section>

            {/* Step 2: Store Profile */}
            <section className="space-y-4 border-t border-[var(--border)] pt-6">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--brand-text)]">
                <Building2 className="h-4 w-4" />
                <span>2. Business Profile &amp; Main Branch</span>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField
                  label="Business / Store Name"
                  htmlFor="onboarding-business-name"
                  required
                >
                  <Input
                    id="onboarding-business-name"
                    name="name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={
                      selectedCategory?.exampleBusinessName ||
                      "e.g. Sri Sai Enterprises"
                    }
                  />
                </FormField>

                <FormField
                  label="Phone Number"
                  htmlFor="onboarding-phone"
                  required
                >
                  <div className="relative">
                    <Phone className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[var(--slate-secondary)]" />
                    <Input
                      id="onboarding-phone"
                      name="phone"
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+91 98765 43210"
                      className="pl-9 font-mono"
                    />
                  </div>
                </FormField>

                <div className="sm:col-span-2">
                  <FormField
                    label="Billing Email"
                    htmlFor="onboarding-email"
                  >
                    <Input
                      id="onboarding-email"
                      name="email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="billing@yourbusiness.com"
                    />
                  </FormField>
                </div>
              </div>
            </section>

            {/* Step 3: Address & Tax ID */}
            <section className="space-y-4 border-t border-[var(--border)] pt-6">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--brand-text)]">
                <MapPin className="h-4 w-4" />
                <span>3. Store Address &amp; Tax Registration</span>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <div className="sm:col-span-2 lg:col-span-3">
                  <FormField
                    label="Street Address"
                    htmlFor="onboarding-address"
                  >
                    <Input
                      id="onboarding-address"
                      name="address"
                      type="text"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="No. 12, Commercial Complex, Main Road"
                    />
                  </FormField>
                </div>

                <FormField label="City / Town" htmlFor="onboarding-city">
                  <Input
                    id="onboarding-city"
                    name="city"
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="e.g. Coimbatore"
                  />
                </FormField>

                <FormField label="State / Region" htmlFor="onboarding-state">
                  <Input
                    id="onboarding-state"
                    name="state"
                    type="text"
                    value={state}
                    onChange={(e) => setState(e.target.value)}
                    placeholder="e.g. Tamil Nadu"
                  />
                </FormField>

                <FormField
                  label="Postal / PIN Code"
                  htmlFor="onboarding-pincode"
                >
                  <Input
                    id="onboarding-pincode"
                    name="pincode"
                    type="text"
                    value={pincode}
                    onChange={(e) => setPincode(e.target.value)}
                    placeholder="641001"
                    className="font-mono"
                  />
                </FormField>

                <div className="sm:col-span-2 lg:col-span-3">
                  <FormField
                    label="Tax ID / GSTIN (Optional)"
                    htmlFor="onboarding-gstin"
                  >
                    <Input
                      id="onboarding-gstin"
                      name="gstin"
                      type="text"
                      value={gstin}
                      onChange={(e) => setGstin(e.target.value.toUpperCase())}
                      placeholder="33AAAAA0000A1Z5"
                      className="font-mono uppercase"
                    />
                  </FormField>
                </div>
              </div>
            </section>

            {/* Step 4: Billing & Regional Defaults */}
            <section className="space-y-4 border-t border-[var(--border)] pt-6">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--brand-text)]">
                <FileText className="h-4 w-4" />
                <span>4. Billing &amp; Regional Defaults</span>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField label="Currency" htmlFor="onboarding-currency">
                  <Select
                    id="onboarding-currency"
                    name="currency"
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value)}
                  >
                    {SUPPORTED_CURRENCIES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.label}
                      </option>
                    ))}
                  </Select>
                </FormField>

                <FormField label="Timezone" htmlFor="onboarding-timezone">
                  <Select
                    id="onboarding-timezone"
                    name="timezone"
                    value={timezone}
                    onChange={(e) => setTimezone(e.target.value)}
                  >
                    {SUPPORTED_TIMEZONES.map((tz) => (
                      <option key={tz.value} value={tz.value}>
                        {tz.label}
                      </option>
                    ))}
                  </Select>
                </FormField>

                <FormField
                  label="Invoice Number Prefix"
                  htmlFor="onboarding-invoice-prefix"
                  hint={`Invoices will be numbered as: ${invoicePrefix || "INV"}-000001`}
                  required
                >
                  <Input
                    id="onboarding-invoice-prefix"
                    name="invoicePrefix"
                    type="text"
                    required
                    maxLength={12}
                    value={invoicePrefix}
                    onChange={(e) => {
                      setPrefixCustomized(true);
                      setInvoicePrefix(e.target.value.toUpperCase());
                    }}
                    placeholder="INV"
                    className="font-mono uppercase"
                  />
                </FormField>

                <div>
                  <FormField
                    label="Default Store Tax Rate (%)"
                    htmlFor="onboarding-tax-rate"
                  >
                    <div className="relative">
                      <Percent className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[var(--slate-secondary)]" />
                      <Input
                        id="onboarding-tax-rate"
                        name="taxRate"
                        type="number"
                        min="0"
                        max="100"
                        step="0.01"
                        value={taxRate}
                        onChange={(e) => setTaxRate(e.target.value)}
                        placeholder="0"
                        className="pl-9 font-mono tabular-nums"
                      />
                    </div>
                  </FormField>
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    {TAX_PRESET_CHIPS.map((preset) => {
                      const isActive = Number(taxRate) === preset;
                      return (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setTaxRate(String(preset))}
                          className={cn(
                            "rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer",
                            isActive
                              ? "border-[#7C3AED] bg-[var(--brand-subtle)] text-[var(--brand-text)]"
                              : "border-[var(--border)] bg-[var(--surface-muted)]/60 text-[var(--slate-secondary)] hover:text-[var(--foreground)]"
                          )}
                        >
                          {preset === 0 ? "0% (Exempt)" : `${preset}%`}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </section>

            <Button
              type="submit"
              variant="primary"
              size="lg"
              loading={loading}
              className="w-full"
              rightIcon={<ArrowRight className="h-4 w-4" />}
            >
              Complete Onboarding &amp; Enter OS
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
