-- ============================================================================
-- QELANTO MULTI-INDUSTRY SAAS — PHASE 2A LIVE DATABASE PREFLIGHT (READ-ONLY)
-- Target Migration: supabase/migrations/20261203121500_business_category_registry_onboarding.sql
--
-- Instructions:
--   1. Open Supabase Dashboard -> SQL Editor (staging first, then production).
--   2. Run this entire script. Every statement is strictly SELECT-only.
--   3. Review every result set against supabase/20261203121500_deployment_checklist.md
--      BEFORE applying the Phase 2A migration.
-- ============================================================================

-- 1. PostgreSQL version and auth.users prerequisite
SELECT
    pg_catalog.current_setting('server_version') AS server_version,
    pg_catalog.current_setting('server_version_num')::INTEGER AS server_version_num,
    pg_catalog.current_setting('server_version_num')::INTEGER >= 150000 AS pg15_or_newer_ok,
    to_regclass('auth.users') IS NOT NULL AS auth_users_exists,
    EXISTS (
        SELECT 1
        FROM information_schema.columns AS c
        WHERE c.table_schema = 'auth'
          AND c.table_name = 'users'
          AND c.column_name = 'id'
          AND c.data_type = 'uuid'
    ) AS auth_users_id_uuid_ok;

-- 2. Prerequisite tables check (all must show exists_in_public = true)
SELECT
    req.table_name,
    to_regclass('public.' || req.table_name) IS NOT NULL AS exists_in_public
FROM (
    VALUES
        ('businesses'),
        ('business_members'),
        ('branches'),
        ('business_settings'),
        ('categories')
) AS req(table_name)
ORDER BY req.table_name;

-- 3. Prerequisite columns check (all 44 columns required by migration & onboarding RPC)
-- Inspect the summary first (missing_or_wrong_type_count must be 0), followed by any missing rows.
WITH required_columns(table_name, column_name, expected_type) AS (
    VALUES
        ('businesses', 'id', 'uuid'),
        ('businesses', 'name', 'text'),
        ('businesses', 'slug', 'text_or_varchar'),
        ('businesses', 'category', 'text'),
        ('businesses', 'phone', 'text'),
        ('businesses', 'email', 'text'),
        ('businesses', 'address', 'text'),
        ('businesses', 'city', 'text'),
        ('businesses', 'state', 'text'),
        ('businesses', 'pincode', 'text'),
        ('businesses', 'gstin', 'text'),
        ('businesses', 'currency', 'text'),
        ('businesses', 'timezone', 'text'),
        ('businesses', 'owner_id', 'uuid'),
        ('businesses', 'created_by', 'uuid'),
        ('businesses', 'created_at', 'timestamp with time zone'),
        ('businesses', 'updated_at', 'timestamp with time zone'),
        ('business_members', 'business_id', 'uuid'),
        ('business_members', 'user_id', 'uuid'),
        ('business_members', 'role', 'text'),
        ('business_members', 'created_at', 'timestamp with time zone'),
        ('branches', 'id', 'uuid'),
        ('branches', 'business_id', 'uuid'),
        ('branches', 'name', 'text'),
        ('branches', 'phone', 'text'),
        ('branches', 'address', 'text'),
        ('branches', 'is_primary', 'boolean'),
        ('branches', 'is_main', 'boolean'),
        ('branches', 'created_at', 'timestamp with time zone'),
        ('branches', 'updated_at', 'timestamp with time zone'),
        ('business_settings', 'business_id', 'uuid'),
        ('business_settings', 'invoice_prefix', 'text'),
        ('business_settings', 'invoice_sequence', 'integer'),
        ('business_settings', 'tax_rate', 'numeric'),
        ('business_settings', 'tax_label', 'text'),
        ('business_settings', 'allow_negative_stock', 'boolean'),
        ('business_settings', 'whatsapp_enabled', 'boolean'),
        ('business_settings', 'tax_settings', 'jsonb'),
        ('business_settings', 'invoice_settings', 'jsonb'),
        ('business_settings', 'created_at', 'timestamp with time zone'),
        ('business_settings', 'updated_at', 'timestamp with time zone'),
        ('categories', 'business_id', 'uuid'),
        ('categories', 'name', 'text'),
        ('categories', 'description', 'text')
),
checked_columns AS (
    SELECT
        req.table_name,
        req.column_name,
        req.expected_type,
        actual.column_name IS NOT NULL AS column_exists,
        actual.data_type AS actual_data_type,
        actual.character_maximum_length,
        actual.is_nullable,
        CASE
            WHEN actual.column_name IS NULL THEN 'MISSING_COLUMN'
            WHEN req.expected_type = 'text_or_varchar'
                 AND actual.data_type NOT IN ('text', 'character varying') THEN 'TYPE_MISMATCH'
            WHEN req.expected_type <> 'text_or_varchar'
                 AND actual.data_type <> req.expected_type THEN 'TYPE_MISMATCH'
            WHEN req.table_name = 'businesses'
                 AND req.column_name = 'slug'
                 AND actual.character_maximum_length IS NOT NULL
                 AND actual.character_maximum_length < 32 THEN 'SLUG_MAX_LENGTH_TOO_SMALL'
            ELSE 'OK'
        END AS status
    FROM required_columns AS req
    LEFT JOIN information_schema.columns AS actual
      ON actual.table_schema = 'public'
     AND actual.table_name = req.table_name
     AND actual.column_name = req.column_name
)
SELECT
    count(*) AS total_required_columns,
    count(*) FILTER (WHERE status = 'OK') AS ok_count,
    count(*) FILTER (WHERE status <> 'OK') AS problem_count,
    pg_catalog.string_agg(
        pg_catalog.format('%s.%s (%s)', table_name, column_name, status),
        ', '
    ) FILTER (WHERE status <> 'OK') AS failing_columns
FROM checked_columns;

-- 4. Required unique indexes and exact indexed column definitions
-- (Checks exact ON CONFLICT targets required by create_business_onboarding_atomic + businesses.slug uniqueness)
WITH index_columns AS (
    SELECT
        idx.indrelid,
        idx.indexrelid,
        cls.relname AS table_name,
        idxcls.relname AS index_name,
        idx.indisunique,
        idx.indisvalid,
        idx.indisready,
        idx.indpred IS NULL AS is_unfiltered,
        idx.indnkeyatts,
        (
            SELECT pg_catalog.array_agg(att.attname::TEXT ORDER BY ord.pos)
            FROM pg_catalog.unnest(idx.indkey::SMALLINT[]) WITH ORDINALITY AS ord(attnum, pos)
            JOIN pg_catalog.pg_attribute AS att
              ON att.attrelid = idx.indrelid
             AND att.attnum = ord.attnum
             AND NOT att.attisdropped
            WHERE ord.pos <= idx.indnkeyatts
        ) AS key_columns
    FROM pg_catalog.pg_index AS idx
    JOIN pg_catalog.pg_class AS cls ON cls.oid = idx.indrelid
    JOIN pg_catalog.pg_namespace AS ns ON ns.oid = cls.relnamespace
    JOIN pg_catalog.pg_class AS idxcls ON idxcls.oid = idx.indexrelid
    WHERE ns.nspname = 'public'
      AND cls.relname IN ('businesses', 'business_members', 'business_settings', 'categories')
      AND idx.indisunique
),
required_targets(requirement_label, table_name, expected_columns_canonical, unordered_match) AS (
    VALUES
        ('business_members(business_id, user_id)', 'business_members', ARRAY['business_id', 'user_id']::TEXT[], TRUE),
        ('business_settings(business_id)', 'business_settings', ARRAY['business_id']::TEXT[], FALSE),
        ('categories(business_id, name)', 'categories', ARRAY['business_id', 'name']::TEXT[], TRUE),
        ('businesses(slug)', 'businesses', ARRAY['slug']::TEXT[], FALSE)
)
SELECT
    req.requirement_label,
    COALESCE(bool_or(ic.indisunique AND ic.indisvalid AND ic.indisready AND ic.is_unfiltered), FALSE) AS valid_unique_index_present,
    pg_catalog.string_agg(
        format('%s (%s) [valid=%s, ready=%s, unfiltered=%s]',
            ic.index_name,
            array_to_string(ic.key_columns, ', '),
            ic.indisvalid,
            ic.indisready,
            ic.is_unfiltered
        ),
        '; '
    ) AS matching_indexes
FROM required_targets AS req
LEFT JOIN index_columns AS ic
  ON ic.table_name = req.table_name
 AND ic.indnkeyatts = pg_catalog.array_length(req.expected_columns_canonical, 1)
 AND (
     ic.key_columns = req.expected_columns_canonical
     OR (
         req.unordered_match
         AND (
             SELECT pg_catalog.array_agg(col ORDER BY col)
             FROM pg_catalog.unnest(ic.key_columns) AS col
         ) = (
             SELECT pg_catalog.array_agg(col ORDER BY col)
             FROM pg_catalog.unnest(req.expected_columns_canonical) AS col
         )
     )
 )
GROUP BY req.requirement_label
ORDER BY req.requirement_label;

-- 5. Current create_business_onboarding_atomic signatures and overload count
SELECT
    count(*) AS current_overload_count,
    pg_catalog.string_agg(p.oid::regprocedure::TEXT, '; ' ORDER BY p.oid) AS existing_signatures
FROM pg_catalog.pg_proc AS p
JOIN pg_catalog.pg_namespace AS n ON n.oid = p.pronamespace
WHERE n.nspname = 'public'
  AND p.proname = 'create_business_onboarding_atomic';

SELECT
    p.oid::regprocedure AS full_signature,
    pg_catalog.pg_get_function_identity_arguments(p.oid) AS identity_args,
    pg_catalog.pg_get_userbyid(p.proowner) AS owner,
    p.prosecdef AS security_definer,
    p.proconfig AS search_path_config,
    p.proacl AS execute_acl
FROM pg_catalog.pg_proc AS p
JOIN pg_catalog.pg_namespace AS n ON n.oid = p.pronamespace
WHERE n.nspname = 'public'
  AND p.proname = 'create_business_onboarding_atomic'
ORDER BY p.oid;

-- 6. Existing businesses.category values and exact mapped category_slug preview
-- Mirrors public.qelanto_map_business_category_slug() + backfill COALESCE() identically:
--   - NULL / empty / space-trimmed empty -> 'clothing_apparel'
--   - Known legacy labels & all 13 canonical names/slugs -> canonical slug
--   - Any other unknown non-empty value -> 'other_retail'
WITH mapped_businesses AS (
    SELECT
        b.id,
        b.category AS raw_category,
        CASE
            WHEN b.category IS NULL THEN '<NULL>'
            WHEN b.category = '' THEN '<EMPTY_STRING>'
            WHEN pg_catalog.btrim(b.category) = '' THEN '<WHITESPACE_ONLY>'
            ELSE b.category
        END AS raw_category_display,
        CASE pg_catalog.lower(COALESCE(pg_catalog.btrim(b.category), ''))
            WHEN 'retail / clothing' THEN 'clothing_apparel'
            WHEN 'clothing & apparel' THEN 'clothing_apparel'
            WHEN 'clothing_apparel' THEN 'clothing_apparel'
            WHEN 'footwear & shoes' THEN 'footwear_shoes'
            WHEN 'footwear_shoes' THEN 'footwear_shoes'
            WHEN 'grocery & general store' THEN 'grocery_general'
            WHEN 'general retail' THEN 'grocery_general'
            WHEN 'grocery_general' THEN 'grocery_general'
            WHEN 'electronics, mobiles & watches' THEN 'electronics_mobiles_watches'
            WHEN 'electronics & accessories' THEN 'electronics_mobiles_watches'
            WHEN 'electronics & mobile' THEN 'electronics_mobiles_watches'
            WHEN 'electronics_mobiles_watches' THEN 'electronics_mobiles_watches'
            WHEN 'jewelry & precious metals' THEN 'jewelry_precious_metals'
            WHEN 'jewelry & watches' THEN 'jewelry_precious_metals'
            WHEN 'jewelry_precious_metals' THEN 'jewelry_precious_metals'
            WHEN 'cosmetics & beauty' THEN 'cosmetics_beauty'
            WHEN 'cosmetics_beauty' THEN 'cosmetics_beauty'
            WHEN 'restaurant & cafe' THEN 'restaurant_cafe'
            WHEN 'restaurant_cafe' THEN 'restaurant_cafe'
            WHEN 'furniture' THEN 'furniture'
            WHEN 'hardware & electrical' THEN 'hardware_electrical'
            WHEN 'hardware_electrical' THEN 'hardware_electrical'
            WHEN 'bakery' THEN 'bakery'
            WHEN 'pharmacy' THEN 'pharmacy'
            WHEN 'wholesale & distribution' THEN 'wholesale_distribution'
            WHEN 'wholesale_distribution' THEN 'wholesale_distribution'
            WHEN 'other retail' THEN 'other_retail'
            WHEN 'other_retail' THEN 'other_retail'
            ELSE NULL
        END AS qelanto_map_result
    FROM public.businesses AS b
)
SELECT
    raw_category_display,
    CASE
        WHEN raw_category IS NULL OR pg_catalog.btrim(raw_category) = '' THEN 'BLANK_TO_CLOTHING_DEFAULT'
        WHEN qelanto_map_result IS NOT NULL THEN 'EXACT_MATCH'
        ELSE 'UNKNOWN_FALLBACK_OTHER_RETAIL'
    END AS mapping_classification,
    qelanto_map_result,
    COALESCE(
        qelanto_map_result,
        CASE
            WHEN pg_catalog.btrim(COALESCE(raw_category, '')) = '' THEN 'clothing_apparel'
            ELSE 'other_retail'
        END
    ) AS final_backfill_category_slug,
    count(*) AS business_count
FROM mapped_businesses
GROUP BY 1, 2, 3, 4
ORDER BY business_count DESC, raw_category_display;

-- 7. Existing businesses row health and Phase 2A prior-deployment status
SELECT
    count(*) AS total_businesses,
    count(*) FILTER (WHERE owner_id IS NULL) AS null_owner_count,
    count(*) FILTER (WHERE created_by IS NULL) AS null_created_by_count,
    count(*) FILTER (WHERE slug IS NULL OR pg_catalog.btrim(slug) = '') AS blank_slug_count,
    to_regclass('public.business_categories') IS NOT NULL AS business_categories_table_already_exists,
    EXISTS (
        SELECT 1
        FROM information_schema.columns AS c
        WHERE c.table_schema = 'public'
          AND c.table_name = 'businesses'
          AND c.column_name = 'category_slug'
    ) AS category_slug_column_already_exists
FROM public.businesses;

-- 8. Existing constraints, triggers, and RLS policies on public.businesses
SELECT
    conname AS constraint_name,
    contype AS constraint_type,
    convalidated AS is_validated,
    pg_catalog.pg_get_constraintdef(oid) AS definition
FROM pg_catalog.pg_constraint
WHERE conrelid = 'public.businesses'::regclass
ORDER BY contype, conname;

SELECT
    tgname AS trigger_name,
    tgenabled AS trigger_enabled_state,
    tgfoid::regprocedure AS trigger_function,
    pg_catalog.pg_get_triggerdef(oid) AS definition
FROM pg_catalog.pg_trigger
WHERE tgrelid = 'public.businesses'::regclass
  AND NOT tgisinternal
ORDER BY tgname;

SELECT
    policyname,
    cmd,
    roles,
    qual,
    with_check
FROM pg_catalog.pg_policies
WHERE schemaname = 'public'
  AND tablename = 'businesses'
ORDER BY policyname;
