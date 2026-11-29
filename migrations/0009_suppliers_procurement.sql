-- Perfumería JB — supplier directory, received procurement and auditable stock intake.
-- Review and apply manually to Neon only after QA and explicit approval.
CREATE TABLE IF NOT EXISTS suppliers (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL CHECK (length(btrim(name)) BETWEEN 2 AND 140),
  contact_name TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  country TEXT NOT NULL DEFAULT 'Nicaragua',
  city TEXT NOT NULL DEFAULT '',
  supplier_type TEXT NOT NULL DEFAULT 'other'
    CHECK (supplier_type IN ('inspired', 'arabic', 'designer', 'niche', 'wholesale', 'other')),
  currency_code TEXT NOT NULL REFERENCES currencies(code),
  payment_terms TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  is_active SMALLINT NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_suppliers_active_name
  ON suppliers (is_active DESC, lower(name), id);
CREATE INDEX IF NOT EXISTS idx_suppliers_phone
  ON suppliers (phone) WHERE phone <> '';

CREATE TABLE IF NOT EXISTS purchase_orders (
  id TEXT PRIMARY KEY,
  supplier_id TEXT NOT NULL REFERENCES suppliers(id) ON DELETE RESTRICT,
  currency_code TEXT NOT NULL REFERENCES currencies(code),
  invoice_number TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'received' CHECK (status IN ('received')),
  subtotal_minor BIGINT NOT NULL CHECK (subtotal_minor >= 0),
  discount_minor BIGINT NOT NULL DEFAULT 0 CHECK (discount_minor >= 0),
  total_minor BIGINT NOT NULL CHECK (total_minor >= 0),
  paid_minor BIGINT NOT NULL DEFAULT 0 CHECK (paid_minor >= 0),
  balance_minor BIGINT NOT NULL DEFAULT 0 CHECK (balance_minor >= 0),
  due_date TEXT,
  purchased_at TEXT NOT NULL,
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  CHECK (discount_minor <= subtotal_minor),
  CHECK (total_minor = subtotal_minor - discount_minor),
  CHECK (paid_minor + balance_minor = total_minor)
);

CREATE TABLE IF NOT EXISTS purchase_order_items (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES purchase_orders(id) ON DELETE CASCADE,
  product_id TEXT NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
  product_name TEXT NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity BETWEEN 1 AND 100000),
  unit_cost_minor BIGINT NOT NULL CHECK (unit_cost_minor >= 0),
  line_total_minor BIGINT NOT NULL CHECK (line_total_minor >= 0),
  created_at TEXT NOT NULL,
  CHECK (line_total_minor = quantity * unit_cost_minor)
);

CREATE TABLE IF NOT EXISTS purchase_order_payments (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES purchase_orders(id) ON DELETE RESTRICT,
  amount_minor BIGINT NOT NULL CHECK (amount_minor > 0),
  payment_method TEXT NOT NULL CHECK (payment_method IN ('cash', 'transfer', 'card', 'other')),
  paid_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_purchase_orders_supplier_date
  ON purchase_orders (supplier_id, purchased_at DESC);
CREATE INDEX IF NOT EXISTS idx_purchase_orders_balance
  ON purchase_orders (balance_minor, due_date);
CREATE INDEX IF NOT EXISTS idx_purchase_order_items_order
  ON purchase_order_items (order_id);
CREATE INDEX IF NOT EXISTS idx_purchase_order_items_product
  ON purchase_order_items (product_id);
CREATE INDEX IF NOT EXISTS idx_purchase_order_payments_order_date
  ON purchase_order_payments (order_id, paid_at DESC);

-- Purchases are stock-increasing movements in the existing inventory ledger.
ALTER TABLE inventory_stock_movements
  DROP CONSTRAINT IF EXISTS inventory_stock_movements_movement_type_check;
ALTER TABLE inventory_stock_movements
  ADD CONSTRAINT inventory_stock_movements_movement_type_check
  CHECK (movement_type IN (
    'initial', 'adjustment', 'sale', 'sale_reversal',
    'purchase', 'product_removed'
  ));
