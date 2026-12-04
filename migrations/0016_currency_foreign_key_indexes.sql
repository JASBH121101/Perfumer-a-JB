-- Perfumería JB — indexes supporting currency foreign-key lookups.
-- PostgreSQL does not automatically index referencing columns.
-- Safe to apply online; review and apply manually to Neon after approval.

CREATE INDEX IF NOT EXISTS idx_sales_orders_currency_code
  ON sales_orders (currency_code);

CREATE INDEX IF NOT EXISTS idx_sales_order_items_currency_code
  ON sales_order_items (currency_code);

CREATE INDEX IF NOT EXISTS idx_suppliers_currency_code
  ON suppliers (currency_code);

CREATE INDEX IF NOT EXISTS idx_purchase_orders_currency_code
  ON purchase_orders (currency_code);

CREATE INDEX IF NOT EXISTS idx_operating_expenses_currency_code
  ON operating_expenses (currency_code);

CREATE INDEX IF NOT EXISTS idx_cash_register_movements_currency_code
  ON cash_register_movements (currency_code);
