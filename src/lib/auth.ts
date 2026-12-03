import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "./supabase/server";
import {
  DEFAULT_BUSINESS_CURRENCY,
  DEFAULT_BUSINESS_TIMEZONE,
  resolveBusinessCategory,
  type BusinessCategorySlug,
} from "./categories/registry";

export interface CurrentBusinessContext {
  user: {
    id: string;
    email: string;
    fullName: string;
  };
  business: {
    id: string;
    name: string;
    category: string;
    categorySlug: BusinessCategorySlug;
    phone: string | null;
    email: string | null;
    address: string | null;
    city: string | null;
    state: string | null;
    pincode: string | null;
    gstin: string | null;
    currency: string;
    timezone: string;
  };
  membership: {
    role: "owner" | "admin" | "manager" | "cashier";
  };
  settings: {
    invoicePrefix: string;
    invoiceSequence: number;
    taxRate: number;
    taxLabel: string;
    allowNegativeStock: boolean;
    whatsappEnabled: boolean;
  };
}

const getAuthenticatedUser = cache(async () => {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) {
    return null;
  }
  return user;
});

export async function getCurrentUser() {
  return getAuthenticatedUser();
}

async function fetchCurrentBusinessContext(): Promise<CurrentBusinessContext | null> {
  const user = await getAuthenticatedUser();

  if (!user) {
    return null;
  }

  const supabase = await createClient();

  // 1. Fetch business membership for this user
  const { data: members, error: memberError } = await supabase
    .from("business_members")
    .select("business_id, role")
    .eq("user_id", user.id)
    .limit(1);

  if (memberError || !members || members.length === 0) {
    return null;
  }

  const membership = members[0];
  const businessId = membership.business_id;

  // 2. Fetch business details, settings, and profile in parallel
  const [businessResult, settingsResult, profileResult] = await Promise.all([
    supabase
      .from("businesses")
      .select("*")
      .eq("id", businessId)
      .single(),
    supabase
      .from("business_settings")
      .select("*")
      .eq("business_id", businessId)
      .maybeSingle(),
    supabase
      .from("profiles")
      .select("full_name")
      .eq("id", user.id)
      .maybeSingle(),
  ]);

  const { data: business, error: bizError } = businessResult;
  const { data: settings } = settingsResult;
  const { data: profile } = profileResult;

  if (bizError || !business) {
    return null;
  }

  const fullName = profile?.full_name || (user.user_metadata?.full_name as string) || user.email?.split("@")[0] || "User";
  const resolvedCategory = resolveBusinessCategory({
    categorySlug: (business as { category_slug?: string | null }).category_slug,
    category: business.category,
  });

  return {
    user: {
      id: user.id,
      email: user.email || "",
      fullName,
    },
    business: {
      id: business.id,
      name: business.name,
      category: business.category || resolvedCategory.displayName,
      categorySlug: resolvedCategory.slug,
      phone: business.phone,
      email: business.email,
      address: business.address,
      city: business.city,
      state: business.state,
      pincode: business.pincode,
      gstin: business.gstin,
      currency: business.currency || DEFAULT_BUSINESS_CURRENCY,
      timezone: business.timezone || DEFAULT_BUSINESS_TIMEZONE,
    },
    membership: {
      role: membership.role as CurrentBusinessContext["membership"]["role"],
    },
    settings: {
      invoicePrefix: settings?.invoice_prefix || "INV",
      invoiceSequence: settings?.invoice_sequence ?? 1,
      taxRate: Number(settings?.tax_rate ?? 0),
      taxLabel: settings?.tax_label || "GST",
      allowNegativeStock: Boolean(settings?.allow_negative_stock),
      whatsappEnabled: Boolean(settings?.whatsapp_enabled),
    },
  };
}

export const getCurrentBusinessContext = cache(fetchCurrentBusinessContext);

/**
 * Resolves the authenticated user's active business context for `(app)` routes,
 * redirecting unauthenticated requests to `/login` before checking `/onboarding`.
 */
export async function requireBusinessContext(
  nextPath?: string
): Promise<CurrentBusinessContext> {
  const user = await getAuthenticatedUser();
  if (!user) {
    redirect(
      nextPath ? `/login?next=${encodeURIComponent(nextPath)}` : "/login"
    );
  }

  const context = await getCurrentBusinessContext();
  if (!context) {
    redirect("/onboarding");
  }

  return context;
}
