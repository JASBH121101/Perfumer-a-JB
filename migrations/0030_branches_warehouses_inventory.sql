-- Block 13 — branches, warehouses, location stock and controlled transfers.
-- Versioned only. This migration is NOT applied automatically to Neon.
CREATE TABLE IF NOT EXISTS store_branches (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL CHECK (char_length(btrim(name)) BETWEEN 2 AND 100),
  address TEXT NOT NULL DEFAULT '' CHECK (char_length(address) <= 300),
  phone TEXT NOT NULL DEFAULT '' CHECK (char_length(phone) <= 32),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL
);
CREATE TABLE IF NOT EXISTS warehouses (
  id TEXT PRIMARY KEY,
  branch_id TEXT NOT NULL REFERENCES store_branches(id) ON DELETE RESTRICT,
  code TEXT NOT NULL,
  name TEXT NOT NULL CHECK (char_length(btrim(name)) BETWEEN 2 AND 100),
  address TEXT NOT NULL DEFAULT '' CHECK (char_length(address) <= 300),
  is_primary BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL,
  UNIQUE (branch_id, code)
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_warehouses_one_primary_per_branch
  ON warehouses (branch_id) WHERE is_primary = TRUE;
CREATE TABLE IF NOT EXISTS inventory_location_stock (
  warehouse_id TEXT NOT NULL REFERENCES warehouses(id) ON DELETE RESTRICT,
  product_id TEXT NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
  quantity INTEGER NOT NULL DEFAULT 0 CHECK (quantity >= 0),
  reserved_quantity INTEGER NOT NULL DEFAULT 0 CHECK (reserved_quantity >= 0 AND reserved_quantity <= quantity),
  updated_at TIMESTAMPTZ NOT NULL,
  PRIMARY KEY (warehouse_id, product_id)
);
CREATE TABLE IF NOT EXISTS inventory_transfers (
  id TEXT PRIMARY KEY,
  transfer_number TEXT NOT NULL UNIQUE,
  source_warehouse_id TEXT NOT NULL REFERENCES warehouses(id) ON DELETE RESTRICT,
  destination_warehouse_id TEXT NOT NULL REFERENCES warehouses(id) ON DELETE RESTRICT,
  status TEXT NOT NULL CHECK (status IN ('draft', 'in_transit', 'received', 'cancelled')),
  note TEXT NOT NULL DEFAULT '' CHECK (char_length(note) <= 500),
  created_by TEXT,
  received_by TEXT,
  created_at TIMESTAMPTZ NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL,
  CHECK (source_warehouse_id <> destination_warehouse_id)
);
CREATE TABLE IF NOT EXISTS inventory_transfer_items (
  transfer_id TEXT NOT NULL REFERENCES inventory_transfers(id) ON DELETE CASCADE,
  product_id TEXT NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
  quantity INTEGER NOT NULL CHECK (quantity BETWEEN 1 AND 1000000),
  received_quantity INTEGER NOT NULL DEFAULT 0 CHECK (received_quantity BETWEEN 0 AND quantity),
  PRIMARY KEY (transfer_id, product_id)
);
CREATE INDEX IF NOT EXISTS idx_inventory_transfers_status
  ON inventory_transfers (status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_inventory_transfer_items_product
  ON inventory_transfer_items (product_id);
CREATE INDEX IF NOT EXISTS idx_inventory_location_stock_product
  ON inventory_location_stock(product_id);
CREATE INDEX IF NOT EXISTS idx_inventory_transfers_source_warehouse
  ON inventory_transfers(source_warehouse_id);
CREATE INDEX IF NOT EXISTS idx_inventory_transfers_destination_warehouse
  ON inventory_transfers(destination_warehouse_id);

-- Seed one central location and copy the legacy aggregate stock once.
WITH branch AS (
  INSERT INTO store_branches(id,code,name,address,phone,is_active,created_at,updated_at)
  VALUES ('branch-main','CENTRAL','Sucursal Central','','',TRUE,NOW(),NOW())
  ON CONFLICT(code) DO UPDATE SET updated_at=EXCLUDED.updated_at
  RETURNING id
)
INSERT INTO warehouses(id,branch_id,code,name,address,is_primary,is_active,created_at,updated_at)
SELECT 'warehouse-main',branch.id,'CENTRAL','Bodega central','',TRUE,TRUE,NOW(),NOW()
FROM branch
ON CONFLICT(branch_id,code) DO NOTHING;

INSERT INTO inventory_location_stock(warehouse_id,product_id,quantity,reserved_quantity,updated_at)
SELECT
  'warehouse-main',
  p.id,
  GREATEST(0,COALESCE(p.stock_quantity,0)),
  LEAST(
    GREATEST(0,COALESCE(p.stock_quantity,0)),
    GREATEST(0,COALESCE((
      SELECT SUM(ri.quantity)::integer
      FROM inventory_reservation_items ri
      JOIN inventory_reservations r ON r.id=ri.reservation_id
      WHERE ri.product_id=p.id AND r.status='active'
    ),0))
  ),
  NOW()
FROM products p
ON CONFLICT(warehouse_id,product_id) DO NOTHING;
