/**
 * sales persistence operations.
 * These functions execute with a PostgresCatalogRepository instance as `this`.
 */
import { InventoryStockConflictError } from "../domain/inventory-errors.mjs";

export async function saveSale(sale) {
  const nowValue = this.clock();
  const now = (nowValue instanceof Date ? nowValue : new Date(nowValue)).toISOString();
  const values = [
    sale.id, sale.productId, sale.productName, sale.quantity, sale.currency,
    sale.unitSaleMinor, sale.unitCostMinor, sale.extraExpenseMinor, sale.soldAt, sale.notes, now,
  ];
  if (sale.stockDeducted) {
    const inserted = await this.db.prepare(`
      WITH updated AS (
        UPDATE products
        SET stock_quantity = stock_quantity - ?,
          attributes_json = CASE
            WHEN COALESCE(attributes_json::jsonb ->> 'availabilityMode', '') = 'manual'
              OR (COALESCE(attributes_json::jsonb ->> 'availabilityMode', '') = ''
                AND COALESCE(attributes_json::jsonb ->> 'availability', '') IN ('on_order', 'out_of_stock'))
            THEN attributes_json
            ELSE jsonb_set(jsonb_set(COALESCE(attributes_json::jsonb, '{}'::jsonb), '{availabilityMode}', '"automatic"'::jsonb, true), '{availability}',
              to_jsonb(CASE WHEN stock_quantity - ? > 0 THEN 'available' ELSE 'on_order' END), true)::text
          END
        WHERE id = ? AND stock_quantity >= ?
        RETURNING id, name, stock_quantity
      ),
      inserted AS (
        INSERT INTO sales
          (id, product_id, product_name, quantity, currency_code, unit_sale_minor,
           unit_cost_minor, extra_expense_minor, sold_at, notes, created_at, stock_deducted)
        SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1
        FROM updated
        RETURNING id, product_id, quantity
      ),
      movement AS (
        INSERT INTO inventory_stock_movements
          (id, product_id, product_name, movement_type, quantity_change,
           quantity_before, quantity_after, reason, reference_id, created_at)
        SELECT ?, updated.id, updated.name, 'sale', -inserted.quantity,
          updated.stock_quantity + inserted.quantity, updated.stock_quantity,
          'Salida por venta registrada', inserted.id, ?
        FROM updated
        JOIN inserted ON inserted.product_id = updated.id
        RETURNING id
      )
      SELECT id FROM inserted
    `).bind(
      sale.quantity, sale.quantity, sale.productId, sale.quantity, ...values,
      "stock-sale-" + sale.id, now,
    ).first();
    if (!inserted) throw new InventoryStockConflictError();
  } else {
    await this.queryRun(`INSERT INTO sales
      (id, product_id, product_name, quantity, currency_code, unit_sale_minor, unit_cost_minor,
       extra_expense_minor, sold_at, notes, created_at, stock_deducted)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`, values);
  }
  return (await this.listSales()).find(item => item.id === sale.id) ?? null;
}

export async function saveSaleOrder(order) {
  if (!order || !order.id || !Array.isArray(order.items) || order.items.length < 1) {
    throw new TypeError("A validated sale order is required");
  }
  const statements = [this.db.prepare(`
    INSERT INTO sales_orders
      (id, customer_id, currency_code, payment_type, subtotal_minor, discount_minor,
       total_minor, paid_minor, balance_minor, extra_expense_minor, due_date, sold_at, notes,
       is_historical, created_at, base_currency_code, base_exchange_rate,
       base_subtotal_minor, base_discount_minor, base_total_minor, base_extra_expense_minor, base_received_minor)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).bind(
    order.id, order.customerId, order.currency, order.paymentType, order.subtotalMinor,
    order.discountMinor, order.totalMinor, order.paidMinor, order.balanceMinor,
    order.extraExpenseMinor, order.dueDate, order.soldAt, order.notes, order.isHistorical ? 1 : 0, order.createdAt,
    order.baseCurrency ?? null, order.baseExchangeRate ?? null, order.baseSubtotalMinor ?? null,
    order.baseDiscountMinor ?? null, order.baseTotalMinor ?? null, order.baseExtraExpenseMinor ?? null,
    order.baseReceivedMinor ?? null,
  )];
  const stockStatementIndexes = [];
  for (const item of order.items) {
    if (item.stockDeducted) {
      stockStatementIndexes.push(statements.length);
      statements.push(this.db.prepare(`
        WITH updated AS (
          UPDATE products
          SET stock_quantity = stock_quantity - ?,
            attributes_json = CASE
              WHEN COALESCE(attributes_json::jsonb ->> 'availabilityMode', '') = 'manual'
                OR (COALESCE(attributes_json::jsonb ->> 'availabilityMode', '') = ''
                  AND COALESCE(attributes_json::jsonb ->> 'availability', '') IN ('on_order', 'out_of_stock'))
              THEN attributes_json
              ELSE jsonb_set(jsonb_set(COALESCE(attributes_json::jsonb, '{}'::jsonb), '{availabilityMode}', '"automatic"'::jsonb, true), '{availability}',
                to_jsonb(CASE WHEN stock_quantity - ? > 0 THEN 'available' ELSE 'on_order' END), true)::text
            END
          WHERE id = ? AND stock_quantity >= ?
          RETURNING id, name, stock_quantity
        ),
        inserted AS (
          INSERT INTO sales_order_items
            (id, order_id, product_id, product_name, quantity, currency_code,
             unit_sale_minor, unit_cost_minor, stock_deducted, created_at,
             base_cost_currency_code, base_unit_cost_minor)
          SELECT ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?
          FROM updated
          RETURNING id, product_id, quantity
        ),
        movement AS (
          INSERT INTO inventory_stock_movements
            (id, product_id, product_name, movement_type, quantity_change,
             quantity_before, quantity_after, reason, reference_id, created_at)
          SELECT ?, updated.id, updated.name, 'sale', -inserted.quantity,
            updated.stock_quantity + inserted.quantity, updated.stock_quantity,
            'Salida por venta registrada', inserted.id, ?
          FROM updated JOIN inserted ON inserted.product_id = updated.id
          RETURNING id
        )
        SELECT id FROM inserted
      `).bind(
        item.quantity, item.quantity, item.productId, item.quantity, item.id, order.id, item.productId,
        item.productName, item.quantity, order.currency, item.unitSaleMinor, item.unitCostMinor,
        order.createdAt, item.baseCostCurrencyCode ?? null, item.baseUnitCostMinor ?? null,
        "stock-sale-order-" + item.id, order.createdAt,
      ));
    } else {
      statements.push(this.db.prepare(`
        INSERT INTO sales_order_items
          (id, order_id, product_id, product_name, quantity, currency_code,
           unit_sale_minor, unit_cost_minor, stock_deducted, created_at,
           base_cost_currency_code, base_unit_cost_minor)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?)
      `).bind(
        item.id, order.id, item.productId, item.productName, item.quantity, order.currency,
        item.unitSaleMinor, item.unitCostMinor, order.createdAt,
        item.baseCostCurrencyCode ?? null, item.baseUnitCostMinor ?? null,
      ));
    }
  }
  const initialPayments = Array.isArray(order.initialPayments)
    ? order.initialPayments
    : (order.initialPayment ? [order.initialPayment] : []);
  for (const payment of initialPayments) {
    statements.push(this.db.prepare(`
      INSERT INTO sales_order_payments
        (id, order_id, amount_minor, payment_method, payment_kind, paid_at, created_at,
         tender_currency_code, tender_amount_minor, exchange_rate_to_order,
         base_currency_code, base_amount_minor, exchange_rate_to_base, bank_account_id)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).bind(
      payment.id, order.id, payment.amountMinor,
      payment.method, payment.paymentKind, payment.paidAt, order.createdAt,
      payment.tenderCurrency ?? order.currency, payment.tenderAmountMinor ?? payment.amountMinor,
      String(payment.exchangeRateToOrder ?? 1), payment.baseCurrency ?? null,
      payment.baseAmountMinor ?? null,
      payment.exchangeRateToBase == null ? null : String(payment.exchangeRateToBase),
      payment.bankAccountId ?? null,
    ));
  }
  await this.db.batch(statements, {
    validateResults(results) {
      for (const index of stockStatementIndexes) {
        if (Number(results[index]?.meta?.changes ?? 0) !== 1) {
          throw new InventoryStockConflictError();
        }
      }
    },
  });
  return this.getSaleOrder(order.id);
}

export async function saveCreditPayment(payment) {
  if (!payment || !payment.id || !payment.orderId || !Number.isSafeInteger(payment.amountMinor) || payment.amountMinor <= 0) {
    throw new TypeError("A validated credit payment is required");
  }
  const existingOrder = await this.getSaleOrder(payment.orderId);
  const tenderCurrency = String(payment.tenderCurrency ?? existingOrder?.currency ?? "NIO").toUpperCase();
  const baseCurrency = payment.baseCurrency == null ? null : String(payment.baseCurrency).toUpperCase();
  const tenderAmountMinor = payment.tenderAmountMinor ?? payment.amountMinor;
  const exchangeRateToOrder = Number(payment.exchangeRateToOrder ?? 1);
  const baseAmountMinor = payment.baseAmountMinor ?? null;
  const exchangeRateToBase = payment.exchangeRateToBase == null ? null : Number(payment.exchangeRateToBase);
  if (!Number.isSafeInteger(tenderAmountMinor) || tenderAmountMinor <= 0 ||
      !Number.isFinite(exchangeRateToOrder) || exchangeRateToOrder <= 0 ||
      (baseAmountMinor !== null && (!Number.isSafeInteger(baseAmountMinor) || baseAmountMinor < 0)) ||
      (exchangeRateToBase !== null && (!Number.isFinite(exchangeRateToBase) || exchangeRateToBase <= 0))) {
    throw new TypeError("A validated tender currency snapshot is required");
  }
  // The balance guard, accounting snapshot and payment insert live in one PostgreSQL statement.
  // Concurrent requests cannot over-collect the same receivable.
  const results = await this.db.batch([this.db.prepare(`
    WITH updated AS (
      UPDATE sales_orders
      SET paid_minor = paid_minor + ?::bigint, balance_minor = balance_minor - ?::bigint,
          base_received_minor = CASE WHEN base_currency_code = ?::text AND ?::bigint IS NOT NULL
            THEN COALESCE(base_received_minor, 0) + ?::bigint ELSE base_received_minor END
      WHERE id = ?::text AND payment_type = 'credit' AND balance_minor > 0 AND balance_minor >= ?::bigint
      RETURNING id
    )
    INSERT INTO sales_order_payments
      (id, order_id, amount_minor, payment_method, payment_kind, paid_at, created_at,
       tender_currency_code, tender_amount_minor, exchange_rate_to_order,
       base_currency_code, base_amount_minor, exchange_rate_to_base, bank_account_id)
    SELECT ?::text, updated.id, ?::bigint, ?::text, 'installment'::text, ?::text, ?::text,
      ?::text, ?::bigint, ?::numeric, ?::text, ?::bigint, ?::numeric, ?::text
    FROM updated
    RETURNING id
  `).bind(
    payment.amountMinor, payment.amountMinor, baseCurrency,
    baseAmountMinor, baseAmountMinor,
    payment.orderId, payment.amountMinor,
    payment.id, payment.amountMinor, payment.method, payment.paidAt, payment.createdAt,
    tenderCurrency, tenderAmountMinor, String(exchangeRateToOrder),
    baseCurrency, baseAmountMinor, exchangeRateToBase == null ? null : String(exchangeRateToBase),
    payment.bankAccountId ?? null,
  )]);
  if (Number(results?.[0]?.meta?.changes ?? 0) !== 1) return null;
  return this.getSaleOrder(payment.orderId);
}

export async function saveCreditPayments(payments) {
  if (!Array.isArray(payments) || payments.length < 2 || payments.length > 5) {
    throw new TypeError("Between two and five validated credit payments are required");
  }
  const orderId = String(payments[0]?.orderId ?? "");
  const existingOrder = await this.getSaleOrder(orderId);
  const fallbackCurrency = String(existingOrder?.currency ?? "NIO").toUpperCase();
  const normalized = payments.map(payment => ({
    ...payment,
    tenderCurrency: String(payment.tenderCurrency ?? fallbackCurrency).toUpperCase(),
    tenderAmountMinor: payment.tenderAmountMinor ?? payment.amountMinor,
    exchangeRateToOrder: Number(payment.exchangeRateToOrder ?? 1),
    baseCurrency: payment.baseCurrency == null ? null : String(payment.baseCurrency).toUpperCase(),
    baseAmountMinor: payment.baseAmountMinor ?? null,
    exchangeRateToBase: payment.exchangeRateToBase == null ? null : Number(payment.exchangeRateToBase),
  }));
  const totalMinor = normalized.reduce((sum, payment) => sum + Number(payment?.amountMinor ?? 0), 0);
  const baseCurrency = normalized[0]?.baseCurrency ?? null;
  if (!orderId || !Number.isSafeInteger(totalMinor) || totalMinor <= 0 ||
      normalized.some(payment => !payment?.id || String(payment.orderId) !== orderId ||
        !Number.isSafeInteger(payment.amountMinor) || payment.amountMinor <= 0 ||
        !Number.isSafeInteger(payment.tenderAmountMinor) || payment.tenderAmountMinor <= 0 ||
        !Number.isFinite(payment.exchangeRateToOrder) || payment.exchangeRateToOrder <= 0 ||
        (payment.baseCurrency !== baseCurrency) ||
        (payment.baseAmountMinor !== null && (!Number.isSafeInteger(payment.baseAmountMinor) || payment.baseAmountMinor < 0)) ||
        (payment.exchangeRateToBase !== null && (!Number.isFinite(payment.exchangeRateToBase) || payment.exchangeRateToBase <= 0)) ||
        !["cash", "transfer", "cash_on_delivery", "card", "other"].includes(payment.method) ||
        !payment.paidAt || !payment.createdAt)) {
    throw new TypeError("Validated split credit payments are required");
  }
  const baseTotalMinor = normalized.every(payment => payment.baseAmountMinor !== null)
    ? normalized.reduce((sum, payment) => sum + payment.baseAmountMinor, 0)
    : null;
  if (baseTotalMinor !== null && !Number.isSafeInteger(baseTotalMinor)) {
    throw new TypeError("The base-currency payment total is outside the supported range");
  }
  const paymentRows = normalized.map(() =>
    "(?::text, ?::bigint, ?::text, 'installment'::text, ?::text, ?::text, ?::text, ?::bigint, ?::numeric, ?::text, ?::bigint, ?::numeric, ?::text)"
  ).join(", ");
  const values = normalized.flatMap(payment => [
    payment.id, payment.amountMinor, payment.method, payment.paidAt, payment.createdAt,
    payment.tenderCurrency, payment.tenderAmountMinor, String(payment.exchangeRateToOrder),
    payment.baseCurrency, payment.baseAmountMinor,
    payment.exchangeRateToBase == null ? null : String(payment.exchangeRateToBase),
    payment.bankAccountId ?? null,
  ]);
  const results = await this.db.batch([this.db.prepare(`
    WITH updated AS (
      UPDATE sales_orders
      SET paid_minor = paid_minor + ?::bigint, balance_minor = balance_minor - ?::bigint,
          base_received_minor = CASE WHEN base_currency_code = ?::text AND ?::bigint IS NOT NULL
            THEN COALESCE(base_received_minor, 0) + ?::bigint ELSE base_received_minor END
      WHERE id = ?::text AND payment_type = 'credit' AND balance_minor > 0 AND balance_minor >= ?::bigint
      RETURNING id
    ),
    payment_rows (id, amount_minor, payment_method, payment_kind, paid_at, created_at,
      tender_currency_code, tender_amount_minor, exchange_rate_to_order,
      base_currency_code, base_amount_minor, exchange_rate_to_base, bank_account_id) AS (
      VALUES ${paymentRows}
    )
    INSERT INTO sales_order_payments
      (id, order_id, amount_minor, payment_method, payment_kind, paid_at, created_at,
       tender_currency_code, tender_amount_minor, exchange_rate_to_order,
       base_currency_code, base_amount_minor, exchange_rate_to_base, bank_account_id)
    SELECT p.id, updated.id, p.amount_minor, p.payment_method, p.payment_kind, p.paid_at, p.created_at,
      p.tender_currency_code, p.tender_amount_minor, p.exchange_rate_to_order,
      p.base_currency_code, p.base_amount_minor, p.exchange_rate_to_base, p.bank_account_id
    FROM payment_rows p CROSS JOIN updated
    RETURNING id
  `).bind(totalMinor, totalMinor, baseCurrency, baseTotalMinor, baseTotalMinor,
    orderId, totalMinor, ...values)]);
  if (Number(results?.[0]?.meta?.changes ?? 0) !== normalized.length) return null;
  return this.getSaleOrder(orderId);
}

export async function saveCreditAdjustment(adjustment) {
  if (!adjustment || !adjustment.id || !adjustment.orderId ||
      !Number.isSafeInteger(adjustment.amountMinor) || adjustment.amountMinor <= 0 ||
      !String(adjustment.reason ?? "").trim() || !adjustment.adjustedAt || !adjustment.createdAt) {
    throw new TypeError("A validated credit adjustment is required");
  }
  // Keep balance reduction and the immutable adjustment ledger in one guarded statement.
  const results = await this.db.batch([this.db.prepare(`
    WITH updated AS (
      UPDATE sales_orders
      SET balance_minor = balance_minor - ?, waived_minor = waived_minor + ?
      WHERE id = ? AND payment_type = 'credit' AND balance_minor > 0 AND balance_minor >= ?
      RETURNING id
    )
    INSERT INTO sales_order_adjustments
      (id, order_id, adjustment_type, amount_minor, reason, adjusted_at, created_at)
    SELECT ?, updated.id, 'waiver', ?, ?, ?, ?
    FROM updated
    RETURNING id
  `).bind(
    adjustment.amountMinor, adjustment.amountMinor, adjustment.orderId, adjustment.amountMinor,
    adjustment.id, adjustment.amountMinor, adjustment.reason, adjustment.adjustedAt, adjustment.createdAt,
  )]);
  if (Number(results?.[0]?.meta?.changes ?? 0) !== 1) return null;
  return this.getSaleOrder(adjustment.orderId);
}

export async function listSaleOrderAdjustments(orderId) {
  const rows = await this.queryAll(`
    SELECT a.id, a.adjustment_type, a.amount_minor, a.reason, a.adjusted_at, a.created_at,
      o.currency_code, currency.minor_unit
    FROM sales_order_adjustments a
    JOIN sales_orders o ON o.id = a.order_id
    JOIN currencies currency ON currency.code = o.currency_code
    WHERE a.order_id = ?
    ORDER BY a.adjusted_at DESC, a.created_at DESC
  `, [String(orderId)]);
  return rows.map(row => ({
    id: String(row.id),
    adjustmentType: String(row.adjustment_type),
    amount: Number(row.amount_minor) / (10 ** (Number.isInteger(row.minor_unit) ? row.minor_unit : 2)),
    currency: String(row.currency_code),
    reason: String(row.reason ?? ""),
    adjustedAt: String(row.adjusted_at),
    createdAt: String(row.created_at),
  }));
}

export async function listSaleOrderPayments(orderId) {
  const rows = await this.queryAll(`
    SELECT p.id, p.amount_minor, p.payment_method, p.payment_kind, p.paid_at,
      p.tender_currency_code, p.tender_amount_minor, p.exchange_rate_to_order,
      p.base_currency_code, p.base_amount_minor, p.exchange_rate_to_base,
      o.currency_code AS order_currency_code, order_currency.minor_unit AS order_minor_unit,
      tender_currency.minor_unit AS tender_minor_unit,
      base_currency.minor_unit AS base_minor_unit
    FROM sales_order_payments p
    JOIN sales_orders o ON o.id = p.order_id
    JOIN currencies order_currency ON order_currency.code = o.currency_code
    JOIN currencies tender_currency ON tender_currency.code = p.tender_currency_code
    LEFT JOIN currencies base_currency ON base_currency.code = p.base_currency_code
    WHERE p.order_id = ?
    ORDER BY p.paid_at DESC, p.created_at DESC
  `, [String(orderId)]);
  return rows.map(row => ({
    id: String(row.id),
    amount: Number(row.tender_amount_minor) / (10 ** (Number.isInteger(row.tender_minor_unit) ? row.tender_minor_unit : 2)),
    currency: row.tender_currency_code,
    appliedAmount: Number(row.amount_minor) / (10 ** (Number.isInteger(row.order_minor_unit) ? row.order_minor_unit : 2)),
    appliedCurrency: row.order_currency_code,
    exchangeRateToOrder: Number(row.exchange_rate_to_order),
    baseAmount: row.base_amount_minor == null ? null
      : Number(row.base_amount_minor) / (10 ** (Number.isInteger(row.base_minor_unit) ? row.base_minor_unit : 2)),
    baseCurrency: row.base_currency_code == null ? null : row.base_currency_code,
    exchangeRateToBase: row.exchange_rate_to_base == null ? null : Number(row.exchange_rate_to_base),
    paymentMethod: row.payment_method,
    paymentKind: row.payment_kind,
    paidAt: String(row.paid_at),
  }));
}

export async function getSaleOrder(orderId) {
  const orders = await this.listSaleOrders({ orderId, limit: 1 });
  return orders[0] ?? null;
}

export async function listSaleOrders({ paymentType = null, orderId = null, customerId = null, limit = 100 } = {}) {
  const safeLimit = Number.isSafeInteger(limit) ? Math.min(Math.max(limit, 1), 500) : 100;
  const clauses = [];
  const values = [];
  if (paymentType) {
    if (!["cash", "credit"].includes(paymentType)) throw new TypeError("Invalid sale order payment type");
    clauses.push("o.payment_type = ?");
    values.push(paymentType);
  }
  if (orderId) {
    clauses.push("o.id = ?");
    values.push(String(orderId));
  }
  if (customerId) {
    clauses.push("o.customer_id = ?");
    values.push(String(customerId));
  }
  const where = clauses.length ? "WHERE " + clauses.join(" AND ") : "";
  values.push(safeLimit);
  const rows = await this.queryAll(`
    SELECT o.id, o.customer_id, c.full_name AS customer_name, o.currency_code,
      o.payment_type, o.subtotal_minor, o.discount_minor, o.total_minor, o.paid_minor,
      o.balance_minor, o.waived_minor, o.extra_expense_minor, o.due_date, o.sold_at, o.notes, o.is_historical, o.created_at,
      o.base_currency_code, o.base_exchange_rate, o.base_subtotal_minor, o.base_discount_minor,
      o.base_total_minor, o.base_extra_expense_minor, o.base_received_minor,
      COUNT(DISTINCT i.id) AS item_count, COUNT(i.base_unit_cost_minor) AS base_cost_item_count,
      COALESCE(SUM(i.quantity * i.base_unit_cost_minor),0) AS base_cost_minor,
      COALESCE(SUM(i.quantity),0) AS units,
      COALESCE(STRING_AGG(i.product_name || ' × ' || i.quantity::text, ', ' ORDER BY i.product_name), '') AS products,
      COALESCE(SUM(i.quantity * i.unit_cost_minor),0) AS cost_minor
    FROM sales_orders o
    LEFT JOIN customers c ON c.id = o.customer_id
    LEFT JOIN sales_order_items i ON i.order_id = o.id
    ${where}
    GROUP BY o.id, c.full_name
    ORDER BY o.sold_at DESC, o.created_at DESC
    LIMIT ?
  `, values);
  const currencies = new Map((await this.listEnabledCurrencies()).map(item => [item.code, item]));
  return rows.map(row => {
    const scale = 10 ** (currencies.get(row.currency_code)?.minorUnit ?? 2);
    const baseScale = 10 ** (currencies.get(row.base_currency_code)?.minorUnit ?? 2);
    const total = Number(row.total_minor) / scale;
    const cost = Number(row.cost_minor) / scale;
    const expenses = Number(row.extra_expense_minor) / scale;
    return {
      id: String(row.id), orderId: String(row.id),
      customerId: row.customer_id == null ? null : String(row.customer_id),
      customerName: row.customer_name == null ? "" : String(row.customer_name),
      currency: row.currency_code, paymentType: row.payment_type, isHistorical: row.is_historical === true || Number(row.is_historical) === 1,
      subtotal: Number(row.subtotal_minor) / scale, discount: Number(row.discount_minor) / scale,
      total, paid: Number(row.paid_minor) / scale, balance: Number(row.balance_minor) / scale, waived: Number(row.waived_minor ?? 0) / scale, waivedMinor: Number(row.waived_minor ?? 0),
      baseCurrency: row.base_currency_code == null ? null : String(row.base_currency_code),
      baseExchangeRate: row.base_exchange_rate == null ? null : Number(row.base_exchange_rate),
      baseSubtotal: row.base_subtotal_minor == null ? null : Number(row.base_subtotal_minor) / baseScale,
      baseDiscount: row.base_discount_minor == null ? null : Number(row.base_discount_minor) / baseScale,
      baseTotal: row.base_total_minor == null ? null : Number(row.base_total_minor) / baseScale,
      baseExtraExpense: row.base_extra_expense_minor == null ? null : Number(row.base_extra_expense_minor) / baseScale,
      baseReceived: row.base_received_minor == null ? null : Number(row.base_received_minor) / baseScale,
      baseCost: row.base_currency_code == null || Number(row.base_cost_item_count) !== Number(row.item_count)
        ? null : Number(row.base_cost_minor) / baseScale,
      baseNetProfit: row.base_total_minor == null || row.base_extra_expense_minor == null ||
        row.base_currency_code == null || Number(row.base_cost_item_count) !== Number(row.item_count)
        ? null : (Number(row.base_total_minor) - Number(row.base_cost_minor) - Number(row.base_extra_expense_minor)) / baseScale,
      totalRevenue: total, totalCost: cost, extraExpense: expenses, netProfit: total - cost - expenses,
      dueDate: row.due_date == null ? null : String(row.due_date), soldAt: String(row.sold_at),
      notes: String(row.notes ?? ""), itemCount: Number(row.item_count), quantity: Number(row.units),
      productName: String(row.products || "Venta sin artículos"), stockDeducted: false,
      isCredit: row.payment_type === "credit",
    };
  });
}

export async function getCreditSummary() {
  const rows = await this.queryAll(`
    SELECT currency_code, COUNT(*) AS order_count,
      COALESCE(SUM(total_minor),0) AS credit_sold_minor,
      COALESCE(SUM(paid_minor),0) AS collected_minor,
      COALESCE(SUM(waived_minor),0) AS waived_minor,
      COALESCE(SUM(balance_minor),0) AS outstanding_minor,
      COUNT(*) FILTER (WHERE balance_minor > 0) AS open_orders,
      COUNT(*) FILTER (WHERE balance_minor > 0 AND due_date < CURRENT_DATE::text) AS overdue_orders
    FROM sales_orders
    WHERE payment_type = 'credit'
    GROUP BY currency_code
    ORDER BY currency_code
  `);
  const currencies = new Map((await this.listEnabledCurrencies()).map(item => [item.code, item]));
  return rows.map(row => {
    const scale = 10 ** (currencies.get(row.currency_code)?.minorUnit ?? 2);
    return {
      currency: row.currency_code, orderCount: Number(row.order_count),
      creditSold: Number(row.credit_sold_minor) / scale,
      collected: Number(row.collected_minor) / scale,
      waived: Number(row.waived_minor ?? 0) / scale,
      outstanding: Number(row.outstanding_minor) / scale,
      openOrders: Number(row.open_orders), overdueOrders: Number(row.overdue_orders),
    };
  });
}

export async function listSales() {
  const [legacyRows, orderRows] = await Promise.all([
    this.queryAll(`SELECT id, product_id, product_name, quantity, currency_code,
      unit_sale_minor, unit_cost_minor, extra_expense_minor, sold_at, notes, stock_deducted
      FROM sales ORDER BY sold_at DESC, created_at DESC`),
    this.listSaleOrders({ limit: 500 }),
  ]);
  const currencies = new Map((await this.listEnabledCurrencies()).map(item => [item.code, item]));
  const legacy = legacyRows.map(row => {
    const scale = 10 ** (currencies.get(row.currency_code)?.minorUnit ?? 2);
    return {
      id: String(row.id), productId: row.product_id == null ? null : String(row.product_id),
      productName: row.product_name, quantity: Number(row.quantity), currency: row.currency_code,
      unitSalePrice: Number(row.unit_sale_minor) / scale, unitCost: Number(row.unit_cost_minor) / scale,
      totalRevenue: Number(row.unit_sale_minor) * Number(row.quantity) / scale,
      totalCost: Number(row.unit_cost_minor) * Number(row.quantity) / scale,
      extraExpense: Number(row.extra_expense_minor) / scale,
      stockDeducted: row.stock_deducted === true || row.stock_deducted === 1,
      soldAt: row.sold_at, notes: row.notes ?? "", isCredit: false,
    };
  });
  return [...legacy, ...orderRows].sort((a, b) => String(b.soldAt).localeCompare(String(a.soldAt)));
}

export async function getSalesSummary({ from = null, to = null } = {}) {
  const filters = [], values = [];
  if (from) { filters.push("sold_at >= ?"); values.push(from); }
  if (to) { filters.push("sold_at <= ?"); values.push(to); }
  const where = filters.length ? "WHERE " + filters.join(" AND ") : "";
  const rows = await this.queryAll(`
    WITH ledger AS (
      SELECT currency_code, sold_at, quantity AS units,
        quantity * unit_sale_minor AS revenue_minor,
        quantity * unit_cost_minor AS cost_minor,
        extra_expense_minor AS expense_minor,
        quantity * unit_sale_minor AS collected_minor,
        0::bigint AS outstanding_minor
      FROM sales
      UNION ALL
      SELECT o.currency_code, o.sold_at,
        COALESCE(SUM(i.quantity),0) AS units,
        o.total_minor AS revenue_minor,
        COALESCE(SUM(i.quantity * i.unit_cost_minor),0) AS cost_minor,
        o.extra_expense_minor AS expense_minor,
        o.paid_minor AS collected_minor,
        o.balance_minor AS outstanding_minor
      FROM sales_orders o
      LEFT JOIN sales_order_items i ON i.order_id = o.id
      GROUP BY o.id
    )
    SELECT currency_code, COUNT(*) AS sale_count, COALESCE(SUM(units),0) AS units,
      COALESCE(SUM(revenue_minor),0) AS revenue_minor,
      COALESCE(SUM(cost_minor),0) AS cost_minor,
      COALESCE(SUM(expense_minor),0) AS expense_minor,
      COALESCE(SUM(collected_minor),0) AS collected_minor,
      COALESCE(SUM(outstanding_minor),0) AS outstanding_minor
    FROM ledger ${where}
    GROUP BY currency_code ORDER BY currency_code
  `, values);
  const expenseFilters = [], expenseValues = [];
  if (from) { expenseFilters.push("expense_date >= ?"); expenseValues.push(from); }
  if (to) { expenseFilters.push("expense_date <= ?"); expenseValues.push(to); }
  const expenseWhere = expenseFilters.length ? "WHERE " + expenseFilters.join(" AND ") : "";
  const expenseRows = await this.queryAll(`
    SELECT currency_code, COALESCE(SUM(amount_minor),0) AS operating_expense_minor
    FROM operating_expenses ${expenseWhere}
    GROUP BY currency_code ORDER BY currency_code
  `, expenseValues);
  const salesByCurrency = new Map(rows.map(row => [row.currency_code, row]));
  const expensesByCurrency = new Map(expenseRows.map(row => [row.currency_code, row]));
  const currencies = new Map((await this.listEnabledCurrencies()).map(item => [item.code, item]));
  const codes = [...new Set([...salesByCurrency.keys(), ...expensesByCurrency.keys()])];
  return codes.map(code => {
    const row = salesByCurrency.get(code) ?? {};
    const scale = 10 ** (currencies.get(code)?.minorUnit ?? 2);
    const revenue = Number(row.revenue_minor ?? 0) / scale;
    const cost = Number(row.cost_minor ?? 0) / scale;
    const expenses = Number(row.expense_minor ?? 0) / scale;
    const operatingExpenses = Number(expensesByCurrency.get(code)?.operating_expense_minor ?? 0) / scale;
    const collected = Number(row.collected_minor ?? 0) / scale;
    const outstanding = Number(row.outstanding_minor ?? 0) / scale;
    return {
      currency: code, saleCount: Number(row.sale_count ?? 0), units: Number(row.units ?? 0),
      revenue, cost, expenses, operatingExpenses, totalExpenses: expenses + operatingExpenses,
      collected, outstanding, grossProfit: revenue - cost,
      netProfit: revenue - cost - expenses - operatingExpenses,
    };
  });
}

export async function deleteSale(saleId) {
  const nowValue = this.clock();
  const now = (nowValue instanceof Date ? nowValue : new Date(nowValue)).toISOString();
  const row = await this.queryFirst(`
    WITH removed AS (
      DELETE FROM sales WHERE id = ?
      RETURNING product_id, product_name, quantity, stock_deducted
    ),
    restored AS (
      UPDATE products
      SET stock_quantity = products.stock_quantity + removed.quantity,
        attributes_json = CASE
          WHEN COALESCE(products.attributes_json::jsonb ->> 'availabilityMode', '') = 'manual'
            OR (COALESCE(products.attributes_json::jsonb ->> 'availabilityMode', '') = ''
              AND COALESCE(products.attributes_json::jsonb ->> 'availability', '') IN ('on_order', 'out_of_stock'))
          THEN products.attributes_json
          ELSE jsonb_set(jsonb_set(COALESCE(products.attributes_json::jsonb, '{}'::jsonb), '{availabilityMode}', '"automatic"'::jsonb, true), '{availability}',
            to_jsonb(CASE WHEN products.stock_quantity + removed.quantity > 0 THEN 'available' ELSE 'on_order' END), true)::text
        END
      FROM removed
      WHERE products.id = removed.product_id AND removed.stock_deducted = 1
      RETURNING products.id, products.name, products.stock_quantity
    ),
    movement AS (
      INSERT INTO inventory_stock_movements
        (id, product_id, product_name, movement_type, quantity_change,
         quantity_before, quantity_after, reason, reference_id, created_at)
      SELECT ?, restored.id, restored.name, 'sale_reversal', removed.quantity,
        restored.stock_quantity - removed.quantity, restored.stock_quantity,
        'Reintegro por anulación de venta', ?, ?
      FROM restored
      JOIN removed ON removed.product_id = restored.id
      RETURNING id
    )
    SELECT COUNT(*)::integer AS deleted_count FROM removed
  `, [
    String(saleId),
    "stock-sale-reversal-" + globalThis.crypto.randomUUID(),
    String(saleId),
    now,
  ]);
  return Number(row?.deleted_count ?? 0) > 0;
}
