-- MAISON JB — allow purchase orders to capture products before catalog registration.
-- Provisional lines are permitted only on reserved orders by the application layer.
-- They must be linked to an existing catalog product before receipt and stock intake.
ALTER TABLE public.purchase_order_items
  ALTER COLUMN product_id DROP NOT NULL;

COMMENT ON COLUMN public.purchase_order_items.product_id IS
  'Nullable only while a reserved purchase line awaits catalog registration and product linkage at receipt.';
