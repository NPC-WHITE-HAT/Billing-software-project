# Phase 2A Deployment Checklist — Business Category Registry & Dynamic Onboarding

**Migration File:** `supabase/migrations/20261203121500_business_category_registry_onboarding.sql`  
**Preflight Script:** `supabase/20261203121500_live_preflight.sql`  
**Post-Migration Verification Script:** `supabase/20261107_security_onboarding_verify.sql`

> Never deploy the updated Next.js application before running the database preflight, applying the migration, and completing post-migration SQL verification. Always test on staging / a non-production snapshot before running on production.

---

## 1. Before Migration — Mandatory Preflight Checks

Take a Supabase database backup/point-in-time checkpoint, then open Supabase Dashboard -> **SQL Editor** and run **`supabase/20261203121500_live_preflight.sql`** (100% read-only `SELECT` queries).

Verify every output tab:

1. **Query 1 (Postgres & `auth.users`):**
   - `pg15_or_newer_ok = true`
   - `auth_users_exists = true`
   - `auth_users_id_uuid_ok = true`
2. **Query 2 (Prerequisite Tables):**
   - All 5 tables (`businesses`, `business_members`, `branches`, `business_settings`, `categories`) show `exists_in_public = true`.
3. **Query 3 (Prerequisite Columns):**
   - `total_required_columns = 44`, `ok_count = 44`, `problem_count = 0`, `failing_columns = NULL`.
4. **Query 4 (Unique Indexes for `ON CONFLICT` & `slug`):**
   - All 4 targets (`business_members(business_id, user_id)`, `business_settings(business_id)`, `categories(business_id, name)`, `businesses(slug)`) show `valid_unique_index_present = true`.
5. **Query 5 (`create_business_onboarding_atomic` Signatures):**
   - Expect `current_overload_count = 1` with signature `(text, text, text, text, text, text, text, text, text, text, numeric)` (or `0` only on a fresh pre-hardening test; inspect unexpected overloads!).
   - Confirm owner is `postgres` and `security_definer = true`.
6. **Query 6 (`businesses.category` Mapping Preview):**
   - Verify all existing `'Retail / Clothing'` rows map to `final_backfill_category_slug = 'clothing_apparel'`.
   - Inspect any rows marked `UNKNOWN_FALLBACK_OTHER_RETAIL` to confirm `'other_retail'` is acceptable for those businesses.
7. **Query 7 (`businesses` Row Health):**
   - Confirm `null_owner_count = 0`, `null_created_by_count = 0`, `blank_slug_count = 0`.
8. **Query 8 (Constraints, Triggers & RLS on `businesses`):**
   - Confirm no unexpected custom `CHECK` constraint (for instance an old enum/check limiting `businesses.category` values) or out-of-band `BEFORE UPDATE` trigger would reject updating `category_slug` or inserting the 13 display category names.

---

## 2. STOP Conditions (Do Not Deploy Migration If Any Occur)

STOP immediately and resolve prerequisites before proceeding if any of the following appear:

- `pg15_or_newer_ok = false`, `auth_users_exists = false`, or `auth_users_id_uuid_ok = false`.
- Any table in Query 2 has `exists_in_public = false`.
- Query 3 reports `problem_count > 0` (prerequisite migrations `20261107_hosted_schema_compat.sql`, `20261107_missing_retail_tables.sql`, or `20261107_security_onboarding_hardening.sql` are missing or incomplete).
- Query 4 reports `valid_unique_index_present = false` on any `ON CONFLICT` index target.
- Query 5 reports `current_overload_count > 1`, or shows an unexpected parameter list that would remain after dropping the 11-argument overload (causing PostgREST `PGRST203` overload ambiguity).
- Query 6 shows existing shops whose `raw_category_display` falls into `UNKNOWN_FALLBACK_OTHER_RETAIL` when you intended them to map to a specific category (e.g., an unhandled spelling variant).
- Query 7 shows `null_owner_count > 0` or `null_created_by_count > 0` or `blank_slug_count > 0`.
- Query 8 reveals a custom `CHECK` constraint or trigger on `public.businesses` blocking `category_slug` updates or blocking the 13 `display_name` strings.

---

## 3. Exact Execution Order

1. **Confirm Preflight Passed:** Review all 8 query outputs from `supabase/20261203121500_live_preflight.sql`.
2. **Apply Prerequisite Migrations (Only If Missing):** If Query 2–4 flagged missing base columns/indexes, apply and verify `20261107_hosted_schema_compat.sql`, `20261107_missing_retail_tables.sql`, and `20261107_security_onboarding_hardening.sql` first.
3. **Run Phase 2A Migration:** Copy and execute **`supabase/migrations/20261203121500_business_category_registry_onboarding.sql`** in the Supabase SQL Editor.
   - Runs atomically inside `BEGIN; ... COMMIT;`.
   - Any failed guard rolls back cleanly with zero partial DDL/data changes.
4. **Run Post-Migration Verification Script** (Section 4 below).
5. **Verify Live Onboarding Smoke Test (Optional Staging Check) -> Deploy Next.js Application** (Section 5 below).

---

## 4. Running the Updated Verification Script

Immediately after `20261203121500_business_category_registry_onboarding.sql` commits, run **`supabase/20261107_security_onboarding_verify.sql`** in the Supabase SQL Editor and confirm:

- Section 1 & 3: `business_categories` exists with `rls_enabled = true`, `anon` has zero privileges (`false`), and `authenticated` has `SELECT = true` (`INSERT/UPDATE/DELETE = false`).
- Section 4:
  - `onboarding_overload_count = 1`
  - `identity_args = 'p_name text, p_category text, p_phone text, p_email text, p_address text, p_city text, p_state text, p_pincode text, p_gstin text, p_invoice_prefix text, p_tax_rate numeric, p_category_slug text, p_currency text, p_timezone text'`
  - `anon_can_onboard = false`, `authenticated_can_onboard = true`
  - `qelanto_map_business_category_slug` and `qelanto_sync_business_category_fields` are owned by `postgres` with `search_path = pg_catalog, public`.
- Section 5: `qelanto_businesses_category_slug_fk` exists with `validated = true`.
- Section 7:
  - `seeded_category_count = 13`, `active_category_count = 13`
  - `null_category_slugs = 0`, `invalid_category_slugs = 0`
  - Existing clothing tenants preserve `category = 'Retail / Clothing'`, `category_slug = 'clothing_apparel'`, and all existing starter/custom categories, products, invoices, and settings remain intact.

---

## 5. When the Next.js Application Can Safely Be Deployed

Deploy the updated Next.js application (`Phase 2A` commit) to Vercel **ONLY AFTER**:

1. `supabase/migrations/20261203121500_business_category_registry_onboarding.sql` succeeds cleanly; AND
2. `supabase/20261107_security_onboarding_verify.sql` confirms all checks above (and `NOTIFY pgrst, 'reload schema'` has updated PostgREST's function cache).

**Rolling-window note:** While the migration is live and the previous Next.js build is still running on Vercel (before deployment finishes), existing 11-argument onboarding calls continue to work because parameters 12–14 (`p_category_slug`, `p_currency`, `p_timezone`) have defaults and legacy category strings map cleanly. Conversely, deploying the Phase 2A frontend *before* the migration causes `PGRST202` errors for new onboarding users.

---

## 6. Rollback and Recovery Considerations

- **If Migration Fails During Execution:** Because the entire migration runs inside `BEGIN; ... COMMIT;`, PostgreSQL automatically rolls back all changes if any guard, backfill check, constraint, or assertion throws an error.
- **If Issue Is Discovered After Commit (Prefer Non-Destructive Forward Fix):**
  - **Do not blindly `DROP TABLE business_categories` or `DROP COLUMN businesses.category_slug`** once new tenants have onboarded or if production traffic is active.
  - Because `businesses.category` was preserved untouched for existing shops (`'Retail / Clothing'`) and populated cleanly for new shops, the previous application build remains compatible on reads if Vercel needs an instant frontend rollback (`Rollback Deployment` in Vercel) — though any temporary function call mismatch would only matter for brand-new signups if reversing DB changes.
  - Only if zero new dependencies rely on the 14-arg RPC and a full DB revert in staging is required: drop trigger `qelanto_sync_business_category`, drop FK `qelanto_businesses_category_slug_fk`, drop helper/RPC, and restore the exact 11-arg `create_business_onboarding_atomic` definition from `20261107_security_onboarding_hardening.sql` (without deleting any customer/product/invoice rows).
