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
  0,
  NOW()
FROM products p
ON CONFLICT(warehouse_id,product_id) DO NOTHING;


-- Link each order reservation to the warehouse units that actually cover it.
CREATE TABLE IF NOT EXISTS inventory_reservation_location_items (
  reservation_id TEXT NOT NULL REFERENCES inventory_reservations(id) ON DELETE CASCADE,
  warehouse_id TEXT NOT NULL REFERENCES warehouses(id) ON DELETE RESTRICT,
  product_id TEXT NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
  quantity INTEGER NOT NULL CHECK (quantity BETWEEN 1 AND 1000000),
  is_reserved BOOLEAN NOT NULL DEFAULT FALSE,
  PRIMARY KEY (reservation_id, warehouse_id, product_id)
);
CREATE INDEX IF NOT EXISTS idx_reservation_location_items_product
  ON inventory_reservation_location_items(product_id, warehouse_id);
CREATE INDEX IF NOT EXISTS idx_reservation_location_items_warehouse
  ON inventory_reservation_location_items(warehouse_id, product_id);

-- Backfill currently active reservations by intersecting cumulative demand with
-- cumulative available warehouse stock; this distributes each product's demand
-- across primary locations first without allocating the same units twice.
WITH reservation_totals AS (
  SELECT ri.reservation_id,ri.product_id,SUM(ri.quantity)::integer AS required_quantity,r.created_at
  FROM inventory_reservation_items ri
  JOIN inventory_reservations r ON r.id=ri.reservation_id
  WHERE r.status='active'
    AND NOT EXISTS (SELECT 1 FROM inventory_reservation_location_items x WHERE x.reservation_id=ri.reservation_id)
  GROUP BY ri.reservation_id,ri.product_id,r.created_at
),
demand_ranges AS (
  SELECT reservation_id,product_id,required_quantity,
    COALESCE(SUM(required_quantity) OVER (
      PARTITION BY product_id ORDER BY created_at,reservation_id
      ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING
    ),0)::integer AS demand_start
  FROM reservation_totals
),
stock_ranges AS (
  SELECT s.warehouse_id,s.product_id,(s.quantity-s.reserved_quantity)::integer AS available_quantity,
    COALESCE(SUM(s.quantity-s.reserved_quantity) OVER (
      PARTITION BY s.product_id ORDER BY w.is_primary DESC,w.id,s.warehouse_id
      ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING
    ),0)::integer AS stock_start
  FROM inventory_location_stock s
  JOIN warehouses w ON w.id=s.warehouse_id
  WHERE w.is_active=TRUE AND s.quantity>s.reserved_quantity
),
allocations AS (
  SELECT d.reservation_id,s.warehouse_id,d.product_id,
    GREATEST(0,LEAST(d.demand_start+d.required_quantity,s.stock_start+s.available_quantity)
      -GREATEST(d.demand_start,s.stock_start))::integer AS quantity
  FROM demand_ranges d
  JOIN stock_ranges s ON s.product_id=d.product_id
)
INSERT INTO inventory_reservation_location_items(reservation_id,warehouse_id,product_id,quantity,is_reserved)
SELECT reservation_id,warehouse_id,product_id,quantity,FALSE
FROM allocations
WHERE quantity>0
ON CONFLICT(reservation_id,warehouse_id,product_id) DO NOTHING;

-- Fail the migration rather than silently leaving an active reservation without
-- enough location-level stock coverage.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM (
      SELECT ri.reservation_id,ri.product_id,SUM(ri.quantity)::integer AS required_quantity
      FROM inventory_reservation_items ri
      JOIN inventory_reservations r ON r.id=ri.reservation_id
      WHERE r.status='active'
      GROUP BY ri.reservation_id,ri.product_id
    ) required
    LEFT JOIN (
      SELECT reservation_id,product_id,SUM(quantity)::integer AS allocated_quantity
      FROM inventory_reservation_location_items
      GROUP BY reservation_id,product_id
    ) allocated USING(reservation_id,product_id)
    WHERE COALESCE(allocated.allocated_quantity,0)<>required.required_quantity
  ) THEN
    RAISE EXCEPTION 'Active reservations exceed available inventory by location; reconcile before applying Block 13 migration';
  END IF;
END $$;

-- Reservations already committed before this migration no longer hold stock.
-- Preserve their return provenance at the central primary warehouse so a future
-- physically verified return can restore units to a known location.
INSERT INTO inventory_reservation_location_items(reservation_id,warehouse_id,product_id,quantity,is_reserved)
SELECT r.id,w.id,ri.product_id,SUM(ri.quantity)::integer,FALSE
FROM inventory_reservations r
JOIN inventory_reservation_items ri ON ri.reservation_id=r.id
CROSS JOIN LATERAL (
  SELECT id FROM warehouses WHERE is_active=TRUE
  ORDER BY is_primary DESC,id LIMIT 1
) w
WHERE r.status IN ('committed','return_pending')
  AND NOT EXISTS (SELECT 1 FROM inventory_reservation_location_items x WHERE x.reservation_id=r.id)
GROUP BY r.id,w.id,ri.product_id
ON CONFLICT(reservation_id,warehouse_id,product_id) DO NOTHING;

UPDATE inventory_reservation_location_items x
SET is_reserved=TRUE
FROM inventory_reservations r
WHERE r.id=x.reservation_id AND r.status='active';

-- Derive the reservation counter from the allocation ledger (idempotent).
UPDATE inventory_location_stock s
SET reserved_quantity=COALESCE((
  SELECT SUM(x.quantity)::integer
  FROM inventory_reservation_location_items x
  JOIN inventory_reservations r ON r.id=x.reservation_id
  WHERE x.warehouse_id=s.warehouse_id AND x.product_id=s.product_id
    AND x.is_reserved=TRUE AND r.status='active'
),0),
updated_at=NOW();
