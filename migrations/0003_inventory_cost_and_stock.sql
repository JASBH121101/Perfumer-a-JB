-- Add purchase cost and live stock to products; retain all existing catalog and sales rows.
ALTER TABLE products
  ADD COLUMN IF NOT EXISTS purchase_cost_minor BIGINT NOT NULL DEFAULT 0
    CHECK (purchase_cost_minor >= 0),
  ADD COLUMN IF NOT EXISTS purchase_cost_currency_code TEXT NOT NULL DEFAULT 'USD'
    REFERENCES currencies(code) ON UPDATE CASCADE,
  ADD COLUMN IF NOT EXISTS stock_quantity INTEGER NOT NULL DEFAULT 0
    CHECK (stock_quantity >= 0 AND stock_quantity <= 1000000);

ALTER TABLE sales
  ADD COLUMN IF NOT EXISTS stock_deducted SMALLINT NOT NULL DEFAULT 0
    CHECK (stock_deducted IN (0, 1));

CREATE INDEX IF NOT EXISTS idx_products_stock_quantity ON products(stock_quantity);
