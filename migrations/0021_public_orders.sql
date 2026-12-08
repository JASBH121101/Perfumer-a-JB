-- Tienda JB: public customer orders with immutable event history.
-- Apply manually only after a separately approved database release.
BEGIN;

CREATE TABLE IF NOT EXISTS public_orders (
  id TEXT PRIMARY KEY,
  access_token_hash TEXT NOT NULL UNIQUE CHECK (access_token_hash ~ '^[a-f0-9]{64}$'),
  status TEXT NOT NULL CHECK (status IN (
    'submitted', 'reviewing', 'awaiting_customer_confirmation', 'confirmed',
    'preparing', 'ready_for_dispatch', 'in_transit', 'delivery_issue',
    'delivered', 'cancelled', 'rejected', 'expired'
  )),
  customer_name TEXT NOT NULL CHECK (length(trim(customer_name)) BETWEEN 2 AND 120),
  customer_phone TEXT NOT NULL CHECK (length(trim(customer_phone)) BETWEEN 7 AND 30),
  customer_email TEXT,
  fulfillment_method TEXT NOT NULL CHECK (fulfillment_method IN ('pickup', 'delivery')),
  delivery_address TEXT,
  delivery_notes TEXT NOT NULL DEFAULT '',
  currency_code TEXT NOT NULL REFERENCES currencies(code) ON UPDATE CASCADE ON DELETE RESTRICT,
  subtotal_minor BIGINT NOT NULL CHECK (subtotal_minor >= 0),
  delivery_fee_minor BIGINT CHECK (delivery_fee_minor IS NULL OR delivery_fee_minor >= 0),
  total_minor BIGINT CHECK (total_minor IS NULL OR total_minor >= 0),
  quoted_at TEXT,
  accepted_total_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  CHECK (fulfillment_method <> 'delivery' OR length(trim(COALESCE(delivery_address, ''))) >= 5),
  CHECK (total_minor IS NULL OR total_minor >= subtotal_minor)
);

CREATE TABLE IF NOT EXISTS public_order_items (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES public_orders(id) ON DELETE CASCADE,
  product_id TEXT REFERENCES products(id) ON DELETE SET NULL,
  product_name TEXT NOT NULL CHECK (length(trim(product_name)) BETWEEN 1 AND 160),
  sku TEXT,
  category_name TEXT,
  template_id TEXT,
  product_type TEXT,
  quantity INTEGER NOT NULL CHECK (quantity BETWEEN 1 AND 20),
  currency_code TEXT NOT NULL REFERENCES currencies(code) ON UPDATE CASCADE ON DELETE RESTRICT,
  unit_price_minor BIGINT NOT NULL CHECK (unit_price_minor >= 0),
  line_total_minor BIGINT NOT NULL CHECK (line_total_minor >= 0),
  inventory_policy TEXT NOT NULL CHECK (inventory_policy IN ('tracked', 'made_to_order')),
  created_at TEXT NOT NULL,
  CHECK (line_total_minor = unit_price_minor * quantity)
);

CREATE TABLE IF NOT EXISTS public_order_events (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES public_orders(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL CHECK (length(trim(event_type)) BETWEEN 1 AND 80),
  from_status TEXT,
  to_status TEXT NOT NULL CHECK (to_status IN (
    'submitted', 'reviewing', 'awaiting_customer_confirmation', 'confirmed',
    'preparing', 'ready_for_dispatch', 'in_transit', 'delivery_issue',
    'delivered', 'cancelled', 'rejected', 'expired'
  )),
  actor_type TEXT NOT NULL CHECK (actor_type IN ('customer', 'admin', 'system')),
  actor_id TEXT,
  metadata_json TEXT NOT NULL DEFAULT '{}'
    CHECK (jsonb_typeof(metadata_json::jsonb) = 'object'),
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_public_orders_status_created
  ON public_orders(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_public_orders_customer_phone
  ON public_orders(customer_phone, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_public_order_items_order
  ON public_order_items(order_id, created_at, id);
CREATE INDEX IF NOT EXISTS idx_public_order_items_product
  ON public_order_items(product_id);
CREATE INDEX IF NOT EXISTS idx_public_order_events_order
  ON public_order_events(order_id, created_at, id);

COMMIT;
