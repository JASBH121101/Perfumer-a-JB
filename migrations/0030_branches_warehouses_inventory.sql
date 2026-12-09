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

-- Product and warehouse foreign-key indexes support location lookup and transfer history.
CREATE INDEX IF NOT EXISTS idx_inventory_location_stock_product
  ON inventory_location_stock(product_id);
CREATE INDEX IF NOT EXISTS idx_inventory_transfers_source_warehouse
  ON inventory_transfers(source_warehouse_id);
CREATE INDEX IF NOT EXISTS idx_inventory_transfers_destination_warehouse
  ON inventory_transfers(destination_warehouse_id);

-- Product stock remains the existing aggregate used by catalog and sales.
-- Its quantity is the sum of free units across locations. The oldest primary
-- warehouse is the default fulfillment location for legacy sales without a
-- warehouse selector; all other branches remain independently accountable.
CREATE OR REPLACE FUNCTION jb_sync_product_stock_from_locations()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE
  product_key TEXT;
  available_total BIGINT;
BEGIN
  product_key := NEW.product_id;
  SELECT COALESCE(SUM(quantity - reserved_quantity), 0)::BIGINT
    INTO available_total
    FROM inventory_location_stock
   WHERE product_id = product_key;
  UPDATE products
     SET stock_quantity = available_total::INTEGER
   WHERE id = product_key
     AND stock_quantity IS DISTINCT FROM available_total::INTEGER;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION jb_sync_product_stock_to_primary_location()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE
  primary_warehouse TEXT;
  other_available BIGINT;
  primary_reserved BIGINT;
  target_quantity BIGINT;
BEGIN
  SELECT w.id INTO primary_warehouse
    FROM warehouses w
   WHERE w.is_primary = TRUE
   ORDER BY w.created_at ASC, w.id ASC
   LIMIT 1;
  IF primary_warehouse IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT COALESCE(SUM(quantity - reserved_quantity), 0)::BIGINT
    INTO other_available
    FROM inventory_location_stock
   WHERE product_id = NEW.id
     AND warehouse_id <> primary_warehouse;

  SELECT COALESCE(reserved_quantity, 0)::BIGINT
    INTO primary_reserved
    FROM inventory_location_stock
   WHERE warehouse_id = primary_warehouse
     AND product_id = NEW.id;
  primary_reserved := COALESCE(primary_reserved, 0);

  target_quantity := NEW.stock_quantity::BIGINT - other_available;
  IF target_quantity < 0 THEN
    RAISE EXCEPTION 'Aggregate product stock is lower than available stock held outside the default warehouse'
      USING ERRCODE = '23514';
  END IF;
  IF target_quantity + primary_reserved > 2147483647 THEN
    RAISE EXCEPTION 'Location stock exceeds the supported integer range'
      USING ERRCODE = '22003';
  END IF;

  INSERT INTO inventory_location_stock(warehouse_id, product_id, quantity, reserved_quantity, updated_at)
  VALUES(primary_warehouse, NEW.id, (target_quantity + primary_reserved)::INTEGER,
         primary_reserved::INTEGER, CURRENT_TIMESTAMP)
  ON CONFLICT(warehouse_id, product_id) DO UPDATE
    SET quantity = EXCLUDED.quantity,
        updated_at = EXCLUDED.updated_at
  WHERE inventory_location_stock.quantity IS DISTINCT FROM EXCLUDED.quantity;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_jb_location_stock_to_product ON inventory_location_stock;
CREATE TRIGGER trg_jb_location_stock_to_product
AFTER INSERT OR UPDATE OF quantity, reserved_quantity ON inventory_location_stock
FOR EACH ROW EXECUTE FUNCTION jb_sync_product_stock_from_locations();

DROP TRIGGER IF EXISTS trg_jb_product_stock_to_primary_location ON products;
CREATE TRIGGER trg_jb_product_stock_to_primary_location
AFTER INSERT OR UPDATE OF stock_quantity ON products
FOR EACH ROW EXECUTE FUNCTION jb_sync_product_stock_to_primary_location();

ALTER TABLE warehouses ADD COLUMN IF NOT EXISTS address TEXT NOT NULL DEFAULT '' CHECK (char_length(address) <= 300);
