-- Block 13 — branches, warehouses, stock by location and controlled transfers.
-- Versioned only. First branch registration bootstraps aggregate product stock into its primary warehouse; triggers keep physical on-hand stock synchronized thereafter.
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
  missing_quantity INTEGER NOT NULL DEFAULT 0 CHECK (missing_quantity BETWEEN 0 AND quantity),
  receipt_note TEXT NOT NULL DEFAULT '' CHECK (char_length(receipt_note) <= 500),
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
-- Its quantity is the sum of physical units across locations. Transfer reservations do not reduce on-hand stock. The oldest primary
-- warehouse is the default fulfillment location for legacy sales without a
-- warehouse selector; all other branches remain independently accountable.
CREATE OR REPLACE FUNCTION jb_sync_product_stock_from_locations()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE
  physical_total BIGINT;
  active_sales_reserved BIGINT;
  transfer_reserved BIGINT;
BEGIN
  IF pg_trigger_depth() > 1 THEN
    RETURN NEW;
  END IF;

  SELECT COALESCE(SUM(quantity), 0)::BIGINT
    INTO physical_total
    FROM inventory_location_stock
   WHERE product_id = NEW.product_id;

  SELECT COALESCE(SUM(ri.quantity), 0)::BIGINT
    INTO active_sales_reserved
    FROM inventory_reservation_items ri
    JOIN inventory_reservations r ON r.id = ri.reservation_id
   WHERE ri.product_id = NEW.product_id
     AND r.status = 'active';

  SELECT COALESCE(SUM(reserved_quantity), 0)::BIGINT
    INTO transfer_reserved
    FROM inventory_location_stock
   WHERE product_id = NEW.product_id;

  IF physical_total > 2147483647 THEN
    RAISE EXCEPTION 'Location stock exceeds the supported product stock range'
      USING ERRCODE = '22003';
  END IF;

  IF physical_total < active_sales_reserved + transfer_reserved THEN
    RAISE EXCEPTION 'Location stock cannot be reduced below active order and transfer reservations'
      USING ERRCODE = '23514';
  END IF;

  UPDATE products
     SET stock_quantity = physical_total::INTEGER
   WHERE id = NEW.product_id
     AND stock_quantity IS DISTINCT FROM physical_total::INTEGER;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION jb_sync_product_stock_to_primary_location()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE
  primary_warehouse TEXT;
  current_total BIGINT;
  stock_delta BIGINT;
  remaining BIGINT;
  amount_to_remove BIGINT;
  active_sales_reserved BIGINT;
  transfer_reserved BIGINT;
  location_row RECORD;
BEGIN
  IF pg_trigger_depth() > 1 THEN
    RETURN NEW;
  END IF;

  SELECT w.id INTO primary_warehouse
    FROM warehouses w
    JOIN store_branches b ON b.id = w.branch_id
   WHERE w.is_primary = TRUE
     AND w.is_active = TRUE
     AND b.is_active = TRUE
   ORDER BY w.created_at ASC, w.id ASC
   LIMIT 1;
  IF primary_warehouse IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT COALESCE(SUM(quantity), 0)::BIGINT
    INTO current_total
    FROM inventory_location_stock
   WHERE product_id = NEW.id;

  SELECT COALESCE(SUM(ri.quantity), 0)::BIGINT
    INTO active_sales_reserved
    FROM inventory_reservation_items ri
    JOIN inventory_reservations r ON r.id = ri.reservation_id
   WHERE ri.product_id = NEW.id
     AND r.status = 'active';

  SELECT COALESCE(SUM(reserved_quantity), 0)::BIGINT
    INTO transfer_reserved
    FROM inventory_location_stock
   WHERE product_id = NEW.id;

  IF NEW.stock_quantity::BIGINT < active_sales_reserved + transfer_reserved THEN
    RAISE EXCEPTION 'Aggregate product stock cannot be reduced below active order and transfer reservations'
      USING ERRCODE = '23514';
  END IF;

  stock_delta := NEW.stock_quantity::BIGINT - current_total;
  IF stock_delta = 0 THEN
    RETURN NEW;
  END IF;

  IF stock_delta > 0 THEN
    INSERT INTO inventory_location_stock(warehouse_id, product_id, quantity, reserved_quantity, updated_at)
    VALUES(primary_warehouse, NEW.id, stock_delta::INTEGER, 0, CURRENT_TIMESTAMP)
    ON CONFLICT(warehouse_id, product_id) DO UPDATE
      SET quantity = inventory_location_stock.quantity + EXCLUDED.quantity,
          updated_at = EXCLUDED.updated_at;
    RETURN NEW;
  END IF;

  remaining := -stock_delta;
  FOR location_row IN
    SELECT warehouse_id, quantity, reserved_quantity
      FROM inventory_location_stock
     WHERE product_id = NEW.id
     ORDER BY CASE WHEN warehouse_id = primary_warehouse THEN 0 ELSE 1 END, warehouse_id
     FOR UPDATE
  LOOP
    amount_to_remove := LEAST(
      remaining,
      GREATEST(0, location_row.quantity::BIGINT - location_row.reserved_quantity::BIGINT)
    );
    IF amount_to_remove > 0 THEN
      UPDATE inventory_location_stock
         SET quantity = quantity - amount_to_remove::INTEGER,
             updated_at = CURRENT_TIMESTAMP
       WHERE warehouse_id = location_row.warehouse_id
         AND product_id = NEW.id;
      remaining := remaining - amount_to_remove;
    END IF;
    EXIT WHEN remaining = 0;
  END LOOP;

  IF remaining > 0 THEN
    RAISE EXCEPTION 'Aggregate product stock cannot be reduced without consuming reserved location stock'
      USING ERRCODE = '23514';
  END IF;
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

-- Keep the migration safe to replay if the base table existed before the receipt audit fields.
ALTER TABLE inventory_transfer_items
  ADD COLUMN IF NOT EXISTS missing_quantity INTEGER NOT NULL DEFAULT 0 CHECK (missing_quantity BETWEEN 0 AND 1000000);
ALTER TABLE inventory_transfer_items
  ADD COLUMN IF NOT EXISTS receipt_note TEXT NOT NULL DEFAULT '' CHECK (char_length(receipt_note) <= 500);
