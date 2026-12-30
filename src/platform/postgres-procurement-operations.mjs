/**
 * procurement persistence operations.
 * These functions execute with a PostgresCatalogRepository instance as `this`.
 */
import { parseJson, asBoolean } from "./postgres-catalog-mappers.mjs";

export async function listSuppliers() {
  const rows = await this.queryAll(`
    SELECT s.id, s.name, s.contact_name, s.phone, s.email, s.country, s.city,
      s.supplier_type, s.currency_code, s.payment_terms, s.notes, s.is_active,
      s.created_at, s.updated_at,
      COUNT(DISTINCT po.id)::integer AS purchase_count
    FROM suppliers s
    LEFT JOIN purchase_orders po ON po.supplier_id = s.id
    GROUP BY s.id
    ORDER BY s.is_active DESC, lower(s.name) ASC, s.id ASC
  `);
  return rows.map(row => ({
    id: String(row.id), name: String(row.name), contactName: String(row.contact_name ?? ""),
    phone: String(row.phone ?? ""), email: String(row.email ?? ""), country: String(row.country ?? ""),
    city: String(row.city ?? ""), supplierType: String(row.supplier_type ?? "other"),
    currencyCode: String(row.currency_code), paymentTerms: String(row.payment_terms ?? ""),
    notes: String(row.notes ?? ""), isActive: asBoolean(row.is_active),
    purchaseCount: Number(row.purchase_count ?? 0), createdAt: String(row.created_at ?? ""),
    updatedAt: String(row.updated_at ?? ""),
  }));
}

export async function saveSupplier(supplier) {
  if (!supplier?.id || !supplier?.name || !supplier?.currencyCode) {
    throw new TypeError("A validated supplier record is required");
  }
  const nowValue = this.clock();
  const now = (nowValue instanceof Date ? nowValue : new Date(nowValue)).toISOString();
  await this.queryRun(`
    INSERT INTO suppliers
      (id, name, contact_name, phone, email, country, city, supplier_type,
       currency_code, payment_terms, notes, is_active, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      name = excluded.name, contact_name = excluded.contact_name, phone = excluded.phone,
      email = excluded.email, country = excluded.country, city = excluded.city,
      supplier_type = excluded.supplier_type, currency_code = excluded.currency_code,
      payment_terms = excluded.payment_terms, notes = excluded.notes,
      is_active = excluded.is_active, updated_at = excluded.updated_at
  `, [
    String(supplier.id), String(supplier.name), String(supplier.contactName ?? ""),
    String(supplier.phone ?? ""), String(supplier.email ?? ""), String(supplier.country ?? "Nicaragua"),
    String(supplier.city ?? ""), String(supplier.supplierType ?? "other"),
    String(supplier.currencyCode), String(supplier.paymentTerms ?? ""), String(supplier.notes ?? ""),
    supplier.isActive === false ? 0 : 1, now, now,
  ]);
  return (await this.listSuppliers()).find(item => item.id === String(supplier.id)) ?? null;
}

export async function setSupplierActive(supplierId, isActive) {
  if (typeof isActive !== "boolean") throw new TypeError("Supplier active state must be boolean");
  const nowValue = this.clock();
  const now = (nowValue instanceof Date ? nowValue : new Date(nowValue)).toISOString();
  await this.queryRun("UPDATE suppliers SET is_active = ?, updated_at = ? WHERE id = ?", [
    isActive ? 1 : 0, now, String(supplierId),
  ]);
  return (await this.listSuppliers()).find(item => item.id === String(supplierId)) ?? null;
}

export async function listPurchases({ supplierId = null, purchaseId = null, pendingOnly = false, limit = 100 } = {}) {
  const safeLimit = Number.isSafeInteger(limit) ? Math.min(Math.max(limit, 1), 200) : 100;
  const filters = [];
  const values = [];
  if (supplierId) {
    filters.push("po.supplier_id = ?");
    values.push(String(supplierId));
  }
  if (purchaseId) {
    filters.push("po.id = ?");
    values.push(String(purchaseId));
  }
  if (pendingOnly === true) filters.push("po.balance_minor > 0");
  const where = filters.length ? "WHERE " + filters.join(" AND ") : "";
  const orderBy = pendingOnly === true
    ? "ORDER BY COALESCE(po.due_date, po.purchased_at) ASC, po.purchased_at ASC, po.created_at ASC"
    : "ORDER BY po.purchased_at DESC, po.created_at DESC";
  const rows = await this.queryAll(`
    SELECT po.id, po.supplier_id, s.name AS supplier_name, po.currency_code,
      po.base_currency_code, po.exchange_rate, po.base_subtotal_minor, po.base_discount_minor,
      po.base_total_minor, po.invoice_number, po.status, po.received_at, po.subtotal_minor, po.discount_minor, po.total_minor,
      po.paid_minor, po.balance_minor, po.due_date, po.purchased_at, po.notes,
      po.created_at, po.updated_at, c.minor_unit, bc.minor_unit AS base_minor_unit,
      COALESCE((
        SELECT json_agg(json_build_object(
          'id', i.id, 'productId', i.product_id, 'productName', i.product_name,
          'quantity', i.quantity, 'unitCostMinor', i.unit_cost_minor,
          'lineTotalMinor', i.line_total_minor, 'unitCostBaseMinor', i.unit_cost_base_minor,
          'lineTotalBaseMinor', i.line_total_base_minor
        ) ORDER BY i.product_name)
        FROM purchase_order_items i WHERE i.order_id = po.id
      ), '[]'::json) AS items_json
    FROM purchase_orders po
    JOIN suppliers s ON s.id = po.supplier_id
    JOIN currencies c ON c.code = po.currency_code
    JOIN currencies bc ON bc.code = po.base_currency_code
    ${where}
    ${orderBy}
    LIMIT ?
  `, [...values, safeLimit]);
  return rows.map(row => {
    const scale = 10 ** (Number.isInteger(row.minor_unit) ? row.minor_unit : 2);
    const baseScale = 10 ** (Number.isInteger(row.base_minor_unit) ? row.base_minor_unit : 2);
    const items = Array.isArray(row.items_json) ? row.items_json : parseJson(row.items_json, [], "purchase items");
    return {
      id: String(row.id), supplierId: String(row.supplier_id), supplierName: String(row.supplier_name),
      currency: String(row.currency_code), baseCurrency: String(row.base_currency_code),
      exchangeRate: Number(row.exchange_rate), invoiceNumber: String(row.invoice_number ?? ""),
      status: String(row.status), receivedAt: row.received_at ?? null, subtotal: Number(row.subtotal_minor) / scale,
      discount: Number(row.discount_minor) / scale, total: Number(row.total_minor) / scale,
      baseSubtotal: Number(row.base_subtotal_minor) / baseScale,
      baseDiscount: Number(row.base_discount_minor) / baseScale,
      baseTotal: Number(row.base_total_minor) / baseScale,
      paid: Number(row.paid_minor) / scale, balance: Number(row.balance_minor) / scale,
      dueDate: row.due_date ?? null, purchasedAt: String(row.purchased_at), notes: String(row.notes ?? ""),
      items: items.map(item => ({
        id: String(item.id), productId: item.productId == null ? null : String(item.productId),
        productName: String(item.productName ?? ""), quantity: Number(item.quantity),
        unitCost: Number(item.unitCostMinor) / scale, lineTotal: Number(item.lineTotalMinor) / scale,
        unitCostBase: Number(item.unitCostBaseMinor) / baseScale,
        lineTotalBase: Number(item.lineTotalBaseMinor) / baseScale,
      })),
    };
  });
}

export async function listPurchasePayments(orderId) {
  const row = await this.queryFirst(
    "SELECT currency_code FROM purchase_orders WHERE id = ?", [String(orderId)],
  );
  if (!row) return null;
  const currency = (await this.listEnabledCurrencies()).find(item => item.code === row.currency_code);
  const scale = 10 ** (currency?.minorUnit ?? 2);
  const rows = await this.queryAll(`
    SELECT p.id, p.amount_minor, p.payment_method, p.payment_kind, p.base_currency_code,
      p.base_amount_minor, p.exchange_rate_to_base, p.paid_at, p.created_at,
      base_currency.minor_unit AS base_minor_unit
    FROM purchase_order_payments p
    LEFT JOIN currencies base_currency ON base_currency.code = p.base_currency_code
    WHERE p.order_id = ?
    ORDER BY p.paid_at DESC, p.created_at DESC
  `, [String(orderId)]);
  return rows.map(payment => ({
    id: String(payment.id), amount: Number(payment.amount_minor) / scale,
    currency: row.currency_code, paymentMethod: String(payment.payment_method),
    paymentKind: String(payment.payment_kind ?? "installment"),
    baseCurrency: payment.base_currency_code == null ? null : String(payment.base_currency_code),
    baseAmount: payment.base_amount_minor == null ? null :
      Number(payment.base_amount_minor) / (10 ** (Number.isInteger(payment.base_minor_unit) ? payment.base_minor_unit : 2)),
    exchangeRateToBase: payment.exchange_rate_to_base == null ? null : Number(payment.exchange_rate_to_base),
    paidAt: String(payment.paid_at), createdAt: String(payment.created_at),
  }));
}

export async function getSupplierProfile(supplierId) {
  const supplier = (await this.listSuppliers()).find(item => item.id === String(supplierId));
  if (!supplier) return null;
  const summaryRows = await this.queryAll(`
    SELECT currency_code, COUNT(*)::integer AS order_count,
      COALESCE(SUM(total_minor), 0) AS purchased_minor,
      COALESCE(SUM(paid_minor), 0) AS paid_minor,
      COALESCE(SUM(balance_minor), 0) AS balance_minor,
      MAX(purchased_at) AS last_purchase_at
    FROM purchase_orders WHERE supplier_id = ?
    GROUP BY currency_code ORDER BY currency_code
  `, [String(supplierId)]);
  const currencies = new Map((await this.listEnabledCurrencies()).map(item => [item.code, item]));
  const summary = summaryRows.map(row => {
    const scale = 10 ** (currencies.get(row.currency_code)?.minorUnit ?? 2);
    return {
      currency: row.currency_code, orderCount: Number(row.order_count),
      purchased: Number(row.purchased_minor) / scale, paid: Number(row.paid_minor) / scale,
      outstanding: Number(row.balance_minor) / scale, lastPurchaseAt: row.last_purchase_at ?? null,
    };
  });
  const purchases = await this.listPurchases({ supplierId, limit: 200 });
  const purchaseHistory = await Promise.all(purchases.map(async purchase => ({
    ...purchase,
    payments: await this.listPurchasePayments(purchase.id),
  })));
  return { supplier, summary, purchases: purchaseHistory };
}

export async function createPurchaseOrder(order) {
  if (!order?.id || !Array.isArray(order.items) || order.items.length === 0) {
    throw new TypeError("A validated purchase order is required");
  }
  const nowValue = this.clock();
  const now = (nowValue instanceof Date ? nowValue : new Date(nowValue)).toISOString();
  const itemPayload = order.items.map(item => ({
    id: item.id, movement_id: item.movementId, product_id: item.productId,
    product_name: item.productName, quantity: item.quantity,
    unit_cost_minor: item.unitCostMinor, line_total_minor: item.lineTotalMinor,
    unit_cost_base_minor: item.unitCostBaseMinor, line_total_base_minor: item.lineTotalBaseMinor,
  }));
  const inserted = await this.queryFirst(`
    WITH order_row AS (
      INSERT INTO purchase_orders
        (id, supplier_id, currency_code, base_currency_code, exchange_rate, invoice_number, status, received_at,
         subtotal_minor, discount_minor, total_minor, base_subtotal_minor, base_discount_minor,
         base_total_minor, paid_minor, balance_minor, due_date, purchased_at, notes, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      RETURNING id, base_currency_code, status
    ),
    input_rows AS (
      SELECT * FROM jsonb_to_recordset(?::jsonb) AS x(
        id text, movement_id text, product_id text, product_name text,
        quantity integer, unit_cost_minor bigint, line_total_minor bigint,
        unit_cost_base_minor bigint, line_total_base_minor bigint
      )
    ),
    inserted_items AS (
      INSERT INTO purchase_order_items
        (id, order_id, product_id, product_name, quantity, unit_cost_minor,
         line_total_minor, unit_cost_base_minor, line_total_base_minor, created_at)
      SELECT x.id, o.id, x.product_id, x.product_name, x.quantity,
        x.unit_cost_minor, x.line_total_minor, x.unit_cost_base_minor, x.line_total_base_minor, ?
      FROM input_rows x CROSS JOIN order_row o
      RETURNING id, product_id, product_name, quantity
    ),
    updated_products AS (
      UPDATE products p
      SET stock_quantity = p.stock_quantity + i.quantity,
        attributes_json = CASE
          WHEN COALESCE(p.attributes_json::jsonb ->> 'availabilityMode', '') = 'manual'
            OR (COALESCE(p.attributes_json::jsonb ->> 'availabilityMode', '') = ''
              AND COALESCE(p.attributes_json::jsonb ->> 'availability', '') IN ('on_order', 'out_of_stock'))
          THEN p.attributes_json
          ELSE jsonb_set(jsonb_set(COALESCE(p.attributes_json::jsonb, '{}'::jsonb), '{availabilityMode}', '"automatic"'::jsonb, true), '{availability}',
            to_jsonb(CASE WHEN p.stock_quantity + i.quantity > 0 THEN 'available' ELSE 'on_order' END), true)::text
        END,
        purchase_cost_minor = x.unit_cost_base_minor,
        purchase_cost_currency_code = o.base_currency_code,
        updated_at = ?
      FROM inserted_items i
      JOIN input_rows x ON x.id = i.id
      CROSS JOIN order_row o
      WHERE p.id = i.product_id AND o.status = 'received'
      RETURNING p.id, p.name, p.stock_quantity, i.quantity, x.movement_id
    ),
    inserted_movements AS (
      INSERT INTO inventory_stock_movements
        (id, product_id, product_name, movement_type, quantity_change,
         quantity_before, quantity_after, reason, reference_id, created_at)
      SELECT u.movement_id, u.id, u.name, 'purchase', u.quantity,
        u.stock_quantity - u.quantity, u.stock_quantity,
        ?, o.id, ?
      FROM updated_products u CROSS JOIN order_row o
      RETURNING id
    ),
    inserted_payment AS (
      INSERT INTO purchase_order_payments
        (id, order_id, amount_minor, payment_method, payment_kind, base_currency_code,
         base_amount_minor, exchange_rate_to_base, paid_at, created_at, bank_account_id)
      SELECT ?, o.id, ?, ?, ?, ?, ?, ?, ?, ?, ?
      FROM order_row o WHERE ? > 0
      RETURNING id
    )
    SELECT id FROM order_row
  `, [
    order.id, order.supplierId, order.currency, order.baseCurrency, String(order.exchangeRate),
    order.invoiceNumber, order.status ?? "received",
    order.receivedAt ?? ((order.status ?? "received") === "received" ? order.purchasedAt : null),
    order.subtotalMinor, order.discountMinor, order.totalMinor,
    order.baseSubtotalMinor, order.baseDiscountMinor, order.baseTotalMinor,
    order.paidMinor, order.balanceMinor, order.dueDate, order.purchasedAt, order.notes, now, now,
    JSON.stringify(itemPayload), now, now,
    order.movementReason, now,
    order.initialPaymentId, order.paidMinor, order.paymentMethod, order.initialPaymentKind ?? "installment",
    order.initialPaymentBaseCurrency ?? order.baseCurrency,
    order.initialPaymentBaseAmountMinor ?? order.paidMinor,
    String(order.initialPaymentExchangeRateToBase ?? order.exchangeRate),
    order.purchasedAt, now, order.bankAccountId ?? null, order.paidMinor,
  ]);
  if (!inserted?.id) throw new Error("La compra no pudo registrarse");
  return (await this.listPurchases({ supplierId: order.supplierId, limit: 200 }))
    .find(item => item.id === String(order.id)) ?? null;
}

export async function receivePurchaseOrder(orderId, receipt) {
  if (!receipt?.receivedAt || !Array.isArray(receipt.movements) || receipt.movements.length === 0 ||
      receipt.movements.some(item => !item?.purchaseItemId || !item?.productId || !item?.movementId)) {
    throw new TypeError("A validated purchase receipt with catalog links is required");
  }
  const nowValue = this.clock();
  const now = (nowValue instanceof Date ? nowValue : new Date(nowValue)).toISOString();
  const movementPayload = receipt.movements.map(item => ({
    purchase_item_id: String(item.purchaseItemId),
    product_id: String(item.productId),
    movement_id: String(item.movementId),
  }));
  const received = await this.queryFirst(`
    WITH movement_ids AS (
      SELECT * FROM jsonb_to_recordset(?::jsonb) AS x(
        purchase_item_id text, product_id text, movement_id text
      )
    ),
    received_order AS (
      UPDATE purchase_orders po
      SET status = 'received', received_at = ?, updated_at = ?
      WHERE po.id = ? AND po.status = 'reserved'
        AND EXISTS (SELECT 1 FROM purchase_order_items i WHERE i.order_id = po.id)
        AND (SELECT COUNT(*) FROM movement_ids) = (
          SELECT COUNT(*) FROM purchase_order_items i WHERE i.order_id = po.id
        )
        AND (SELECT COUNT(DISTINCT m.purchase_item_id) FROM movement_ids m) = (
          SELECT COUNT(*) FROM purchase_order_items i WHERE i.order_id = po.id
        )
        AND (SELECT COUNT(DISTINCT m.movement_id) FROM movement_ids m) = (
          SELECT COUNT(*) FROM purchase_order_items i WHERE i.order_id = po.id
        )
        AND NOT EXISTS (
          SELECT 1
          FROM movement_ids m
          LEFT JOIN purchase_order_items i ON i.id = m.purchase_item_id AND i.order_id = po.id
          WHERE i.id IS NULL
        )
        AND NOT EXISTS (
          SELECT 1
          FROM purchase_order_items i
          LEFT JOIN movement_ids m ON m.purchase_item_id = i.id
          WHERE i.order_id = po.id
            AND (m.purchase_item_id IS NULL OR COALESCE(i.product_id, NULLIF(m.product_id, '')) IS NULL)
        )
      RETURNING id, base_currency_code, invoice_number
    ),
    linked_items AS (
      UPDATE purchase_order_items i
      SET product_id = m.product_id
      FROM movement_ids m CROSS JOIN received_order o
      WHERE i.id = m.purchase_item_id AND i.order_id = o.id
        AND i.product_id IS NULL AND m.product_id IS NOT NULL
      RETURNING i.id, i.product_id, i.product_name, i.quantity, i.unit_cost_base_minor, m.movement_id
    ),
    receipt_items AS (
      SELECT i.id, i.product_id, i.product_name, i.quantity,
        i.unit_cost_base_minor, m.movement_id
      FROM purchase_order_items i
      JOIN movement_ids m ON m.purchase_item_id = i.id
      JOIN received_order o ON o.id = i.order_id
      WHERE i.product_id IS NOT NULL
      UNION ALL
      SELECT i.id, i.product_id, i.product_name, i.quantity,
        i.unit_cost_base_minor, i.movement_id
      FROM linked_items i
    ),
    receipt_totals AS (
      SELECT
        i.product_id,
        SUM(i.quantity)::integer AS quantity,
        ROUND(
          SUM(i.unit_cost_base_minor::numeric * i.quantity) / NULLIF(SUM(i.quantity), 0)
        )::bigint AS weighted_unit_cost_base_minor
      FROM receipt_items i
      GROUP BY i.product_id
    ),
    updated_products AS (
      UPDATE products p
      SET stock_quantity = p.stock_quantity + t.quantity,
        attributes_json = CASE
          WHEN COALESCE(p.attributes_json::jsonb ->> 'availabilityMode', '') = 'manual'
            OR (COALESCE(p.attributes_json::jsonb ->> 'availabilityMode', '') = ''
              AND COALESCE(p.attributes_json::jsonb ->> 'availability', '') IN ('on_order', 'out_of_stock'))
          THEN p.attributes_json
          ELSE jsonb_set(jsonb_set(COALESCE(p.attributes_json::jsonb, '{}'::jsonb), '{availabilityMode}', '"automatic"'::jsonb, true), '{availability}',
            to_jsonb(CASE WHEN p.stock_quantity + t.quantity > 0 THEN 'available' ELSE 'on_order' END), true)::text
        END,
        purchase_cost_minor = t.weighted_unit_cost_base_minor,
        purchase_cost_currency_code = o.base_currency_code,
        updated_at = ?
      FROM receipt_totals t
      CROSS JOIN received_order o
      WHERE p.id = t.product_id
      RETURNING p.id, p.name, p.stock_quantity
    ),
    movement_entries AS (
      SELECT
        i.movement_id,
        p.id AS product_id,
        p.name AS product_name,
        i.quantity,
        p.stock_quantity - t.quantity +
          SUM(i.quantity) OVER (
            PARTITION BY i.product_id
            ORDER BY i.id
            ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
          ) - i.quantity AS quantity_before,
        p.stock_quantity - t.quantity +
          SUM(i.quantity) OVER (
            PARTITION BY i.product_id
            ORDER BY i.id
            ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
          ) AS quantity_after
      FROM receipt_items i
      JOIN updated_products p ON p.id = i.product_id
      JOIN receipt_totals t ON t.product_id = i.product_id
    ),
    inserted_movements AS (
      INSERT INTO inventory_stock_movements
        (id, product_id, product_name, movement_type, quantity_change,
         quantity_before, quantity_after, reason, reference_id, created_at)
      SELECT m.movement_id, m.product_id, m.product_name, 'purchase', m.quantity,
        m.quantity_before, m.quantity_after,
        ?, o.id, ?
      FROM movement_entries m
      CROSS JOIN received_order o
      RETURNING id
    )
    SELECT id FROM received_order
  `, [
    JSON.stringify(movementPayload), receipt.receivedAt, now, String(orderId),
    now, receipt.movementReason, now,
  ]);
  if (!received?.id) return null;
  return (await this.listPurchases({ purchaseId: String(orderId), limit: 1 }))[0] ?? null;
}

export async function registerPurchasePayment(orderId, payment) {
  const nowValue = this.clock();
  const now = (nowValue instanceof Date ? nowValue : new Date(nowValue)).toISOString();
  const result = await this.queryFirst(`
    WITH updated AS (
      UPDATE purchase_orders
      SET paid_minor = paid_minor + ?, balance_minor = balance_minor - ?, updated_at = ?
      WHERE id = CAST(? AS text) AND balance_minor >= ?
      RETURNING id
    ),
    inserted AS (
      INSERT INTO purchase_order_payments
        (id, order_id, amount_minor, payment_method, payment_kind, base_currency_code,
         base_amount_minor, exchange_rate_to_base, paid_at, created_at, bank_account_id)
      SELECT ?, updated.id, ?, ?, ?, ?, ?, ?, ?, ?, ? FROM updated
      RETURNING id
    )
    SELECT id FROM updated
  `, [
    payment.amountMinor, payment.amountMinor, now, String(orderId), payment.amountMinor,
    payment.id, payment.amountMinor, payment.paymentMethod, payment.paymentKind ?? "installment",
    payment.baseCurrency, payment.baseAmountMinor, String(payment.exchangeRateToBase),
    payment.paidAt, now, payment.bankAccountId ?? null,
  ]);
  if (!result?.id) return null;
  const payments = await this.listPurchasePayments(orderId);
  return { order: (await this.listPurchases({ purchaseId: String(orderId), limit: 1 }))[0] ?? null, payments };
}
