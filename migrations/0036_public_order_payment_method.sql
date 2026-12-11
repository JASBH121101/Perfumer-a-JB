-- MAISON JB — requested payment method for public order requests.
-- Payment receipts remain a separate verified ledger in public_order_payments.
-- Historical orders keep NULL until their preferred method is known.

ALTER TABLE public_orders
  ADD COLUMN IF NOT EXISTS payment_method TEXT;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'public_orders_payment_method_check'
      AND conrelid = 'public_orders'::regclass
  ) THEN
    ALTER TABLE public_orders
      ADD CONSTRAINT public_orders_payment_method_check
      CHECK (payment_method IS NULL OR payment_method IN ('transfer', 'cash_on_delivery'));
  END IF;
END;
$$;

CREATE INDEX IF NOT EXISTS idx_public_orders_payment_method_created
  ON public_orders (payment_method, created_at DESC);
