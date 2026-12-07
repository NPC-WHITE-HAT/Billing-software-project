# Functionality Preservation Record

- **Supabase & Auth**: Preserved `@supabase/ssr` server/client auth, `/auth/callback`, `/login`, `/register`, `/forgot-password`, `/reset-password`, and `requireBusinessContext` / `getCurrentBusinessContext`. No service-role keys exposed.
- **Tenant Isolation & RLS**: All queries remain scoped to `context.business.id`. No database schemas, migrations, or RLS policies were modified.
- **POS & Invoice Logic**: Preserved `processInvoiceCreation`, `issuePublicInvoiceAccessToken`, subtotal/discount/tax/grandTotal calculations, `allowNegativeStock` guardrails, 10-digit phone validation, and WhatsApp dispatch.
- **Inventory & Purchases**: Preserved `adjustStock`, `updateNegativeStockSetting`, `createPurchase`, `cancelPurchase`, `updatePurchasePayment`, and `inventory_movements` audit trail.
- **13-Category Registry**: All industry-aware labels, placeholders, and landing page industry cards read directly from `src/lib/categories/registry.ts`.
- **Routes Preserved**: `/`, `/login`, `/register`, `/forgot-password`, `/reset-password`, `/onboarding`, `/dashboard`, `/billing`, `/products`, `/inventory`, `/purchases`, `/suppliers`, `/expenses`, `/customers`, `/reports`, `/settings`, `/invoices/[id]/print`, `/i/[token]`.
