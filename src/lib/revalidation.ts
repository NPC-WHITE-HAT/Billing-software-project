import { revalidatePath } from "next/cache";

export const APP_ROUTES = [
  "/dashboard",
  "/billing",
  "/products",
  "/inventory",
  "/purchases",
  "/customers",
  "/suppliers",
  "/expenses",
  "/reports",
  "/settings",
] as const;

export function revalidatePaths(paths: readonly string[]) {
  for (const path of new Set(paths)) {
    revalidatePath(path);
  }
}

export function revalidateCatalogPaths() {
  revalidatePaths([
    "/products",
    "/inventory",
    "/billing",
    "/purchases",
    "/dashboard",
    "/reports",
  ]);
}

export function revalidateBillingPaths(invoiceId?: string) {
  revalidatePaths([
    "/billing",
    "/dashboard",
    "/inventory",
    "/reports",
    "/products",
    "/customers",
    "/settings",
  ]);
  if (invoiceId) {
    revalidatePath(`/invoices/${invoiceId}/print`);
  }
}

export function revalidateInvoicePrintPath(invoiceId: string) {
  revalidatePath(`/invoices/${invoiceId}/print`);
}

export function revalidateInventoryStockPaths() {
  revalidatePaths([
    "/inventory",
    "/products",
    "/dashboard",
    "/billing",
    "/purchases",
    "/reports",
  ]);
}

export function revalidateInventoryPolicyPaths() {
  revalidatePaths(["/inventory", "/settings", "/billing", "/dashboard"]);
}

export function revalidatePurchasePaths() {
  revalidatePaths([
    "/purchases",
    "/suppliers",
    "/products",
    "/inventory",
    "/billing",
    "/dashboard",
    "/reports",
  ]);
}

export function revalidateSupplierPaths() {
  revalidatePaths(["/suppliers", "/purchases", "/dashboard", "/reports"]);
}

export function revalidateExpensePaths() {
  revalidatePaths(["/expenses", "/dashboard", "/reports"]);
}

export function revalidateCustomerPaths() {
  revalidatePaths(["/customers", "/billing", "/dashboard", "/reports"]);
}

export function revalidateSettingsPaths() {
  revalidatePaths(APP_ROUTES);
}

export function revalidateOnboardingPaths() {
  revalidatePaths([...APP_ROUTES, "/onboarding"]);
}
