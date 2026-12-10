/**
 * inventory persistence operations.
 * These functions execute with a PostgresCatalogRepository instance as `this`.
 */
import { calculateInventoryRotationMetrics } from "../domain/inventory-rotation.mjs";
import { calculateInventoryReplenishment } from "../domain/inventory-replenishment.mjs";
import { normalizeCatalogDepartmentId } from "../domain/catalog-departments.mjs";
import { asBoolean } from "./postgres-catalog-mappers.mjs";

export async function getInventoryIntelligence({ from = null, lowStockThreshold = 3 } = {}) {
  const start = from || new Date(new Date(this.clock()).getTime() - 30 * 86400000).toISOString().slice(0, 10);
  const rows = await this.queryAll(`
    WITH sold AS (
      SELECT product_id, SUM(quantity)::integer AS units_30d
      FROM (
        SELECT product_id, quantity FROM sales
        WHERE stock_deducted = 1 AND sold_at >= ?
        UNION ALL
        SELECT i.product_id, i.quantity
        FROM sales_order_items i
        JOIN sales_orders o ON o.id = i.order_id
        WHERE i.stock_deducted = 1 AND i.product_id IS NOT NULL
          AND o.is_historical = 0 AND o.sold_at >= ?
      ) all_sales
      WHERE product_id IS NOT NULL
      GROUP BY product_id
    )
    SELECT p.id, p.name, p.product_type, p.stock_quantity,
      p.purchase_cost_minor, p.purchase_cost_currency_code, c.minor_unit,
      COALESCE(s.units_30d, 0)::integer AS units_30d,
      (SELECT po.purchased_at FROM purchase_order_items i
        JOIN purchase_orders po ON po.id = i.order_id
        WHERE i.product_id = p.id ORDER BY po.purchased_at DESC, po.created_at DESC LIMIT 1) AS last_purchase_at,
      (SELECT i.unit_cost_base_minor FROM purchase_order_items i
        JOIN purchase_orders po ON po.id = i.order_id
        WHERE i.product_id = p.id ORDER BY po.purchased_at DESC, po.created_at DESC LIMIT 1) AS last_purchase_cost_base_minor,
      (SELECT po.base_currency_code FROM purchase_order_items i
        JOIN purchase_orders po ON po.id = i.order_id
        WHERE i.product_id = p.id ORDER BY po.purchased_at DESC, po.created_at DESC LIMIT 1) AS last_purchase_base_currency,
      (SELECT bc.minor_unit FROM purchase_order_items i
        JOIN purchase_orders po ON po.id = i.order_id
        JOIN currencies bc ON bc.code = po.base_currency_code
        WHERE i.product_id = p.id ORDER BY po.purchased_at DESC, po.created_at DESC LIMIT 1) AS last_purchase_base_minor_unit,
      (SELECT sp.name FROM purchase_order_items i
        JOIN purchase_orders po ON po.id = i.order_id
        JOIN suppliers sp ON sp.id = po.supplier_id
        WHERE i.product_id = p.id ORDER BY po.purchased_at DESC, po.created_at DESC LIMIT 1) AS last_supplier_name
    FROM products p
    LEFT JOIN sold s ON s.product_id = p.id
    LEFT JOIN currencies c ON c.code = p.purchase_cost_currency_code
    ORDER BY p.stock_quantity ASC, lower(p.name) ASC
  `, [start, start]);
  const threshold = Math.max(1, Number(lowStockThreshold) || 3);
  return rows.map(row => {
    const scale = 10 ** (Number.isInteger(row.minor_unit) ? row.minor_unit : 2);
    const stock = Number(row.stock_quantity ?? 0);
    const units30d = Number(row.units_30d ?? 0);
    const averageDaily = units30d / 30;
    const coverageDays = averageDaily > 0 ? Math.round((stock / averageDaily) * 10) / 10 : null;
    const replenishment = calculateInventoryReplenishment({ stock, unitsSold: units30d });
    const cost = Number(row.purchase_cost_minor ?? 0) / scale;
    const lastBaseScale = 10 ** (Number.isInteger(row.last_purchase_base_minor_unit) ? row.last_purchase_base_minor_unit : 2);
    const lastCost = row.last_purchase_cost_base_minor == null ? null : Number(row.last_purchase_cost_base_minor) / lastBaseScale;
    return {
      productId: String(row.id), productName: String(row.name), productType: String(row.product_type ?? ""),
      stock, threshold, status: stock === 0 ? "out" : stock <= threshold ? "low" : "healthy",
      unitsSold30d: units30d, averageDailySales: Math.round(averageDaily * 100) / 100,
      coverageDays, suggestedReorder: replenishment.suggestedReorder,
      reorderTargetStock: replenishment.targetStock, reorderCoverageDays: replenishment.targetCoverageDays,
      currency: String(row.purchase_cost_currency_code),
      stockValue: cost * stock, currentUnitCost: cost, lastPurchaseCost: lastCost,
      lastPurchaseCurrency: row.last_purchase_base_currency ?? null,
      lastPurchaseAt: row.last_purchase_at ?? null, lastSupplierName: row.last_supplier_name ?? null,
    };
  });
}


/**
 * Reconstructs each product's time-weighted average stock from the auditable
 * movement ledger, then divides stock-deducted units sold by that average.
 */

export async function getInventoryRotation({ days = 30 } = {}) {
  const requestedDays = Number(days);
  if (![30, 60, 90].includes(requestedDays)) throw new TypeError("El período debe ser de 30, 60 o 90 días");
  const clockValue = this.clock();
  const endAt = (clockValue instanceof Date ? clockValue : new Date(clockValue)).toISOString();
  const endMs = new Date(endAt).getTime();
  const requestedStartMs = endMs - requestedDays * 86400000;
  const history = await this.queryFirst(`
    SELECT MIN(created_at)::text AS history_start_at,
      (SELECT COUNT(*)::integer FROM products p
       WHERE p.stock_quantity > 0 AND NOT EXISTS (
         SELECT 1 FROM inventory_stock_movements m WHERE m.product_id = p.id
       )) AS untracked_products
    FROM inventory_stock_movements
  `);
  const rawHistoryStart = history?.history_start_at ?? null;
  const parsedHistoryStart = rawHistoryStart ? new Date(rawHistoryStart).getTime() : Number.NaN;
  const historyStartMs = Number.isFinite(parsedHistoryStart) && parsedHistoryStart <= endMs ? parsedHistoryStart : null;
  const startMs = historyStartMs === null ? endMs : Math.max(requestedStartMs, historyStartMs);
  const startAt = new Date(startMs).toISOString();
  const effectiveDays = Math.max(0, (endMs - startMs) / 86400000);
  const historyStartDate = historyStartMs === null ? null : new Date(historyStartMs).toISOString();
  const untrackedProducts = Number(history?.untracked_products ?? 0);
  const historyAvailable = historyStartMs !== null && effectiveDays > 0;
  const historyLimited = !historyAvailable || startMs > requestedStartMs + 60000;

  if (!historyAvailable) {
    return {
      requestedDays, effectiveDays: 0, from: null, to: endAt, historyStartDate,
      historyAvailable: false, historyLimited: true,
      dataQuality: { complete: untrackedProducts === 0, untrackedProducts },
      summary: { unitsSold: null, averageStockUnits: null, rotationRate: null, daysPerTurn: null, status: "insufficient_history" },
      items: [],
    };
  }

  const startDate = startAt.slice(0, 10), endDate = endAt.slice(0, 10);
  const rows = await this.queryAll(`
    WITH movement_rows AS (
      SELECT COALESCE(product_id, reference_id) AS product_id, product_name,
        created_at::timestamptz AS point_at, quantity_after::numeric AS quantity_after, id
      FROM inventory_stock_movements
      WHERE COALESCE(product_id, reference_id) IS NOT NULL
        AND created_at::timestamptz <= ?::timestamptz
    ),
    product_ids AS (SELECT DISTINCT product_id FROM movement_rows),
    opening AS (
      SELECT DISTINCT ON (product_id) product_id, product_name, quantity_after, point_at, id
      FROM movement_rows WHERE point_at <= ?::timestamptz
      ORDER BY product_id, point_at DESC, id DESC
    ),
    latest_names AS (
      SELECT DISTINCT ON (product_id) product_id, product_name
      FROM movement_rows ORDER BY product_id, point_at DESC, id DESC
    ),
    anchors AS (
      SELECT ids.product_id,
        COALESCE(p.name, opening.product_name, latest_names.product_name, 'Producto retirado') AS product_name,
        COALESCE(opening.quantity_after, 0)::numeric AS quantity_after,
        ?::timestamptz AS point_at, '0'::text AS movement_id
      FROM product_ids ids
      LEFT JOIN products p ON p.id = ids.product_id
      LEFT JOIN opening ON opening.product_id = ids.product_id
      LEFT JOIN latest_names ON latest_names.product_id = ids.product_id
    ),
    movement_points AS (
      SELECT product_id, product_name, quantity_after, point_at, id AS movement_id
      FROM movement_rows WHERE point_at > ?::timestamptz AND point_at < ?::timestamptz
    ),
    timeline AS (
      SELECT * FROM anchors
      UNION ALL SELECT * FROM movement_points
    ),
    intervals AS (
      SELECT product_id, product_name, quantity_after, point_at,
        LEAD(point_at, 1, ?::timestamptz) OVER (
          PARTITION BY product_id ORDER BY point_at, movement_id
        ) AS next_at
      FROM timeline
    ),
    average_stock AS (
      SELECT product_id, MAX(product_name) AS product_name,
        SUM(quantity_after * GREATEST(EXTRACT(EPOCH FROM (next_at - point_at)), 0))
        / NULLIF(EXTRACT(EPOCH FROM (?::timestamptz - ?::timestamptz)), 0) AS average_stock_units
      FROM intervals GROUP BY product_id
    ),
    sold AS (
      SELECT product_id, SUM(quantity)::integer AS units_sold FROM (
        SELECT product_id, quantity FROM sales
        WHERE stock_deducted = 1 AND product_id IS NOT NULL AND sold_at >= ? AND sold_at <= ?
        UNION ALL
        SELECT i.product_id, i.quantity FROM sales_order_items i
        JOIN sales_orders o ON o.id = i.order_id
        WHERE i.stock_deducted = 1 AND i.product_id IS NOT NULL
          AND o.is_historical = 0 AND o.sold_at >= ? AND o.sold_at <= ?
      ) sale_rows GROUP BY product_id
    ),
    all_product_ids AS (
      SELECT product_id FROM average_stock UNION SELECT product_id FROM sold
    )
    SELECT ids.product_id,
      COALESCE(p.name, average_stock.product_name, 'Producto retirado') AS product_name,
      COALESCE(p.stock_quantity, 0)::integer AS current_stock,
      COALESCE(average_stock.average_stock_units, 0)::numeric AS average_stock_units,
      COALESCE(sold.units_sold, 0)::integer AS units_sold
    FROM all_product_ids ids
    LEFT JOIN products p ON p.id = ids.product_id
    LEFT JOIN average_stock ON average_stock.product_id = ids.product_id
    LEFT JOIN sold ON sold.product_id = ids.product_id
    ORDER BY units_sold ASC, lower(COALESCE(p.name, average_stock.product_name, '')) ASC
  `, [endAt, startAt, startAt, startAt, endAt, endAt, endAt, startAt, startDate, endDate, startDate, endDate]);

  const round = (value, places = 2) => {
    const numeric = Number(value), factor = 10 ** places;
    return Number.isFinite(numeric) ? Math.round(numeric * factor) / factor : 0;
  };
  const items = rows.map(row => {
    const unitsSold = Number(row.units_sold ?? 0);
    const averageStockUnits = Number(row.average_stock_units ?? 0);
    return {
      productId: String(row.product_id), productName: String(row.product_name ?? "Producto sin nombre"),
      currentStock: Number(row.current_stock ?? 0), unitsSold,
      averageStockUnits: round(averageStockUnits),
      ...calculateInventoryRotationMetrics({ unitsSold, averageStockUnits, periodDays: effectiveDays }),
    };
  });
  const unitsSold = items.reduce((sum, item) => sum + item.unitsSold, 0);
  const averageStockUnits = items.reduce((sum, item) => sum + item.averageStockUnits, 0);
  return {
    requestedDays, effectiveDays: round(effectiveDays), from: startAt, to: endAt,
    historyStartDate, historyAvailable: true, historyLimited,
    dataQuality: { complete: untrackedProducts === 0, untrackedProducts },
    summary: {
      unitsSold, averageStockUnits: round(averageStockUnits),
      ...calculateInventoryRotationMetrics({ unitsSold, averageStockUnits, periodDays: effectiveDays }),
    },
    items,
  };
}

export async function listStockMovements({ limit = 50 } = {}) {
  const safeLimit = Number.isSafeInteger(limit) ? Math.min(Math.max(limit, 1), 100) : 50;
  const rows = await this.queryAll(`
    SELECT id, product_id, product_name, movement_type, quantity_change,
      quantity_before, quantity_after, reason, reference_id, created_at
    FROM inventory_stock_movements
    ORDER BY created_at DESC, id DESC
    LIMIT ?
  `, [safeLimit]);
  return rows.map(row => ({
    id: String(row.id),
    productId: row.product_id == null ? null : String(row.product_id),
    productName: String(row.product_name ?? ""),
    type: String(row.movement_type),
    quantityChange: Number(row.quantity_change),
    quantityBefore: Number(row.quantity_before),
    quantityAfter: Number(row.quantity_after),
    reason: String(row.reason ?? ""),
    referenceId: row.reference_id == null ? null : String(row.reference_id),
    createdAt: String(row.created_at),
  }));
}
