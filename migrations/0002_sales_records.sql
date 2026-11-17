-- Perfumería JB — temporary sales register
-- Apply only after reviewing and approving this migration. This file is not executed by CI.
CREATE TABLE IF NOT EXISTS sales_records (
  id TEXT PRIMARY KEY,
  sold_on TEXT NOT NULL CHECK (sold_on ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}),
  product_id TEXT REFERENCES products(id) ON DELETE SET NULL,
  product_name TEXT NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity BETWEEN 1 AND 100000),
  currency_code TEXT NOT NULL REFERENCES currencies(code),
  unit_sale_minor BIGINT NOT NULL CHECK (unit_sale_minor > 0),
  unit_cost_minor BIGINT NOT NULL CHECK (unit_cost_minor >= 0),
  extra_expense_minor BIGINT NOT NULL DEFAULT 0 CHECK (extra_expense_minor >= 0),
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sales_records_sold_on_currency
  ON sales_records(sold_on, currency_code, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_sales_records_product_id
  ON sales_records(product_id);
),
  product_id TEXT REFERENCES products(id) ON DELETE SET NULL,
  product_name TEXT NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity BETWEEN 1 AND 100000),
  currency_code TEXT NOT NULL REFERENCES currencies(code),
  unit_sale_minor BIGINT NOT NULL CHECK (unit_sale_minor > 0),
  unit_cost_minor BIGINT NOT NULL CHECK (unit_cost_minor >= 0),
  extra_expense_minor BIGINT NOT NULL DEFAULT 0 CHECK (extra_expense_minor >= 0),
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sales_records_sold_on_currency
  ON sales_records(sold_on, currency_code, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_sales_records_product_id
  ON sales_records(product_id);
