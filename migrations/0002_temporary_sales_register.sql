-- Temporary lightweight sales register for Perfumería JB.
-- Apply only after reviewing and approving this migration; never run automatically.
CREATE TABLE IF NOT EXISTS sales (
  id TEXT PRIMARY KEY,
  product_id TEXT REFERENCES products(id) ON DELETE SET NULL,
  product_name TEXT NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity BETWEEN 1 AND 100000),
  currency_code TEXT NOT NULL REFERENCES currencies(code),
  unit_sale_minor BIGINT NOT NULL CHECK (unit_sale_minor >= 0),
  unit_cost_minor BIGINT NOT NULL CHECK (unit_cost_minor >= 0),
  extra_expense_minor BIGINT NOT NULL DEFAULT 0 CHECK (extra_expense_minor >= 0),
  sold_at TEXT NOT NULL,
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sales_product_id ON sales(product_id);
CREATE INDEX IF NOT EXISTS idx_sales_sold_at ON sales(sold_at DESC);
CREATE INDEX IF NOT EXISTS idx_sales_currency_date ON sales(currency_code, sold_at DESC);
