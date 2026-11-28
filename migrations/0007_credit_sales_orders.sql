-- Perfumería JB — order-level cart sales, combo pricing and credit receivables.
-- Apply manually after reviewing; never run automatically against Neon.
CREATE TABLE IF NOT EXISTS sales_orders (
  id TEXT PRIMARY KEY,
  customer_id TEXT REFERENCES customers(id) ON DELETE RESTRICT,
  currency_code TEXT NOT NULL REFERENCES currencies(code),
  payment_type TEXT NOT NULL CHECK (payment_type IN ('cash', 'credit')),
  subtotal_minor BIGINT NOT NULL CHECK (subtotal_minor >= 0),
  discount_minor BIGINT NOT NULL DEFAULT 0 CHECK (discount_minor >= 0),
  total_minor BIGINT NOT NULL CHECK (total_minor >= 0),
  paid_minor BIGINT NOT NULL DEFAULT 0 CHECK (paid_minor >= 0),
  balance_minor BIGINT NOT NULL DEFAULT 0 CHECK (balance_minor >= 0),
  extra_expense_minor BIGINT NOT NULL DEFAULT 0 CHECK (extra_expense_minor >= 0),
  due_date TEXT,
  sold_at TEXT NOT NULL,
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  CHECK (discount_minor <= subtotal_minor),
  CHECK (total_minor = subtotal_minor - discount_minor),
  CHECK (paid_minor + balance_minor = total_minor),
  CHECK (payment_type <> 'cash' OR (paid_minor = total_minor AND balance_minor = 0)),
  CHECK (payment_type <> 'credit' OR customer_id IS NOT NULL),
  CHECK (balance_minor = 0 OR (payment_type = 'credit' AND due_date IS NOT NULL))
);

CREATE TABLE IF NOT EXISTS sales_order_items (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES sales_orders(id) ON DELETE CASCADE,
  product_id TEXT REFERENCES products(id) ON DELETE SET NULL,
  product_name TEXT NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity BETWEEN 1 AND 100000),
  currency_code TEXT NOT NULL REFERENCES currencies(code),
  unit_sale_minor BIGINT NOT NULL CHECK (unit_sale_minor >= 0),
  unit_cost_minor BIGINT NOT NULL CHECK (unit_cost_minor >= 0),
  stock_deducted SMALLINT NOT NULL DEFAULT 0 CHECK (stock_deducted IN (0, 1)),
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sales_order_payments (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES sales_orders(id) ON DELETE RESTRICT,
  amount_minor BIGINT NOT NULL CHECK (amount_minor > 0),
  payment_method TEXT NOT NULL CHECK (payment_method IN ('cash', 'transfer', 'card', 'other')),
  payment_kind TEXT NOT NULL CHECK (payment_kind IN ('initial', 'installment')),
  paid_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_sales_orders_customer_date ON sales_orders(customer_id, sold_at DESC);
CREATE INDEX IF NOT EXISTS idx_sales_orders_payment_balance ON sales_orders(payment_type, balance_minor, due_date);
CREATE INDEX IF NOT EXISTS idx_sales_order_items_order ON sales_order_items(order_id);
CREATE INDEX IF NOT EXISTS idx_sales_order_items_product ON sales_order_items(product_id);
CREATE INDEX IF NOT EXISTS idx_sales_order_payments_order_date ON sales_order_payments(order_id, paid_at DESC);
