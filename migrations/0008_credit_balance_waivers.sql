-- MAISON JB — traceable credit-balance waivers.
-- Apply manually to a Neon branch first, verify the resulting schema, then promote through the normal migration process.
ALTER TABLE sales_orders
  ADD COLUMN IF NOT EXISTS waived_minor BIGINT NOT NULL DEFAULT 0
  CHECK (waived_minor >= 0);

DO $$
DECLARE
  existing_check RECORD;
BEGIN
  FOR existing_check IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'sales_orders'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) ILIKE '%paid_minor%'
      AND pg_get_constraintdef(oid) ILIKE '%balance_minor%'
      AND pg_get_constraintdef(oid) ILIKE '%total_minor%'
  LOOP
    EXECUTE format('ALTER TABLE sales_orders DROP CONSTRAINT %I', existing_check.conname);
  END LOOP;
END $$;

ALTER TABLE sales_orders
  ADD CONSTRAINT sales_orders_receivable_balance_check
  CHECK (paid_minor + balance_minor + waived_minor = total_minor);

CREATE TABLE IF NOT EXISTS sales_order_adjustments (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES sales_orders(id) ON DELETE RESTRICT,
  adjustment_type TEXT NOT NULL CHECK (adjustment_type IN ('waiver')),
  amount_minor BIGINT NOT NULL CHECK (amount_minor > 0),
  reason TEXT NOT NULL CHECK (length(btrim(reason)) BETWEEN 3 AND 300),
  adjusted_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_sales_order_adjustments_order_date
  ON sales_order_adjustments(order_id, adjusted_at DESC, created_at DESC);
