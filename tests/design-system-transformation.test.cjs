/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const rootDir = path.join(__dirname, "..");

function readRel(relPath) {
  return fs.readFileSync(path.join(rootDir, relPath), "utf8");
}

test("Edge auth proxy protects all authenticated application and procurement routes", () => {
  const proxySrc = readRel("src/lib/supabase/proxy.ts");
  for (const prefix of [
    "/dashboard",
    "/billing",
    "/products",
    "/customers",
    "/inventory",
    "/purchases",
    "/suppliers",
    "/expenses",
    "/reports",
    "/settings",
    "/onboarding",
    "/invoices",
  ]) {
    assert.ok(proxySrc.includes(`"${prefix}"`), `Proxy missing protected prefix: ${prefix}`);
  }
});

test("Public website, legal routes, and diagnostics share unified QELANTO public chrome", () => {
  const home = readRel("src/app/page.tsx");
  const privacy = readRel("src/app/privacy/page.tsx");
  const terms = readRel("src/app/terms/page.tsx");
  const chrome = readRel("src/components/marketing/public-chrome.tsx");
  const supaTest = readRel("src/app/supabase-test/page.tsx");

  assert.ok(home.includes("PublicHeader"));
  assert.ok(home.includes("PublicFooter"));
  assert.ok(home.includes("BUSINESS_CATEGORY_REGISTRY.length"));
  assert.doesNotMatch(home, /Built for 13 Retail/);

  for (const anchor of ["/#overview", "/#features", "/#industries", "/#workflow", "/#platform", "/#faq"]) {
    assert.ok(chrome.includes(anchor), `Public chrome missing anchor: ${anchor}`);
  }
  assert.ok(chrome.includes("/privacy"));
  assert.ok(chrome.includes("/terms"));
  assert.ok(privacy.includes("PublicHeader"));
  assert.ok(terms.includes("PublicHeader"));
  assert.ok(supaTest.includes("AuthShell"));
});

test("Redesigned modules eliminate hardcoded light-mode surface/text overrides and adopt semantic tokens", () => {
  const migratedFiles = [
    "src/app/(app)/loading.tsx",
    "src/app/onboarding/onboarding-form.tsx",
    "src/components/import/excel-import-modal.tsx",
    "src/app/(app)/reports/reports-view.tsx",
    "src/app/invoices/[id]/print/public-invoice-link-manager.tsx",
    "src/app/invoices/[id]/print/print-button.tsx",
    "src/components/ui/stat-card.tsx",
    "src/components/ui/bar-chart.tsx",
    "src/components/layout/command-palette.tsx",
  ];

  for (const file of migratedFiles) {
    const src = readRel(file);
    assert.doesNotMatch(
      src,
      /\b(bg-white|bg-slate-\d+|border-slate-\d+|text-slate-\d+)\b/,
      `${file} should use QELANTO semantic CSS tokens instead of hardcoded light slate/white classes`
    );
  }

  const globals = readRel("src/app/globals.css");
  assert.doesNotMatch(globals, /\[class~="bg-white"\]/);
});

test("Shared StatCard, RevenueBarChart, and CommandPalette are integrated across workspace modules", () => {
  const uiIndex = readRel("src/components/ui/index.ts");
  assert.ok(uiIndex.includes('./stat-card'));
  assert.ok(uiIndex.includes('./bar-chart'));

  for (const pageFile of [
    "src/app/(app)/dashboard/page.tsx",
    "src/app/(app)/reports/reports-view.tsx",
    "src/app/(app)/inventory/inventory-view.tsx",
    "src/app/(app)/suppliers/suppliers-view.tsx",
    "src/app/(app)/expenses/expenses-view.tsx",
  ]) {
    assert.ok(readRel(pageFile).includes("StatCard"), `${pageFile} should use StatCard`);
  }

  assert.ok(readRel("src/app/(app)/dashboard/page.tsx").includes("RevenueBarChart"));
  assert.ok(readRel("src/app/(app)/reports/reports-view.tsx").includes("RevenueBarChart"));
  assert.ok(readRel("src/components/layout/topbar.tsx").includes("CommandPalette"));
  assert.ok(readRel("src/app/(app)/settings/page.tsx").includes('from("branches")'));
  assert.ok(readRel("src/app/(app)/settings/page.tsx").includes("BranchManager"));
});

test("Official Midnight + Electric Purple brand palette is enforced without legacy blue drift", () => {
  const globals = readRel("src/app/globals.css");
  for (const hex of ["#111322", "#292347", "#7c3aed", "#a78bfa", "#f4f2fa", "#202033", "#777187", "#e7e4ef"]) {
    assert.ok(globals.toLowerCase().includes(hex), `globals.css missing palette hex: ${hex}`);
  }

  const sidebar = readRel("src/components/layout/sidebar.tsx");
  assert.ok(sidebar.includes("bg-[var(--sidebar-bg)]"));
  assert.ok(sidebar.includes("bg-[#7C3AED]"));

  function walkTsxAndCss(dir) {
    let files = [];
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        files = files.concat(walkTsxAndCss(full));
      } else if (entry.name.endsWith(".tsx") || entry.name.endsWith(".css")) {
        files.push(full);
      }
    }
    return files;
  }

  for (const fullPath of walkTsxAndCss(path.join(rootDir, "src"))) {
    const content = fs.readFileSync(fullPath, "utf8");
    const rel = path.relative(rootDir, fullPath).replace(/\\/g, "/");
    assert.doesNotMatch(
      content,
      /(#2563EB|#1D4ED8|#101828|\bblue-\d+|\bbg-blue-|\btext-blue-|\bborder-blue-)/i,
      `${rel} should not contain legacy blue brand tokens`
    );
  }
});

test("Branch management Server Actions enforce owner role, tenant isolation, and primary branch protection", () => {
  const actionsSrc = readRel("src/app/(app)/settings/branch-actions.ts");
  assert.ok(actionsSrc.includes('context.membership.role !== "owner"'));
  assert.ok(actionsSrc.includes('.eq("business_id", businessId)'));
  assert.ok(actionsSrc.includes("if (target.is_main)"));
  assert.ok(actionsSrc.includes('.eq("branch_id", branchId)'));
  assert.ok(actionsSrc.includes("revalidateSettingsPaths()"));
});
