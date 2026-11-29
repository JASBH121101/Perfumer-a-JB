-- Perfumería JB — mark retrospective sales without changing existing sales data.
-- Apply manually after reviewing; do not run automatically against production.
ALTER TABLE sales_orders
  ADD COLUMN IF NOT EXISTS is_historical SMALLINT NOT NULL DEFAULT 0
  CHECK (is_historical IN (0, 1));

CREATE INDEX IF NOT EXISTS idx_sales_orders_historical_date
  ON sales_orders (is_historical, sold_at DESC);
