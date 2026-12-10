/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const rootDir = path.join(__dirname, "..");

function readRel(relPath) {
  return fs.readFileSync(path.join(rootDir, relPath), "utf8");
}

test("Shared cache revalidation helper covers all connected module graphs", () => {
  const src = readRel("src/lib/revalidation.ts");

  for (const route of [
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
  ]) {
    assert.ok(src.includes(`"${route}"`), `Expected APP_ROUTES to include ${route}`);
  }

  const catalogMatch = src.match(/function revalidateCatalogPaths\(\)[\s\S]*?\n\}/);
  assert.ok(catalogMatch, "Expected revalidateCatalogPaths helper");
  for (const route of ["/products", "/inventory", "/billing", "/purchases", "/dashboard", "/reports"]) {
    assert.ok(catalogMatch[0].includes(`"${route}"`), `Catalog revalidation missing ${route}`);
  }

  const billingMatch = src.match(/function revalidateBillingPaths\([\s\S]*?\n\}/);
  assert.ok(billingMatch, "Expected revalidateBillingPaths helper");
  for (const route of ["/billing", "/dashboard", "/inventory", "/reports", "/products", "/customers", "/settings"]) {
    assert.ok(billingMatch[0].includes(`"${route}"`), `Billing revalidation missing ${route}`);
  }

  const purchaseMatch = src.match(/function revalidatePurchasePaths\(\)[\s\S]*?\n\}/);
  assert.ok(purchaseMatch, "Expected revalidatePurchasePaths helper");
  for (const route of ["/purchases", "/suppliers", "/products", "/inventory", "/billing", "/dashboard", "/reports"]) {
    assert.ok(purchaseMatch[0].includes(`"${route}"`), `Purchase revalidation missing ${route}`);
  }

  const expenseMatch = src.match(/function revalidateExpensePaths\(\)[\s\S]*?\n\}/);
  assert.ok(expenseMatch, "Expected revalidateExpensePaths helper");
  for (const route of ["/expenses", "/dashboard", "/reports"]) {
    assert.ok(expenseMatch[0].includes(`"${route}"`), `Expense revalidation missing ${route}`);
  }
});

test("Every Server Action module delegates cache invalidation to @/lib/revalidation", () => {
  const actionFiles = [
    "src/app/(app)/billing/actions.ts",
    "src/app/(app)/products/actions.ts",
    "src/app/(app)/products/category-actions.ts",
    "src/app/(app)/inventory/actions.ts",
    "src/app/(app)/purchases/actions.ts",
    "src/app/(app)/suppliers/actions.ts",
    "src/app/(app)/expenses/actions.ts",
    "src/app/(app)/customers/actions.ts",
    "src/app/(app)/settings/actions.ts",
    "src/app/onboarding/actions.ts",
  ];

  for (const file of actionFiles) {
    const src = readRel(file);
    assert.match(src, /from "@\/lib\/revalidation"/, `${file} should use @/lib/revalidation`);
    assert.doesNotMatch(
      src,
      /from "next\/cache"/,
      `${file} should not duplicate raw revalidatePath imports`
    );
  }
});

test("Dashboard integrates sales, purchases, expenses, suppliers, inventory alerts, and action links", () => {
  const src = readRel("src/app/(app)/dashboard/page.tsx");
  for (const needle of [
    ".from(\"purchases\")",
    ".from(\"expenses\")",
    ".from(\"suppliers\")",
    "isMissingTableError",
    "/billing",
    "/products?action=new",
    "/purchases?action=new",
    "/expenses?action=new",
    "/settings",
    "/inventory",
    "/customers?q=",
    "/invoices/${inv.id}/print",
    "/suppliers",
    "/reports",
  ]) {
    assert.ok(src.includes(needle), `Dashboard missing connection: ${needle}`);
  }
});

test("Reports page and view connect Sales, Payments, Products, Stock, Purchases, and Expenses with currency support", () => {
  const pageSrc = readRel("src/app/(app)/reports/page.tsx");
  const viewSrc = readRel("src/app/(app)/reports/reports-view.tsx");

  assert.ok(pageSrc.includes('.from("purchases")'));
  assert.ok(pageSrc.includes('.from("expenses")'));
  assert.ok(pageSrc.includes("isMissingTableError"));
  assert.ok(pageSrc.includes("initialTab={resolvedParams.tab}"));

  // Verify currency formatting inside ReportsView never calls 1-arg formatCurrency
  const bareCurrencyCalls = viewSrc.match(/formatCurrency\([^,)]+\)/g);
  assert.equal(bareCurrencyCalls, null, "ReportsView must pass business currency to formatCurrency");

  for (const tab of ["sales", "payments", "products", "stock", "purchases", "expenses"]) {
    assert.ok(viewSrc.includes(`"${tab}"`), `ReportsView missing tab: ${tab}`);
  }
  for (const routeLink of [
    "/invoices/${invoice.id}/print",
    "/customers?q=",
    "/products?q=",
    "/inventory?q=",
    "/purchases?action=new&productId=",
    "/suppliers?q=",
    "/expenses",
  ]) {
    assert.ok(viewSrc.includes(routeLink), `ReportsView missing route link: ${routeLink}`);
  }
});

test("Operational pages support searchParams deep-linking and invoice print respects currency and taxLabel", () => {
  const checks = [
    ["src/app/(app)/billing/page.tsx", "initialCustomerId={resolvedParams.customerId}"],
    ["src/app/(app)/customers/page.tsx", "initialSearch={resolvedParams.q || \"\"}"],
    ["src/app/(app)/products/page.tsx", "initialAction={resolvedParams.action}"],
    ["src/app/(app)/inventory/page.tsx", "initialSearch={resolvedParams.q || \"\"}"],
    ["src/app/(app)/purchases/page.tsx", "initialProductId={resolvedParams.productId}"],
    ["src/app/(app)/suppliers/page.tsx", "initialSearch={resolvedParams.q || \"\"}"],
    ["src/app/(app)/expenses/page.tsx", "initialAction={resolvedParams.action}"],
    ["src/app/(app)/settings/settings-form.tsx", "/products?action=categories"],
    ["src/app/(app)/customers/customer-history-modal.tsx", "/invoices/${inv.id}/print"],
  ];

  for (const [file, token] of checks) {
    const src = readRel(file);
    assert.ok(src.includes(token), `${file} missing deep-link integration: ${token}`);
  }

  const printSrc = readRel("src/app/invoices/[id]/print/page.tsx");
  assert.ok(printSrc.includes('formatCurrency(item.unit_price, currency)'));
  assert.ok(printSrc.includes('formatCurrency(invoice.grand_total, currency)'));
  assert.ok(printSrc.includes('formatDate(invoice.created_at, timezone)'));
  assert.ok(printSrc.includes('{taxLabel} ({invoice.tax_rate}%):'));
  assert.ok(printSrc.includes('href="/dashboard"'));
  assert.ok(printSrc.includes('href="/reports"'));
});
