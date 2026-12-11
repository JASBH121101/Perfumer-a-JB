-- MAISON JB — bind online orders to the authenticated customer account that submitted them.
-- Guest orders remain unlinked. Do not infer ownership from unverified email or phone values.
-- This protects order history and verified-purchase reviews from account impersonation.

ALTER TABLE public_orders
  ADD COLUMN IF NOT EXISTS customer_account_id TEXT;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'public_orders_customer_account_fk'
      AND conrelid = 'public_orders'::regclass
  ) THEN
    ALTER TABLE public_orders
      ADD CONSTRAINT public_orders_customer_account_fk
      FOREIGN KEY (customer_account_id)
      REFERENCES customer_accounts(id)
      ON DELETE SET NULL;
  END IF;
END;
$$;

CREATE INDEX IF NOT EXISTS idx_public_orders_customer_account_created
  ON public_orders (customer_account_id, created_at DESC)
  WHERE customer_account_id IS NOT NULL;
