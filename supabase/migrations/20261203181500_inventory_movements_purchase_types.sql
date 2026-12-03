-- QELANTO BUSINESS OS - ALLOW PURCHASE & REVERSAL IN INVENTORY MOVEMENTS
-- Additive hotfix so create_purchase_atomic ('purchase') and cancel_purchase_atomic
-- ('purchase_reversal') pass public.inventory_movements type validation.

BEGIN;

ALTER TABLE public.inventory_movements
    DROP CONSTRAINT IF EXISTS inventory_movements_type_check;

ALTER TABLE public.inventory_movements
    ADD CONSTRAINT inventory_movements_type_check
    CHECK (type IN ('sale', 'restock', 'adjustment', 'return', 'purchase', 'purchase_reversal'));

NOTIFY pgrst, 'reload schema';

COMMIT;
