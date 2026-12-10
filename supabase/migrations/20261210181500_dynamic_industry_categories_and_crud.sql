-- QELANTO MULTI-INDUSTRY SAAS - FEATURE 2: DYNAMIC INDUSTRY PRODUCT CATEGORIES & SAFE CRUD
-- Additive, tenant-isolated migration providing:
--   1. Updated industry templates in public.business_categories (14 verticals incl. Dental Clinic)
--   2. public.categories metadata (is_default, sort_order, non-blank check, case-insensitive index)
--   3. One-time idempotent seeding & safe backfill (public.businesses.categories_seeded_at)
--   4. Owner/admin-scoped RLS on public.categories + direct assigned-product deletion guard
--   5. Atomic category deletion/reassignment RPC (public.delete_business_category_atomic)
--   6. Explicit owner recovery RPC (public.restore_business_default_categories)

BEGIN;

-- 1. Schema additions on public.categories and public.businesses
ALTER TABLE public.categories
    ADD COLUMN IF NOT EXISTS is_default BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS sort_order INTEGER NOT NULL DEFAULT 100;

ALTER TABLE public.businesses
    ADD COLUMN IF NOT EXISTS categories_seeded_at TIMESTAMPTZ;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
          FROM pg_catalog.pg_constraint
         WHERE conrelid = 'public.categories'::regclass
           AND conname = 'qelanto_categories_name_not_blank'
    ) THEN
        ALTER TABLE public.categories
            ADD CONSTRAINT qelanto_categories_name_not_blank
            CHECK (pg_catalog.char_length(pg_catalog.btrim(name)) >= 1) NOT VALID;
    END IF;
END;
$$;
ALTER TABLE public.categories VALIDATE CONSTRAINT qelanto_categories_name_not_blank;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
          FROM public.categories
         GROUP BY business_id, pg_catalog.lower(pg_catalog.btrim(name))
        HAVING count(*) > 1
    ) THEN
        CREATE UNIQUE INDEX IF NOT EXISTS qelanto_categories_business_lower_name_key
            ON public.categories (business_id, pg_catalog.lower(pg_catalog.btrim(name)));
    END IF;
END;
$$;

CREATE INDEX IF NOT EXISTS idx_categories_business_sort_name
    ON public.categories (business_id, sort_order, name);

-- 2. Upsert all 14 industry templates (preserving existing slugs and adding Dental Clinic)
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
        {"name": "Men''s Wear", "description": "Shirts, trousers, formal & ethnic apparel"},
        {"name": "Women''s Wear", "description": "Sarees, kurtis, tops & dresses"},
        {"name": "Kids Wear", "description": "Children apparel and sets"},
        {"name": "T-Shirts", "description": "Polo, crew-neck & casual tees"},
        {"name": "Shirts", "description": "Formal, casual & linen shirts"},
        {"name": "Jeans", "description": "Denim trousers & casual pants"},
        {"name": "Accessories", "description": "Belts, wallets, caps & socks"},
        {"name": "Footwear", "description": "Casual, formal & ethnic footwear"}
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
        {"name": "Rice & Grains", "description": "Rice, wheat, pulses, flours & staples"},
        {"name": "Dairy Products", "description": "Milk, curd, butter, paneer & cheese"},
        {"name": "Beverages", "description": "Tea, coffee, juices & soft drinks"},
        {"name": "Snacks", "description": "Biscuits, namkeen, chips & ready snacks"},
        {"name": "Personal Care", "description": "Soaps, shampoos, toothpaste & grooming"},
        {"name": "Household Items", "description": "Detergents, cleaners, tissues & home essentials"},
        {"name": "Frozen Foods", "description": "Ice creams, frozen vegetables & ready-to-cook items"}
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
        {"name": "Smartphones", "description": "Android phones, iPhones & feature phones"},
        {"name": "Accessories", "description": "Cases, screen guards, cables & mounts"},
        {"name": "Chargers", "description": "Fast adapters, GaN chargers & power banks"},
        {"name": "Computers", "description": "Laptops, desktops, monitors & peripherals"},
        {"name": "Smart Watches", "description": "Smartwatches, fitness bands & wristwear"},
        {"name": "Audio Devices", "description": "Earbuds, headphones, speakers & mics"}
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
        {"name": "Tablets", "description": "Prescription & OTC tablet strips"},
        {"name": "Capsules", "description": "Antibiotic, vitamin & specialty capsules"},
        {"name": "Syrups", "description": "Pediatric, cough & general oral liquids"},
        {"name": "First Aid", "description": "Bandages, antiseptics, dressings & tapes"},
        {"name": "Medical Devices", "description": "Thermometers, BP monitors, glucometers & nebulizers"},
        {"name": "Healthcare Products", "description": "Supplements, wellness, baby & elder care"}
    ]'::JSONB,
    '["fefo_batch_expiry", "schedule_register", "strip_unit_split", "gst_slabs"]'::JSONB,
    11,
    TRUE
),
(
    'dental_clinic',
    'Dental Clinic',
    'Dental clinics, oral care centers, consumables & clinical supplies',
    'pcs',
    '[
        {"name": "Dental Instruments", "description": "Handpieces, mirrors, scalers & forceps"},
        {"name": "Dental Consumables", "description": "Gloves, cotton rolls, syringes & bibs"},
        {"name": "Dental Materials", "description": "Composites, cements, impression & restorative materials"},
        {"name": "Medicines", "description": "Antibiotics, analgesics, gels & prescription drugs"},
        {"name": "PPE & Safety", "description": "Masks, face shields, gowns & protective eyewear"},
        {"name": "Sterilization Supplies", "description": "Autoclave pouches, disinfectants & biological indicators"},
        {"name": "Oral Care Products", "description": "Toothbrushes, mouthwashes, floss & desensitizing pastes"}
    ]'::JSONB,
    '["fefo_batch_expiry", "schedule_register", "exchanges_returns", "gst_slabs"]'::JSONB,
    12,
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
    13,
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
    14,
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

-- 3. Update canonical mapper with Dental Clinic aliases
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
        WHEN 'dental clinic' THEN 'dental_clinic'
        WHEN 'dental' THEN 'dental_clinic'
        WHEN 'dental & oral care' THEN 'dental_clinic'
        WHEN 'dental_clinic' THEN 'dental_clinic'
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

-- 4. One-time idempotent starter category seeder (preserves all existing categories & product FKs)
CREATE OR REPLACE FUNCTION public.qelanto_seed_business_default_categories(
    p_business_id UUID,
    p_force BOOLEAN DEFAULT FALSE
)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_business RECORD;
    v_starter_json JSONB;
    v_starter RECORD;
    v_existing_id UUID;
    v_seeded_count INTEGER := 0;
BEGIN
    SELECT id, category_slug, categories_seeded_at
      INTO v_business
      FROM public.businesses
     WHERE id = p_business_id
     FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Business not found.' USING ERRCODE = '22023';
    END IF;

    IF NOT p_force AND v_business.categories_seeded_at IS NOT NULL THEN
        RETURN 0;
    END IF;

    SELECT bc.starter_categories
      INTO v_starter_json
      FROM public.business_categories AS bc
     WHERE bc.slug = v_business.category_slug
       AND bc.is_active = TRUE;

    IF v_starter_json IS NULL THEN
        SELECT bc.starter_categories
          INTO v_starter_json
          FROM public.business_categories AS bc
         WHERE bc.slug = 'other_retail';
    END IF;

    FOR v_starter IN
        SELECT
            pg_catalog.btrim(s.name) AS cat_name,
            NULLIF(pg_catalog.btrim(s.description), '') AS cat_desc,
            s.ord::INTEGER AS sort_ord
          FROM pg_catalog.jsonb_to_recordset(COALESCE(v_starter_json, '[]'::JSONB))
               WITH ORDINALITY AS s(name TEXT, description TEXT, ord BIGINT)
         WHERE NULLIF(pg_catalog.btrim(s.name), '') IS NOT NULL
    LOOP
        SELECT c.id
          INTO v_existing_id
          FROM public.categories AS c
         WHERE c.business_id = p_business_id
           AND pg_catalog.lower(pg_catalog.btrim(c.name)) = pg_catalog.lower(v_starter.cat_name)
         LIMIT 1;

        IF v_existing_id IS NOT NULL THEN
            UPDATE public.categories
               SET is_default = TRUE,
                   sort_order = LEAST(sort_order, v_starter.sort_ord)
             WHERE id = v_existing_id
               AND business_id = p_business_id
               AND (is_default IS DISTINCT FROM TRUE OR sort_order > v_starter.sort_ord);
        ELSE
            INSERT INTO public.categories (
                business_id, name, description, is_default, sort_order
            )
            VALUES (
                p_business_id,
                v_starter.cat_name,
                v_starter.cat_desc,
                TRUE,
                v_starter.sort_ord
            )
            ON CONFLICT (business_id, name) DO NOTHING;

            IF FOUND THEN
                v_seeded_count := v_seeded_count + 1;
            END IF;
        END IF;
    END LOOP;

    UPDATE public.businesses
       SET categories_seeded_at = COALESCE(categories_seeded_at, pg_catalog.now())
     WHERE id = p_business_id;

    RETURN v_seeded_count;
END;
$$;

ALTER FUNCTION public.qelanto_seed_business_default_categories(UUID, BOOLEAN) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.qelanto_seed_business_default_categories(UUID, BOOLEAN) FROM PUBLIC, anon, authenticated, service_role;

-- Explicit owner/admin RPC to restore missing industry defaults on demand
CREATE OR REPLACE FUNCTION public.restore_business_default_categories(p_business_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
    current_user_id UUID;
    v_seeded_count INTEGER;
BEGIN
    current_user_id := auth.uid();
    IF current_user_id IS NULL THEN
        RAISE EXCEPTION 'Authentication required.' USING ERRCODE = '42501';
    END IF;

    IF NOT public.user_can_manage_business_members(p_business_id) THEN
        RAISE EXCEPTION 'Only business owners and admins can manage categories.' USING ERRCODE = '42501';
    END IF;

    v_seeded_count := public.qelanto_seed_business_default_categories(p_business_id, TRUE);

    RETURN pg_catalog.jsonb_build_object(
        'success', TRUE,
        'seeded_count', v_seeded_count
    );
END;
$$;

ALTER FUNCTION public.restore_business_default_categories(UUID) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.restore_business_default_categories(UUID) FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.restore_business_default_categories(UUID) TO authenticated;

-- 5. Update onboarding RPC to mark categories_seeded_at and use the single-run seeder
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

        -- Seed only once per business; never re-add deleted defaults on retries.
        IF NOT EXISTS (
            SELECT 1
              FROM public.categories AS c
             WHERE c.business_id = existing_business_id
        ) THEN
            PERFORM public.qelanto_seed_business_default_categories(existing_business_id, FALSE);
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

        PERFORM public.qelanto_seed_business_default_categories(existing_business_id, FALSE);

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

    PERFORM public.qelanto_seed_business_default_categories(new_business_id, FALSE);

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

-- 6. Safe, idempotent one-time backfill for all existing unseeded businesses
-- Preserves 100% of existing categories, IDs, products, and historical invoices.
DO $$
DECLARE
    v_biz_id UUID;
BEGIN
    FOR v_biz_id IN
        SELECT id
          FROM public.businesses
         WHERE categories_seeded_at IS NULL
         ORDER BY created_at, id
    LOOP
        PERFORM public.qelanto_seed_business_default_categories(v_biz_id, FALSE);
    END LOOP;
END;
$$;

-- 7. Tighten category management RLS to authorized business owners/admins
-- (All business members retain read access scoped strictly by business_id)
DROP POLICY IF EXISTS qelanto_categories_insert ON public.categories;
DROP POLICY IF EXISTS qelanto_categories_update ON public.categories;
DROP POLICY IF EXISTS qelanto_categories_delete ON public.categories;

CREATE POLICY qelanto_categories_insert
    ON public.categories
    FOR INSERT
    TO authenticated
    WITH CHECK (public.user_can_manage_business_members(business_id));

CREATE POLICY qelanto_categories_update
    ON public.categories
    FOR UPDATE
    TO authenticated
    USING (public.user_can_manage_business_members(business_id))
    WITH CHECK (public.user_can_manage_business_members(business_id));

CREATE POLICY qelanto_categories_delete
    ON public.categories
    FOR DELETE
    TO authenticated
    USING (public.user_can_manage_business_members(business_id));

-- 8. Prevent deleting a category directly when products still reference it
-- (while allowing parent business CASCADE deletion cleanly)
CREATE OR REPLACE FUNCTION public.qelanto_guard_category_delete()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
BEGIN
    IF EXISTS (
        SELECT 1
          FROM public.businesses AS b
         WHERE b.id = OLD.business_id
    ) AND EXISTS (
        SELECT 1
          FROM public.products AS p
         WHERE p.business_id = OLD.business_id
           AND p.category_id = OLD.id
    ) THEN
        RAISE EXCEPTION 'Cannot delete category "%" while products are assigned to it. Reassign those products to another category first.', OLD.name
            USING ERRCODE = '23503';
    END IF;
    RETURN OLD;
END;
$$;

ALTER FUNCTION public.qelanto_guard_category_delete() OWNER TO postgres;
REVOKE ALL ON FUNCTION public.qelanto_guard_category_delete() FROM PUBLIC, anon, authenticated, service_role;

DROP TRIGGER IF EXISTS qelanto_prevent_assigned_category_delete ON public.categories;
CREATE TRIGGER qelanto_prevent_assigned_category_delete
    BEFORE DELETE ON public.categories
    FOR EACH ROW
    EXECUTE FUNCTION public.qelanto_guard_category_delete();

-- 9. Atomic category deletion + same-tenant product reassignment RPC
CREATE OR REPLACE FUNCTION public.delete_business_category_atomic(
    p_category_id UUID,
    p_reassign_to_category_id UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
    current_user_id UUID;
    v_category RECORD;
    v_target_category RECORD;
    v_assigned_count INTEGER := 0;
BEGIN
    current_user_id := auth.uid();
    IF current_user_id IS NULL THEN
        RAISE EXCEPTION 'Authentication required.' USING ERRCODE = '42501';
    END IF;

    SELECT id, business_id, name
      INTO v_category
      FROM public.categories
     WHERE id = p_category_id
     FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Category not found.' USING ERRCODE = '22023';
    END IF;

    IF NOT public.user_can_manage_business_members(v_category.business_id) THEN
        RAISE EXCEPTION 'Only business owners and admins can delete categories.' USING ERRCODE = '42501';
    END IF;

    SELECT count(*)::INTEGER
      INTO v_assigned_count
      FROM public.products AS p
     WHERE p.business_id = v_category.business_id
       AND p.category_id = p_category_id;

    IF v_assigned_count > 0 THEN
        IF p_reassign_to_category_id IS NULL THEN
            RAISE EXCEPTION 'Cannot delete "%" while % product(s) are assigned to it. Choose another category to reassign them first.',
                v_category.name, v_assigned_count
                USING ERRCODE = '23503';
        END IF;

        IF p_reassign_to_category_id = p_category_id THEN
            RAISE EXCEPTION 'Replacement category must be different from the category being deleted.'
                USING ERRCODE = '22023';
        END IF;

        SELECT id, business_id, name
          INTO v_target_category
          FROM public.categories
         WHERE id = p_reassign_to_category_id
           AND business_id = v_category.business_id
         FOR UPDATE;

        IF NOT FOUND THEN
            RAISE EXCEPTION 'Replacement category does not belong to this business.'
                USING ERRCODE = '42501';
        END IF;

        UPDATE public.products
           SET category_id = p_reassign_to_category_id,
               updated_at = pg_catalog.now()
         WHERE business_id = v_category.business_id
           AND category_id = p_category_id;
    END IF;

    DELETE FROM public.categories
     WHERE id = p_category_id
       AND business_id = v_category.business_id;

    RETURN pg_catalog.jsonb_build_object(
        'success', TRUE,
        'deleted_id', p_category_id,
        'reassigned_count', v_assigned_count
    );
END;
$$;

ALTER FUNCTION public.delete_business_category_atomic(UUID, UUID) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.delete_business_category_atomic(UUID, UUID) FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.delete_business_category_atomic(UUID, UUID) TO authenticated;

NOTIFY pgrst, 'reload schema';

COMMIT;
