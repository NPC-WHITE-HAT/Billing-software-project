/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS loader enables isolated module mocking. */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const ts = require("typescript");

const projectRoot = path.resolve(__dirname, "..");

function createTsLoader(sharedMocks = {}) {
  function load(relativePath, extraMocks = {}) {
    const filename = path.join(projectRoot, relativePath);
    const source = fs.readFileSync(filename, "utf8");
    const { outputText } = ts.transpileModule(source, {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
        esModuleInterop: true,
      },
      fileName: filename,
    });

    const loadedModule = { exports: {} };
    const mergedMocks = { ...sharedMocks, ...extraMocks };
    const customRequire = (specifier) => {
      if (Object.prototype.hasOwnProperty.call(mergedMocks, specifier)) {
        return mergedMocks[specifier];
      }
      if (specifier === "@/lib/categories/registry" || specifier === "./categories/registry") {
        return load("src/lib/categories/registry.ts");
      }
      if (specifier === "@/lib/revalidation") {
        return load("src/lib/revalidation.ts", extraMocks);
      }
      if (specifier.startsWith("./") && relativePath.includes("src/lib/")) {
        const resolved = path.join(path.dirname(relativePath), `${specifier}.ts`).replace(/\\/g, "/");
        if (fs.existsSync(path.join(projectRoot, resolved))) {
          return load(resolved);
        }
      }
      return require(specifier);
    };

    new Function("require", "module", "exports", outputText)(
      customRequire,
      loadedModule,
      loadedModule.exports
    );
    return loadedModule.exports;
  }

  return { load };
}

const LEGACY_13_SLUGS = [
  "clothing_apparel",
  "footwear_shoes",
  "grocery_general",
  "electronics_mobiles_watches",
  "jewelry_precious_metals",
  "cosmetics_beauty",
  "restaurant_cafe",
  "furniture",
  "hardware_electrical",
  "bakery",
  "pharmacy",
  "wholesale_distribution",
  "other_retail",
];

const EXPECTED_SLUGS = [
  "clothing_apparel",
  "footwear_shoes",
  "grocery_general",
  "electronics_mobiles_watches",
  "jewelry_precious_metals",
  "cosmetics_beauty",
  "restaurant_cafe",
  "furniture",
  "hardware_electrical",
  "bakery",
  "pharmacy",
  "dental_clinic",
  "wholesale_distribution",
  "other_retail",
];

test("Category registry contains exact 14 unique categories without separate Watches category", () => {
  const { load } = createTsLoader();
  const registry = load("src/lib/categories/registry.ts");

  assert.equal(registry.BUSINESS_CATEGORY_REGISTRY.length, 14);
  assert.deepEqual([...registry.BUSINESS_CATEGORY_SLUGS], EXPECTED_SLUGS);

  const uniqueSlugs = new Set(registry.BUSINESS_CATEGORY_REGISTRY.map((c) => c.slug));
  const uniqueNames = new Set(registry.BUSINESS_CATEGORY_REGISTRY.map((c) => c.displayName));
  assert.equal(uniqueSlugs.size, 14);
  assert.equal(uniqueNames.size, 14);

  assert.equal(
    registry.BUSINESS_CATEGORY_REGISTRY.some((c) => c.slug === "watches" || c.displayName === "Watches"),
    false
  );

  for (const cat of registry.BUSINESS_CATEGORY_REGISTRY) {
    assert.ok(cat.slug);
    assert.ok(cat.displayName);
    assert.ok(cat.description);
    assert.ok(cat.icon);
    assert.ok(cat.defaultProductUnit);
    assert.ok(cat.defaultInventoryCapabilities);
    assert.ok(Array.isArray(cat.defaultProductAttributes) && cat.defaultProductAttributes.length >= 3);
    assert.ok(Array.isArray(cat.defaultStarterProductCategories) && cat.defaultStarterProductCategories.length >= 5);
    assert.ok(Array.isArray(cat.defaultIndustryModules) && cat.defaultIndustryModules.length >= 3);
    assert.ok(cat.defaultDashboardConfig && cat.defaultDashboardConfig.terminalSubtitle);

    // Duplicate prevention within each industry's starter categories
    const starterNames = cat.defaultStarterProductCategories.map((s) => s.name.trim().toLowerCase());
    assert.equal(
      new Set(starterNames).size,
      starterNames.length,
      `Duplicate starter categories detected in ${cat.slug}`
    );
  }
});

test("Legacy clothing and historical category names resolve cleanly with backward compatibility", () => {
  const { load } = createTsLoader();
  const registry = load("src/lib/categories/registry.ts");

  const legacyClothing = registry.resolveBusinessCategory({
    category: "Retail / Clothing",
    categorySlug: null,
  });
  assert.equal(legacyClothing.slug, "clothing_apparel");
  assert.equal(legacyClothing.displayName, "Clothing & Apparel");
  assert.deepEqual(
    legacyClothing.defaultStarterProductCategories.map((c) => c.name),
    [
      "Men's Wear",
      "Women's Wear",
      "Kids Wear",
      "T-Shirts",
      "Shirts",
      "Jeans",
      "Accessories",
      "Footwear",
    ]
  );

  assert.equal(
    registry.resolveBusinessCategory({ category: "General Retail" }).slug,
    "grocery_general"
  );
  assert.equal(
    registry.resolveBusinessCategory({ category: "Electronics & Accessories" }).slug,
    "electronics_mobiles_watches"
  );
  assert.equal(
    registry.resolveBusinessCategory({ category: "Jewelry & Watches" }).slug,
    "jewelry_precious_metals"
  );
  assert.equal(
    registry.resolveBusinessCategory({ category: "Unmapped Historical Store" }).slug,
    "other_retail"
  );

  // Strict parser rejects invalid onboarding slugs
  assert.equal(registry.parseBusinessCategorySlug("watches"), null);
  assert.equal(registry.parseBusinessCategorySlug("Retail / Clothing"), null);
  assert.equal(registry.parseBusinessCategorySlug("pharmacy"), "pharmacy");
});

test("getCurrentBusinessContext preserves legacy Retail / Clothing tenants before DB backfill", async () => {
  const legacyBusiness = {
    id: "biz-clothing-1",
    name: "Vesto clothing",
    category: "Retail / Clothing",
    // category_slug omitted intentionally to simulate pre-migration hosted row
    phone: "9876543210",
    email: "owner@vesto.test",
    address: null,
    city: null,
    state: null,
    pincode: null,
    gstin: null,
    currency: "INR",
    timezone: "Asia/Kolkata",
  };

  const mockSupabase = {
    auth: {
      getUser: async () => ({
        data: { user: { id: "user-1", email: "owner@vesto.test", user_metadata: { full_name: "Jeffery" } } },
        error: null,
      }),
    },
    from(table) {
      const builder = {
        select() { return builder; },
        eq() { return builder; },
        limit() { return builder; },
        async single() {
          if (table === "businesses") return { data: legacyBusiness, error: null };
          return { data: null, error: null };
        },
        async maybeSingle() {
          if (table === "business_settings") {
            return {
              data: {
                invoice_prefix: "VES",
                invoice_sequence: 12,
                tax_rate: 5,
                tax_label: "GST",
                allow_negative_stock: false,
                whatsapp_enabled: true,
              },
              error: null,
            };
          }
          if (table === "profiles") return { data: { full_name: "Jeffery" }, error: null };
          return { data: null, error: null };
        },
        then(resolve) {
          if (table === "business_members") {
            return Promise.resolve({
              data: [{ business_id: "biz-clothing-1", role: "owner" }],
              error: null,
            }).then(resolve);
          }
          return Promise.resolve({ data: [], error: null }).then(resolve);
        },
      };
      return builder;
    },
  };

  const { load } = createTsLoader({
    react: { cache: (fn) => fn },
    "next/navigation": { redirect: (p) => { throw new Error(`REDIRECT:${p}`); } },
    "./supabase/server": { createClient: async () => mockSupabase },
  });

  const { getCurrentBusinessContext } = load("src/lib/auth.ts");
  const ctx = await getCurrentBusinessContext();

  assert.ok(ctx);
  assert.equal(ctx.business.id, "biz-clothing-1");
  assert.equal(ctx.business.category, "Retail / Clothing");
  assert.equal(ctx.business.categorySlug, "clothing_apparel");
  assert.equal(ctx.settings.invoicePrefix, "VES");
});

test("createBusinessOnboarding validates all 14 categories, enforces auth, and rejects invalid slugs", async () => {
  const rpcCalls = [];
  let currentUser = { id: "auth-user-99", email: "shopkeeper@qelanto.test" };

  const mockSupabase = {
    auth: {
      getUser: async () =>
        currentUser
          ? { data: { user: currentUser }, error: null }
          : { data: { user: null }, error: { message: "No session" } },
    },
    rpc: async (fnName, params) => {
      rpcCalls.push({ fnName, params });
      return {
        data: {
          success: true,
          business_id: `biz-${params.p_category_slug}`,
          category_slug: params.p_category_slug,
        },
        error: null,
      };
    },
  };

  const { load } = createTsLoader({
    "@/lib/supabase/server": { createClient: async () => mockSupabase },
    "next/cache": { revalidatePath: () => {} },
  });

  const { BUSINESS_CATEGORY_REGISTRY } = load("src/lib/categories/registry.ts");
  const { createBusinessOnboarding } = load("src/app/onboarding/actions.ts");

  // 1. All 13 category selections succeed server-side
  for (const cat of BUSINESS_CATEGORY_REGISTRY) {
    const res = await createBusinessOnboarding({
      name: `${cat.displayName} Test Store`,
      categorySlug: cat.slug,
      category: cat.displayName,
      phone: "9876543210",
      taxRate: 18,
      invoicePrefix: cat.suggestedInvoicePrefix,
      currency: "INR",
      timezone: "Asia/Kolkata",
      businessId: "attacker-spoofed-id",
    });

    assert.equal(res.success, true);
    assert.equal(res.categorySlug, cat.slug);
    const lastCall = rpcCalls[rpcCalls.length - 1];
    assert.equal(lastCall.fnName, "create_business_onboarding_atomic");
    assert.equal(lastCall.params.p_category_slug, cat.slug);
    assert.equal(lastCall.params.p_category, cat.displayName);
    assert.equal("business_id" in lastCall.params, false);
    assert.equal("p_business_id" in lastCall.params, false);
  }
  assert.equal(rpcCalls.length, 14);

  // 2. Rejects invalid slug without calling RPC
  const invalidSlugRes = await createBusinessOnboarding({
    name: "Watch Only Store",
    categorySlug: "watches",
    phone: "9876543210",
  });
  assert.match(invalidSlugRes.error, /valid business category/i);
  assert.equal(rpcCalls.length, 14);

  // 3. Rejects unauthenticated user
  currentUser = null;
  const unauthRes = await createBusinessOnboarding({
    name: "Unauth Store",
    categorySlug: "bakery",
    phone: "9876543210",
  });
  assert.match(unauthRes.error, /Authentication required/i);
  assert.equal(rpcCalls.length, 14);
});

test("Legacy onboarding input ('Retail / Clothing') maps safely and prevents destructive migration SQL", async () => {
  const rpcCalls = [];
  const mockSupabase = {
    auth: {
      getUser: async () => ({
        data: { user: { id: "legacy-user", email: "cloth@shop.test" } },
        error: null,
      }),
    },
    rpc: async (fnName, params) => {
      rpcCalls.push({ fnName, params });
      return {
        data: { success: true, business_id: "biz-legacy", category_slug: params.p_category_slug },
        error: null,
      };
    },
  };

  const { load } = createTsLoader({
    "@/lib/supabase/server": { createClient: async () => mockSupabase },
    "next/cache": { revalidatePath: () => {} },
  });

  const { createBusinessOnboarding } = load("src/app/onboarding/actions.ts");
  const res = await createBusinessOnboarding({
    name: "Classic Fashion",
    category: "Retail / Clothing",
    phone: "9876543210",
  });

  assert.equal(res.success, true);
  assert.equal(rpcCalls[0].params.p_category_slug, "clothing_apparel");
  assert.equal(rpcCalls[0].params.p_category, "Retail / Clothing");

  // Verify additive SQL migration safety & duplicate prevention
  const migrationPath = path.join(
    projectRoot,
    "supabase/migrations/20261203121500_business_category_registry_onboarding.sql"
  );
  const sql = fs.readFileSync(migrationPath, "utf8");

  for (const slug of LEGACY_13_SLUGS) {
    assert.ok(sql.includes(`'${slug}'`), `Migration missing slug ${slug}`);
  }
  assert.ok(sql.includes("ON CONFLICT (business_id, name) DO NOTHING"));
  assert.ok(sql.includes("IF NOT EXISTS (\n            SELECT 1\n              FROM public.categories"));
  assert.equal(/\bDROP\s+TABLE\b/i.test(sql), false);
  assert.equal(/\bTRUNCATE\b/i.test(sql), false);
  assert.equal(/\bDELETE\s+FROM\s+public\.(businesses|categories|products|invoices)\b/i.test(sql), false);
});

test("Currency and timezone validation enforces frontend allowlist parity, valid IANA timezones, and null/whitespace defaults", async () => {
  const rpcCalls = [];
  const mockSupabase = {
    auth: {
      getUser: async () => ({
        data: { user: { id: "user-tz-curr", email: "tz@shop.test" } },
        error: null,
      }),
    },
    rpc: async (fnName, params) => {
      rpcCalls.push({ fnName, params });
      return {
        data: { success: true, business_id: "biz-tz", category_slug: params.p_category_slug },
        error: null,
      };
    },
  };

  const { load } = createTsLoader({
    "@/lib/supabase/server": { createClient: async () => mockSupabase },
    "next/cache": { revalidatePath: () => {} },
  });

  const registry = load("src/lib/categories/registry.ts");
  const { createBusinessOnboarding } = load("src/app/onboarding/actions.ts");

  // 1. Null, empty, and whitespace-only currency/timezone fall back cleanly to INR & Asia/Kolkata
  for (const [currency, timezone] of [
    [null, null],
    ["", ""],
    ["   ", "   "],
  ]) {
    const res = await createBusinessOnboarding({
      name: "Fallback Mart",
      categorySlug: "grocery_general",
      phone: "9876543210",
      currency,
      timezone,
    });
    assert.equal(res.success, true);
    const last = rpcCalls[rpcCalls.length - 1];
    assert.equal(last.params.p_currency, "INR");
    assert.equal(last.params.p_timezone, "Asia/Kolkata");
  }

  // 2. Supported currencies and timezones pass
  for (const c of registry.SUPPORTED_CURRENCIES) {
    const res = await createBusinessOnboarding({
      name: "Currency Test Store",
      categorySlug: "pharmacy",
      phone: "9876543210",
      currency: c.code.toLowerCase(),
      timezone: "Asia/Dubai",
    });
    assert.equal(res.success, true);
    assert.equal(rpcCalls[rpcCalls.length - 1].params.p_currency, c.code);
  }

  const callCountAfterValid = rpcCalls.length;

  // 3. Unsupported 3-letter currency codes (e.g. ZZZ) and invalid timezones are rejected before RPC
  const badCurrency = await createBusinessOnboarding({
    name: "Bad Currency Store",
    categorySlug: "bakery",
    phone: "9876543210",
    currency: "ZZZ",
    timezone: "Asia/Kolkata",
  });
  assert.match(badCurrency.error, /supported store currency/i);

  const badTimezone = await createBusinessOnboarding({
    name: "Bad Timezone Store",
    categorySlug: "bakery",
    phone: "9876543210",
    currency: "INR",
    timezone: "Mars/Olympus",
  });
  assert.match(badTimezone.error, /valid IANA timezone/i);
  assert.equal(rpcCalls.length, callCountAfterValid);

  // 4. SQL migration enforces identical currency allowlist, pg_timezone_names, preflight checks, two-step FK, and sync trigger
  const migrationSql = fs.readFileSync(
    path.join(projectRoot, "supabase/migrations/20261203121500_business_category_registry_onboarding.sql"),
    "utf8"
  );
  const verifySql = fs.readFileSync(
    path.join(projectRoot, "supabase/20261107_security_onboarding_verify.sql"),
    "utf8"
  );

  for (const code of registry.SUPPORTED_CURRENCY_CODES) {
    assert.ok(migrationSql.includes(`'${code}'`), `SQL currency allowlist missing ${code}`);
  }
  assert.ok(migrationSql.includes("pg_catalog.pg_timezone_names"));
  assert.ok(migrationSql.includes("missing prerequisite tables"));
  assert.ok(migrationSql.includes("missing prerequisite columns"));
  assert.ok(migrationSql.includes("missing required unique indexes"));
  assert.ok(migrationSql.includes("NOT VALID"));
  assert.ok(migrationSql.includes("VALIDATE CONSTRAINT"));
  assert.ok(migrationSql.includes("CREATE TRIGGER qelanto_sync_business_category"));
  assert.ok(migrationSql.includes("BEFORE INSERT OR UPDATE OF category, category_slug ON public.businesses"));
  assert.ok(migrationSql.includes("pg_catalog.btrim(p_phone)"));
  assert.ok(migrationSql.includes("overload_count <> 1"));

  // Ensure verify SQL checks the updated 14-arg RPC signature and 13 seeded categories
  assert.ok(
    verifySql.includes(
      "public.create_business_onboarding_atomic(text,text,text,text,text,text,text,text,text,text,numeric,text,text,text)"
    )
  );
  assert.ok(verifySql.includes("public.business_categories"));
});

test("Standalone live_preflight.sql is strictly read-only and matches qelanto_map_business_category_slug 1:1", () => {
  const migrationSql = fs.readFileSync(
    path.join(projectRoot, "supabase/migrations/20261203121500_business_category_registry_onboarding.sql"),
    "utf8"
  );
  const preflightSql = fs.readFileSync(
    path.join(projectRoot, "supabase/20261203121500_live_preflight.sql"),
    "utf8"
  );
  const checklistMd = fs.readFileSync(
    path.join(projectRoot, "supabase/20261203121500_deployment_checklist.md"),
    "utf8"
  );

  // Strip SQL comments before checking for any mutating/DDL keywords
  const strippedPreflight = preflightSql
    .replace(/--.*$/gm, "")
    .replace(/\/\*[\s\S]*?\*\//g, "");

  for (const forbidden of [
    /\bINSERT\s+INTO\b/i,
    /\bUPDATE\s+public\./i,
    /\bDELETE\s+FROM\b/i,
    /\bALTER\s+(TABLE|FUNCTION|COLUMN)\b/i,
    /\bCREATE\s+(TABLE|FUNCTION|TRIGGER|POLICY|INDEX)\b/i,
    /\bDROP\s+(TABLE|FUNCTION|TRIGGER|POLICY|INDEX)\b/i,
    /\bTRUNCATE\b/i,
    /\bGRANT\b/i,
    /\bREVOKE\b/i,
    /\bNOTIFY\b/i,
    /\bDO\s+\$\$/i,
  ]) {
    assert.equal(
      forbidden.test(strippedPreflight),
      false,
      `Preflight SQL must be strictly read-only; matched ${forbidden}`
    );
  }

  // Extract WHEN ... THEN ... mapping block from qelanto_map_business_category_slug
  const migrationMapperBlock = migrationSql.match(
    /FUNCTION public\.qelanto_map_business_category_slug[\s\S]*?SELECT CASE[\s\S]*?(WHEN[\s\S]*?)ELSE NULL/
  )?.[1];
  const preflightMapperBlock = preflightSql.match(
    /WITH mapped_businesses AS[\s\S]*?CASE pg_catalog\.lower[\s\S]*?(WHEN[\s\S]*?)ELSE NULL/
  )?.[1];

  assert.ok(migrationMapperBlock, "Could not locate migration mapper block");
  assert.ok(preflightMapperBlock, "Could not locate preflight mapper block");

  const normalizeArms = (block) =>
    block
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line.startsWith("WHEN "));

  assert.deepEqual(
    normalizeArms(preflightMapperBlock),
    normalizeArms(migrationMapperBlock),
    "Preflight category mapping arms must match migration qelanto_map_business_category_slug exactly"
  );

  // Verify blank/NULL fallback and unknown fallback match migration backfill
  assert.ok(
    preflightSql.includes("WHEN pg_catalog.btrim(COALESCE(raw_category, '')) = '' THEN 'clothing_apparel'"),
    "Preflight blank/NULL/whitespace fallback must match migration backfill"
  );
  assert.ok(
    preflightSql.includes("ELSE 'other_retail'"),
    "Preflight unknown category fallback must map to other_retail"
  );

  // Verify preflight checks required sections
  for (const requiredRef of [
    "auth.users",
    "missing_or_wrong_type_count", // comment or status
    "valid_unique_index_present",
    "pg_catalog.pg_proc",
    "pg_catalog.pg_constraint",
    "pg_catalog.pg_trigger",
    "pg_catalog.pg_policies",
  ]) {
    assert.ok(preflightSql.includes(requiredRef), `Preflight SQL missing ${requiredRef}`);
  }

  // Verify checklist references exact files
  assert.ok(checklistMd.includes("20261203121500_live_preflight.sql"));
  assert.ok(checklistMd.includes("20261203121500_business_category_registry_onboarding.sql"));
  assert.ok(checklistMd.includes("20261107_security_onboarding_verify.sql"));
});


