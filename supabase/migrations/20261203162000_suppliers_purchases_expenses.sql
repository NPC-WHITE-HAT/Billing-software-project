-- QELANTO BUSINESS OS - STAGE 2: SUPPLIERS, PURCHASES & EXPENSES
-- Additive, tenant-isolated schema with RLS and atomic inventory-safe RPCs.

BEGIN;

-- ====================================================================
-- 1. SUPPLIERS TABLE
-- ====================================================================
CREATE TABLE IF NOT EXISTS public.suppliers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
    name TEXT NOT NULL CHECK (pg_catalog.char_length(pg_catalog.btrim(name)) >= 2),
    contact_person TEXT,
    phone TEXT NOT NULL CHECK (pg_catalog.char_length(pg_catalog.btrim(phone)) >= 7),
    email TEXT,
    address TEXT,
    gstin TEXT,
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.now(),
    CONSTRAINT qelanto_suppliers_business_id_id_key UNIQUE (business_id, id),
    CONSTRAINT qelanto_suppliers_business_id_phone_key UNIQUE (business_id, phone)
);

CREATE INDEX IF NOT EXISTS idx_suppliers_business_id ON public.suppliers (business_id);

-- ====================================================================
-- 2. PURCHASES & PURCHASE_ITEMS TABLES
-- ====================================================================
CREATE TABLE IF NOT EXISTS public.purchases (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
    supplier_id UUID NOT NULL,
    purchase_number TEXT NOT NULL,
    purchase_date DATE NOT NULL DEFAULT CURRENT_DATE,
    subtotal NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (subtotal >= 0),
    discount_amount NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (discount_amount >= 0),
    tax_rate NUMERIC(5,2) NOT NULL DEFAULT 0 CHECK (tax_rate >= 0 AND tax_rate <= 100),
    tax_amount NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (tax_amount >= 0),
    grand_total NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (grand_total >= 0),
    amount_paid NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (amount_paid >= 0),
    payment_status TEXT NOT NULL DEFAULT 'unpaid' CHECK (payment_status IN ('paid', 'partial', 'unpaid')),
    status TEXT NOT NULL DEFAULT 'received' CHECK (status IN ('received', 'cancelled')),
    notes TEXT,
    created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.now(),
    CONSTRAINT qelanto_purchases_business_id_id_key UNIQUE (business_id, id),
    CONSTRAINT qelanto_purchases_business_id_number_key UNIQUE (business_id, purchase_number),
    CONSTRAINT qelanto_purchases_supplier_business_fk
        FOREIGN KEY (business_id, supplier_id)
        REFERENCES public.suppliers (business_id, id)
        ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_purchases_business_date ON public.purchases (business_id, purchase_date DESC);
CREATE INDEX IF NOT EXISTS idx_purchases_supplier ON public.purchases (business_id, supplier_id);

CREATE TABLE IF NOT EXISTS public.purchase_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
    purchase_id UUID NOT NULL,
    product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
    product_name_snapshot TEXT NOT NULL,
    sku_snapshot TEXT,
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    unit_cost NUMERIC(12,2) NOT NULL CHECK (unit_cost >= 0),
    line_total NUMERIC(12,2) NOT NULL CHECK (line_total >= 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.now(),
    CONSTRAINT qelanto_purchase_items_purchase_business_fk
        FOREIGN KEY (business_id, purchase_id)
        REFERENCES public.purchases (business_id, id)
        ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_purchase_items_purchase ON public.purchase_items (purchase_id);

-- ====================================================================
-- 3. EXPENSES TABLE
-- ====================================================================
CREATE TABLE IF NOT EXISTS public.expenses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
    category TEXT NOT NULL CHECK (pg_catalog.char_length(pg_catalog.btrim(category)) >= 2),
    amount NUMERIC(12,2) NOT NULL CHECK (amount > 0),
    expense_date DATE NOT NULL DEFAULT CURRENT_DATE,
    payment_method TEXT NOT NULL DEFAULT 'cash' CHECK (payment_method IN ('cash', 'upi', 'card', 'bank_transfer', 'other')),
    description TEXT,
    reference TEXT,
    created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.now()
);

CREATE INDEX IF NOT EXISTS idx_expenses_business_date ON public.expenses (business_id, expense_date DESC);

-- ====================================================================
-- 4. RLS, GRANTS & TENANT KEY GUARDS
-- ====================================================================
ALTER TABLE public.suppliers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.purchases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.purchase_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;

REVOKE ALL PRIVILEGES ON TABLE
    public.suppliers, public.purchases, public.purchase_items, public.expenses
FROM PUBLIC, anon, authenticated, service_role;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
    public.suppliers, public.purchases, public.purchase_items, public.expenses
TO authenticated;

CREATE POLICY qelanto_suppliers_select ON public.suppliers
    FOR SELECT TO authenticated USING (public.user_has_business_access(business_id));
CREATE POLICY qelanto_suppliers_insert ON public.suppliers
    FOR INSERT TO authenticated WITH CHECK (public.user_has_business_access(business_id));
CREATE POLICY qelanto_suppliers_update ON public.suppliers
    FOR UPDATE TO authenticated
    USING (public.user_has_business_access(business_id))
    WITH CHECK (public.user_has_business_access(business_id));
CREATE POLICY qelanto_suppliers_delete ON public.suppliers
    FOR DELETE TO authenticated USING (public.user_has_business_access(business_id));

CREATE POLICY qelanto_purchases_select ON public.purchases
    FOR SELECT TO authenticated USING (public.user_has_business_access(business_id));
CREATE POLICY qelanto_purchases_insert ON public.purchases
    FOR INSERT TO authenticated WITH CHECK (public.user_has_business_access(business_id));
CREATE POLICY qelanto_purchases_update ON public.purchases
    FOR UPDATE TO authenticated
    USING (public.user_has_business_access(business_id))
    WITH CHECK (public.user_has_business_access(business_id));
CREATE POLICY qelanto_purchases_delete ON public.purchases
    FOR DELETE TO authenticated USING (public.user_has_business_access(business_id));

CREATE POLICY qelanto_purchase_items_select ON public.purchase_items
    FOR SELECT TO authenticated USING (public.user_has_business_access(business_id));
CREATE POLICY qelanto_purchase_items_insert ON public.purchase_items
    FOR INSERT TO authenticated WITH CHECK (public.user_has_business_access(business_id));
CREATE POLICY qelanto_purchase_items_delete ON public.purchase_items
    FOR DELETE TO authenticated USING (public.user_has_business_access(business_id));

CREATE POLICY qelanto_expenses_select ON public.expenses
    FOR SELECT TO authenticated USING (public.user_has_business_access(business_id));
CREATE POLICY qelanto_expenses_insert ON public.expenses
    FOR INSERT TO authenticated WITH CHECK (public.user_has_business_access(business_id));
CREATE POLICY qelanto_expenses_update ON public.expenses
    FOR UPDATE TO authenticated
    USING (public.user_has_business_access(business_id))
    WITH CHECK (public.user_has_business_access(business_id));
CREATE POLICY qelanto_expenses_delete ON public.expenses
    FOR DELETE TO authenticated USING (public.user_has_business_access(business_id));

-- ====================================================================
-- 5. ATOMIC PURCHASE CREATION & CANCELLATION RPCS
-- ====================================================================
CREATE OR REPLACE FUNCTION public.create_purchase_atomic(
    p_business_id UUID,
    p_supplier_id UUID,
    p_purchase_date DATE DEFAULT CURRENT_DATE,
    p_discount_amount NUMERIC DEFAULT 0,
    p_tax_rate NUMERIC DEFAULT 0,
    p_amount_paid NUMERIC DEFAULT 0,
    p_notes TEXT DEFAULT NULL,
    p_items JSONB DEFAULT '[]'::JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
    current_user_id UUID;
    v_purchase_id UUID;
    v_purchase_number TEXT;
    v_subtotal NUMERIC(12,2) := 0;
    v_discount NUMERIC(12,2);
    v_tax_rate NUMERIC(5,2);
    v_tax_amount NUMERIC(12,2);
    v_grand_total NUMERIC(12,2);
    v_paid NUMERIC(12,2);
    v_payment_status TEXT;
    v_item JSONB;
    v_product RECORD;
    v_qty INTEGER;
    v_cost NUMERIC(12,2);
    v_line_total NUMERIC(12,2);
BEGIN
    current_user_id := auth.uid();
    IF current_user_id IS NULL THEN
        RAISE EXCEPTION 'Authentication required.' USING ERRCODE = '42501';
    END IF;

    IF NOT public.user_has_business_access(p_business_id) THEN
        RAISE EXCEPTION 'Access denied for this business.' USING ERRCODE = '42501';
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM public.suppliers s
        WHERE s.id = p_supplier_id AND s.business_id = p_business_id
    ) THEN
        RAISE EXCEPTION 'Supplier does not belong to this business.' USING ERRCODE = '22023';
    END IF;

    IF p_items IS NULL OR pg_catalog.jsonb_array_length(p_items) = 0 THEN
        RAISE EXCEPTION 'At least one purchase item is required.' USING ERRCODE = '22023';
    END IF;

    v_discount := GREATEST(COALESCE(p_discount_amount, 0), 0);
    v_tax_rate := LEAST(GREATEST(COALESCE(p_tax_rate, 0), 0), 100);

    -- First pass: lock products and compute subtotal
    FOR v_item IN SELECT * FROM pg_catalog.jsonb_array_elements(p_items) LOOP
        v_qty := (v_item->>'quantity')::INTEGER;
        v_cost := (v_item->>'unit_cost')::NUMERIC(12,2);
        IF v_qty IS NULL OR v_qty <= 0 OR v_cost IS NULL OR v_cost < 0 THEN
            RAISE EXCEPTION 'Invalid item quantity or unit cost.' USING ERRCODE = '22023';
        END IF;

        SELECT id, name, sku, stock_quantity
          INTO v_product
          FROM public.products
         WHERE id = (v_item->>'product_id')::UUID
           AND business_id = p_business_id
           FOR UPDATE;

        IF NOT FOUND THEN
            RAISE EXCEPTION 'Product not found in this business.' USING ERRCODE = '22023';
        END IF;

        v_subtotal := v_subtotal + ROUND(v_qty * v_cost, 2);
    END LOOP;

    v_discount := LEAST(v_discount, v_subtotal);
    v_tax_amount := ROUND((v_subtotal - v_discount) * (v_tax_rate / 100.0), 2);
    v_grand_total := ROUND((v_subtotal - v_discount) + v_tax_amount, 2);
    v_paid := LEAST(GREATEST(COALESCE(p_amount_paid, 0), 0), v_grand_total);

    IF v_paid >= v_grand_total AND v_grand_total > 0 THEN
        v_payment_status := 'paid';
    ELSIF v_paid > 0 THEN
        v_payment_status := 'partial';
    ELSE
        v_payment_status := 'unpaid';
    END IF;

    v_purchase_id := pg_catalog.gen_random_uuid();
    v_purchase_number := 'PUR-' || pg_catalog.to_char(pg_catalog.now(), 'YYYYMMDD') || '-' || pg_catalog.upper(pg_catalog.substr(v_purchase_id::TEXT, 1, 6));

    INSERT INTO public.purchases (
        id, business_id, supplier_id, purchase_number, purchase_date,
        subtotal, discount_amount, tax_rate, tax_amount, grand_total,
        amount_paid, payment_status, status, notes, created_by
    )
    VALUES (
        v_purchase_id, p_business_id, p_supplier_id, v_purchase_number, COALESCE(p_purchase_date, CURRENT_DATE),
        v_subtotal, v_discount, v_tax_rate, v_tax_amount, v_grand_total,
        v_paid, v_payment_status, 'received', NULLIF(pg_catalog.btrim(p_notes), ''), current_user_id
    );

    -- Second pass: insert items, increment stock, record inventory movements
    FOR v_item IN SELECT * FROM pg_catalog.jsonb_array_elements(p_items) LOOP
        v_qty := (v_item->>'quantity')::INTEGER;
        v_cost := (v_item->>'unit_cost')::NUMERIC(12,2);
        v_line_total := ROUND(v_qty * v_cost, 2);

        SELECT id, name, sku, stock_quantity
          INTO v_product
          FROM public.products
         WHERE id = (v_item->>'product_id')::UUID
           AND business_id = p_business_id;

        INSERT INTO public.purchase_items (
            business_id, purchase_id, product_id, product_name_snapshot,
            sku_snapshot, quantity, unit_cost, line_total
        )
        VALUES (
            p_business_id, v_purchase_id, v_product.id, v_product.name,
            v_product.sku, v_qty, v_cost, v_line_total
        );

        UPDATE public.products
           SET stock_quantity = v_product.stock_quantity + v_qty,
               purchase_price = v_cost,
               updated_at = pg_catalog.now()
         WHERE id = v_product.id
           AND business_id = p_business_id;

        INSERT INTO public.inventory_movements (
            business_id, product_id, type, quantity_delta,
            previous_stock, new_stock, notes
        )
        VALUES (
            p_business_id, v_product.id, 'purchase', v_qty,
            v_product.stock_quantity, v_product.stock_quantity + v_qty,
            'Purchase ' || v_purchase_number
        );
    END LOOP;

    RETURN pg_catalog.jsonb_build_object(
        'success', TRUE,
        'purchase_id', v_purchase_id,
        'purchase_number', v_purchase_number,
        'grand_total', v_grand_total,
        'payment_status', v_payment_status
    );
END;
$$;

ALTER FUNCTION public.create_purchase_atomic(UUID, UUID, DATE, NUMERIC, NUMERIC, NUMERIC, TEXT, JSONB) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.create_purchase_atomic(UUID, UUID, DATE, NUMERIC, NUMERIC, NUMERIC, TEXT, JSONB) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_purchase_atomic(UUID, UUID, DATE, NUMERIC, NUMERIC, NUMERIC, TEXT, JSONB) TO authenticated;

CREATE OR REPLACE FUNCTION public.cancel_purchase_atomic(
    p_business_id UUID,
    p_purchase_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
    current_user_id UUID;
    v_purchase RECORD;
    v_item RECORD;
    v_product RECORD;
BEGIN
    current_user_id := auth.uid();
    IF current_user_id IS NULL THEN
        RAISE EXCEPTION 'Authentication required.' USING ERRCODE = '42501';
    END IF;

    IF NOT public.user_has_business_access(p_business_id) THEN
        RAISE EXCEPTION 'Access denied for this business.' USING ERRCODE = '42501';
    END IF;

    SELECT * INTO v_purchase
      FROM public.purchases
     WHERE id = p_purchase_id
       AND business_id = p_business_id
       FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Purchase not found.' USING ERRCODE = '22023';
    END IF;

    IF v_purchase.status = 'cancelled' THEN
        RAISE EXCEPTION 'Purchase is already cancelled.' USING ERRCODE = '22023';
    END IF;

    FOR v_item IN
        SELECT * FROM public.purchase_items
         WHERE purchase_id = p_purchase_id AND business_id = p_business_id
    LOOP
        SELECT id, stock_quantity INTO v_product
          FROM public.products
         WHERE id = v_item.product_id AND business_id = p_business_id
         FOR UPDATE;

        IF FOUND THEN
            UPDATE public.products
               SET stock_quantity = GREATEST(v_product.stock_quantity - v_item.quantity, 0),
                   updated_at = pg_catalog.now()
             WHERE id = v_product.id AND business_id = p_business_id;

            INSERT INTO public.inventory_movements (
                business_id, product_id, type, quantity_delta,
                previous_stock, new_stock, notes
            )
            VALUES (
                p_business_id, v_product.id, 'purchase_reversal', -v_item.quantity,
                v_product.stock_quantity, GREATEST(v_product.stock_quantity - v_item.quantity, 0),
                'Cancelled Purchase ' || v_purchase.purchase_number
            );
        END IF;
    END LOOP;

    UPDATE public.purchases
       SET status = 'cancelled',
           payment_status = 'unpaid',
           amount_paid = 0,
           updated_at = pg_catalog.now()
     WHERE id = p_purchase_id AND business_id = p_business_id;

    RETURN pg_catalog.jsonb_build_object('success', TRUE, 'purchase_id', p_purchase_id);
END;
$$;

ALTER FUNCTION public.cancel_purchase_atomic(UUID, UUID) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.cancel_purchase_atomic(UUID, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cancel_purchase_atomic(UUID, UUID) TO authenticated;

NOTIFY pgrst, 'reload schema';

COMMIT;
