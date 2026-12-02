-- Perfumería JB — Historical exchange-rate snapshots for supplier purchases.
-- Existing orders retain their original currency and are backfilled at 1:1 in that currency.
-- New orders persist the actual base-currency conversion used to value incoming stock.

ALTER TABLE purchase_orders
  ADD COLUMN IF NOT EXISTS base_currency_code TEXT REFERENCES currencies(code),
  ADD COLUMN IF NOT EXISTS exchange_rate NUMERIC(20,10),
  ADD COLUMN IF NOT EXISTS base_subtotal_minor BIGINT,
  ADD COLUMN IF NOT EXISTS base_discount_minor BIGINT,
  ADD COLUMN IF NOT EXISTS base_total_minor BIGINT;

UPDATE purchase_orders
SET base_currency_code = currency_code,
    exchange_rate = 1,
    base_subtotal_minor = subtotal_minor,
    base_discount_minor = discount_minor,
    base_total_minor = total_minor
WHERE base_currency_code IS NULL
   OR exchange_rate IS NULL
   OR base_subtotal_minor IS NULL
   OR base_discount_minor IS NULL
   OR base_total_minor IS NULL;

ALTER TABLE purchase_orders
  ALTER COLUMN base_currency_code SET NOT NULL,
  ALTER COLUMN exchange_rate SET NOT NULL,
  ALTER COLUMN base_subtotal_minor SET NOT NULL,
  ALTER COLUMN base_discount_minor SET NOT NULL,
  ALTER COLUMN base_total_minor SET NOT NULL;

ALTER TABLE purchase_orders
  DROP CONSTRAINT IF EXISTS purchase_orders_exchange_rate_positive,
  DROP CONSTRAINT IF EXISTS purchase_orders_base_totals_valid;

ALTER TABLE purchase_orders
  ADD CONSTRAINT purchase_orders_exchange_rate_positive CHECK (exchange_rate > 0),
  ADD CONSTRAINT purchase_orders_base_totals_valid CHECK (
    base_subtotal_minor >= 0
    AND base_discount_minor >= 0
    AND base_total_minor >= 0
    AND base_discount_minor <= base_subtotal_minor
    AND base_total_minor = base_subtotal_minor - base_discount_minor
  );

ALTER TABLE purchase_order_items
  ADD COLUMN IF NOT EXISTS unit_cost_base_minor BIGINT,
  ADD COLUMN IF NOT EXISTS line_total_base_minor BIGINT;

-- Historical cost rows retain their original transaction currency. No retrospective
-- market rate is fabricated during this migration.
UPDATE purchase_order_items
SET unit_cost_base_minor = unit_cost_minor,
    line_total_base_minor = line_total_minor
WHERE unit_cost_base_minor IS NULL OR line_total_base_minor IS NULL;

ALTER TABLE purchase_order_items
  ALTER COLUMN unit_cost_base_minor SET NOT NULL,
  ALTER COLUMN line_total_base_minor SET NOT NULL;

ALTER TABLE purchase_order_items
  DROP CONSTRAINT IF EXISTS purchase_order_items_base_line_total_valid;

ALTER TABLE purchase_order_items
  ADD CONSTRAINT purchase_order_items_base_line_total_valid CHECK (
    unit_cost_base_minor >= 0
    AND line_total_base_minor >= 0
    AND line_total_base_minor = quantity * unit_cost_base_minor
  );
