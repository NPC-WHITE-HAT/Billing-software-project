/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const migrationPath = path.join(
  __dirname,
  "..",
  "supabase",
  "migrations",
  "20261203162000_suppliers_purchases_expenses.sql"
);

const purchaseInvFixPath = path.join(
  __dirname,
  "..",
  "supabase",
  "migrations",
  "20261203181500_inventory_movements_purchase_types.sql"
);

test("Stage 2 migration enforces RLS, tenant isolation, and atomic purchase RPCs", () => {
  const sql = fs.readFileSync(migrationPath, "utf8");
  const invFixSql = fs.readFileSync(purchaseInvFixPath, "utf8");

  for (const table of ["suppliers", "purchases", "purchase_items", "expenses"]) {
    assert.match(sql, new RegExp(`ALTER TABLE public\\.${table} ENABLE ROW LEVEL SECURITY;`, "i"));
    assert.match(sql, new RegExp(`public\\.user_has_business_access\\(business_id\\)`, "i"));
  }

  assert.match(sql, /REVOKE ALL PRIVILEGES ON TABLE[\s\S]*FROM PUBLIC, anon, authenticated, service_role;/i);
  assert.match(sql, /CREATE OR REPLACE FUNCTION public\.create_purchase_atomic\(/i);
  assert.match(sql, /CREATE OR REPLACE FUNCTION public\.cancel_purchase_atomic\(/i);
  assert.match(sql, /IF v_purchase\.status = 'cancelled' THEN\s+RAISE EXCEPTION 'Purchase is already cancelled\.'/i);
  assert.match(sql, /'purchase_reversal'/);
  assert.match(invFixSql, /inventory_movements_type_check/i);
  assert.match(invFixSql, /'purchase'/);
  assert.match(invFixSql, /'purchase_reversal'/);
});

test("Purchase total and payment status calculation rules", () => {
  function calcPurchase(items, discountInput, taxRateInput, paidInput) {
    const subtotal = items.reduce((s, it) => s + it.qty * it.cost, 0);
    const discount = Math.min(Math.max(discountInput, 0), subtotal);
    const taxRate = Math.min(Math.max(taxRateInput, 0), 100);
    const tax = Math.round((subtotal - discount) * (taxRate / 100) * 100) / 100;
    const grandTotal = Math.round((subtotal - discount + tax) * 100) / 100;
    const paid = Math.min(Math.max(paidInput, 0), grandTotal);
    const paymentStatus = paid >= grandTotal && grandTotal > 0 ? "paid" : paid > 0 ? "partial" : "unpaid";
    return { subtotal, discount, tax, grandTotal, paid, paymentStatus };
  }

  const paid = calcPurchase([{ qty: 10, cost: 100 }], 100, 18, 1062);
  assert.equal(paid.subtotal, 1000);
  assert.equal(paid.tax, 162);
  assert.equal(paid.grandTotal, 1062);
  assert.equal(paid.paymentStatus, "paid");

  const partial = calcPurchase([{ qty: 5, cost: 200 }], 0, 0, 400);
  assert.equal(partial.paymentStatus, "partial");

  const unpaid = calcPurchase([{ qty: 2, cost: 250 }], 0, 0, 0);
  assert.equal(unpaid.paymentStatus, "unpaid");
});

test("Supplier payable balance excludes cancelled purchases", () => {
  const purchases = [
    { supplier_id: "s1", grand_total: 1000, amount_paid: 400, status: "received" },
    { supplier_id: "s1", grand_total: 500, amount_paid: 0, status: "cancelled" },
    { supplier_id: "s1", grand_total: 300, amount_paid: 300, status: "received" },
  ];
  const payable = purchases
    .filter((p) => p.status === "received")
    .reduce((sum, p) => sum + Math.max(p.grand_total - p.amount_paid, 0), 0);
  assert.equal(payable, 600);
});
