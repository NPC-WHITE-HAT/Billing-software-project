"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import {
  BUSINESS_CATEGORY_REGISTRY,
  DEFAULT_BUSINESS_CURRENCY,
  DEFAULT_BUSINESS_TIMEZONE,
  getBusinessCategoryBySlug,
  isSupportedCurrency,
  isValidIanaTimezone,
  parseBusinessCategorySlug,
  type BusinessCategorySlug,
} from "@/lib/categories/registry";

export interface OnboardingInput {
  name: string;
  categorySlug?: string;
  category?: string;
  phone: string;
  email?: string;
  address?: string;
  city?: string;
  state?: string;
  pincode?: string;
  gstin?: string;
  invoicePrefix?: string;
  taxRate?: number;
  currency?: string | null;
  timezone?: string | null;
}

function resolveValidatedCategorySlug(input: {
  categorySlug?: string;
  category?: string;
}): BusinessCategorySlug | null {
  if (typeof input.categorySlug === "string" && input.categorySlug.trim() !== "") {
    return parseBusinessCategorySlug(input.categorySlug);
  }

  if (typeof input.category === "string" && input.category.trim() !== "") {
    const normalized = input.category.trim().toLowerCase();
    for (const def of BUSINESS_CATEGORY_REGISTRY) {
      if (
        def.slug.toLowerCase() === normalized ||
        def.displayName.toLowerCase() === normalized ||
        def.legacyNames.some((legacy) => legacy.toLowerCase() === normalized)
      ) {
        return def.slug;
      }
    }
  }

  return null;
}

export async function createBusinessOnboarding(input: OnboardingInput) {
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { error: "Authentication required. Please sign in." };
  }

  const resolvedSlug = resolveValidatedCategorySlug({
    categorySlug: input.categorySlug,
    category: input.category,
  });

  if (!resolvedSlug) {
    return { error: "Please select a valid business category." };
  }

  const categoryDef = getBusinessCategoryBySlug(resolvedSlug);

  // Preserve exact legacy label only if a legacy caller explicitly sent it; otherwise store canonical displayName.
  const rawCategory = input.category?.trim();
  const displayCategory =
    resolvedSlug === "clothing_apparel" &&
    rawCategory?.toLowerCase() === "retail / clothing"
      ? "Retail / Clothing"
      : categoryDef.displayName;

  const trimmedName = input.name?.trim();
  if (!trimmedName || trimmedName.length < 2) {
    return { error: "Please enter a valid business or store name (at least 2 characters)." };
  }

  const trimmedPhone = input.phone?.trim();
  if (!trimmedPhone || trimmedPhone.length < 7) {
    return { error: "Please enter a valid contact phone number." };
  }

  const email = input.email?.trim() || user.email || null;
  const address = input.address?.trim() || null;
  const city = input.city?.trim() || null;
  const state = input.state?.trim() || null;
  const pincode = input.pincode?.trim() || null;
  const gstin = input.gstin?.trim() || null;

  const invoicePrefix = (input.invoicePrefix || categoryDef.suggestedInvoicePrefix || "INV")
    .trim()
    .toUpperCase();
  if (invoicePrefix.length === 0 || invoicePrefix.length > 12) {
    return { error: "Invoice prefix must be between 1 and 12 characters." };
  }

  const taxRate = Number(input.taxRate ?? 0);
  if (!Number.isFinite(taxRate) || taxRate < 0 || taxRate > 100) {
    return { error: "Tax rate must be a number between 0 and 100." };
  }

  const rawCurrency = typeof input.currency === "string" ? input.currency.trim() : "";
  const currency = rawCurrency ? rawCurrency.toUpperCase() : DEFAULT_BUSINESS_CURRENCY;
  if (!isSupportedCurrency(currency)) {
    return { error: "Please select a supported store currency." };
  }

  const rawTimezone = typeof input.timezone === "string" ? input.timezone.trim() : "";
  const timezone = rawTimezone || DEFAULT_BUSINESS_TIMEZONE;
  if (!isValidIanaTimezone(timezone)) {
    return { error: "Please select a valid IANA timezone." };
  }

  const { data: rpcData, error: rpcError } = await supabase.rpc(
    "create_business_onboarding_atomic",
    {
      p_name: trimmedName,
      p_category: displayCategory,
      p_phone: trimmedPhone,
      p_email: email,
      p_address: address,
      p_city: city,
      p_state: state,
      p_pincode: pincode,
      p_gstin: gstin,
      p_invoice_prefix: invoicePrefix,
      p_tax_rate: taxRate,
      p_category_slug: resolvedSlug,
      p_currency: currency,
      p_timezone: timezone,
    }
  );

  if (rpcError) {
    const isSchemaOutOfDate =
      rpcError.code === "PGRST202" ||
      rpcError.message.toLowerCase().includes("could not find the function");

    return {
      error: isSchemaOutOfDate
        ? "Database onboarding procedure is pending migration (20261203121500_business_category_registry_onboarding.sql). Please apply the migration and retry."
        : `Store setup failed. No business was created. Database detail: ${rpcError.message}`,
    };
  }

  if (!rpcData?.success || !rpcData.business_id) {
    return {
      error:
        rpcData?.message ||
        "Store setup failed. The onboarding procedure returned no business ID.",
    };
  }

  revalidatePath("/dashboard");
  revalidatePath("/billing");
  revalidatePath("/products");
  revalidatePath("/onboarding");

  return {
    success: true,
    businessId: rpcData.business_id as string,
    categorySlug: (rpcData.category_slug as BusinessCategorySlug | undefined) ?? resolvedSlug,
  };
}
