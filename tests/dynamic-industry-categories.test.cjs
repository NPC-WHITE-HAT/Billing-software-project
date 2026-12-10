/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS loader enables isolated TypeScript module testing. */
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
        jsx: ts.JsxEmit.ReactJSX,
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
      if (
        specifier === "@/lib/categories/registry" ||
        specifier === "./categories/registry"
      ) {
        return load("src/lib/categories/registry.ts");
      }
      if (specifier === "@/lib/import/schemas") {
        return load("src/lib/import/schemas.ts");
      }
      if (specifier === "@/lib/revalidation") {
        return load("src/lib/revalidation.ts", extraMocks);
      }
      if (specifier.startsWith("./")) {
        const resolved = path
          .join(path.dirname(relativePath), `${specifier}.ts`)
          .replace(/\\/g, "/");
        if (fs.existsSync(path.join(projectRoot, resolved))) {
          return load(resolved, extraMocks);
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

function jsxRuntime() {
  const createElement = (type, props, key) => ({
    type,
    props: props || {},
    key,
  });
  return { jsx: createElement, jsxs: createElement, Fragment: "fragment" };
}

function unwrapNode(node) {
  let current = node;
  while (
    current &&
    typeof current === "object" &&
    "type" in current &&
    typeof current.type === "function"
  ) {
    current = current.type(current.props);
  }
  return current;
}

function findElements(node, predicate, out = []) {
  if (Array.isArray(node)) {
    for (const child of node) findElements(child, predicate, out);
    return out;
  }
  if (!node || typeof node !== "object" || !("type" in node)) return out;
  const expanded = unwrapNode(node);
  if (Array.isArray(expanded)) {
    findElements(expanded, predicate, out);
    return out;
  }
  if (!expanded || typeof expanded !== "object" || !("type" in expanded)) {
    return out;
  }
  if (predicate(expanded)) out.push(expanded);
  findElements(expanded.props?.children, predicate, out);
  return out;
}

function textContent(node) {
  if (node === null || node === undefined || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textContent).join("");
  if (typeof node === "object" && "type" in node) {
    const expanded = unwrapNode(node);
    if (Array.isArray(expanded)) return expanded.map(textContent).join("");
    if (typeof expanded !== "object" || !expanded || !("props" in expanded)) {
      return textContent(expanded);
    }
    return textContent(expanded.props?.children);
  }
  return "";
}

/**
 * In-memory multi-tenant mock mimicking Postgres RLS, atomic onboarding seeding,
 * and atomic category deletion/reassignment RPCs.
 */
function createMultiTenantDbMock(initialState = {}) {
  const { load } = createTsLoader();
  const registry = load("src/lib/categories/registry.ts");

  const state = {
    businesses: structuredClone(initialState.businesses || []),
    branches: structuredClone(initialState.branches || []),
    categories: structuredClone(initialState.categories || []),
    products: structuredClone(initialState.products || []),
    invoices: structuredClone(initialState.invoices || []),
    inventory_movements: structuredClone(initialState.inventory_movements || []),
    seq: 100,
  };

  let activeContext = null;

  function setSession(ctx) {
    activeContext = ctx;
  }

  function makeQuery(table) {
    let op = "select";
    let payload = null;
    const filters = [];
    const orders = [];
    let wantSelect = false;

    const builder = {
      select() {
        wantSelect = true;
        return builder;
      },
      insert(rows) {
        op = "insert";
        payload = Array.isArray(rows) ? rows : [rows];
        return builder;
      },
      update(values) {
        op = "update";
        payload = values;
        return builder;
      },
      delete() {
        op = "delete";
        return builder;
      },
      eq(col, val) {
        filters.push((row) => row[col] === val);
        return builder;
      },
      neq(col, val) {
        filters.push((row) => row[col] !== val);
        return builder;
      },
      order(col, opts = {}) {
        orders.push({ col, asc: opts.ascending !== false });
        return builder;
      },
      maybeSingle() {
        const res = execute();
        return Promise.resolve({
          data: res.data?.[0] || null,
          error: res.error,
        });
      },
      single() {
        const res = execute();
        if (!res.error && (!res.data || res.data.length === 0)) {
          return Promise.resolve({ data: null, error: { message: "Row not found" } });
        }
        return Promise.resolve({
          data: res.data?.[0] || null,
          error: res.error,
        });
      },
      then(resolve, reject) {
        return Promise.resolve(execute()).then(resolve, reject);
      },
    };

    function execute() {
      const list = state[table];
      if (!list) return { data: null, error: { message: `Unknown table ${table}` } };

      if (op === "select") {
        let rows = list.filter((r) => filters.every((fn) => fn(r)));
        for (let i = orders.length - 1; i >= 0; i--) {
          const { col, asc } = orders[i];
          rows = [...rows].sort((a, b) => {
            if (a[col] === b[col]) return 0;
            if (typeof a[col] === "number" && typeof b[col] === "number") {
              return asc ? a[col] - b[col] : b[col] - a[col];
            }
            return asc
              ? String(a[col] || "").localeCompare(String(b[col] || ""))
              : String(b[col] || "").localeCompare(String(a[col] || ""));
          });
        }
        return { data: rows, error: null };
      }

      if (op === "insert") {
        const created = [];
        for (const row of payload) {
          if (
            table === "categories" &&
            list.some(
              (c) =>
                c.business_id === row.business_id &&
                c.name.trim().toLowerCase() === row.name.trim().toLowerCase()
            )
          ) {
            return { data: null, error: { message: "duplicate key value violates unique constraint" } };
          }
          const rec = { id: row.id || `${table}-${state.seq++}`, ...row };
          list.push(rec);
          created.push(rec);
        }
        return { data: wantSelect ? created : null, error: null };
      }

      if (op === "update") {
        const updated = [];
        for (const row of list) {
          if (filters.every((fn) => fn(row))) {
            Object.assign(row, payload);
            updated.push(row);
          }
        }
        return { data: wantSelect ? updated : null, error: null };
      }

      if (op === "delete") {
        const kept = [];
        const removed = [];
        for (const row of list) {
          if (filters.every((fn) => fn(row))) {
            removed.push(row);
          } else {
            kept.push(row);
          }
        }
        state[table] = kept;
        return { data: wantSelect ? removed : null, error: null };
      }

      return { data: null, error: null };
    }

    return builder;
  }

  const supabase = {
    auth: {
      async getUser() {
        return activeContext
          ? { data: { user: activeContext.user }, error: null }
          : { data: { user: null }, error: { message: "Not authenticated" } };
      },
    },
    from: makeQuery,
    async rpc(fnName, params) {
      if (!activeContext) {
        return { data: null, error: { code: "42501", message: "Authentication required." } };
      }

      if (fnName === "create_business_onboarding_atomic") {
        const slug = params.p_category_slug;
        if (!registry.isValidBusinessCategorySlug(slug)) {
          return { data: null, error: { code: "22023", message: "Unsupported category slug." } };
        }
        const existingBiz = state.businesses.find(
          (b) => b.owner_id === activeContext.user.id
        );
        if (existingBiz) {
          // Idempotency guard: never re-seed once categories_seeded_at is set
          return {
            data: {
              success: true,
              business_id: existingBiz.id,
              category_slug: existingBiz.category_slug,
            },
            error: null,
          };
        }

        const bizId = `biz-${state.seq++}`;
        const def = registry.getBusinessCategoryBySlug(slug);
        state.businesses.push({
          id: bizId,
          name: params.p_name,
          category: params.p_category || def.displayName,
          category_slug: slug,
          owner_id: activeContext.user.id,
          categories_seeded_at: new Date().toISOString(),
        });
        state.branches.push({
          id: `branch-${state.seq++}`,
          business_id: bizId,
          name: "Main Branch",
        });

        def.defaultStarterProductCategories.forEach((starter, index) => {
          state.categories.push({
            id: `cat-${state.seq++}`,
            business_id: bizId,
            name: starter.name,
            description: starter.description,
            is_default: true,
            sort_order: index + 1,
          });
        });

        return {
          data: { success: true, business_id: bizId, category_slug: slug },
          error: null,
        };
      }

      if (fnName === "delete_business_category_atomic") {
        const cat = state.categories.find((c) => c.id === params.p_category_id);
        if (!cat) return { data: null, error: { message: "Category not found." } };
        if (cat.business_id !== activeContext.business.id) {
          return { data: null, error: { code: "42501", message: "Access denied." } };
        }
        const assigned = state.products.filter(
          (p) => p.business_id === cat.business_id && p.category_id === cat.id
        );
        if (assigned.length > 0) {
          if (!params.p_reassign_to_category_id) {
            return {
              data: null,
              error: { code: "23503", message: "Cannot delete category while products are assigned." },
            };
          }
          const replacement = state.categories.find(
            (c) =>
              c.id === params.p_reassign_to_category_id &&
              c.business_id === cat.business_id
          );
          if (!replacement) {
            return {
              data: null,
              error: { code: "42501", message: "Replacement category does not belong to this business." },
            };
          }
          for (const p of assigned) {
            p.category_id = replacement.id;
          }
        }
        state.categories = state.categories.filter((c) => c.id !== cat.id);
        return {
          data: {
            success: true,
            deleted_id: cat.id,
            reassigned_count: assigned.length,
          },
          error: null,
        };
      }

      if (fnName === "restore_business_default_categories") {
        const bizId = params.p_business_id;
        if (bizId !== activeContext.business.id) {
          return { data: null, error: { code: "42501", message: "Access denied." } };
        }
        const biz = state.businesses.find((b) => b.id === bizId);
        const def = registry.resolveBusinessCategory({
          categorySlug: biz?.category_slug || activeContext.business.categorySlug,
        });
        let added = 0;
        def.defaultStarterProductCategories.forEach((s, idx) => {
          const exists = state.categories.some(
            (c) =>
              c.business_id === bizId &&
              c.name.trim().toLowerCase() === s.name.trim().toLowerCase()
          );
          if (!exists) {
            state.categories.push({
              id: `cat-${state.seq++}`,
              business_id: bizId,
              name: s.name,
              description: s.description,
              is_default: true,
              sort_order: idx + 1,
            });
            added++;
          }
        });
        return { data: { success: true, seeded_count: added }, error: null };
      }

      return { data: null, error: { message: `Unhandled RPC: ${fnName}` } };
    },
  };

  return {
    state,
    supabase,
    setSession,
    getActiveContext: async () => activeContext,
  };
}

test("Scenarios 1-3: Clothing, Dental Clinic, and Grocery onboarding seed exact industry defaults once", async () => {
  const db = createMultiTenantDbMock();
  const { load } = createTsLoader({
    "@/lib/supabase/server": { createClient: async () => db.supabase },
    "@/lib/auth": { getCurrentBusinessContext: db.getActiveContext },
    "next/cache": { revalidatePath: () => {} },
  });
  const { createBusinessOnboarding } = load("src/app/onboarding/actions.ts");

  // 1. Clothing & Apparel registration
  db.setSession({
    user: { id: "owner-clothing", email: "cloth@example.com", fullName: "Asha" },
  });
  const clothRes = await createBusinessOnboarding({
    name: "Urban Threads",
    categorySlug: "clothing_apparel",
    phone: "9876500001",
  });
  assert.equal(clothRes.success, true);

  // Repeat onboarding call does not duplicate categories
  await createBusinessOnboarding({
    name: "Urban Threads",
    categorySlug: "clothing_apparel",
    phone: "9876500001",
  });
  const clothCats = db.state.categories
    .filter((c) => c.business_id === clothRes.businessId)
    .map((c) => c.name);
  assert.deepEqual(clothCats, [
    "Men's Wear",
    "Women's Wear",
    "Kids Wear",
    "T-Shirts",
    "Shirts",
    "Jeans",
    "Accessories",
    "Footwear",
  ]);

  // 2. Dental Clinic registration
  db.setSession({
    user: { id: "owner-dental", email: "clinic@example.com", fullName: "Dr. Ravi" },
  });
  const dentalRes = await createBusinessOnboarding({
    name: "Pearl Dental Care",
    categorySlug: "dental_clinic",
    phone: "9876500002",
  });
  assert.equal(dentalRes.success, true);
  const dentalCats = db.state.categories
    .filter((c) => c.business_id === dentalRes.businessId)
    .map((c) => c.name);
  assert.deepEqual(dentalCats, [
    "Dental Instruments",
    "Dental Consumables",
    "Dental Materials",
    "Medicines",
    "PPE & Safety",
    "Sterilization Supplies",
    "Oral Care Products",
  ]);

  // 3. Grocery & General Store registration
  db.setSession({
    user: { id: "owner-grocery", email: "mart@example.com", fullName: "Karthik" },
  });
  const groceryRes = await createBusinessOnboarding({
    name: "GreenBasket Mart",
    categorySlug: "grocery_general",
    phone: "9876500003",
  });
  assert.equal(groceryRes.success, true);
  const groceryCats = db.state.categories
    .filter((c) => c.business_id === groceryRes.businessId)
    .map((c) => c.name);
  assert.deepEqual(groceryCats, [
    "Rice & Grains",
    "Dairy Products",
    "Beverages",
    "Snacks",
    "Personal Care",
    "Household Items",
    "Frozen Foods",
  ]);
});

test("Scenario 4: Two businesses and branch switches strictly isolate Add Product dropdown categories", async () => {
  const db = createMultiTenantDbMock({
    branches: [
      { id: "br-a1", business_id: "biz-cloth", name: "Main Branch" },
      { id: "br-a2", business_id: "biz-cloth", name: "Mall Branch" },
      { id: "br-b1", business_id: "biz-dental", name: "Downtown Clinic" },
    ],
    categories: [
      { id: "c-cloth-1", business_id: "biz-cloth", name: "Men's Wear", is_default: true, sort_order: 1 },
      { id: "c-cloth-2", business_id: "biz-cloth", name: "Jeans", is_default: true, sort_order: 2 },
      { id: "c-dental-1", business_id: "biz-dental", name: "Dental Instruments", is_default: true, sort_order: 1 },
      { id: "c-dental-2", business_id: "biz-dental", name: "Sterilization Supplies", is_default: true, sort_order: 2 },
    ],
  });

  const { load } = createTsLoader({
    "@/lib/supabase/server": { createClient: async () => db.supabase },
    "@/lib/auth": { getCurrentBusinessContext: db.getActiveContext },
    "next/cache": { revalidatePath: () => {} },
  });
  const { getBusinessCategories } = load("src/app/(app)/products/category-actions.ts");

  // Business A (even across multiple branches) sees ONLY Clothing categories
  db.setSession({
    user: { id: "u-cloth", email: "c@shop.test", fullName: "Cloth Owner" },
    business: { id: "biz-cloth", name: "Cloth Shop", category: "Clothing & Apparel", categorySlug: "clothing_apparel" },
    membership: { role: "owner" },
  });
  const clothRes = await getBusinessCategories();
  assert.deepEqual(
    clothRes.categories.map((c) => c.name),
    ["Men's Wear", "Jeans"]
  );

  // Business B sees ONLY Dental categories
  db.setSession({
    user: { id: "u-dental", email: "d@clinic.test", fullName: "Dr. Dental" },
    business: { id: "biz-dental", name: "Smile Clinic", category: "Dental Clinic", categorySlug: "dental_clinic" },
    membership: { role: "owner" },
  });
  const dentalRes = await getBusinessCategories();
  assert.deepEqual(
    dentalRes.categories.map((c) => c.name),
    ["Dental Instruments", "Sterilization Supplies"]
  );

  // Add Product component renders dynamic categories passed from server (zero hardcoded industry category options)
  const productDialogSource = fs.readFileSync(
    path.join(projectRoot, "src/app/(app)/products/product-dialog.tsx"),
    "utf8"
  );
  for (const hardcodedSample of [
    "Dental Instruments",
    "Sterilization Supplies",
    "Frozen Foods",
    "Men's Wear",
  ]) {
    assert.equal(
      productDialogSource.includes(hardcodedSample),
      false,
      `ProductDialog must not hardcode category: ${hardcodedSample}`
    );
  }

  const dialogModule = load("src/app/(app)/products/product-dialog.tsx", {
    react: { useState: (initial) => [initial, () => {}] },
    "react/jsx-runtime": jsxRuntime(),
    "./actions": {
      createProduct: async () => ({ success: true }),
      updateProduct: async () => ({ success: true }),
      createCategory: async () => ({ success: true }),
    },
    "@/components/ui/dialog": {
      Dialog: ({ children }) => children,
      DialogContent: ({ children }) => children,
      DialogFooter: ({ children }) => children,
      DialogHeader: () => null,
    },
    "@/components/ui/button": { Button: "button" },
    "@/components/ui/input": { FormField: ({ children }) => children, Input: "input" },
    "@/components/ui/select": {
      Select: ({ children, ...props }) => ({ type: "select", props: { ...props, children } }),
    },
    "@/components/ui/toast": { useToast: () => ({ toast: () => {} }) },
    "lucide-react": { AlertCircle: "AlertCircle", Layers: "Layers", Plus: "Plus" },
  });

  const dentalDialogTree = dialogModule.default({
    isOpen: true,
    onClose() {},
    categories: dentalRes.categories,
    categorySlug: "dental_clinic",
  });
  const optionTexts = findElements(
    dentalDialogTree,
    (el) => el.type === "option"
  ).map((el) => textContent(el.props.children));

  assert.ok(optionTexts.includes("Dental Instruments"));
  assert.ok(optionTexts.includes("Sterilization Supplies"));
  assert.equal(optionTexts.includes("Men's Wear"), false);
  assert.equal(optionTexts.includes("Jeans"), false);

  // Empty state rendered cleanly when no categories exist
  const emptyDialogTree = dialogModule.default({
    isOpen: true,
    onClose() {},
    categories: [],
    categorySlug: "dental_clinic",
  });
  assert.match(textContent(emptyDialogTree), /No Dental Clinic categories yet/i);
});

test("Scenarios 5-6: Custom category creation, editing, deletion guard, and safe reassignment", async () => {
  const db = createMultiTenantDbMock({
    categories: [
      { id: "c-shirts", business_id: "biz-1", name: "Shirts", description: "Button downs", is_default: true, sort_order: 1 },
      { id: "c-jeans", business_id: "biz-1", name: "Jeans", description: "Denim", is_default: true, sort_order: 2 },
    ],
    products: [
      {
        id: "prod-1",
        business_id: "biz-1",
        category_id: "c-shirts",
        name: "Oxford White Shirt",
        sku: "OXF-01",
        selling_price: 1299,
        stock_quantity: 10,
      },
    ],
  });

  db.setSession({
    user: { id: "u-owner", email: "owner@shop.test", fullName: "Owner" },
    business: { id: "biz-1", name: "Clothing Hub", categorySlug: "clothing_apparel" },
    membership: { role: "owner" },
  });

  const { load } = createTsLoader({
    "@/lib/supabase/server": { createClient: async () => db.supabase },
    "@/lib/auth": { getCurrentBusinessContext: db.getActiveContext },
    "next/cache": { revalidatePath: () => {} },
  });
  const {
    createCategory,
    updateCategory,
    deleteCategory,
    getBusinessCategories,
  } = load("src/app/(app)/products/category-actions.ts");

  // 5a. Case-insensitive duplicate blocked
  const dupRes = await createCategory("  shirts  ");
  assert.match(dupRes.error, /already exists/i);

  // 5b. Create custom category
  const created = await createCategory("Ethnic Kurtas", "Festive collection");
  assert.equal(created.success, true);
  assert.equal(created.category.name, "Ethnic Kurtas");
  const customId = created.category.id;

  // 6a. Edit custom category
  const edited = await updateCategory(customId, "Festive Ethnic", "Updated desc");
  assert.equal(edited.success, true);
  assert.equal(
    db.state.categories.find((c) => c.id === customId).name,
    "Festive Ethnic"
  );

  // 6b. Deleting unused category ("Jeans") succeeds cleanly
  const delUnused = await deleteCategory("c-jeans");
  assert.equal(delUnused.success, true);

  // 6c. Deleting category WITH assigned product ("Shirts") is blocked unless reassigned
  const blockedDelete = await deleteCategory("c-shirts");
  assert.equal(blockedDelete.requiresReassignment, true);
  assert.equal(blockedDelete.assignedCount, 1);
  assert.ok(db.state.categories.some((c) => c.id === "c-shirts"));

  // 6d. Deleting with valid same-business replacement category reassigns product and deletes category
  const safeDelete = await deleteCategory("c-shirts", customId);
  assert.equal(safeDelete.success, true);
  assert.equal(safeDelete.reassignedCount, 1);
  assert.equal(
    db.state.products.find((p) => p.id === "prod-1").category_id,
    customId
  );
  assert.equal(db.state.categories.some((c) => c.id === "c-shirts"), false);

  const finalCats = await getBusinessCategories();
  assert.equal(finalCats.categories.length, 1);
  assert.equal(finalCats.categories[0].product_count, 1);
});

test("Scenario 7: SQL migration safely backfills defaults while preserving existing categories, products, and invoices", () => {
  const migrationSql = fs.readFileSync(
    path.join(
      projectRoot,
      "supabase/migrations/20261210181500_dynamic_industry_categories_and_crud.sql"
    ),
    "utf8"
  );

  // All 14 industry slugs exist in the migration
  const { load } = createTsLoader();
  const registry = load("src/lib/categories/registry.ts");
  for (const cat of registry.BUSINESS_CATEGORY_REGISTRY) {
    assert.ok(
      migrationSql.includes(`'${cat.slug}'`),
      `Migration missing industry slug: ${cat.slug}`
    );
    for (const starter of cat.defaultStarterProductCategories) {
      assert.ok(
        migrationSql.includes(starter.name.replace(/'/g, "''")),
        `Migration missing starter category "${starter.name}" for ${cat.slug}`
      );
    }
  }

  // Safe, non-destructive idempotent backfill guarantees
  assert.ok(migrationSql.includes("categories_seeded_at"));
  assert.ok(migrationSql.includes("IF NOT p_force AND v_business.categories_seeded_at IS NOT NULL THEN"));
  assert.ok(migrationSql.includes("ON CONFLICT (business_id, name) DO NOTHING"));
  assert.ok(migrationSql.includes("WHERE categories_seeded_at IS NULL"));
  assert.equal(/\bDROP\s+TABLE\b/i.test(migrationSql), false);
  assert.equal(/\bTRUNCATE\b/i.test(migrationSql), false);
  assert.equal(
    /\bDELETE\s+FROM\s+public\.(businesses|products|invoices|invoice_items)\b/i.test(migrationSql),
    false
  );
  assert.ok(migrationSql.includes("qelanto_prevent_assigned_category_delete"));
  assert.ok(migrationSql.includes("delete_business_category_atomic"));
});

test("Scenario 8: Unauthorized roles, unauthenticated callers, and cross-business category access are blocked", async () => {
  const db = createMultiTenantDbMock({
    categories: [
      { id: "c-shop-a", business_id: "shop-a", name: "Men's Wear", is_default: true, sort_order: 1 },
      { id: "c-shop-b", business_id: "shop-b", name: "Dental Instruments", is_default: true, sort_order: 1 },
    ],
    products: [
      {
        id: "prod-a",
        business_id: "shop-a",
        category_id: "c-shop-a",
        name: "Linen Shirt",
        sku: "SH-01",
        selling_price: 999,
        stock_quantity: 5,
      },
    ],
  });

  const { load } = createTsLoader({
    "@/lib/supabase/server": { createClient: async () => db.supabase },
    "@/lib/auth": { getCurrentBusinessContext: db.getActiveContext },
    "next/cache": { revalidatePath: () => {} },
  });
  const { createProduct, updateProduct } = load("src/app/(app)/products/actions.ts");
  const {
    createCategory,
    updateCategory,
    deleteCategory,
    restoreIndustryDefaultCategories,
  } = load("src/app/(app)/products/category-actions.ts");

  // 8a. Unauthenticated caller blocked
  db.setSession(null);
  assert.match((await createCategory("New Cat")).error, /Unauthorized/);
  assert.match((await updateCategory("c-shop-a", "Hacked")).error, /Unauthorized/);
  assert.match((await deleteCategory("c-shop-a")).error, /Unauthorized/);
  assert.match((await restoreIndustryDefaultCategories()).error, /Unauthorized/);

  // 8b. Cashier / Manager of Shop A cannot mutate categories
  db.setSession({
    user: { id: "cashier-a", email: "cashier@a.test", fullName: "Cashier" },
    business: { id: "shop-a", name: "Shop A", categorySlug: "clothing_apparel" },
    membership: { role: "cashier" },
  });
  assert.match((await createCategory("Cashier Cat")).error, /owners and admins/i);
  assert.match((await updateCategory("c-shop-a", "Renamed")).error, /owners and admins/i);
  assert.match((await deleteCategory("c-shop-a")).error, /owners and admins/i);

  // 8c. Owner of Shop A cannot touch Shop B's category, reassign products to Shop B, or assign Shop B's category to a Shop A product
  db.setSession({
    user: { id: "owner-a", email: "owner@a.test", fullName: "Owner A" },
    business: { id: "shop-a", name: "Shop A", categorySlug: "clothing_apparel" },
    membership: { role: "owner" },
  });

  const crossEdit = await updateCategory("c-shop-b", "Hijacked");
  assert.match(crossEdit.error, /not found/i);
  assert.equal(
    db.state.categories.find((c) => c.id === "c-shop-b").name,
    "Dental Instruments"
  );

  const crossDelete = await deleteCategory("c-shop-b");
  assert.match(crossDelete.error, /not found/i);
  assert.ok(db.state.categories.some((c) => c.id === "c-shop-b"));

  const crossReassign = await deleteCategory("c-shop-a", "c-shop-b");
  assert.match(crossReassign.error, /does not belong to this business/i);
  assert.equal(
    db.state.products.find((p) => p.id === "prod-a").category_id,
    "c-shop-a"
  );

  const spoofedCreateProd = await createProduct({
    name: "Cross Tenant Product",
    sku: "CTP-01",
    categoryId: "c-shop-b",
    sellingPrice: 500,
    stockQuantity: 10,
  });
  assert.match(spoofedCreateProd.error, /does not belong to this business/i);

  const spoofedUpdateProd = await updateProduct("prod-a", {
    name: "Linen Shirt",
    sku: "SH-01",
    categoryId: "c-shop-b",
    sellingPrice: 999,
    stockQuantity: 5,
  });
  assert.match(spoofedUpdateProd.error, /does not belong to this business/i);
});

test("Pre-migration PostgREST PGRST204 schema-cache fallback handles createCategory cleanly", async () => {
  const insertedRows = [];
  const legacyClient = {
    from(table) {
      let op = "select";
      let payload = null;
      const builder = {
        select() {
          return builder;
        },
        eq() {
          return builder;
        },
        insert(row) {
          op = "insert";
          payload = row;
          return builder;
        },
        single() {
          if (op === "insert" && "is_default" in payload) {
            return Promise.resolve({
              data: null,
              error: {
                code: "PGRST204",
                message:
                  "Could not find the 'is_default' column of 'categories' in the schema cache",
              },
            });
          }
          const created = { id: "legacy-cat-1", ...payload };
          insertedRows.push(created);
          return Promise.resolve({ data: created, error: null });
        },
        then(resolve, reject) {
          return Promise.resolve({ data: [], error: null }).then(resolve, reject);
        },
      };
      return table === "categories" ? builder : builder;
    },
  };

  const { load } = createTsLoader({
    "@/lib/supabase/server": { createClient: async () => legacyClient },
    "@/lib/auth": {
      getCurrentBusinessContext: async () => ({
        user: { id: "u1", email: "o@shop.test", fullName: "Owner" },
        business: {
          id: "biz-legacy",
          name: "Legacy Store",
          categorySlug: "clothing_apparel",
        },
        membership: { role: "owner" },
      }),
    },
    "next/cache": { revalidatePath: () => {} },
  });
  const { createCategory } = load("src/app/(app)/products/category-actions.ts");

  const res = await createCategory("Custom Denim", "Fallback test");
  assert.equal(res.success, true);
  assert.equal(res.category.id, "legacy-cat-1");
  assert.equal(res.category.name, "Custom Denim");
  assert.equal(insertedRows.length, 1);
  assert.equal("is_default" in insertedRows[0], false);
});
