-- Block 13 — branches, warehouses, stock by location and controlled transfers.
-- Versioned only. Existing aggregate stock is copied into one primary warehouse for future reconciliation.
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

-- Product and warehouse foreign-key indexes support location lookup and transfer history.
CREATE INDEX IF NOT EXISTS idx_inventory_location_stock_product
  ON inventory_location_stock(product_id);
CREATE INDEX IF NOT EXISTS idx_inventory_transfers_source_warehouse
  ON inventory_transfers(source_warehouse_id);
CREATE INDEX IF NOT EXISTS idx_inventory_transfers_destination_warehouse
  ON inventory_transfers(destination_warehouse_id);
