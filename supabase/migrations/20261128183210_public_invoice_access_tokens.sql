-- Public invoice links are bearer capabilities. Only token hashes are stored;
-- invoice and related-table RLS policies remain unchanged.
CREATE TABLE public.invoice_public_access_tokens (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    invoice_id UUID NOT NULL,
    business_id UUID NOT NULL,
    token_hash TEXT NOT NULL UNIQUE
        CHECK (
            pg_catalog.octet_length(token_hash) = 64
            AND token_hash ~ '^[0-9a-f]{64}$'
        ),
    expires_at TIMESTAMPTZ NOT NULL,
    revoked_at TIMESTAMPTZ,
    created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT invoice_public_access_expiry_after_creation
        CHECK (expires_at > created_at),
    CONSTRAINT invoice_public_access_invoice_business_fk
        FOREIGN KEY (business_id, invoice_id)
        REFERENCES public.invoices (business_id, id)
        ON DELETE CASCADE
);

COMMENT ON TABLE public.invoice_public_access_tokens IS
    'Private bearer-token hashes for narrowly scoped public invoice reads. Plaintext tokens must never be stored.';
COMMENT ON COLUMN public.invoice_public_access_tokens.token_hash IS
    'Lowercase hexadecimal SHA-256 digest of a high-entropy application-generated token.';
COMMENT ON COLUMN public.invoice_public_access_tokens.business_id IS
    'Copied from the referenced invoice and constrained by a composite foreign key to prevent cross-business binding.';

CREATE UNIQUE INDEX invoice_public_access_one_unrevoked_token_per_invoice_idx
    ON public.invoice_public_access_tokens (invoice_id)
    WHERE revoked_at IS NULL;

ALTER TABLE public.invoice_public_access_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invoice_public_access_tokens OWNER TO postgres;

-- No role, including authenticated users and service_role, gets direct table
-- access. The narrowly scoped SECURITY DEFINER functions below are the only API.
REVOKE ALL PRIVILEGES ON TABLE public.invoice_public_access_tokens
    FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION public.issue_public_invoice_access_token(
    p_invoice_id UUID,
    p_token_hash TEXT,
    p_expires_at TIMESTAMPTZ
)
RETURNS TIMESTAMPTZ
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_business_id UUID;
BEGIN
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Invoice not found or access denied'
            USING ERRCODE = '42501';
    END IF;

    IF p_token_hash IS NULL
       OR pg_catalog.octet_length(p_token_hash) <> 64
       OR p_token_hash !~ '^[0-9a-f]{64}$'
       OR p_expires_at IS NULL
       OR p_expires_at <= pg_catalog.statement_timestamp()
       OR p_expires_at > pg_catalog.statement_timestamp() + INTERVAL '4320 hours' THEN
        RAISE EXCEPTION 'Invalid public invoice token data'
            USING ERRCODE = '22023';
    END IF;

    -- Derive the business from the invoice and authorize before locking or
    -- changing token rows. Do not accept a caller-supplied business ID.
    SELECT invoice.business_id
      INTO v_business_id
      FROM public.invoices AS invoice
     WHERE invoice.id = p_invoice_id
        AND public.user_can_manage_business_members(invoice.business_id)
        AND invoice.status <> 'cancelled'
        AND invoice.payment_status <> 'cancelled'
     FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Invoice not found or access denied'
            USING ERRCODE = '42501';
    END IF;

    -- The invoice row lock serializes token replacement for this invoice.
    UPDATE public.invoice_public_access_tokens AS access_token
       SET revoked_at = pg_catalog.statement_timestamp()
     WHERE access_token.invoice_id = p_invoice_id
       AND access_token.revoked_at IS NULL;

    INSERT INTO public.invoice_public_access_tokens (
        invoice_id,
        business_id,
        token_hash,
        expires_at,
        created_by
    )
    VALUES (
        p_invoice_id,
        v_business_id,
        p_token_hash,
        p_expires_at,
        auth.uid()
    );

    -- Return only the expiry; the application retains and delivers the
    -- plaintext token it generated. The database never receives that token.
    RETURN p_expires_at;
END;
$$;

ALTER FUNCTION public.issue_public_invoice_access_token(UUID, TEXT, TIMESTAMPTZ)
    OWNER TO postgres;
REVOKE ALL ON FUNCTION public.issue_public_invoice_access_token(UUID, TEXT, TIMESTAMPTZ)
    FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.issue_public_invoice_access_token(UUID, TEXT, TIMESTAMPTZ)
    TO authenticated;

COMMENT ON FUNCTION public.issue_public_invoice_access_token(UUID, TEXT, TIMESTAMPTZ) IS
    'Issues/replaces one invoice-bound public token for an authenticated business owner/admin; accepts only a SHA-256 hex hash, rejects canceled invoices, and limits expiry to 180 days.';

CREATE FUNCTION public.revoke_public_invoice_access_token(
    p_invoice_id UUID
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_business_id UUID;
BEGIN
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Invoice not found or access denied'
            USING ERRCODE = '42501';
    END IF;

    SELECT invoice.business_id
      INTO v_business_id
      FROM public.invoices AS invoice
     WHERE invoice.id = p_invoice_id
        AND public.user_can_manage_business_members(invoice.business_id)
     FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Invoice not found or access denied'
            USING ERRCODE = '42501';
    END IF;

    UPDATE public.invoice_public_access_tokens AS access_token
       SET revoked_at = pg_catalog.statement_timestamp()
     WHERE access_token.invoice_id = p_invoice_id
       AND access_token.revoked_at IS NULL;

    RETURN FOUND;
END;
$$;

ALTER FUNCTION public.revoke_public_invoice_access_token(UUID)
    OWNER TO postgres;
REVOKE ALL ON FUNCTION public.revoke_public_invoice_access_token(UUID)
    FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.revoke_public_invoice_access_token(UUID)
    TO authenticated;

COMMENT ON FUNCTION public.revoke_public_invoice_access_token(UUID) IS
    'Revokes the active public invoice token after verifying the caller is an owner/admin of the invoice business.';

CREATE FUNCTION public.get_public_invoice_by_token_hash(
    p_token_hash TEXT
)
RETURNS JSONB
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
    SELECT pg_catalog.jsonb_build_object(
        'invoice_number', invoice.invoice_number,
        'invoice_date', invoice.created_at,
        'business', pg_catalog.jsonb_build_object(
            'name', business.name,
            'phone', COALESCE(branch.phone, business.phone),
            'address', COALESCE(branch.address, business.address),
            'city', business.city,
            'state', business.state,
            'pincode', business.pincode,
            'gstin', business.gstin
        ),
        'customer_name', invoice.customer_name_snapshot,
        'items', COALESCE(
            (
                SELECT pg_catalog.jsonb_agg(
                    pg_catalog.jsonb_build_object(
                        'name', item.product_name_snapshot,
                        'quantity', item.quantity,
                        'unit_price', item.unit_price,
                        'total_price', item.total_price
                    )
                    ORDER BY item.created_at, item.id
                )
                  FROM public.invoice_items AS item
                 WHERE item.invoice_id = invoice.id
            ),
            '[]'::JSONB
        ),
        'subtotal', invoice.subtotal,
        'discount_amount', invoice.discount_amount,
        'tax_amount', invoice.tax_amount,
        'tax_rate', invoice.tax_rate,
        'grand_total', invoice.grand_total
    )
      FROM public.invoice_public_access_tokens AS access_token
      JOIN public.invoices AS invoice
        ON invoice.id = access_token.invoice_id
       AND invoice.business_id = access_token.business_id
      JOIN public.businesses AS business
        ON business.id = invoice.business_id
      LEFT JOIN public.branches AS branch
        ON branch.id = invoice.branch_id
       AND branch.business_id = invoice.business_id
     WHERE p_token_hash IS NOT NULL
       AND pg_catalog.octet_length(p_token_hash) = 64
       AND p_token_hash ~ '^[0-9a-f]{64}$'
       AND access_token.token_hash = p_token_hash
       AND access_token.revoked_at IS NULL
       AND access_token.expires_at > pg_catalog.statement_timestamp()
       AND invoice.status <> 'cancelled'
       AND invoice.payment_status <> 'cancelled'
     LIMIT 1;
$$;

ALTER FUNCTION public.get_public_invoice_by_token_hash(TEXT)
    OWNER TO postgres;
REVOKE ALL ON FUNCTION public.get_public_invoice_by_token_hash(TEXT)
    FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_public_invoice_by_token_hash(TEXT)
    TO anon, authenticated;

COMMENT ON FUNCTION public.get_public_invoice_by_token_hash(TEXT) IS
    'Read-only public capability lookup; returns only the minimum invoice display projection, or NULL for an invalid, expired, or revoked token.';
