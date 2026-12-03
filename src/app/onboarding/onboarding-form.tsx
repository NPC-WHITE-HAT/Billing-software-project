"use client";

import { useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { createBusinessOnboarding } from "./actions";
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
import {
  AlertCircle,
  ArrowRight,
  Boxes,
  Building2,
  Check,
  CheckCircle2,
  FileText,
  Layers,
  Loader2,
  MapPin,
  Percent,
  Phone,
  Search,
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

  const [selectedSlug, setSelectedSlug] = useState<BusinessCategorySlug | null>(null);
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

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setErrorMessage("");

    if (!selectedSlug || !selectedCategory) {
      setErrorMessage("Please select your business category before completing setup.");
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
    if (taxRate.trim() !== "" && (!Number.isFinite(parsedTax) || parsedTax < 0 || parsedTax > 100)) {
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
        err instanceof Error ? err.message : "Failed to set up business workspace."
      );
      setLoading(false);
    }
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xl sm:p-8">
      {/* Header */}
      <div className="mb-8 border-b border-slate-200 pb-6 text-center">
        <div className="mb-3 inline-flex h-16 w-16 items-center justify-center overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <Image
            src="/logo.jpg"
            alt="Qelanto Logo"
            width={64}
            height={64}
            className="h-full w-full object-cover"
            priority
          />
        </div>
        <p className="text-sm font-semibold text-blue-600">Qelanto Business OS</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          Set Up Your Business Workspace
        </h1>
        <p className="mt-1.5 text-sm text-slate-500">
          Choose your industry to configure tailored product defaults, inventory tracking, and starter categories.
        </p>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="mb-6 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {success && (
        <div
          role="status"
          className="mb-6 flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800"
        >
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
          <span>Workspace created successfully! Launching your dashboard...</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-8">
        {/* Step 1: 13-Category Industry Selection */}
        <section aria-labelledby="onboarding-category-heading" className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2
                id="onboarding-category-heading"
                className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-blue-700"
              >
                <Layers className="h-4 w-4" />
                <span>1. Select Business Category *</span>
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                All 13 supported retail, food, pharmacy, wholesale, and specialty verticals
              </p>
            </div>

            <div className="relative w-full sm:w-64">
              <Search
                className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="search"
                value={industryQuery}
                onChange={(e) => setIndustryQuery(e.target.value)}
                placeholder="Filter industries..."
                aria-label="Filter business categories"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs text-slate-800 placeholder-slate-400 transition focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/10"
              />
            </div>
          </div>

          {filteredCategories.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center text-xs text-slate-500">
              No business categories match &ldquo;{industryQuery}&rdquo;. Try another keyword or choose Other Retail.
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
                    className={`group relative flex flex-col justify-between rounded-xl border p-4 text-left transition ${
                      isSelected
                        ? "border-blue-600 bg-blue-50/70 ring-2 ring-blue-500/20"
                        : "border-slate-200 bg-white hover:border-blue-300 hover:bg-slate-50/80"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border transition ${
                          isSelected
                            ? "border-blue-200 bg-blue-600 text-white"
                            : "border-slate-200 bg-slate-50 text-slate-700 group-hover:border-blue-200 group-hover:text-blue-700"
                        }`}
                      >
                        <CategoryIcon name={cat.icon} className="h-4 w-4" />
                      </div>
                      {isSelected && (
                        <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-blue-600 text-white">
                          <Check className="h-3 w-3" />
                        </span>
                      )}
                    </div>

                    <div className="mt-3">
                      <div className="text-sm font-semibold text-slate-900">
                        {cat.displayName}
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-slate-500">
                        {cat.description}
                      </p>
                    </div>

                    <div className="mt-3 border-t border-slate-100 pt-2 text-[11px] font-medium text-slate-500">
                      {cat.exampleBusinessName}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* Dynamic Industry Setup Summary Card */}
          {selectedCategory ? (
            <div className="rounded-xl border border-blue-200 bg-slate-50 p-4 sm:p-5">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-white">
                    <CategoryIcon name={selectedCategory.icon} className="h-4 w-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      {selectedCategory.displayName} Configuration Preview
                    </h3>
                    <p className="text-xs text-slate-500">
                      Applied automatically on workspace creation
                    </p>
                  </div>
                </div>
                <span className="w-fit rounded-md border border-blue-200 bg-white px-2.5 py-1 font-mono text-[11px] font-semibold text-blue-700">
                  Default Unit: {selectedCategory.defaultProductUnit}
                </span>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
                {/* Inventory Capabilities */}
                <div className="rounded-lg border border-slate-200 bg-white p-3">
                  <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                    <Boxes className="h-3.5 w-3.5 text-blue-600" />
                    <span>Inventory &amp; Stock Mode</span>
                  </div>
                  <ul className="space-y-1 text-xs text-slate-600">
                    <li>
                      • Quantities:{" "}
                      <span className="font-medium text-slate-900">
                        {selectedCategory.defaultInventoryCapabilities.allowDecimalQuantity
                          ? `Decimal (${selectedCategory.supportedUnits.join(", ")})`
                          : `Whole units (${selectedCategory.supportedUnits.join(", ")})`}
                      </span>
                    </li>
                    <li>
                      • Low-stock threshold default:{" "}
                      <span className="font-mono font-medium text-slate-900">
                        {selectedCategory.defaultInventoryCapabilities.defaultLowStockThreshold}{" "}
                        {selectedCategory.defaultProductUnit}
                      </span>
                    </li>
                    {selectedCategory.defaultInventoryCapabilities.supportVariants && (
                      <li>• Variant / size / shade attributes recommended</li>
                    )}
                    {selectedCategory.defaultInventoryCapabilities.supportBatchExpiry && (
                      <li>• Batch &amp; expiry tracking recommended</li>
                    )}
                    {selectedCategory.defaultInventoryCapabilities.supportSerialNumbers && (
                      <li>• Serial / IMEI unit tracking recommended</li>
                    )}
                  </ul>
                </div>

                {/* Product Attributes */}
                <div className="rounded-lg border border-slate-200 bg-white p-3">
                  <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                    <Tags className="h-3.5 w-3.5 text-blue-600" />
                    <span>Key Product Attributes</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {selectedCategory.defaultProductAttributes.map((attr) => (
                      <span
                        key={attr.key}
                        title={attr.placeholder}
                        className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-700"
                      >
                        {attr.label}
                      </span>
                    ))}
                  </div>
                  <div className="mt-2.5 text-[11px] text-slate-500">
                    Modules:{" "}
                    {selectedCategory.defaultIndustryModules
                      .map(formatModuleBadge)
                      .join(", ")}
                  </div>
                </div>

                {/* Starter Categories */}
                <div className="rounded-lg border border-slate-200 bg-white p-3">
                  <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                    <Layers className="h-3.5 w-3.5 text-blue-600" />
                    <span>Starter Product Categories</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {selectedCategory.defaultStarterProductCategories.map((starter) => (
                      <span
                        key={starter.name}
                        title={starter.description}
                        className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-800"
                      >
                        {starter.name}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-3 text-xs text-slate-600">
              Select a category above to preview starter product categories, default stock unit, and recommended setup options.
            </div>
          )}
        </section>

        {/* Step 2: Store Profile */}
        <section className="space-y-4 border-t border-slate-200 pt-6">
          <div className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-blue-700">
            <Building2 className="h-4 w-4" />
            <span>2. Business Profile</span>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="onboarding-business-name"
                className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-slate-700"
              >
                Business / Store Name *
              </label>
              <input
                id="onboarding-business-name"
                name="name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={
                  selectedCategory?.exampleBusinessName || "e.g. Sri Sai Enterprises"
                }
                className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-900 placeholder-slate-400 transition focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/10"
              />
            </div>

            <div>
              <label
                htmlFor="onboarding-phone"
                className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-slate-700"
              >
                Phone Number *
              </label>
              <div className="relative">
                <Phone className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                <input
                  id="onboarding-phone"
                  name="phone"
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                  className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-sm text-slate-900 placeholder-slate-400 transition focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/10"
                />
              </div>
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="onboarding-email"
                className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-slate-700"
              >
                Billing Email
              </label>
              <input
                id="onboarding-email"
                name="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="billing@yourbusiness.com"
                className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-900 placeholder-slate-400 transition focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/10"
              />
            </div>
          </div>
        </section>

        {/* Step 3: Address & Tax ID */}
        <section className="space-y-4 border-t border-slate-200 pt-6">
          <div className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-blue-700">
            <MapPin className="h-4 w-4" />
            <span>3. Store Address &amp; Tax Registration</span>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="sm:col-span-2 lg:col-span-3">
              <label
                htmlFor="onboarding-address"
                className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-slate-700"
              >
                Street Address
              </label>
              <input
                id="onboarding-address"
                name="address"
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="No. 12, Commercial Complex, Main Road"
                className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-900 placeholder-slate-400 transition focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/10"
              />
            </div>

            <div>
              <label
                htmlFor="onboarding-city"
                className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-slate-700"
              >
                City / Town
              </label>
              <input
                id="onboarding-city"
                name="city"
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="e.g. Coimbatore"
                className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-900 placeholder-slate-400 transition focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/10"
              />
            </div>

            <div>
              <label
                htmlFor="onboarding-state"
                className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-slate-700"
              >
                State / Region
              </label>
              <input
                id="onboarding-state"
                name="state"
                type="text"
                value={state}
                onChange={(e) => setState(e.target.value)}
                placeholder="e.g. Tamil Nadu"
                className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-900 placeholder-slate-400 transition focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/10"
              />
            </div>

            <div>
              <label
                htmlFor="onboarding-pincode"
                className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-slate-700"
              >
                Postal / PIN Code
              </label>
              <input
                id="onboarding-pincode"
                name="pincode"
                type="text"
                value={pincode}
                onChange={(e) => setPincode(e.target.value)}
                placeholder="641001"
                className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-900 placeholder-slate-400 transition focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/10"
              />
            </div>

            <div className="sm:col-span-2 lg:col-span-3">
              <label
                htmlFor="onboarding-gstin"
                className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-slate-700"
              >
                Tax ID / GSTIN (Optional)
              </label>
              <input
                id="onboarding-gstin"
                name="gstin"
                type="text"
                value={gstin}
                onChange={(e) => setGstin(e.target.value.toUpperCase())}
                placeholder="33AAAAA0000A1Z5"
                className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 font-mono text-sm text-slate-900 placeholder-slate-400 transition focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/10"
              />
            </div>
          </div>
        </section>

        {/* Step 4: Billing & Regional Defaults */}
        <section className="space-y-4 border-t border-slate-200 pt-6">
          <div className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-blue-700">
            <FileText className="h-4 w-4" />
            <span>4. Billing &amp; Regional Defaults</span>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="onboarding-currency"
                className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-slate-700"
              >
                Currency
              </label>
              <select
                id="onboarding-currency"
                name="currency"
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-900 transition focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/10"
              >
                {SUPPORTED_CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="onboarding-timezone"
                className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-slate-700"
              >
                Timezone
              </label>
              <select
                id="onboarding-timezone"
                name="timezone"
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-900 transition focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/10"
              >
                {SUPPORTED_TIMEZONES.map((tz) => (
                  <option key={tz.value} value={tz.value}>
                    {tz.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="onboarding-invoice-prefix"
                className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-slate-700"
              >
                Invoice Number Prefix
              </label>
              <input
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
                className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 font-mono text-sm text-slate-900 placeholder-slate-400 transition focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/10"
              />
              <p className="mt-1 text-xs text-slate-500">
                Invoices will be numbered as: {invoicePrefix || "INV"}-000001
              </p>
            </div>

            <div>
              <label
                htmlFor="onboarding-tax-rate"
                className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-slate-700"
              >
                Default Store Tax Rate (%)
              </label>
              <div className="relative">
                <Percent className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                <input
                  id="onboarding-tax-rate"
                  name="taxRate"
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  value={taxRate}
                  onChange={(e) => setTaxRate(e.target.value)}
                  placeholder="0"
                  className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-4 font-mono text-sm text-slate-900 placeholder-slate-400 transition focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/10"
                />
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                {TAX_PRESET_CHIPS.map((preset) => {
                  const isActive = Number(taxRate) === preset;
                  return (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setTaxRate(String(preset))}
                      className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                        isActive
                          ? "border-blue-600 bg-blue-50 text-blue-700"
                          : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
                      }`}
                    >
                      {preset === 0 ? "0% (Exempt)" : `${preset}%`}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        <button
          type="submit"
          disabled={loading}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-3.5 text-sm font-semibold text-white shadow-sm shadow-blue-600/20 transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Initializing Business Workspace...
            </>
          ) : (
            <>
              Complete Onboarding &amp; Enter OS
              <ArrowRight className="h-4 w-4" />
            </>
          )}
        </button>
      </form>
    </div>
  );
}
