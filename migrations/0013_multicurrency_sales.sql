-- Perfumería JB — multi-currency sales, mixed tender and accounting snapshots.
-- Apply manually after review; this migration is never executed automatically against Neon.
-- Legacy payments remain in their original order currency at a 1:1 applied amount.
-- No historical base-currency rate is invented.

ALTER TABLE sales_orders
  ADD COLUMN IF NOT EXISTS base_currency_code TEXT REFERENCES currencies(code),
  ADD COLUMN IF NOT EXISTS base_exchange_rate NUMERIC(20,10),
  ADD COLUMN IF NOT EXISTS base_subtotal_minor BIGINT,
  ADD COLUMN IF NOT EXISTS base_discount_minor BIGINT,
  ADD COLUMN IF NOT EXISTS base_total_minor BIGINT,
  ADD COLUMN IF NOT EXISTS base_extra_expense_minor BIGINT,
  ADD COLUMN IF NOT EXISTS base_received_minor BIGINT;

ALTER TABLE sales_orders
  DROP CONSTRAINT IF EXISTS sales_orders_base_exchange_rate_positive,
  DROP CONSTRAINT IF EXISTS sales_orders_base_totals_valid,
  DROP CONSTRAINT IF EXISTS sales_orders_base_received_nonnegative,
  DROP CONSTRAINT IF EXISTS sales_orders_base_currency_rate_pair,
  DROP CONSTRAINT IF EXISTS sales_orders_base_extra_expense_nonnegative;

ALTER TABLE sales_orders
  ADD CONSTRAINT sales_orders_base_exchange_rate_positive
    CHECK (base_exchange_rate IS NULL OR base_exchange_rate > 0),
  ADD CONSTRAINT sales_orders_base_totals_valid
    CHECK (
      (
        base_subtotal_minor IS NULL AND base_discount_minor IS NULL AND base_total_minor IS NULL
      )
      OR (
        base_subtotal_minor IS NOT NULL AND base_discount_minor IS NOT NULL AND base_total_minor IS NOT NULL
        AND base_subtotal_minor >= 0 AND base_discount_minor >= 0 AND base_total_minor >= 0
        AND base_discount_minor <= base_subtotal_minor
        AND base_total_minor = base_subtotal_minor - base_discount_minor
        AND base_currency_code IS NOT NULL AND base_exchange_rate IS NOT NULL
      )
    ),
  ADD CONSTRAINT sales_orders_base_received_nonnegative
    CHECK (base_received_minor IS NULL OR base_received_minor >= 0),
  ADD CONSTRAINT sales_orders_base_currency_rate_pair
    CHECK (
      (base_currency_code IS NULL AND base_exchange_rate IS NULL)
      OR (base_currency_code IS NOT NULL AND base_exchange_rate IS NOT NULL AND base_exchange_rate > 0)
    ),
  ADD CONSTRAINT sales_orders_base_extra_expense_nonnegative
    CHECK (base_extra_expense_minor IS NULL OR base_extra_expense_minor >= 0);

ALTER TABLE sales_order_items
  ADD COLUMN IF NOT EXISTS base_cost_currency_code TEXT REFERENCES currencies(code),
  ADD COLUMN IF NOT EXISTS base_unit_cost_minor BIGINT;

ALTER TABLE sales_order_items
  DROP CONSTRAINT IF EXISTS sales_order_items_base_cost_snapshot_valid;

ALTER TABLE sales_order_items
  ADD CONSTRAINT sales_order_items_base_cost_snapshot_valid
    CHECK (
      (base_cost_currency_code IS NULL AND base_unit_cost_minor IS NULL)
      OR (base_cost_currency_code IS NOT NULL AND base_unit_cost_minor IS NOT NULL AND base_unit_cost_minor >= 0)
    );

ALTER TABLE sales_order_payments
  ADD COLUMN IF NOT EXISTS tender_currency_code TEXT REFERENCES currencies(code),
  ADD COLUMN IF NOT EXISTS tender_amount_minor BIGINT,
  ADD COLUMN IF NOT EXISTS exchange_rate_to_order NUMERIC(20,10),
  ADD COLUMN IF NOT EXISTS base_currency_code TEXT REFERENCES currencies(code),
  ADD COLUMN IF NOT EXISTS base_amount_minor BIGINT,
  ADD COLUMN IF NOT EXISTS exchange_rate_to_base NUMERIC(20,10);

-- Keep historical payment records in the order currency they were originally recorded in.
UPDATE sales_order_payments p
SET tender_currency_code = o.currency_code,
    tender_amount_minor = p.amount_minor,
    exchange_rate_to_order = 1
FROM sales_orders o
WHERE o.id = p.order_id
  AND (p.tender_currency_code IS NULL
    OR p.tender_amount_minor IS NULL
    OR p.exchange_rate_to_order IS NULL);

ALTER TABLE sales_order_payments
  ALTER COLUMN tender_currency_code SET NOT NULL,
  ALTER COLUMN tender_amount_minor SET NOT NULL,
  ALTER COLUMN exchange_rate_to_order SET NOT NULL;

ALTER TABLE sales_order_payments
  DROP CONSTRAINT IF EXISTS sales_order_payments_tender_amount_valid,
  DROP CONSTRAINT IF EXISTS sales_order_payments_exchange_rates_positive,
  DROP CONSTRAINT IF EXISTS sales_order_payments_base_amount_valid,
  DROP CONSTRAINT IF EXISTS sales_order_payments_base_snapshot_pair;

ALTER TABLE sales_order_payments
  ADD CONSTRAINT sales_order_payments_tender_amount_valid
    CHECK (tender_amount_minor > 0),
  ADD CONSTRAINT sales_order_payments_exchange_rates_positive
    CHECK (exchange_rate_to_order > 0 AND (exchange_rate_to_base IS NULL OR exchange_rate_to_base > 0)),
  ADD CONSTRAINT sales_order_payments_base_amount_valid
    CHECK (base_amount_minor IS NULL OR base_amount_minor >= 0),
  ADD CONSTRAINT sales_order_payments_base_snapshot_pair
    CHECK (
      (base_currency_code IS NULL AND base_amount_minor IS NULL AND exchange_rate_to_base IS NULL)
      OR (base_currency_code IS NOT NULL AND base_amount_minor IS NOT NULL
        AND exchange_rate_to_base IS NOT NULL AND exchange_rate_to_base > 0)
    );

CREATE INDEX IF NOT EXISTS idx_sales_order_payments_tender_currency_date
  ON sales_order_payments(tender_currency_code, paid_at DESC);
