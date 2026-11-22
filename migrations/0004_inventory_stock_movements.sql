-- Auditable stock movement ledger. This migration is manual: review before applying to Neon.
CREATE TABLE IF NOT EXISTS inventory_stock_movements (
  id TEXT PRIMARY KEY,
  product_id TEXT REFERENCES products(id) ON DELETE SET NULL,
  product_name TEXT NOT NULL,
  movement_type TEXT NOT NULL CHECK (
    movement_type IN ('initial', 'adjustment', 'sale', 'sale_reversal', 'product_removed')
  ),
  quantity_change INTEGER NOT NULL CHECK (quantity_change <> 0),
  quantity_before INTEGER NOT NULL CHECK (quantity_before >= 0),
  quantity_after INTEGER NOT NULL CHECK (quantity_after >= 0),
  reason TEXT NOT NULL DEFAULT '',
  reference_id TEXT,
  created_at TEXT NOT NULL,
  CHECK (quantity_after = quantity_before + quantity_change)
);

CREATE INDEX IF NOT EXISTS idx_stock_movements_product_created
  ON inventory_stock_movements(product_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_stock_movements_created
  ON inventory_stock_movements(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_stock_movements_reference
  ON inventory_stock_movements(reference_id);

-- Preserve the opening balance of products that already existed before this ledger.
INSERT INTO inventory_stock_movements
  (id, product_id, product_name, movement_type, quantity_change,
   quantity_before, quantity_after, reason, reference_id, created_at)
SELECT 'stock-backfill-' || id, id, name, 'initial', stock_quantity,
  0, stock_quantity, 'Saldo inicial al habilitar el historial de inventario',
  id, COALESCE(updated_at, created_at, CURRENT_TIMESTAMP::text)
FROM products
WHERE stock_quantity > 0
ON CONFLICT (id) DO NOTHING;
