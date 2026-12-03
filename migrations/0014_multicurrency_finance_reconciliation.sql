-- Perfumería JB — multi-currency operating expenses and auditable cash method.
-- Review and apply manually to Neon only after QA and explicit approval.
-- Existing expenses retain their original currency and an unknown payment method;
-- no historical exchange rate or payment channel is fabricated.
-- Supplier payment rows that predate these snapshots also remain unconverted:
-- the purchase invoice rate is not assumed to be the settlement-date rate.

ALTER TABLE purchase_order_payments
  ADD COLUMN IF NOT EXISTS base_currency_code TEXT REFERENCES currencies(code),
  ADD COLUMN IF NOT EXISTS base_amount_minor BIGINT,
  ADD COLUMN IF NOT EXISTS exchange_rate_to_base NUMERIC(20,10);

ALTER TABLE purchase_order_payments
  DROP CONSTRAINT IF EXISTS purchase_order_payments_base_snapshot_valid;

ALTER TABLE purchase_order_payments
  ADD CONSTRAINT purchase_order_payments_base_snapshot_valid
    CHECK (
      (base_currency_code IS NULL AND base_amount_minor IS NULL AND exchange_rate_to_base IS NULL)
      OR (
        base_currency_code IS NOT NULL AND base_amount_minor IS NOT NULL
        AND base_amount_minor >= 0 AND exchange_rate_to_base IS NOT NULL
        AND exchange_rate_to_base > 0
      )
    );

CREATE INDEX IF NOT EXISTS idx_purchase_order_payments_base_currency_date
  ON purchase_order_payments (base_currency_code, paid_at DESC);

ALTER TABLE operating_expenses
  ADD COLUMN IF NOT EXISTS payment_method TEXT NOT NULL DEFAULT 'other',
  ADD COLUMN IF NOT EXISTS base_currency_code TEXT REFERENCES currencies(code),
  ADD COLUMN IF NOT EXISTS base_amount_minor BIGINT,
  ADD COLUMN IF NOT EXISTS exchange_rate_to_base NUMERIC(20,10);

ALTER TABLE operating_expenses
  DROP CONSTRAINT IF EXISTS operating_expenses_payment_method_valid,
  DROP CONSTRAINT IF EXISTS operating_expenses_base_snapshot_valid;

ALTER TABLE operating_expenses
  ADD CONSTRAINT operating_expenses_payment_method_valid
    CHECK (payment_method IN ('cash', 'transfer', 'card', 'other')),
  ADD CONSTRAINT operating_expenses_base_snapshot_valid
    CHECK (
      (base_currency_code IS NULL AND base_amount_minor IS NULL AND exchange_rate_to_base IS NULL)
      OR (
        base_currency_code IS NOT NULL AND base_amount_minor IS NOT NULL
        AND base_amount_minor >= 0 AND exchange_rate_to_base IS NOT NULL
        AND exchange_rate_to_base > 0
      )
    );

CREATE INDEX IF NOT EXISTS idx_operating_expenses_payment_method_date
  ON operating_expenses (payment_method, expense_date DESC);

CREATE INDEX IF NOT EXISTS idx_operating_expenses_base_currency_date
  ON operating_expenses (base_currency_code, expense_date DESC);
