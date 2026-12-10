/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS loader enables isolated module mocking. */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const ts = require("typescript");

const projectRoot = path.resolve(__dirname, "..");

function createTsLoader(sharedMocks = {}) {
  const cache = new Map();

  function load(relativePath, extraMocks = {}) {
    const cacheKey = `${relativePath}:${Object.keys(extraMocks).join(",")}`;
    if (extraMocks === sharedMocks && cache.has(cacheKey)) {
      return cache.get(cacheKey);
    }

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
      if (specifier === "@/lib/import/schemas") {
        return load("src/lib/import/schemas.ts");
      }
      if (specifier === "@/lib/revalidation") {
        return load("src/lib/revalidation.ts", extraMocks);
      }
      if (specifier.startsWith("./schemas")) {
        return load("src/lib/import/schemas.ts");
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

function createTenantDbMock(seed) {
  const state = {
    categories: structuredClone(seed.categories || []),
    products: structuredClone(seed.products || []),
    customers: structuredClone(seed.customers || []),
    inventory_movements: structuredClone(seed.inventory_movements || []),
    seq: 1,
  };

  function makeQuery(table) {
    let op = "select";
    let payload = null;
    const filters = [];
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
      eq(col, val) {
        filters.push((row) => row[col] === val);
        return builder;
      },
      neq(col, val) {
        filters.push((row) => row[col] !== val);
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
      if (!list) {
        return { data: null, error: { message: `Unknown table: ${table}` } };
      }

      if (op === "select") {
        const matched = list.filter((r) => filters.every((fn) => fn(r)));
        return { data: matched, error: null };
      }

      if (op === "insert") {
        const created = payload.map((row) => {
          const id = row.id || `${table}-${state.seq++}`;
          const record = { id, ...row };
          list.push(record);
          return record;
        });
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

      return { data: null, error: null };
    }

    return builder;
  }

  return {
    state,
    supabase: {
      from(table) {
        return makeQuery(table);
      },
    },
  };
}

test("bulkImportProducts strictly isolates inserts/updates/categories to Shop A and ignores spoofed tenant fields", async () => {
  const shopA = "11111111-1111-1111-1111-111111111111";
  const shopB = "22222222-2222-2222-2222-222222222222";

  const db = createTenantDbMock({
    categories: [{ id: "cat-b1", business_id: shopB, name: "Electronics" }],
    products: [
      {
        id: "prod-b1",
        business_id: shopB,
        name: "Shop B Secret Earbuds",
        sku: "SKU-SHARED",
        selling_price: 2999,
        purchase_price: 1500,
        stock_quantity: 50,
        low_stock_threshold: 5,
        is_active: true,
      },
    ],
  });

  const revalidated = [];
  const { load } = createTsLoader({
    "@/lib/supabase/server": { createClient: async () => db.supabase },
    "@/lib/auth": {
      getCurrentBusinessContext: async () => ({
        user: { id: "user-a", email: "a@shop.com", fullName: "Owner A" },
        business: { id: shopA, name: "Shop A Store" },
      }),
    },
    "next/cache": { revalidatePath: (p) => revalidated.push(p) },
  });

  const { bulkImportProducts } = load("src/app/(app)/products/actions.ts");

  const result = await bulkImportProducts(
    [
      {
        business_id: shopB, // spoofed tenant attempt
        businessId: shopB,
        name: "Shop A Shirt",
        sku: "sku-shared",
        categoryName: "Electronics",
        sellingPrice: 999,
        purchasePrice: 500,
        stockQuantity: 12,
        lowStockThreshold: 3,
      },
      {
        name: "Shop A Cap",
        sku: "CAP-01",
        categoryName: "Accessories",
        sellingPrice: 399,
        purchasePrice: 200,
        stockQuantity: 0,
        lowStockThreshold: 2,
      },
    ],
    "update"
  );

  assert.equal(result.success, true);
  assert.equal(result.insertedCount, 2);
  assert.equal(result.updatedCount, 0);

  // Shop B product and category must remain completely untouched
  const shopBProd = db.state.products.find((p) => p.id === "prod-b1");
  assert.equal(shopBProd.name, "Shop B Secret Earbuds");
  assert.equal(shopBProd.stock_quantity, 50);
  assert.equal(shopBProd.business_id, shopB);

  // Every inserted row must belong to Shop A only
  const shopAProducts = db.state.products.filter((p) => p.business_id === shopA);
  assert.equal(shopAProducts.length, 2);
  assert.ok(shopAProducts.every((p) => p.business_id === shopA));

  // Missing categories created strictly for Shop A (not linked to Shop B's Electronics)
  const shopACategories = db.state.categories.filter((c) => c.business_id === shopA);
  assert.equal(shopACategories.length, 2);
  assert.ok(shopAProducts[0].category_id !== "cat-b1");

  // Movement logged only for stock > 0 under Shop A
  assert.equal(db.state.inventory_movements.length, 1);
  assert.equal(db.state.inventory_movements[0].business_id, shopA);
  assert.equal(db.state.inventory_movements[0].quantity_delta, 12);
  assert.ok(revalidated.includes("/products"));
});

test("bulkImportCustomers strictly isolates customers per tenant even with identical phone numbers", async () => {
  const shopA = "11111111-1111-1111-1111-111111111111";
  const shopB = "22222222-2222-2222-2222-222222222222";

  const db = createTenantDbMock({
    customers: [
      {
        id: "cust-b1",
        business_id: shopB,
        name: "Shop B Customer",
        phone: "9876543210",
        email: "b@example.com",
        address: "Shop B Street",
        whatsapp_consent: false,
      },
    ],
  });

  const { load } = createTsLoader({
    "@/lib/supabase/server": { createClient: async () => db.supabase },
    "@/lib/auth": {
      getCurrentBusinessContext: async () => ({
        user: { id: "user-a", email: "a@shop.com", fullName: "Owner A" },
        business: { id: shopA, name: "Shop A Store" },
      }),
    },
    "next/cache": { revalidatePath: () => {} },
  });

  const { bulkImportCustomers } = load("src/app/(app)/customers/actions.ts");

  const result = await bulkImportCustomers(
    [
      {
        business_id: shopB, // spoofed tenant attempt
        name: "Shop A Buyer",
        phone: "+91 98765 43210",
        email: "A@EXAMPLE.COM",
        address: "Shop A Lane",
        whatsappConsent: true,
      },
      {
        name: "Invalid Phone Row",
        phone: "123",
      },
    ],
    "update"
  );

  assert.equal(result.success, true);
  assert.equal(result.insertedCount, 1);
  assert.equal(result.failedRows.length, 1);

  // Shop B's customer with identical phone must NOT be overwritten
  const shopBCust = db.state.customers.find((c) => c.id === "cust-b1");
  assert.equal(shopBCust.name, "Shop B Customer");
  assert.equal(shopBCust.whatsapp_consent, false);

  // Shop A received its own isolated row with normalized 10-digit phone
  const shopACust = db.state.customers.find((c) => c.business_id === shopA);
  assert.equal(shopACust.name, "Shop A Buyer");
  assert.equal(shopACust.phone, "9876543210");
  assert.equal(shopACust.email, "a@example.com");
  assert.equal(shopACust.whatsapp_consent, true);
});

test("bulkImport actions reject unauthenticated callers", async () => {
  const { load } = createTsLoader({
    "@/lib/supabase/server": { createClient: async () => ({}) },
    "@/lib/auth": { getCurrentBusinessContext: async () => null },
    "next/cache": { revalidatePath: () => {} },
  });

  const { bulkImportProducts } = load("src/app/(app)/products/actions.ts");
  const { bulkImportCustomers } = load("src/app/(app)/customers/actions.ts");

  const prodRes = await bulkImportProducts([{ name: "Test", sku: "T1", sellingPrice: 10 }]);
  const custRes = await bulkImportCustomers([{ name: "Test", phone: "9876543210" }]);

  assert.match(prodRes.error, /Unauthorized/);
  assert.match(custRes.error, /Unauthorized/);
});
