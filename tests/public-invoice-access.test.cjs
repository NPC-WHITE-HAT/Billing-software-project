/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS loader enables isolated module mocking. */
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const ts = require("typescript");

const projectRoot = path.resolve(__dirname, "..");
const invoiceId = "d4723d56-f81e-4d58-8ab7-9e6d3e6e1020";

function loadTypeScript(relativePath, mocks = {}) {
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
  const mockedRequire = (specifier) => {
    if (Object.prototype.hasOwnProperty.call(mocks, specifier)) {
      return mocks[specifier];
    }
    if (specifier === "@/lib/revalidation") {
      return loadTypeScript("src/lib/revalidation.ts", mocks);
    }
    return require(specifier);
  };

  new Function("require", "module", "exports", outputText)(
    mockedRequire,
    loadedModule,
    loadedModule.exports
  );
  return loadedModule.exports;
}

function jsxRuntime() {
  const createElement = (type, props, key) => ({
    type,
    props: props || {},
    key,
  });
  return { jsx: createElement, jsxs: createElement, Fragment: "fragment" };
}

function expandTree(node) {
  if (Array.isArray(node)) return node.map(expandTree);
  if (!node || typeof node !== "object" || !("type" in node)) return node;

  if (typeof node.type === "function") {
    return expandTree(node.type(node.props));
  }

  return {
    type: node.type,
    props: {
      ...node.props,
      children: expandTree(node.props?.children),
    },
  };
}

function treeText(node) {
  if (node === null || node === undefined || typeof node === "boolean") {
    return "";
  }
  if (typeof node === "string" || typeof node === "number") {
    return String(node);
  }
  if (Array.isArray(node)) return node.map(treeText).join("");
  if (node && typeof node === "object" && "type" in node) {
    if (typeof node.type === "function") {
      return treeText(node.type(node.props));
    }
    return treeText(node.props?.children);
  }
  return "";
}

function findElement(node, predicate) {
  if (Array.isArray(node)) {
    for (const child of node) {
      const found = findElement(child, predicate);
      if (found) return found;
    }
    return null;
  }
  if (!node || typeof node !== "object" || !("type" in node)) return null;

  const expanded = typeof node.type === "function" ? node.type(node.props) : node;
  if (predicate(expanded)) return expanded;
  return findElement(expanded.props?.children, predicate);
}

const publicInvoiceProjection = {
  invoice_number: "INV-000123",
  invoice_date: "2026-11-28T10:00:00.000Z",
  business: {
    name: "Sample Store",
    phone: "+91-9000000000",
    address: "1 Market Road",
    city: "Pune",
    state: "Maharashtra",
    pincode: "411001",
    gstin: "27ABCDE1234F1Z5",
    private_marker: "DO_NOT_EXPOSE_BUSINESS_INTERNAL",
  },
  customer_name: "Invoice Recipient",
  customer_phone: "DO_NOT_EXPOSE_CUSTOMER_PHONE",
  invoice_id: "DO_NOT_EXPOSE_INVOICE_ID",
  notes: "DO_NOT_EXPOSE_NOTES",
  payment_reference: "DO_NOT_EXPOSE_PAYMENT_REFERENCE",
  subtotal: 1000,
  discount_amount: 50,
  tax_amount: 171,
  tax_rate: 18,
  grand_total: 1121,
  internal_data: "DO_NOT_EXPOSE_INTERNAL_DATA",
  items: [
    {
      name: "Cotton T-shirt",
      quantity: 1,
      unit_price: 1000,
      total_price: 1000,
      sku: "DO_NOT_EXPOSE_SKU",
    },
  ],
};

function makePublicPage(rpcResponse) {
  const rpcCalls = [];
  let directTableReads = 0;
  const client = {
    async rpc(name, args) {
      rpcCalls.push({ name, args });
      return rpcResponse;
    },
    from() {
      directTableReads += 1;
      throw new Error("Public invoice page must not query tables directly.");
    },
  };
  const pageModule = loadTypeScript("src/app/i/[token]/page.tsx", {
    "react/jsx-runtime": jsxRuntime(),
    "@/lib/supabase/server": {
      createClient: async () => client,
    },
    "@/lib/utils": {
      formatCurrency: (value) => `₹${Number(value).toFixed(2)}`,
      formatDate: (value) => `DATE:${value}`,
    },
  });
  return { pageModule, rpcCalls, getDirectTableReads: () => directTableReads };
}

function makeReadClient(records) {
  const writes = [];
  const client = {
    from(table) {
      let operation = "read";
      const builder = {
        select() {
          return this;
        },
        eq() {
          return this;
        },
        order() {
          return this;
        },
        insert(values) {
          operation = "insert";
          writes.push({ table, operation, values });
          return this;
        },
        update(values) {
          operation = "update";
          writes.push({ table, operation, values });
          return this;
        },
        single() {
          return Promise.resolve(records[table] || { data: null, error: null });
        },
        maybeSingle() {
          return Promise.resolve(records[table] || { data: null, error: null });
        },
        then(resolve, reject) {
          return Promise.resolve(
            records[table] || { data: null, error: null }
          ).then(resolve, reject);
        },
      };
      return builder;
    },
  };
  return { client, writes };
}

function makeWhatsAppHarness({
  role = "owner",
  issueSuccess = true,
  linkSendSuccess = true,
} = {}) {
  const writes = [];
  const sends = { template: [], publicLink: [], uploads: 0 };
  const testToken = "A".repeat(43);
  const invoice = {
    id: invoiceId,
    business_id: "1be77cf4-2a55-49eb-9a7b-8b6476f920aa",
    customer_id: "85ca8e88-553c-432d-93b0-bab4fc0669db",
    invoice_number: "INV-000123",
    customer_name_snapshot: "Invoice Recipient",
    customer_phone_snapshot: "9000000000",
    subtotal: 1000,
    discount_amount: 0,
    tax_amount: 180,
    tax_rate: 18,
    grand_total: 1180,
    payment_status: "paid",
    created_at: "2026-11-28T10:00:00.000Z",
  };
  const records = {
    invoices: { data: invoice, error: null },
    invoice_items: {
      data: [
        {
          product_name_snapshot: "Cotton T-shirt",
          sku_snapshot: "SKU-1",
          quantity: 1,
          unit_price: 1000,
          total_price: 1000,
        },
      ],
      error: null,
    },
    payments: { data: [], error: null },
    customers: {
      data: { phone: "9000000000", whatsapp_consent: true },
      error: null,
    },
    whatsapp_message_logs: {
      data: { id: "log-id" },
      error: null,
    },
  };

  const { client } = makeReadClient(records);
  const originalFrom = client.from.bind(client);
  client.from = (table) => {
    const builder = originalFrom(table);
    const originalInsert = builder.insert.bind(builder);
    const originalUpdate = builder.update.bind(builder);
    builder.insert = (values) => {
      writes.push({ table, operation: "insert", values });
      return originalInsert(values);
    };
    builder.update = (values) => {
      writes.push({ table, operation: "update", values });
      return originalUpdate(values);
    };
    return builder;
  };

  const routeModule = loadTypeScript("src/app/api/whatsapp/send/route.ts", {
    "next/server": {
      NextResponse: {
        json(body, init = {}) {
          return { body, status: init.status || 200 };
        },
      },
    },
    "@/lib/auth": {
      getCurrentBusinessContext: async () => ({
        business: {
          id: invoice.business_id,
          name: "Sample Store",
          category: "Retail",
          phone: "+91-9000000000",
          address: "1 Market Road",
          gstin: "27ABCDE1234F1Z5",
        },
        membership: { role },
      }),
    },
    "@/lib/public-invoice-access": {
      issuePublicInvoiceAccessTokenForCurrentUser: async () =>
        issueSuccess
          ? {
              success: true,
              urlPath: `/i/${testToken}`,
              expiresAt: "2027-05-27T09:59:00.000Z",
            }
          : { success: false, error: "Could not issue." },
    },
    "@/lib/supabase/server": {
      createClient: async () => client,
    },
    "@/lib/whatsapp/client": {
      isWhatsAppConfigured: () => true,
      getWhatsAppConfig: () => ({ templateName: "invoice_notification" }),
      uploadDocumentToMetaMedia: async () => {
        sends.uploads += 1;
        return { mediaId: "mock-media-id" };
      },
      sendUtilityInvoiceTemplate: async (params) => {
        sends.template.push(params);
        return { success: true, messageId: "template-message-id" };
      },
      sendPublicInvoiceLinkMessage: async (params) => {
        sends.publicLink.push(params);
        return linkSendSuccess
          ? { success: true, messageId: "link-message-id" }
          : { success: false, error: "Mock delivery failure." };
      },
    },
    "@/lib/whatsapp/pdf-generator": {
      generateInvoicePdfBuffer: () => Buffer.from("mock-pdf"),
    },
  });

  return {
    routeModule,
    sends,
    writes,
    testToken,
    request: {
      json: async () => ({ invoiceId }),
      nextUrl: { origin: "https://request-host.invalid" },
    },
  };
}

test("public invoice access security and WhatsApp integration", async (t) => {
  const context = { membership: { role: "owner" } };
  let activeHash = null;
  let currentRole = "owner";
  let failNextIssue = false;
  const rpcCalls = [];
  let lastAttemptedHash = null;
  const fakeClient = {
    async rpc(name, args) {
      rpcCalls.push({ name, args });
      if (name === "issue_public_invoice_access_token") {
        lastAttemptedHash = args.p_token_hash;
        if (failNextIssue) {
          failNextIssue = false;
          return { data: null, error: { code: "P0001" } };
        }
        activeHash = args.p_token_hash;
        return { data: args.p_expires_at, error: null };
      }
      if (name === "revoke_public_invoice_access_token") {
        const revoked = activeHash !== null;
        activeHash = null;
        return { data: revoked, error: null };
      }
      throw new Error(`Unexpected RPC: ${name}`);
    },
  };
  const authMock = {
    getCurrentBusinessContext: async () => ({
      ...context,
      membership: { role: currentRole },
    }),
  };
  const supabaseMock = { createClient: async () => fakeClient };
  const helperModule = loadTypeScript("src/lib/public-invoice-access.ts", {
    "server-only": {},
    "@/lib/auth": authMock,
    "@/lib/supabase/server": supabaseMock,
  });
  const actionModule = loadTypeScript(
    "src/app/(app)/billing/actions.ts",
    {
      "@/lib/auth": authMock,
      "@/lib/supabase/server": supabaseMock,
      "@/lib/public-invoice-access": {
        issuePublicInvoiceAccessTokenForCurrentUser:
          helperModule.issuePublicInvoiceAccessTokenForCurrentUser,
      },
      "next/cache": { revalidatePath() {} },
    }
  );

  await t.test("owner can issue, regenerate, and revoke", async () => {
    currentRole = "owner";
    const before = Date.now();
    const first = await helperModule.issuePublicInvoiceAccessTokenForCurrentUser(
      invoiceId
    );
    assert.equal(first.success, true);
    const firstToken = first.urlPath.slice("/i/".length);
    assert.match(firstToken, /^[A-Za-z0-9_-]{43}$/);
    const firstHash = crypto
      .createHash("sha256")
      .update(firstToken)
      .digest("hex");
    assert.equal(rpcCalls.at(-1).args.p_token_hash, firstHash);
    assert.notEqual(rpcCalls.at(-1).args.p_token_hash, firstToken);
    assert.ok(Date.parse(first.expiresAt) > before);
    assert.ok(
      Date.parse(first.expiresAt) - before <=
        180 * 24 * 60 * 60 * 1000
    );
    assert.equal("tokenHash" in first, false);

    const second = await helperModule.issuePublicInvoiceAccessTokenForCurrentUser(
      invoiceId
    );
    const secondToken = second.urlPath.slice("/i/".length);
    const secondHash = crypto
      .createHash("sha256")
      .update(secondToken)
      .digest("hex");
    assert.equal(second.success, true);
    assert.notEqual(firstHash, secondHash);
    assert.equal(activeHash, secondHash);
    assert.notEqual(activeHash, firstHash);

    const revoked = await actionModule.revokePublicInvoiceAccessToken(invoiceId);
    assert.deepEqual(revoked, { success: true, revoked: true });
    assert.equal(activeHash, null);
  });

  await t.test("admin can issue and revoke", async () => {
    currentRole = "admin";
    const issued =
      await helperModule.issuePublicInvoiceAccessTokenForCurrentUser(invoiceId);
    assert.equal(issued.success, true);
    assert.notEqual(activeHash, null);

    const revoked = await actionModule.revokePublicInvoiceAccessToken(invoiceId);
    assert.deepEqual(revoked, { success: true, revoked: true });
    assert.equal(activeHash, null);
  });

  await t.test("manager and cashier cannot issue or revoke", async () => {
    for (const role of ["manager", "cashier"]) {
      currentRole = role;
      const callsBefore = rpcCalls.length;
      const issued =
        await helperModule.issuePublicInvoiceAccessTokenForCurrentUser(invoiceId);
      const revoked =
        await actionModule.revokePublicInvoiceAccessToken(invoiceId);
      assert.equal(issued.success, false);
      assert.equal(revoked.success, false);
      assert.equal(rpcCalls.length, callsBefore);
    }
  });

  await t.test("issuance errors do not log or return the token/hash", async () => {
    currentRole = "owner";
    const logLines = [];
    const originalError = console.error;
    console.error = (...args) => logLines.push(JSON.stringify(args));
    try {
      failNextIssue = true;
      const failed =
        await helperModule.issuePublicInvoiceAccessTokenForCurrentUser(invoiceId);
      assert.equal(failed.success, false);
    } finally {
      console.error = originalError;
    }
    assert.equal(JSON.stringify(logLines).includes(lastAttemptedHash), false);
    assert.equal(JSON.stringify(logLines).includes("/i/"), false);
  });

  await t.test("public route hashes token and renders only approved projection", async () => {
    const token = "T".repeat(43);
    const expectedHash = crypto.createHash("sha256").update(token).digest("hex");
    const publicPage = makePublicPage({
      data: publicInvoiceProjection,
      error: null,
    });
    const tree = await publicPage.pageModule.default({
      params: Promise.resolve({ token }),
    });
    const output = JSON.stringify(expandTree(tree));

    assert.deepEqual(publicPage.rpcCalls, [
      {
        name: "get_public_invoice_by_token_hash",
        args: { p_token_hash: expectedHash },
      },
    ]);
    assert.equal(publicPage.getDirectTableReads(), 0);
    for (const approved of [
      "INV-000123",
      "Sample Store",
      "Invoice Recipient",
      "Cotton T-shirt",
      "27ABCDE1234F1Z5",
    ]) {
      assert.ok(output.includes(approved), `missing approved field: ${approved}`);
    }
    for (const forbidden of [
      "DO_NOT_EXPOSE",
      "DO_NOT_EXPOSE_CUSTOMER_PHONE",
      "DO_NOT_EXPOSE_INVOICE_ID",
      "DO_NOT_EXPOSE_NOTES",
      "DO_NOT_EXPOSE_PAYMENT_REFERENCE",
      "DO_NOT_EXPOSE_SKU",
      "tax_rate",
      token,
      expectedHash,
    ]) {
      assert.equal(output.includes(forbidden), false);
    }
    assert.equal(publicPage.pageModule.metadata.referrer, "no-referrer");
    assert.equal(publicPage.pageModule.dynamic, "force-dynamic");
    assert.equal(publicPage.pageModule.revalidate, 0);
  });

  await t.test("invalid, expired, revoked, and cancelled links are unavailable", async () => {
    const invalidPage = makePublicPage({ data: null, error: null });
    const invalidTree = await invalidPage.pageModule.default({
      params: Promise.resolve({ token: "invalid" }),
    });
    assert.match(treeText(invalidTree), /link unavailable/i);
    assert.equal(invalidPage.rpcCalls.length, 0);

    for (const state of ["expired", "revoked", "cancelled"]) {
      const page = makePublicPage({ data: null, error: null });
      const tree = await page.pageModule.default({
        params: Promise.resolve({ token: "T".repeat(43) }),
      });
      assert.match(treeText(tree), /link unavailable/i, state);
      assert.equal(page.rpcCalls.length, 1, state);
      assert.equal(
        page.rpcCalls[0].name,
        "get_public_invoice_by_token_hash",
        state
      );
    }
  });

  await t.test("checked-in grants preserve anonymous table denial", () => {
    const hardening = fs.readFileSync(
      path.join(
        projectRoot,
        "supabase/migrations/20261107_security_onboarding_hardening.sql"
      ),
      "utf8"
    );
    const tokenMigration = fs.readFileSync(
      path.join(
        projectRoot,
        "supabase/migrations/20261128183210_public_invoice_access_tokens.sql"
      ),
      "utf8"
    );
    assert.match(
      hardening,
      /public\.invoices,[\s\S]{0,500}public\.invoice_items,[\s\S]{0,500}FROM PUBLIC, anon, authenticated;/i
    );
    assert.match(
      hardening,
      /CREATE POLICY qelanto_invoices_select ON public\.invoices[\s\S]{0,80}FOR SELECT TO authenticated/i
    );
    assert.match(
      hardening,
      /CREATE POLICY qelanto_items_select ON public\.invoice_items[\s\S]{0,80}FOR SELECT TO authenticated/i
    );
    assert.match(
      tokenMigration,
      /ALTER TABLE public\.invoice_public_access_tokens ENABLE ROW LEVEL SECURITY/i
    );
    assert.match(
      tokenMigration,
      /REVOKE ALL PRIVILEGES ON TABLE public\.invoice_public_access_tokens[\s\S]{0,120}FROM PUBLIC, anon, authenticated, service_role/i
    );
    assert.match(
      tokenMigration,
      /AND invoice\.status <> 'cancelled'[\s\S]{0,80}AND invoice\.payment_status <> 'cancelled'/i
    );
    assert.match(
      tokenMigration,
      /UPDATE public\.invoice_public_access_tokens[\s\S]{0,120}SET revoked_at/i
    );
    assert.match(
      tokenMigration,
      /CREATE UNIQUE INDEX invoice_public_access_one_unrevoked_token_per_invoice_idx[\s\S]{0,120}WHERE revoked_at IS NULL/i
    );
  });

  await t.test("authenticated invoice print page still renders for a signed-in user", async () => {
    let redirected = false;
    const invoice = {
      id: invoiceId,
      business_id: "1be77cf4-2a55-49eb-9a7b-8b6476f920aa",
      branch_id: null,
      invoice_number: "INV-PRINT-1",
      created_at: "2026-11-28T10:00:00.000Z",
      customer_name_snapshot: "Print Customer",
      customer_phone_snapshot: "9000000000",
      payment_status: "paid",
      subtotal: 100,
      discount_amount: 0,
      tax_amount: 18,
      tax_rate: 18,
      grand_total: 118,
    };
    const records = {
      invoices: { data: invoice, error: null },
      invoice_items: {
        data: [
          {
            id: "item-id",
            product_name_snapshot: "Print Item",
            sku_snapshot: "SKU-PRINT",
            quantity: 1,
            unit_price: 100,
            total_price: 100,
          },
        ],
        error: null,
      },
      payments: { data: [], error: null },
      businesses: {
        data: {
          name: "Print Business",
          category: "Retail",
          address: "Print Road",
          phone: "9000000000",
          gstin: null,
        },
        error: null,
      },
      branches: { data: null, error: null },
    };
    const { client } = makeReadClient(records);
    const printPage = loadTypeScript(
      "src/app/invoices/[id]/print/page.tsx",
      {
        "react/jsx-runtime": jsxRuntime(),
        "next/navigation": {
          redirect() {
            redirected = true;
            throw new Error("Unexpected redirect");
          },
          notFound() {
            throw new Error("Unexpected notFound");
          },
        },
        "@/lib/auth": {
          getCurrentUser: async () => ({ id: "authenticated-user" }),
          getCurrentBusinessContext: async () => null,
        },
        "@/lib/supabase/server": { createClient: async () => client },
        "@/lib/utils": {
          formatCurrency: (value) => `₹${Number(value).toFixed(2)}`,
          formatDate: (value) => `DATE:${value}`,
        },
        "./print-button": { __esModule: true, default: "PrintButton" },
        "./public-invoice-link-manager": {
          __esModule: true,
          default: "PublicInvoiceLinkManager",
        },
      }
    );
    const tree = await printPage.default({
      params: Promise.resolve({ id: invoiceId }),
    });
    const output = treeText(expandTree(tree));
    assert.equal(redirected, false);
    assert.ok(output.includes("INV-PRINT-1"));
    assert.ok(output.includes("Print Customer"));
    assert.ok(output.includes("Print Item"));
  });

  await t.test("manual WhatsApp flow sends only a successfully issued public URL", async () => {
    async function runManualShare(issueResult) {
      const popup = {
        opener: {},
        location: { href: "about:blank" },
        closed: false,
        close() {
          this.closed = true;
        },
      };
      const previousWindow = global.window;
      global.window = {
        location: { origin: "https://qelanto.example" },
        open: () => popup,
      };
      try {
        const modal = loadTypeScript(
          "src/app/(app)/billing/invoice-success-modal.tsx",
          {
            react: { useState: (initial) => [initial, () => {}] },
            "react/jsx-runtime": jsxRuntime(),
            "@/lib/utils": { formatCurrency: (value) => `₹${value}` },
            "./actions": {
              issuePublicInvoiceAccessToken: async () => issueResult,
            },
            "lucide-react": {
              CheckCircle2: "CheckCircle2",
              Printer: "Printer",
              MessageSquare: "MessageSquare",
              ArrowRight: "ArrowRight",
              FileText: "FileText",
              ArrowLeft: "ArrowLeft",
              X: "X",
            },
            "next/link": { __esModule: true, default: "Link" },
          }
        );
        const tree = modal.default({
          isOpen: true,
          onClose() {},
          invoiceId,
          invoiceNumber: "INV-000123",
          grandTotal: 1180,
          customerPhone: "9000000000",
          customerName: "Invoice Recipient",
        });
        const button = findElement(
          tree,
          (element) =>
            element.type === "button" &&
            treeText(element.props.children).includes("Send Bill to WhatsApp")
        );
        await button.props.onClick();
      } finally {
        global.window = previousWindow;
      }
      return popup;
    }

    const token = "M".repeat(43);
    const popup = await runManualShare({
      success: true,
      urlPath: `/i/${token}`,
      expiresAt: "2027-05-27T09:59:00.000Z",
    });
    const waUrl = new URL(popup.location.href);
    assert.equal(waUrl.hostname, "wa.me");
    assert.ok(waUrl.searchParams.get("text").includes(`/i/${token}`));
    assert.equal(waUrl.searchParams.get("text").includes("/invoices/"), false);

    const deniedPopup = await runManualShare({
      success: false,
      error: "Only business owners and admins can manage public invoice links.",
    });
    assert.equal(deniedPopup.closed, true);
    assert.equal(deniedPopup.location.href, "about:blank");
  });

  await t.test("Cloud API sends no message when link issuance fails", async () => {
    const originalAppUrl = process.env.NEXT_PUBLIC_APP_URL;
    process.env.NEXT_PUBLIC_APP_URL = "https://qelanto.example";
    try {
      const harness = makeWhatsAppHarness({ issueSuccess: false });
      const result = await harness.routeModule.POST(harness.request);
      assert.equal(result.status, 409);
      assert.equal(harness.sends.template.length, 0);
      assert.equal(harness.sends.publicLink.length, 0);
    } finally {
      if (originalAppUrl === undefined) {
        delete process.env.NEXT_PUBLIC_APP_URL;
      } else {
        process.env.NEXT_PUBLIC_APP_URL = originalAppUrl;
      }
    }
  });

  await t.test("Cloud API sends the public URL and does not change invoice records", async () => {
    const originalAppUrl = process.env.NEXT_PUBLIC_APP_URL;
    process.env.NEXT_PUBLIC_APP_URL = "https://qelanto.example";
    try {
      const harness = makeWhatsAppHarness();
      const result = await harness.routeModule.POST(harness.request);
      assert.equal(result.status, 200);
      assert.equal(result.body.publicLinkSent, true);
      assert.equal(harness.sends.template.length, 1);
      assert.equal(harness.sends.publicLink.length, 1);
      assert.equal(
        harness.sends.publicLink[0].invoiceUrl,
        `https://qelanto.example/i/${harness.testToken}`
      );
      assert.equal(JSON.stringify(result.body).includes(harness.testToken), false);
      assert.equal(
        harness.writes.some((write) =>
          ["invoices", "invoice_items", "payments", "products", "inventory_movements"].includes(
            write.table
          )
        ),
        false
      );
      assert.ok(
        harness.writes.every(
          (write) => write.table === "whatsapp_message_logs"
        )
      );
    } finally {
      if (originalAppUrl === undefined) {
        delete process.env.NEXT_PUBLIC_APP_URL;
      } else {
        process.env.NEXT_PUBLIC_APP_URL = originalAppUrl;
      }
    }
  });

  await t.test("InvoiceSuccessModal exposes Cloud API dispatch only when configured", async () => {
    const fetchCalls = [];
    const previousFetch = global.fetch;
    global.fetch = async (url, init) => {
      fetchCalls.push({ url, init });
      return {
        ok: true,
        json: async () => ({ success: true, publicLinkSent: true }),
      };
    };
    try {
      const modal = loadTypeScript(
        "src/app/(app)/billing/invoice-success-modal.tsx",
        {
          react: { useState: (initial) => [initial, () => {}] },
          "react/jsx-runtime": jsxRuntime(),
          "@/lib/utils": { formatCurrency: (value) => `₹${value}` },
          "./actions": {
            issuePublicInvoiceAccessToken: async () => ({
              success: true,
              urlPath: "/i/" + "C".repeat(43),
              expiresAt: "2027-05-27T09:59:00.000Z",
            }),
          },
          "lucide-react": {
            CheckCircle2: "CheckCircle2",
            Printer: "Printer",
            MessageSquare: "MessageSquare",
            ArrowRight: "ArrowRight",
            FileText: "FileText",
            ArrowLeft: "ArrowLeft",
            X: "X",
          },
          "next/link": { __esModule: true, default: "Link" },
        }
      );

      const unconfiguredTree = modal.default({
        isOpen: true,
        onClose() {},
        invoiceId,
        invoiceNumber: "INV-000123",
        grandTotal: 1180,
        customerPhone: "9000000000",
        customerName: "Invoice Recipient",
        whatsappConfigured: false,
      });
      const missingButton = findElement(
        unconfiguredTree,
        (el) =>
          el.type === "button" &&
          treeText(el.props.children).includes("Auto-Send PDF")
      );
      assert.equal(missingButton, null);

      const configuredTree = modal.default({
        isOpen: true,
        onClose() {},
        invoiceId,
        invoiceNumber: "INV-000123",
        grandTotal: 1180,
        customerPhone: "9000000000",
        customerName: "Invoice Recipient",
        whatsappConfigured: true,
        hasCustomerRecord: false,
      });
      const cloudButton = findElement(
        configuredTree,
        (el) =>
          el.type === "button" &&
          treeText(el.props.children).includes("Auto-Send PDF")
      );
      assert.ok(cloudButton);
      await cloudButton.props.onClick();
      assert.equal(fetchCalls.length, 1);
      assert.equal(fetchCalls[0].url, "/api/whatsapp/send");
      assert.equal(fetchCalls[0].init.method, "POST");
      assert.equal(fetchCalls[0].init.body, JSON.stringify({ invoiceId }));
    } finally {
      global.fetch = previousFetch;
    }
  });

  await t.test("manager is denied by Cloud API before invoice access or sending", async () => {
    const harness = makeWhatsAppHarness({ role: "manager" });
    const result = await harness.routeModule.POST(harness.request);
    assert.equal(result.status, 403);
    assert.equal(harness.sends.template.length, 0);
    assert.equal(harness.sends.publicLink.length, 0);
    assert.equal(harness.writes.length, 0);
  });
});
