-- Block 12 — bundle component accounting and after-sales cases.
-- Versioned only. Apply manually on an isolated Neon development branch.
CREATE TABLE IF NOT EXISTS product_bundles (
  id TEXT PRIMARY KEY,
  bundle_product_id TEXT NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL
);
CREATE TABLE IF NOT EXISTS product_bundle_components (
  bundle_id TEXT NOT NULL REFERENCES product_bundles(id) ON DELETE CASCADE,
  component_product_id TEXT NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
  quantity INTEGER NOT NULL CHECK (quantity BETWEEN 1 AND 100),
  sort_order INTEGER NOT NULL DEFAULT 0 CHECK (sort_order >= 0),
  PRIMARY KEY (bundle_id, component_product_id)
);
CREATE INDEX IF NOT EXISTS idx_bundle_components_component
  ON product_bundle_components (component_product_id);

CREATE TABLE IF NOT EXISTS after_sales_cases (
  id TEXT PRIMARY KEY,
  case_number TEXT NOT NULL UNIQUE,
  case_type TEXT NOT NULL CHECK (case_type IN ('return', 'exchange', 'refund')),
  status TEXT NOT NULL CHECK (status IN ('requested', 'under_review', 'approved', 'rejected', 'received', 'resolved', 'closed')),
  customer_id TEXT REFERENCES customers(id) ON DELETE SET NULL,
  public_order_id TEXT REFERENCES public_orders(id) ON DELETE RESTRICT,
  sales_order_id TEXT REFERENCES sales_orders(id) ON DELETE RESTRICT,
  reason TEXT NOT NULL CHECK (char_length(btrim(reason)) BETWEEN 3 AND 1000),
  admin_note TEXT NOT NULL DEFAULT '' CHECK (char_length(admin_note) <= 1000),
  requested_at TIMESTAMPTZ NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL,
  CHECK (num_nonnulls(public_order_id, sales_order_id) = 1)
);
CREATE INDEX IF NOT EXISTS idx_after_sales_cases_status
  ON after_sales_cases (status, requested_at DESC);
CREATE INDEX IF NOT EXISTS idx_after_sales_cases_customer
  ON after_sales_cases (customer_id, requested_at DESC);
CREATE TABLE IF NOT EXISTS after_sales_case_items (
  id TEXT PRIMARY KEY,
  case_id TEXT NOT NULL REFERENCES after_sales_cases(id) ON DELETE CASCADE,
  product_id TEXT REFERENCES products(id) ON DELETE SET NULL,
  product_name_snapshot TEXT NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity BETWEEN 1 AND 100),
  condition_note TEXT NOT NULL DEFAULT '' CHECK (char_length(condition_note) <= 500)
);
CREATE TABLE IF NOT EXISTS after_sales_settlements (
  id TEXT PRIMARY KEY,
  case_id TEXT NOT NULL REFERENCES after_sales_cases(id) ON DELETE RESTRICT,
  settlement_type TEXT NOT NULL CHECK (settlement_type IN ('cash_refund', 'transfer_refund', 'store_credit', 'exchange')),
  currency_code TEXT NOT NULL REFERENCES currencies(code),
  amount_minor BIGINT NOT NULL CHECK (amount_minor >= 0),
  reference TEXT NOT NULL DEFAULT '' CHECK (char_length(reference) <= 160),
  recorded_by TEXT,
  created_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_after_sales_settlements_case
  ON after_sales_settlements (case_id, created_at);

-- Supporting indexes for bundle definitions and after-sales case references.
CREATE UNIQUE INDEX IF NOT EXISTS idx_product_bundles_product_unique
  ON product_bundles(bundle_product_id);
CREATE INDEX IF NOT EXISTS idx_after_sales_cases_public_order
  ON after_sales_cases(public_order_id);
CREATE INDEX IF NOT EXISTS idx_after_sales_cases_sales_order
  ON after_sales_cases(sales_order_id);
CREATE INDEX IF NOT EXISTS idx_after_sales_case_items_case
  ON after_sales_case_items(case_id);
CREATE INDEX IF NOT EXISTS idx_after_sales_case_items_product
  ON after_sales_case_items(product_id);
CREATE INDEX IF NOT EXISTS idx_after_sales_settlements_currency
  ON after_sales_settlements(currency_code);


-- Immutable state history for every return/exchange/refund case.
CREATE TABLE IF NOT EXISTS after_sales_case_events (
  id TEXT PRIMARY KEY,
  case_id TEXT NOT NULL REFERENCES after_sales_cases(id) ON DELETE RESTRICT,
  from_status TEXT CHECK (from_status IS NULL OR from_status IN ('requested','under_review','approved','rejected','received','resolved','closed')),
  to_status TEXT NOT NULL CHECK (to_status IN ('requested','under_review','approved','rejected','received','resolved','closed')),
  actor_id TEXT,
  note TEXT NOT NULL DEFAULT '' CHECK (char_length(note) <= 1000),
  created_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_after_sales_case_events_case
  ON after_sales_case_events(case_id, created_at, id);


-- Stock component ledger for combo sales. The commercial sale keeps one bundle line,
-- while each physical component deduction remains attributable and reversible.
CREATE TABLE IF NOT EXISTS sales_order_bundle_component_items (
  id TEXT PRIMARY KEY,
  order_item_id TEXT NOT NULL REFERENCES sales_order_items(id) ON DELETE RESTRICT,
  order_id TEXT NOT NULL REFERENCES sales_orders(id) ON DELETE RESTRICT,
  bundle_product_id TEXT NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
  component_product_id TEXT NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
  component_name_snapshot TEXT NOT NULL CHECK (char_length(component_name_snapshot) BETWEEN 1 AND 180),
  bundle_quantity INTEGER NOT NULL CHECK (bundle_quantity BETWEEN 1 AND 100000),
  component_quantity INTEGER NOT NULL CHECK (component_quantity BETWEEN 1 AND 10000000),
  created_at TIMESTAMPTZ NOT NULL,
  UNIQUE (order_item_id, component_product_id)
);
CREATE INDEX IF NOT EXISTS idx_sales_order_bundle_components_order
  ON sales_order_bundle_component_items(order_id, order_item_id);
CREATE INDEX IF NOT EXISTS idx_sales_order_bundle_components_product
  ON sales_order_bundle_component_items(component_product_id, created_at);
