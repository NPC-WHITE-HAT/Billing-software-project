-- QELANTO MULTI-INDUSTRY SAAS - PHASE 2A MIGRATION
-- Safe, additive, non-destructive migration adding:
--   1. public.business_categories (canonical 13-category registry)
--   2. public.businesses.category_slug (backfilled cleanly while preserving legacy category values)
--   3. Updated public.create_business_onboarding_atomic RPC supporting canonical category_slug,
--      category-specific starter categories, duplicate prevention, currency/timezone defaults,
--      and full backward compatibility with existing 'Retail / Clothing' tenants.

BEGIN;

-- 0. Fail-closed prerequisite guard (verify prior hosted compatibility and hardening migrations)
DO $$
DECLARE
    missing_tables TEXT;
    missing_columns TEXT;
    missing_indexes TEXT;
BEGIN
    IF pg_catalog.current_setting('server_version_num')::INTEGER < 150000 THEN
        RAISE EXCEPTION 'Migration 20261203121500 requires PostgreSQL 15 or later.';
    END IF;

    IF to_regclass('auth.users') IS NULL THEN
        RAISE EXCEPTION 'Migration 20261203121500 stopped: auth.users does not exist.';
    END IF;

    SELECT pg_catalog.string_agg(req.table_name, ', ')
      INTO missing_tables
      FROM (
          VALUES
              ('public.businesses'),
              ('public.business_members'),
              ('public.branches'),
              ('public.business_settings'),
              ('public.categories')
      ) AS req(table_name)
     WHERE to_regclass(req.table_name) IS NULL;

    IF missing_tables IS NOT NULL THEN
        RAISE EXCEPTION 'Migration 20261203121500 stopped: missing prerequisite tables (%). Apply 20261107_hosted_schema_compat.sql, 20261107_missing_retail_tables.sql, and 20261107_security_onboarding_hardening.sql first.', missing_tables;
    END IF;

    SELECT pg_catalog.string_agg(pg_catalog.format('%I.%I', req.table_name, req.column_name), ', ')
      INTO missing_columns
      FROM (
          VALUES
              ('businesses', 'id'),
              ('businesses', 'name'),
              ('businesses', 'slug'),
              ('businesses', 'category'),
              ('businesses', 'phone'),
              ('businesses', 'email'),
              ('businesses', 'address'),
              ('businesses', 'city'),
              ('businesses', 'state'),
              ('businesses', 'pincode'),
              ('businesses', 'gstin'),
              ('businesses', 'currency'),
              ('businesses', 'timezone'),
              ('businesses', 'owner_id'),
              ('businesses', 'created_by'),
              ('businesses', 'created_at'),
              ('businesses', 'updated_at'),
              ('business_members', 'business_id'),
              ('business_members', 'user_id'),
              ('business_members', 'role'),
              ('business_members', 'created_at'),
              ('branches', 'id'),
              ('branches', 'business_id'),
              ('branches', 'name'),
              ('branches', 'phone'),
              ('branches', 'address'),
              ('branches', 'is_primary'),
              ('branches', 'is_main'),
              ('branches', 'created_at'),
              ('branches', 'updated_at'),
              ('business_settings', 'business_id'),
              ('business_settings', 'invoice_prefix'),
              ('business_settings', 'invoice_sequence'),
              ('business_settings', 'tax_rate'),
              ('business_settings', 'tax_label'),
              ('business_settings', 'allow_negative_stock'),
              ('business_settings', 'whatsapp_enabled'),
              ('business_settings', 'tax_settings'),
              ('business_settings', 'invoice_settings'),
              ('business_settings', 'created_at'),
              ('business_settings', 'updated_at'),
              ('categories', 'business_id'),
              ('categories', 'name'),
              ('categories', 'description')
      ) AS req(table_name, column_name)
      LEFT JOIN information_schema.columns AS actual
        ON actual.table_schema = 'public'
       AND actual.table_name = req.table_name
       AND actual.column_name = req.column_name
     WHERE actual.column_name IS NULL;

    IF missing_columns IS NOT NULL THEN
        RAISE EXCEPTION 'Migration 20261203121500 stopped: missing prerequisite columns (%). Apply 20261107_hosted_schema_compat.sql, 20261107_missing_retail_tables.sql, and 20261107_security_onboarding_hardening.sql first.', missing_columns;
    END IF;

    -- Verify required unique indexes exist for ON CONFLICT targets in create_business_onboarding_atomic
    SELECT pg_catalog.string_agg(req_idx.label, ', ')
      INTO missing_indexes
      FROM (
          SELECT 'business_members(business_id, user_id)' AS label,
                 EXISTS (
                     SELECT 1
                       FROM pg_catalog.pg_index AS idx
                       JOIN pg_catalog.pg_attribute AS a1 ON a1.attrelid = idx.indrelid AND a1.attname = 'business_id'
                       JOIN pg_catalog.pg_attribute AS a2 ON a2.attrelid = idx.indrelid AND a2.attname = 'user_id'
                      WHERE idx.indrelid = 'public.business_members'::regclass
                        AND idx.indisunique AND idx.indisvalid AND idx.indpred IS NULL AND idx.indnkeyatts = 2
                        AND ((idx.indkey[0] = a1.attnum AND idx.indkey[1] = a2.attnum)
                          OR (idx.indkey[0] = a2.attnum AND idx.indkey[1] = a1.attnum))
                 ) AS ok
          UNION ALL
          SELECT 'business_settings(business_id)',
                 EXISTS (
                     SELECT 1
                       FROM pg_catalog.pg_index AS idx
                       JOIN pg_catalog.pg_attribute AS a1 ON a1.attrelid = idx.indrelid AND a1.attname = 'business_id'
                      WHERE idx.indrelid = 'public.business_settings'::regclass
                        AND idx.indisunique AND idx.indisvalid AND idx.indpred IS NULL AND idx.indnkeyatts = 1
                        AND idx.indkey[0] = a1.attnum
                 )
          UNION ALL
          SELECT 'categories(business_id, name)',
                 EXISTS (
                     SELECT 1
                       FROM pg_catalog.pg_index AS idx
                       JOIN pg_catalog.pg_attribute AS a1 ON a1.attrelid = idx.indrelid AND a1.attname = 'business_id'
                       JOIN pg_catalog.pg_attribute AS a2 ON a2.attrelid = idx.indrelid AND a2.attname = 'name'
                      WHERE idx.indrelid = 'public.categories'::regclass
                        AND idx.indisunique AND idx.indisvalid AND idx.indpred IS NULL AND idx.indnkeyatts = 2
                        AND ((idx.indkey[0] = a1.attnum AND idx.indkey[1] = a2.attnum)
                          OR (idx.indkey[0] = a2.attnum AND idx.indkey[1] = a1.attnum))
                 )
      ) AS req_idx
     WHERE NOT req_idx.ok;

    IF missing_indexes IS NOT NULL THEN
        RAISE EXCEPTION 'Migration 20261203121500 stopped: missing required unique indexes (%). Apply 20261107_security_onboarding_hardening.sql first.', missing_indexes;
    END IF;
END;
$$;

-- 1. Canonical business_categories registry table
CREATE TABLE IF NOT EXISTS public.business_categories (
    slug TEXT PRIMARY KEY,
    display_name TEXT NOT NULL,
    description TEXT NOT NULL,
    default_unit TEXT NOT NULL DEFAULT 'pcs',
    starter_categories JSONB NOT NULL DEFAULT '[]'::JSONB,
    default_modules JSONB NOT NULL DEFAULT '[]'::JSONB,
    sort_order INTEGER NOT NULL DEFAULT 100,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.now()
);

ALTER TABLE public.business_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.business_categories OWNER TO postgres;

REVOKE ALL PRIVILEGES ON TABLE public.business_categories
    FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON TABLE public.business_categories TO authenticated;

DROP POLICY IF EXISTS qelanto_business_categories_select ON public.business_categories;
CREATE POLICY qelanto_business_categories_select
    ON public.business_categories
    FOR SELECT
    TO authenticated
    USING (is_active = TRUE);

INSERT INTO public.business_categories (
    slug,
    display_name,
    description,
    default_unit,
    starter_categories,
    default_modules,
    sort_order,
    is_active
)
VALUES
(
    'clothing_apparel',
    'Clothing & Apparel',
    'Apparel boutiques, menswear, womenswear, ethnic & fashion retail',
    'pcs',
    '[
        {"name": "Men''s Wear", "description": "Shirts, Trousers, Jeans, Ethnic"},
        {"name": "Women''s Wear", "description": "Sarees, Kurtis, Tops, Dresses"},
        {"name": "Kids Wear", "description": "Children apparel and sets"},
        {"name": "Accessories", "description": "Belts, Wallets, Caps, Socks"},
        {"name": "General / Miscellaneous", "description": "Uncategorized items"}
    ]'::JSONB,
    '["variants_matrix", "barcode_labels", "exchanges_returns", "gst_slabs"]'::JSONB,
    1,
    TRUE
),
(
    'footwear_shoes',
    'Footwear & Shoes',
    'Shoe showrooms, sports footwear, sandals & leather goods',
    'pair',
    '[
        {"name": "Men''s Footwear", "description": "Formal shoes, casuals & sandals"},
        {"name": "Women''s Footwear", "description": "Heels, flats, ethnic & casuals"},
        {"name": "Kids Footwear", "description": "School shoes & kids sandals"},
        {"name": "Sports & Sneakers", "description": "Running, training & lifestyle sneakers"},
        {"name": "Shoe Care & Socks", "description": "Polish, insoles, laces & socks"}
    ]'::JSONB,
    '["variants_matrix", "size_run_alerts", "exchanges_returns", "barcode_labels"]'::JSONB,
    2,
    TRUE
),
(
    'grocery_general',
    'Grocery & General Store',
    'Supermarkets, kirana stores, provisions & daily essentials',
    'kg',
    '[
        {"name": "Staples & Grains", "description": "Rice, pulses, flour, oils & spices"},
        {"name": "Dairy & Beverages", "description": "Milk, curd, tea, coffee & juices"},
        {"name": "Snacks & Packaged Food", "description": "Biscuits, noodles & ready mixes"},
        {"name": "Household & Cleaning", "description": "Detergents, soaps & home supplies"},
        {"name": "Personal Care", "description": "Toiletries, grooming & daily care"}
    ]'::JSONB,
    '["decimal_units", "batch_expiry", "fast_qsr_pos", "customer_khata"]'::JSONB,
    3,
    TRUE
),
(
    'electronics_mobiles_watches',
    'Electronics, Mobiles & Watches',
    'Smartphones, consumer electronics, appliances & wristwatches',
    'pcs',
    '[
        {"name": "Smartphones & Tablets", "description": "Phones, tablets & SIM devices"},
        {"name": "Watches & Wearables", "description": "Analog watches, smartwatches & bands"},
        {"name": "Audio & Accessories", "description": "Earbuds, chargers, cables & cases"},
        {"name": "Home Appliances", "description": "TVs, laptops & kitchen electronics"},
        {"name": "Spares & Services", "description": "Screen guards, batteries & repair jobs"}
    ]'::JSONB,
    '["serial_imei_tracking", "warranty_management", "service_repairs", "gst_b2b_invoices"]'::JSONB,
    4,
    TRUE
),
(
    'jewelry_precious_metals',
    'Jewelry & Precious Metals',
    'Gold, silver, diamond, hallmark jewelry & bullion showrooms',
    'g',
    '[
        {"name": "Gold Jewelry", "description": "Chains, rings, bangles & necklaces"},
        {"name": "Silver Articles", "description": "Silver ornaments, idols & puja ware"},
        {"name": "Diamond & Gemstone", "description": "Studded jewelry & certified stones"},
        {"name": "Coins & Bullion", "description": "Gold & silver coins and bars"},
        {"name": "Custom & Repair Work", "description": "Made-to-order & polishing services"}
    ]'::JSONB,
    '["metal_rate_engine", "decimal_weights", "hallmark_registry", "custom_orders"]'::JSONB,
    5,
    TRUE
),
(
    'cosmetics_beauty',
    'Cosmetics & Beauty',
    'Beauty boutiques, skincare, fragrances & salon supply stores',
    'pcs',
    '[
        {"name": "Skincare", "description": "Serums, cleansers, moisturizers & SPF"},
        {"name": "Makeup & Shades", "description": "Foundations, lipsticks & palettes"},
        {"name": "Hair Care", "description": "Shampoos, oils, masks & styling"},
        {"name": "Fragrances", "description": "Perfumes, mists & deodorants"},
        {"name": "Tools & Gift Sets", "description": "Brushes, sponges & curated kits"}
    ]'::JSONB,
    '["variants_matrix", "batch_expiry", "tester_consumption", "loyalty_rewards"]'::JSONB,
    6,
    TRUE
),
(
    'restaurant_cafe',
    'Restaurant & Cafe',
    'Dine-in restaurants, cafes, QSR counters & cloud kitchens',
    'plate',
    '[
        {"name": "Starters & Snacks", "description": "Appetizers, fries & quick bites"},
        {"name": "Main Course", "description": "Meals, curries, bowls & specials"},
        {"name": "Beverages & Coffee", "description": "Coffee, tea, coolers & shakes"},
        {"name": "Desserts", "description": "Pastries, ice creams & sweets"},
        {"name": "Combos & Meals", "description": "Value combos & takeaway boxes"}
    ]'::JSONB,
    '["tables_and_kot", "recipe_bom", "modifiers_addons", "fast_qsr_pos"]'::JSONB,
    7,
    TRUE
),
(
    'furniture',
    'Furniture',
    'Home & office furniture, mattresses, modular units & decor',
    'pcs',
    '[
        {"name": "Living Room", "description": "Sofas, coffee tables & TV units"},
        {"name": "Bedroom & Mattresses", "description": "Beds, wardrobes & orthopedic mattresses"},
        {"name": "Dining & Kitchen", "description": "Dining sets, chairs & crockery units"},
        {"name": "Office Furniture", "description": "Ergonomic chairs & workstations"},
        {"name": "Home Decor & Fittings", "description": "Lighting, mirrors & accessories"}
    ]'::JSONB,
    '["custom_orders", "partial_payments", "godown_warehouse", "delivery_challan"]'::JSONB,
    8,
    TRUE
),
(
    'hardware_electrical',
    'Hardware & Electrical',
    'Tools, wiring, plumbing, paints, fasteners & electricals',
    'pcs',
    '[
        {"name": "Electricals & Wiring", "description": "Wires, switches, MCBs & LED lighting"},
        {"name": "Tools & Fasteners", "description": "Hand tools, power tools, screws & bolts"},
        {"name": "Plumbing & Sanitary", "description": "Pipes, valves, taps & fittings"},
        {"name": "Paints & Adhesives", "description": "Paints, primers, sealants & tapes"},
        {"name": "Safety & Hardware", "description": "Locks, hinges, helmets & consumables"}
    ]'::JSONB,
    '["decimal_units", "quotations_estimates", "customer_khata", "gst_b2b_invoices"]'::JSONB,
    9,
    TRUE
),
(
    'bakery',
    'Bakery',
    'Bakeries, custom cake studios, patisseries & confectioneries',
    'pcs',
    '[
        {"name": "Cakes & Pastries", "description": "Fresh cream, truffle & custom cakes"},
        {"name": "Breads & Buns", "description": "Loaves, sourdough, pav & burger buns"},
        {"name": "Cookies & Biscuits", "description": "Butter cookies, rusks & tea cakes"},
        {"name": "Savories & Puffs", "description": "Veg/paneer puffs, rolls & sandwiches"},
        {"name": "Beverages & Chocolates", "description": "Hot drinks, pralines & gift hampers"}
    ]'::JSONB,
    '["custom_cake_orders", "batch_expiry", "decimal_weights", "fast_qsr_pos"]'::JSONB,
    10,
    TRUE
),
(
    'pharmacy',
    'Pharmacy',
    'Medical stores, chemists, wellness & surgical supply counters',
    'strip',
    '[
        {"name": "Tablets & Capsules", "description": "Prescription & chronic care strips"},
        {"name": "Syrups & Liquids", "description": "Suspensions, tonics & oral solutions"},
        {"name": "Injections & Drops", "description": "Ampoules, eye/ear drops & inhalers"},
        {"name": "OTC & Wellness", "description": "Vitamins, baby care & nutrition"},
        {"name": "Surgical & First Aid", "description": "Bandages, gloves, masks & devices"}
    ]'::JSONB,
    '["fefo_batch_expiry", "schedule_register", "strip_unit_split", "gst_slabs"]'::JSONB,
    11,
    TRUE
),
(
    'wholesale_distribution',
    'Wholesale & Distribution',
    'Stockists, B2B distributors, agencies & bulk trade suppliers',
    'case',
    '[
        {"name": "Bulk Cartons & Cases", "description": "Full-case & pallet inventory"},
        {"name": "Fast-Moving Trade Lines", "description": "High-velocity agency SKUs"},
        {"name": "Institutional Supplies", "description": "B2B contract & bulk packs"},
        {"name": "Packaging & Dispatch", "description": "Outer cartons, tapes & wraps"},
        {"name": "Clearance Lots", "description": "Seasonal or promotional stock"}
    ]'::JSONB,
    '["b2b_tiered_pricing", "credit_aging_khata", "challan_eway", "gst_b2b_invoices"]'::JSONB,
    12,
    TRUE
),
(
    'other_retail',
    'Other Retail',
    'Books, stationery, gifts, sports, pet care & specialty retail',
    'pcs',
    '[
        {"name": "Featured Products", "description": "Primary showroom & shelf items"},
        {"name": "Best Sellers", "description": "High-demand everyday items"},
        {"name": "Accessories & Add-ons", "description": "Complementary items & refills"},
        {"name": "Gift & Combo Packs", "description": "Bundled packs and hampers"},
        {"name": "General / Miscellaneous", "description": "Uncategorized items"}
    ]'::JSONB,
    '["flexible_attributes", "barcode_labels", "exchanges_returns", "gst_slabs"]'::JSONB,
    13,
    TRUE
)
ON CONFLICT (slug) DO UPDATE
SET
    display_name = EXCLUDED.display_name,
    description = EXCLUDED.description,
    default_unit = EXCLUDED.default_unit,
    starter_categories = EXCLUDED.starter_categories,
    default_modules = EXCLUDED.default_modules,
    sort_order = EXCLUDED.sort_order,
    is_active = EXCLUDED.is_active,
    updated_at = pg_catalog.now();

-- Shared deterministic mapper from raw/legacy category labels or slugs to canonical slugs.
CREATE OR REPLACE FUNCTION public.qelanto_map_business_category_slug(p_raw_category TEXT)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
SET search_path = pg_catalog, public
AS $$
    SELECT CASE pg_catalog.lower(COALESCE(pg_catalog.btrim(p_raw_category), ''))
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
    END
$$;

ALTER FUNCTION public.qelanto_map_business_category_slug(TEXT) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.qelanto_map_business_category_slug(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.qelanto_map_business_category_slug(TEXT) TO authenticated;

-- 2. Add businesses.category_slug non-destructively and backfill existing rows
ALTER TABLE public.businesses
    ADD COLUMN IF NOT EXISTS category_slug TEXT;

-- Preserve businesses.category intact for all existing tenants; only populate category_slug.
UPDATE public.businesses AS b
SET category_slug = COALESCE(
    public.qelanto_map_business_category_slug(b.category),
    CASE
        WHEN pg_catalog.btrim(COALESCE(b.category, '')) = '' THEN 'clothing_apparel'
        ELSE 'other_retail'
    END
)
WHERE b.category_slug IS NULL
   OR NOT EXISTS (
       SELECT 1
       FROM public.business_categories AS bc
       WHERE bc.slug = b.category_slug
   );

DO $$
BEGIN
    IF EXISTS (
        SELECT 1
          FROM public.businesses AS b
          LEFT JOIN public.business_categories AS bc
            ON bc.slug = b.category_slug
         WHERE b.category_slug IS NULL
            OR bc.slug IS NULL
    ) THEN
        RAISE EXCEPTION 'Migration 20261203121500 stopped: businesses.category_slug contains NULL or unmapped values after backfill.';
    END IF;
END;
$$;

-- Leave category_slug without a static default so BEFORE INSERT trigger derives it
-- accurately from NEW.category when legacy callers omit category_slug, while NOT NULL
-- guarantees every inserted row resolves to a valid canonical slug.
ALTER TABLE public.businesses
    ALTER COLUMN category_slug DROP DEFAULT;

ALTER TABLE public.businesses
    ALTER COLUMN category_slug SET NOT NULL;

DO $$
DECLARE
    category_slug_attnum SMALLINT;
    target_slug_attnum SMALLINT;
    has_expected_fk BOOLEAN;
    fk_name TEXT;
BEGIN
    SELECT attnum INTO category_slug_attnum
      FROM pg_catalog.pg_attribute
     WHERE attrelid = 'public.businesses'::regclass
       AND attname = 'category_slug'
       AND NOT attisdropped;

    SELECT attnum INTO target_slug_attnum
      FROM pg_catalog.pg_attribute
     WHERE attrelid = 'public.business_categories'::regclass
       AND attname = 'slug'
       AND NOT attisdropped;

    SELECT EXISTS (
        SELECT 1
          FROM pg_catalog.pg_constraint AS c
         WHERE c.conrelid = 'public.businesses'::regclass
           AND c.contype = 'f'
           AND c.conkey = ARRAY[category_slug_attnum]::SMALLINT[]
           AND c.confrelid = 'public.business_categories'::regclass
           AND c.confkey = ARRAY[target_slug_attnum]::SMALLINT[]
    ) INTO has_expected_fk;

    IF NOT has_expected_fk THEN
        ALTER TABLE public.businesses
            ADD CONSTRAINT qelanto_businesses_category_slug_fk
            FOREIGN KEY (category_slug)
            REFERENCES public.business_categories (slug)
            ON UPDATE RESTRICT
            ON DELETE RESTRICT
            NOT VALID;
    END IF;

    FOR fk_name IN
        SELECT c.conname
          FROM pg_catalog.pg_constraint AS c
         WHERE c.conrelid = 'public.businesses'::regclass
           AND c.contype = 'f'
           AND c.conkey = ARRAY[category_slug_attnum]::SMALLINT[]
           AND c.confrelid = 'public.business_categories'::regclass
           AND c.confkey = ARRAY[target_slug_attnum]::SMALLINT[]
           AND NOT c.convalidated
    LOOP
        EXECUTE pg_catalog.format('ALTER TABLE public.businesses VALIDATE CONSTRAINT %I', fk_name);
    END LOOP;
END;
$$;

CREATE INDEX IF NOT EXISTS idx_businesses_category_slug
    ON public.businesses (category_slug);

-- Keep businesses.category and businesses.category_slug consistent on INSERT and UPDATE of those columns
-- while preserving legacy category labels (such as 'Retail / Clothing') and leaving unrelated updates untouched.
CREATE OR REPLACE FUNCTION public.qelanto_sync_business_category_fields()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
DECLARE
    category_changed BOOLEAN;
    slug_changed BOOLEAN;
    mapped_from_category TEXT;
    target_display_name TEXT;
BEGIN
    IF TG_OP = 'UPDATE' THEN
        category_changed := NEW.category IS DISTINCT FROM OLD.category;
        slug_changed := NEW.category_slug IS DISTINCT FROM OLD.category_slug;

        IF NOT category_changed AND NOT slug_changed THEN
            RETURN NEW;
        END IF;

        IF slug_changed AND NOT category_changed THEN
            NEW.category_slug := pg_catalog.btrim(COALESCE(NEW.category_slug, ''));
            SELECT bc.display_name INTO target_display_name
              FROM public.business_categories AS bc
             WHERE bc.slug = NEW.category_slug;

            IF NOT FOUND THEN
                RAISE EXCEPTION 'Unsupported business category_slug: %', NEW.category_slug USING ERRCODE = '22023';
            END IF;

            mapped_from_category := public.qelanto_map_business_category_slug(NEW.category);
            IF mapped_from_category IS DISTINCT FROM NEW.category_slug THEN
                NEW.category := target_display_name;
            END IF;
            RETURN NEW;
        END IF;

        IF category_changed AND NOT slug_changed THEN
            mapped_from_category := public.qelanto_map_business_category_slug(NEW.category);
            IF mapped_from_category IS NULL THEN
                RAISE EXCEPTION 'Unsupported business category: %. Specify a supported category or category_slug.', NEW.category USING ERRCODE = '22023';
            END IF;
            NEW.category_slug := mapped_from_category;
            RETURN NEW;
        END IF;

        -- Both changed explicitly: validate agreement
        NEW.category_slug := pg_catalog.btrim(COALESCE(NEW.category_slug, ''));
        SELECT bc.display_name INTO target_display_name
          FROM public.business_categories AS bc
         WHERE bc.slug = NEW.category_slug;

        IF NOT FOUND THEN
            RAISE EXCEPTION 'Unsupported business category_slug: %', NEW.category_slug USING ERRCODE = '22023';
        END IF;

        IF NULLIF(pg_catalog.btrim(NEW.category), '') IS NULL THEN
            NEW.category := target_display_name;
            RETURN NEW;
        END IF;

        mapped_from_category := public.qelanto_map_business_category_slug(NEW.category);
        IF mapped_from_category IS NULL OR mapped_from_category <> NEW.category_slug THEN
            RAISE EXCEPTION 'businesses.category (%) conflicts with businesses.category_slug (%).', NEW.category, NEW.category_slug USING ERRCODE = '22023';
        END IF;
        RETURN NEW;
    END IF;

    -- INSERT path
    IF NULLIF(pg_catalog.btrim(NEW.category_slug), '') IS NOT NULL THEN
        NEW.category_slug := pg_catalog.btrim(NEW.category_slug);
        SELECT bc.display_name INTO target_display_name
          FROM public.business_categories AS bc
         WHERE bc.slug = NEW.category_slug;

        IF NOT FOUND THEN
            RAISE EXCEPTION 'Unsupported business category_slug: %', NEW.category_slug USING ERRCODE = '22023';
        END IF;

        IF NULLIF(pg_catalog.btrim(NEW.category), '') IS NULL THEN
            NEW.category := target_display_name;
            RETURN NEW;
        END IF;

        mapped_from_category := public.qelanto_map_business_category_slug(NEW.category);
        IF mapped_from_category IS NULL OR mapped_from_category <> NEW.category_slug THEN
            RAISE EXCEPTION 'businesses.category (%) conflicts with businesses.category_slug (%).', NEW.category, NEW.category_slug USING ERRCODE = '22023';
        END IF;
        RETURN NEW;
    END IF;

    IF NULLIF(pg_catalog.btrim(NEW.category), '') IS NULL THEN
        NEW.category := 'Retail / Clothing';
        NEW.category_slug := 'clothing_apparel';
        RETURN NEW;
    END IF;

    mapped_from_category := public.qelanto_map_business_category_slug(NEW.category);
    IF mapped_from_category IS NULL THEN
        RAISE EXCEPTION 'Unsupported business category: %. Specify a supported category or category_slug.', NEW.category USING ERRCODE = '22023';
    END IF;

    NEW.category_slug := mapped_from_category;
    RETURN NEW;
END;
$$;

ALTER FUNCTION public.qelanto_sync_business_category_fields() OWNER TO postgres;
REVOKE ALL ON FUNCTION public.qelanto_sync_business_category_fields() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS qelanto_sync_business_category ON public.businesses;
CREATE TRIGGER qelanto_sync_business_category
    BEFORE INSERT OR UPDATE OF category, category_slug ON public.businesses
    FOR EACH ROW
    EXECUTE FUNCTION public.qelanto_sync_business_category_fields();

-- 3. Replace create_business_onboarding_atomic to support category_slug + dynamic starter categories
DROP FUNCTION IF EXISTS public.create_business_onboarding_atomic(
    TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, NUMERIC
);

CREATE OR REPLACE FUNCTION public.create_business_onboarding_atomic(
    p_name TEXT,
    p_category TEXT DEFAULT NULL,
    p_phone TEXT DEFAULT NULL,
    p_email TEXT DEFAULT NULL,
    p_address TEXT DEFAULT NULL,
    p_city TEXT DEFAULT NULL,
    p_state TEXT DEFAULT NULL,
    p_pincode TEXT DEFAULT NULL,
    p_gstin TEXT DEFAULT NULL,
    p_invoice_prefix TEXT DEFAULT 'INV',
    p_tax_rate NUMERIC DEFAULT 0.00,
    p_category_slug TEXT DEFAULT NULL,
    p_currency TEXT DEFAULT 'INR',
    p_timezone TEXT DEFAULT 'Asia/Kolkata'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
    current_user_id UUID;
    existing_business_id UUID;
    existing_category_slug TEXT;
    new_business_id UUID;
    new_business_slug TEXT;
    slug_base TEXT;
    slug_max_length INTEGER;
    slug_prefix_length INTEGER;
    business_count INTEGER;
    resolved_category RECORD;
    target_slug TEXT;
    target_display_category TEXT;
    target_currency TEXT;
    target_timezone TEXT;
BEGIN
    current_user_id := auth.uid();
    IF current_user_id IS NULL THEN
        RAISE EXCEPTION 'Authentication required.' USING ERRCODE = '42501';
    END IF;

    IF NULLIF(pg_catalog.btrim(p_name), '') IS NULL
       OR pg_catalog.char_length(pg_catalog.btrim(p_name)) < 2 THEN
        RAISE EXCEPTION 'Business name must contain at least two characters.' USING ERRCODE = '22023';
    END IF;
    IF NULLIF(pg_catalog.btrim(p_phone), '') IS NULL
       OR pg_catalog.char_length(pg_catalog.btrim(p_phone)) < 7 THEN
        RAISE EXCEPTION 'A valid business phone number is required.' USING ERRCODE = '22023';
    END IF;
    IF p_tax_rate IS NULL OR p_tax_rate < 0 OR p_tax_rate > 100 THEN
        RAISE EXCEPTION 'Tax rate must be between 0 and 100.' USING ERRCODE = '22023';
    END IF;
    IF pg_catalog.char_length(COALESCE(NULLIF(pg_catalog.btrim(p_invoice_prefix), ''), 'INV')) > 12 THEN
        RAISE EXCEPTION 'Invoice prefix must be at most 12 characters.' USING ERRCODE = '22023';
    END IF;

    target_currency := pg_catalog.upper(COALESCE(NULLIF(pg_catalog.btrim(p_currency), ''), 'INR'));
    IF target_currency <> ALL (ARRAY['INR', 'USD', 'AED', 'GBP', 'EUR', 'SGD']) THEN
        RAISE EXCEPTION 'Unsupported currency code: %', target_currency USING ERRCODE = '22023';
    END IF;

    target_timezone := COALESCE(NULLIF(pg_catalog.btrim(p_timezone), ''), 'Asia/Kolkata');
    IF pg_catalog.char_length(target_timezone) > 64
       OR NOT EXISTS (
           SELECT 1
             FROM pg_catalog.pg_timezone_names AS tz
            WHERE tz.name = target_timezone
       ) THEN
        RAISE EXCEPTION 'Invalid timezone identifier: %', target_timezone USING ERRCODE = '22023';
    END IF;

    -- Resolve and validate canonical category_slug strictly against public.business_categories
    IF NULLIF(pg_catalog.btrim(p_category_slug), '') IS NOT NULL THEN
        target_slug := pg_catalog.btrim(p_category_slug);
    ELSIF NULLIF(pg_catalog.btrim(p_category), '') IS NULL THEN
        target_slug := 'clothing_apparel';
    ELSE
        target_slug := public.qelanto_map_business_category_slug(p_category);
    END IF;

    IF target_slug IS NULL THEN
        RAISE EXCEPTION 'Invalid or unsupported business category.' USING ERRCODE = '22023';
    END IF;

    SELECT bc.slug, bc.display_name, bc.starter_categories
      INTO resolved_category
      FROM public.business_categories AS bc
     WHERE bc.slug = target_slug
       AND bc.is_active = TRUE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Unsupported business category slug: %', target_slug USING ERRCODE = '22023';
    END IF;

    -- Keep legacy 'Retail / Clothing' display string if explicitly passed for clothing_apparel,
    -- otherwise store canonical display_name from the registry.
    IF resolved_category.slug = 'clothing_apparel'
       AND pg_catalog.lower(COALESCE(pg_catalog.btrim(p_category), '')) = 'retail / clothing' THEN
        target_display_category := 'Retail / Clothing';
    ELSE
        target_display_category := resolved_category.display_name;
    END IF;

    PERFORM pg_catalog.pg_advisory_xact_lock(
        pg_catalog.hashtextextended('qelanto-onboarding:' || current_user_id::TEXT, 0)
    );

    SELECT bm.business_id, business.category_slug
      INTO existing_business_id, existing_category_slug
      FROM public.business_members AS bm
      JOIN public.businesses AS business
        ON business.id = bm.business_id
       AND business.owner_id = current_user_id
     WHERE bm.user_id = current_user_id
     ORDER BY bm.created_at, bm.business_id
     LIMIT 1;

    IF existing_business_id IS NULL
       AND EXISTS (
            SELECT 1
              FROM public.business_members AS bm
             WHERE bm.user_id = current_user_id
       ) THEN
        RETURN pg_catalog.jsonb_build_object(
            'success', FALSE,
            'message', 'Your account already belongs to a business but does not own it. Contact the business owner.'
        );
    END IF;

    IF existing_business_id IS NOT NULL THEN
        IF NOT EXISTS (
            SELECT 1
              FROM public.branches AS branch
             WHERE branch.business_id = existing_business_id
               AND branch.name = 'Main Branch'
        ) THEN
            INSERT INTO public.branches (
                id, business_id, name, phone, address,
                is_primary, is_main, created_at, updated_at
            )
            VALUES (
                pg_catalog.gen_random_uuid(),
                existing_business_id,
                'Main Branch',
                pg_catalog.btrim(p_phone),
                NULLIF(pg_catalog.btrim(p_address), ''),
                TRUE,
                TRUE,
                pg_catalog.now(),
                pg_catalog.now()
            );
        END IF;

        INSERT INTO public.business_settings (
            business_id, invoice_prefix, invoice_sequence, tax_rate,
            tax_label, allow_negative_stock, whatsapp_enabled,
            tax_settings, invoice_settings, created_at, updated_at
        )
        VALUES (
            existing_business_id,
            pg_catalog.upper(COALESCE(NULLIF(pg_catalog.btrim(p_invoice_prefix), ''), 'INV')),
            1, p_tax_rate, 'GST', FALSE, FALSE,
            '{}'::JSONB, '{}'::JSONB, pg_catalog.now(), pg_catalog.now()
        )
        ON CONFLICT (business_id) DO NOTHING;

        -- Preserve any existing/customized categories on existing businesses; seed only if empty.
        IF NOT EXISTS (
            SELECT 1
              FROM public.categories AS c
             WHERE c.business_id = existing_business_id
        ) THEN
            INSERT INTO public.categories (business_id, name, description)
            SELECT existing_business_id, s.name, s.description
              FROM public.business_categories AS bc,
                   pg_catalog.jsonb_to_recordset(bc.starter_categories) AS s(name TEXT, description TEXT)
             WHERE bc.slug = COALESCE(existing_category_slug, resolved_category.slug)
            ON CONFLICT (business_id, name) DO NOTHING;
        END IF;

        RETURN pg_catalog.jsonb_build_object(
            'success', TRUE,
            'business_id', existing_business_id,
            'category_slug', COALESCE(existing_category_slug, resolved_category.slug),
            'message', 'User already belongs to a business.'
        );
    END IF;

    SELECT count(*)::INTEGER,
           (pg_catalog.array_agg(business.id ORDER BY business.created_at, business.id))[1],
           (pg_catalog.array_agg(business.category_slug ORDER BY business.created_at, business.id))[1]
      INTO business_count, existing_business_id, existing_category_slug
      FROM public.businesses AS business
     WHERE business.owner_id = current_user_id;

    IF business_count > 1 THEN
        RAISE EXCEPTION 'Multiple owned businesses exist without membership; contact an administrator.';
    END IF;

    IF existing_business_id IS NOT NULL THEN
        INSERT INTO public.business_members (business_id, user_id, role)
        VALUES (existing_business_id, current_user_id, 'owner')
        ON CONFLICT (business_id, user_id) DO NOTHING;

        IF NOT EXISTS (
            SELECT 1
              FROM public.branches AS branch
             WHERE branch.business_id = existing_business_id
        ) THEN
            INSERT INTO public.branches (
                id, business_id, name, phone, address,
                is_primary, is_main, created_at, updated_at
            )
            VALUES (
                pg_catalog.gen_random_uuid(),
                existing_business_id,
                'Main Branch',
                pg_catalog.btrim(p_phone),
                NULLIF(pg_catalog.btrim(p_address), ''),
                TRUE,
                TRUE,
                pg_catalog.now(),
                pg_catalog.now()
            );
        END IF;

        INSERT INTO public.business_settings (
            business_id, invoice_prefix, invoice_sequence, tax_rate,
            tax_label, allow_negative_stock, whatsapp_enabled,
            tax_settings, invoice_settings, created_at, updated_at
        )
        VALUES (
            existing_business_id,
            pg_catalog.upper(COALESCE(NULLIF(pg_catalog.btrim(p_invoice_prefix), ''), 'INV')),
            1, p_tax_rate, 'GST', FALSE, FALSE,
            '{}'::JSONB, '{}'::JSONB, pg_catalog.now(), pg_catalog.now()
        )
        ON CONFLICT (business_id) DO NOTHING;

        IF NOT EXISTS (
            SELECT 1
              FROM public.categories AS c
             WHERE c.business_id = existing_business_id
        ) THEN
            INSERT INTO public.categories (business_id, name, description)
            SELECT existing_business_id, s.name, s.description
              FROM public.business_categories AS bc,
                   pg_catalog.jsonb_to_recordset(bc.starter_categories) AS s(name TEXT, description TEXT)
             WHERE bc.slug = COALESCE(existing_category_slug, resolved_category.slug)
            ON CONFLICT (business_id, name) DO NOTHING;
        END IF;

        RETURN pg_catalog.jsonb_build_object(
            'success', TRUE,
            'business_id', existing_business_id,
            'category_slug', COALESCE(existing_category_slug, resolved_category.slug),
            'message', 'Existing owned business membership and defaults were ensured.'
        );
    END IF;

    SELECT character_maximum_length
      INTO slug_max_length
      FROM information_schema.columns
     WHERE table_schema = 'public'
       AND table_name = 'businesses'
       AND column_name = 'slug';

    IF slug_max_length IS NOT NULL AND slug_max_length < 32 THEN
        RAISE EXCEPTION 'public.businesses.slug must allow at least 32 characters for a unique slug.';
    END IF;

    new_business_id := pg_catalog.gen_random_uuid();
    slug_base := pg_catalog.btrim(
        pg_catalog.lower(
            pg_catalog.regexp_replace(
                pg_catalog.btrim(p_name),
                '[^a-zA-Z0-9]+',
                '-',
                'g'
            )
        ),
        '-'
    );
    slug_prefix_length := CASE
        WHEN slug_max_length IS NULL THEN 80
        ELSE GREATEST(slug_max_length - 33, 0)
    END;
    slug_base := pg_catalog.btrim(pg_catalog.left(slug_base, slug_prefix_length), '-');
    new_business_slug := CASE
        WHEN slug_base = '' THEN pg_catalog.replace(new_business_id::TEXT, '-', '')
        ELSE slug_base || '-' || pg_catalog.replace(new_business_id::TEXT, '-', '')
    END;

    INSERT INTO public.businesses (
        id, name, slug, category, category_slug, phone, email, address, city, state, pincode, gstin,
        currency, timezone, owner_id, created_by, created_at, updated_at
    )
    VALUES (
        new_business_id,
        pg_catalog.btrim(p_name),
        new_business_slug,
        target_display_category,
        resolved_category.slug,
        pg_catalog.btrim(p_phone),
        NULLIF(pg_catalog.btrim(p_email), ''),
        NULLIF(pg_catalog.btrim(p_address), ''),
        NULLIF(pg_catalog.btrim(p_city), ''),
        NULLIF(pg_catalog.btrim(p_state), ''),
        NULLIF(pg_catalog.btrim(p_pincode), ''),
        NULLIF(pg_catalog.btrim(p_gstin), ''),
        target_currency,
        target_timezone,
        current_user_id,
        current_user_id,
        pg_catalog.now(),
        pg_catalog.now()
    )
    RETURNING id INTO new_business_id;

    INSERT INTO public.business_members (business_id, user_id, role)
    VALUES (new_business_id, current_user_id, 'owner');

    INSERT INTO public.branches (
        id, business_id, name, phone, address,
        is_primary, is_main, created_at, updated_at
    )
    VALUES (
        pg_catalog.gen_random_uuid(),
        new_business_id,
        'Main Branch',
        pg_catalog.btrim(p_phone),
        NULLIF(pg_catalog.btrim(p_address), ''),
        TRUE,
        TRUE,
        pg_catalog.now(),
        pg_catalog.now()
    );

    INSERT INTO public.business_settings (
        business_id, invoice_prefix, invoice_sequence, tax_rate,
        tax_label, allow_negative_stock, whatsapp_enabled,
        tax_settings, invoice_settings, created_at, updated_at
    )
    VALUES (
        new_business_id,
        pg_catalog.upper(COALESCE(NULLIF(pg_catalog.btrim(p_invoice_prefix), ''), 'INV')),
        1, p_tax_rate, 'GST', FALSE, FALSE,
        '{}'::JSONB, '{}'::JSONB, pg_catalog.now(), pg_catalog.now()
    );

    INSERT INTO public.categories (business_id, name, description)
    SELECT new_business_id, s.name, s.description
      FROM pg_catalog.jsonb_to_recordset(resolved_category.starter_categories) AS s(name TEXT, description TEXT)
    ON CONFLICT (business_id, name) DO NOTHING;

    RETURN pg_catalog.jsonb_build_object(
        'success', TRUE,
        'business_id', new_business_id,
        'category_slug', resolved_category.slug
    );
END;
$$;

ALTER FUNCTION public.create_business_onboarding_atomic(
    TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, NUMERIC, TEXT, TEXT, TEXT
) OWNER TO postgres;

ALTER FUNCTION public.create_business_onboarding_atomic(
    TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, NUMERIC, TEXT, TEXT, TEXT
) SET search_path = pg_catalog, public;

REVOKE ALL ON FUNCTION public.create_business_onboarding_atomic(
    TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, NUMERIC, TEXT, TEXT, TEXT
) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.create_business_onboarding_atomic(
    TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, NUMERIC, TEXT, TEXT, TEXT
) TO authenticated;

-- Fail closed if any unexpected extra overload remains in public.create_business_onboarding_atomic
DO $$
DECLARE
    overload_count INTEGER;
BEGIN
    SELECT pg_catalog.count(*)::INTEGER
      INTO overload_count
      FROM pg_catalog.pg_proc AS p
      JOIN pg_catalog.pg_namespace AS n ON n.oid = p.pronamespace
     WHERE n.nspname = 'public'
       AND p.proname = 'create_business_onboarding_atomic';

    IF overload_count <> 1 THEN
        RAISE EXCEPTION 'Expected exactly 1 public.create_business_onboarding_atomic function to avoid PostgREST ambiguity, found %', overload_count;
    END IF;
END;
$$;

NOTIFY pgrst, 'reload schema';

COMMIT;
