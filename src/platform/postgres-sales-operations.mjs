/**
 * Sales persistence operations.
 * These functions run with a PostgresCatalogRepository instance as `this`.
 */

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
        SET stock_quantity = stock_quantity - ?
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
      sale.quantity, sale.productId, sale.quantity, ...values,
      "stock-sale-" + sale.id, now,
    ).first();
    if (!inserted) throw new Error("Las existencias cambiaron durante el registro. Actualizá el inventario e intentá nuevamente");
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
  for (const item of order.items) {
    if (item.stockDeducted) {
      statements.push(this.db.prepare(`
        WITH updated AS (
          UPDATE products SET stock_quantity = stock_quantity - ?
          WHERE id = ? AND stock_quantity >= ?
          RETURNING id, name, stock_quantity
        ),
        inserted AS (
          INSERT INTO sales_order_items
            (id, order_id, product_id, product_name, quantity, currency_code,
             unit_sale_minor, unit_cost_minor, stock_deducted, created_at,
             base_cost_currency_code, base_unit_cost_minor)
          SELECT CASE WHEN EXISTS (SELECT 1 FROM updated) THEN ? ELSE NULL END,
            ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?
          FROM (SELECT 1) AS guard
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
        item.quantity, item.productId, item.quantity, item.id, order.id, item.productId,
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
         base_currency_code, base_amount_minor, exchange_rate_to_base)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).bind(
      payment.id, order.id, payment.amountMinor,
      payment.method, payment.paymentKind, payment.paidAt, order.createdAt,
      payment.tenderCurrency ?? order.currency, payment.tenderAmountMinor ?? payment.amountMinor,
      String(payment.exchangeRateToOrder ?? 1), payment.baseCurrency ?? null,
      payment.baseAmountMinor ?? null,
      payment.exchangeRateToBase == null ? null : String(payment.exchangeRateToBase),
    ));
  }
  await this.db.batch(statements);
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
      SET paid_minor = paid_minor + ?, balance_minor = balance_minor - ?,
          base_received_minor = CASE WHEN base_currency_code = ? AND ? IS NOT NULL
            THEN COALESCE(base_received_minor, 0) + ? ELSE base_received_minor END
      WHERE id = ? AND payment_type = 'credit' AND balance_minor > 0 AND balance_minor >= ?
      RETURNING id
    )
    INSERT INTO sales_order_payments
      (id, order_id, amount_minor, payment_method, payment_kind, paid_at, created_at,
       tender_currency_code, tender_amount_minor, exchange_rate_to_order,
       base_currency_code, base_amount_minor, exchange_rate_to_base)
    SELECT ?, updated.id, ?, ?, 'installment', ?, ?, ?, ?, ?, ?, ?, ?
    FROM updated
    RETURNING id
  `).bind(
    payment.amountMinor, payment.amountMinor, baseCurrency,
    baseAmountMinor, baseAmountMinor,
    payment.orderId, payment.amountMinor,
    payment.id, payment.amountMinor, payment.method, payment.paidAt, payment.createdAt,
    tenderCurrency, tenderAmountMinor, String(exchangeRateToOrder),
    baseCurrency, baseAmountMinor, exchangeRateToBase == null ? null : String(exchangeRateToBase),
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
        !["cash", "transfer", "card", "other"].includes(payment.method) ||
        !payment.paidAt || !payment.createdAt)) {
    throw new TypeError("Validated split credit payments are required");
  }
  const baseTotalMinor = normalized.every(payment => payment.baseAmountMinor !== null)
    ? normalized.reduce((sum, payment) => sum + payment.baseAmountMinor, 0)
    : null;
  if (baseTotalMinor !== null && !Number.isSafeInteger(baseTotalMinor)) {
    throw new TypeError("The base-currency payment total is outside the supported range");
  }
  const paymentRows = normalized.map(() => "(?, ?, ?, 'installment', ?, ?, ?, ?, ?, ?, ?, ?)").join(", ");
  const values = normalized.flatMap(payment => [
    payment.id, payment.amountMinor, payment.method, payment.paidAt, payment.createdAt,
    payment.tenderCurrency, payment.tenderAmountMinor, String(payment.exchangeRateToOrder),
    payment.baseCurrency, payment.baseAmountMinor,
    payment.exchangeRateToBase == null ? null : String(payment.exchangeRateToBase),
  ]);
  const results = await this.db.batch([this.db.prepare(`
    WITH updated AS (
      UPDATE sales_orders
      SET paid_minor = paid_minor + ?, balance_minor = balance_minor - ?,
          base_received_minor = CASE WHEN base_currency_code = ? AND ? IS NOT NULL
            THEN COALESCE(base_received_minor, 0) + ? ELSE base_received_minor END
      WHERE id = ? AND payment_type = 'credit' AND balance_minor > 0 AND balance_minor >= ?
      RETURNING id
    ),
    payment_rows (id, amount_minor, payment_method, payment_kind, paid_at, created_at,
      tender_currency_code, tender_amount_minor, exchange_rate_to_order,
      base_currency_code, base_amount_minor, exchange_rate_to_base) AS (
      VALUES ${paymentRows}
    )
    INSERT INTO sales_order_payments
      (id, order_id, amount_minor, payment_method, payment_kind, paid_at, created_at,
       tender_currency_code, tender_amount_minor, exchange_rate_to_order,
       base_currency_code, base_amount_minor, exchange_rate_to_base)
    SELECT p.id, updated.id, p.amount_minor, p.payment_method, p.payment_kind, p.paid_at, p.created_at,
      p.tender_currency_code, p.tender_amount_minor, p.exchange_rate_to_order,
      p.base_currency_code, p.base_amount_minor, p.exchange_rate_to_base
    FROM payment_rows p CROSS JOIN updated
    RETURNING id
  `).bind(totalMinor, totalMinor, baseCurrency, baseTotalMinor, baseTotalMinor,
    orderId, totalMinor, ...values)]);
  if (Number(results?.[0]?.meta?.changes ?? 0) !== normalized.length) return null;
  return this.getSaleOrder(orderId);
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
      o.balance_minor, o.extra_expense_minor, o.due_date, o.sold_at, o.notes, o.is_historical, o.created_at,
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
      total, paid: Number(row.paid_minor) / scale, balance: Number(row.balance_minor) / scale,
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
export async function getCashRegisterState() {
  const currencies = await this.listEnabledCurrencies();
  const session = await this.queryFirst(`
    SELECT id, status, opened_at, closed_at, opening_note, closing_note
    FROM cash_register_sessions
    ORDER BY CASE WHEN status = 'open' THEN 0 ELSE 1 END, opened_at DESC
    LIMIT 1
  `);
  if (!session) return { currencies, session: null, cashMovements: [] };

  const balanceRows = await this.queryAll(`
    SELECT b.currency_code, b.opening_minor, b.closing_minor,
      b.expected_minor, b.difference_minor, c.minor_unit, c.name AS currency_name
    FROM cash_register_session_balances b
    JOIN currencies c ON c.code = b.currency_code
    WHERE b.session_id = ?
    ORDER BY b.currency_code
  `, [String(session.id)]);
  const nowValue = this.clock();
  const until = session.closed_at ?? (nowValue instanceof Date ? nowValue : new Date(nowValue)).toISOString();
  const eventRows = await this.queryAll(`
    WITH cash_events AS (
      SELECT 'sale'::text AS source, 'inflow'::text AS direction,
        p.tender_currency_code AS currency_code, p.tender_amount_minor AS amount_minor
      FROM sales_order_payments p
      WHERE p.payment_method = 'cash'
        AND p.created_at::timestamptz > ?::timestamptz
        AND p.created_at::timestamptz <= ?::timestamptz
      UNION ALL
      SELECT 'purchase', 'outflow', po.currency_code, pp.amount_minor
      FROM purchase_order_payments pp
      JOIN purchase_orders po ON po.id = pp.order_id
      WHERE pp.payment_method = 'cash'
        AND pp.created_at::timestamptz > ?::timestamptz
        AND pp.created_at::timestamptz <= ?::timestamptz
      UNION ALL
      SELECT 'operating_expense', 'outflow', e.currency_code, e.amount_minor
      FROM operating_expenses e
      WHERE e.payment_method = 'cash'
        AND e.created_at::timestamptz > ?::timestamptz
        AND e.created_at::timestamptz <= ?::timestamptz
      UNION ALL
      SELECT 'manual', m.direction, m.currency_code, m.amount_minor
      FROM cash_register_movements m
      WHERE m.session_id = ?
        AND m.created_at::timestamptz > ?::timestamptz
        AND m.created_at::timestamptz <= ?::timestamptz
    )
    SELECT source, direction, currency_code,
      COUNT(*)::integer AS event_count,
      COALESCE(SUM(amount_minor),0)::bigint AS amount_minor
    FROM cash_events
    GROUP BY source, direction, currency_code
    ORDER BY currency_code, source, direction
  `, [
    String(session.opened_at), until,
    String(session.opened_at), until,
    String(session.opened_at), until,
    String(session.id), String(session.opened_at), until,
  ]);
  const currencyMap = new Map(currencies.map(item => [item.code, item]));
  const balances = balanceRows.map(row => {
    const minorUnit = Number.isInteger(row.minor_unit) ? row.minor_unit : 2;
    const scale = 10 ** minorUnit;
    const openingMinor = Number(row.opening_minor);
    const events = eventRows.filter(event => event.currency_code === row.currency_code);
    const inflowMinor = events.filter(event => event.direction === "inflow")
      .reduce((sum, event) => sum + Number(event.amount_minor), 0);
    const outflowMinor = events.filter(event => event.direction === "outflow")
      .reduce((sum, event) => sum + Number(event.amount_minor), 0);
    const calculatedExpected = openingMinor + inflowMinor - outflowMinor;
    const expectedMinor = row.expected_minor == null ? calculatedExpected : Number(row.expected_minor);
    return {
      currency: String(row.currency_code), currencyName: String(row.currency_name),
      minorUnit, opening: openingMinor / scale,
      cashIn: inflowMinor / scale, cashOut: outflowMinor / scale,
      expected: expectedMinor / scale,
      closing: row.closing_minor == null ? null : Number(row.closing_minor) / scale,
      difference: row.difference_minor == null ? null : Number(row.difference_minor) / scale,
      openingMinor, expectedMinor,
      closingMinor: row.closing_minor == null ? null : Number(row.closing_minor),
      differenceMinor: row.difference_minor == null ? null : Number(row.difference_minor),
    };
  });
  return {
    currencies,
    session: {
      id: String(session.id), status: String(session.status),
      openedAt: String(session.opened_at),
      closedAt: session.closed_at == null ? null : String(session.closed_at),
      openingNote: String(session.opening_note ?? ""),
      closingNote: String(session.closing_note ?? ""),
      balances,
    },
    cashMovements: eventRows.map(row => {
      const currency = currencyMap.get(row.currency_code);
      const scale = 10 ** (currency?.minorUnit ?? 2);
      return {
        source: String(row.source), direction: String(row.direction),
        currency: String(row.currency_code), eventCount: Number(row.event_count ?? 0),
        amount: Number(row.amount_minor ?? 0) / scale,
      };
    }),
  };
}
export async function openCashRegisterSession(session) {
  if (!session?.id || !Array.isArray(session.openingBalances) || session.openingBalances.length === 0) {
    throw new TypeError("A validated cash register opening is required");
  }
  const nowValue = this.clock();
  const now = (nowValue instanceof Date ? nowValue : new Date(nowValue)).toISOString();
  const row = await this.queryFirst(`
    WITH opened AS (
      INSERT INTO cash_register_sessions
        (id, status, opened_at, closed_at, opening_note, closing_note, created_at, updated_at)
      VALUES (?, 'open', ?::timestamptz, NULL, ?, '', ?, ?)
      ON CONFLICT DO NOTHING
      RETURNING id
    ), balances AS (
      INSERT INTO cash_register_session_balances (session_id, currency_code, opening_minor)
      SELECT opened.id, balance.currency_code, balance.opening_minor
      FROM opened
      CROSS JOIN jsonb_to_recordset(?::jsonb) AS balance(currency_code text, opening_minor bigint)
      RETURNING session_id
    )
    SELECT id FROM opened
  `, [
    String(session.id), now, String(session.note ?? ""), now, now,
    JSON.stringify(session.openingBalances.map(item => ({
      currency_code: String(item.currency), opening_minor: item.amountMinor,
    }))),
  ]);
  if (!row?.id) return null;
  return this.getCashRegisterState();
}
export async function closeCashRegisterSession({ id, closingBalances, note = "" } = {}) {
  if (!id || !Array.isArray(closingBalances) || closingBalances.length === 0) {
    throw new TypeError("A validated cash register closing is required");
  }
  const nowValue = this.clock();
  const now = (nowValue instanceof Date ? nowValue : new Date(nowValue)).toISOString();
  const row = await this.queryFirst(`
    WITH closed AS (
      UPDATE cash_register_sessions
      SET status = 'closed', closed_at = ?::timestamptz,
          closing_note = ?, updated_at = ?
      WHERE id = ? AND status = 'open'
      RETURNING id, opened_at, closed_at
    ), counted AS (
      SELECT currency_code, closing_minor
      FROM jsonb_to_recordset(?::jsonb) AS counts(currency_code text, closing_minor bigint)
    ), cash_events AS (
      SELECT 'inflow'::text AS direction, p.tender_currency_code AS currency_code,
        p.tender_amount_minor AS amount_minor
      FROM closed c
      JOIN sales_order_payments p
        ON p.created_at::timestamptz > c.opened_at
       AND p.created_at::timestamptz <= c.closed_at
      WHERE p.payment_method = 'cash'
      UNION ALL
      SELECT 'outflow', po.currency_code, pp.amount_minor
      FROM closed c
      JOIN purchase_order_payments pp
        ON pp.created_at::timestamptz > c.opened_at
       AND pp.created_at::timestamptz <= c.closed_at
      JOIN purchase_orders po ON po.id = pp.order_id
      WHERE pp.payment_method = 'cash'
      UNION ALL
      SELECT 'outflow', e.currency_code, e.amount_minor
      FROM closed c
      JOIN operating_expenses e
        ON e.created_at::timestamptz > c.opened_at
       AND e.created_at::timestamptz <= c.closed_at
      WHERE e.payment_method = 'cash'
      UNION ALL
      SELECT m.direction, m.currency_code, m.amount_minor
      FROM closed c
      JOIN cash_register_movements m
        ON m.session_id = c.id
       AND m.created_at::timestamptz > c.opened_at
       AND m.created_at::timestamptz <= c.closed_at
    ), totals AS (
      SELECT currency_code,
        COALESCE(SUM(CASE WHEN direction = 'inflow' THEN amount_minor ELSE -amount_minor END),0)::bigint AS net_minor
      FROM cash_events
      GROUP BY currency_code
    ), calculated AS (
      SELECT b.session_id, b.currency_code, b.opening_minor,
        counted.closing_minor,
        (b.opening_minor + COALESCE(totals.net_minor,0))::bigint AS expected_minor
      FROM cash_register_session_balances b
      JOIN closed c ON c.id = b.session_id
      JOIN counted ON counted.currency_code = b.currency_code
      LEFT JOIN totals ON totals.currency_code = b.currency_code
    ), updated AS (
      UPDATE cash_register_session_balances b
      SET closing_minor = calculated.closing_minor,
          expected_minor = calculated.expected_minor,
          difference_minor = calculated.closing_minor - calculated.expected_minor
      FROM calculated
      WHERE b.session_id = calculated.session_id
        AND b.currency_code = calculated.currency_code
      RETURNING b.session_id
    )
    SELECT id FROM closed
  `, [
    now, String(note), now, String(id),
    JSON.stringify(closingBalances.map(item => ({
      currency_code: String(item.currency), closing_minor: item.amountMinor,
    }))),
  ]);
  if (!row?.id) return null;
  return this.getCashRegisterState();
}
export async function createCashRegisterMovement(movement) {
  if (!movement?.id || !["inflow", "outflow"].includes(movement.direction) ||
      !movement.currency || !Number.isSafeInteger(movement.amountMinor) || movement.amountMinor <= 0 ||
      !movement.reason) {
    throw new TypeError("A validated manual cash movement is required");
  }
  const nowValue = this.clock();
  const now = (nowValue instanceof Date ? nowValue : new Date(nowValue)).toISOString();
  const row = await this.queryFirst(`
    WITH opened AS (
      SELECT id FROM cash_register_sessions WHERE status = 'open'
    ), inserted AS (
      INSERT INTO cash_register_movements
        (id, session_id, direction, currency_code, amount_minor, reason, notes, created_at)
      SELECT ?, opened.id, ?, ?, ?, ?, ?, ?
      FROM opened
      RETURNING id
    )
    SELECT id FROM inserted
  `, [
    String(movement.id), String(movement.direction), String(movement.currency),
    movement.amountMinor, String(movement.reason), String(movement.notes ?? ""), now,
  ]);
  if (!row?.id) return null;
  return this.getCashRegisterState();
}
export async function getFinancialReconciliation({ from = null, to = null } = {}) {
  const settings = await this.getCurrencySettings();
  const baseCurrency = String(settings?.baseCurrency ?? "NIO");
  const enabled = await this.listEnabledCurrencies();
  const currencyMap = new Map(enabled.map(item => [item.code, item]));
  const baseScale = 10 ** (currencyMap.get(baseCurrency)?.minorUnit ?? 2);
  const dateFilters = (column, values = []) => {
    const clauses = [];
    if (from) { clauses.push(column + " >= ?"); values.push(from); }
    if (to) { clauses.push(column + " <= ?"); values.push(to); }
    return { sql: clauses.length ? " AND " + clauses.join(" AND ") : "", values };
  };

  const salesRange = dateFilters("o.sold_at");
  const salesRows = await this.queryAll(`
    WITH item_totals AS (
      SELECT i.order_id, COUNT(*)::integer AS item_count,
        COUNT(*) FILTER (WHERE i.base_cost_currency_code = ? AND i.base_unit_cost_minor IS NOT NULL)::integer AS base_cost_count,
        COALESCE(SUM(i.quantity * i.base_unit_cost_minor)
          FILTER (WHERE i.base_cost_currency_code = ? AND i.base_unit_cost_minor IS NOT NULL), 0)::bigint AS cost_minor
      FROM sales_order_items i GROUP BY i.order_id
    ),
    payment_totals AS (
      SELECT p.order_id, COUNT(*)::integer AS payment_count,
        COUNT(*) FILTER (WHERE p.base_currency_code = ? AND p.base_amount_minor IS NOT NULL)::integer AS base_payment_count,
        COALESCE(SUM(p.base_amount_minor)
          FILTER (WHERE p.base_currency_code = ? AND p.base_amount_minor IS NOT NULL), 0)::bigint AS collected_minor
      FROM sales_order_payments p GROUP BY p.order_id
    )
    SELECT COUNT(*)::integer AS order_count,
      COALESCE(SUM(o.base_total_minor),0)::bigint AS revenue_minor,
      COALESCE(SUM(i.cost_minor),0)::bigint AS cost_minor,
      COALESCE(SUM(o.base_extra_expense_minor),0)::bigint AS selling_expense_minor,
      COALESCE(SUM(COALESCE(p.collected_minor,0)),0)::bigint AS collected_minor,
      COALESCE(SUM(o.base_total_minor - COALESCE(p.collected_minor,0)),0)::bigint AS outstanding_minor
    FROM sales_orders o
    JOIN item_totals i ON i.order_id = o.id
    LEFT JOIN payment_totals p ON p.order_id = o.id
    WHERE o.base_currency_code = ? AND o.base_total_minor IS NOT NULL
      AND o.base_extra_expense_minor IS NOT NULL
      AND i.item_count > 0 AND i.item_count = i.base_cost_count
      AND COALESCE(p.payment_count,0) = COALESCE(p.base_payment_count,0)
      ${salesRange.sql}
  `, [baseCurrency, baseCurrency, baseCurrency, baseCurrency, baseCurrency, ...salesRange.values]);
  const expenseRange = dateFilters("expense_date", [baseCurrency]);
  const expenseRows = await this.queryAll(`
    SELECT COALESCE(SUM(base_amount_minor),0)::bigint AS operating_expense_minor,
      COUNT(*)::integer AS included_count
    FROM operating_expenses
    WHERE base_currency_code = ? AND base_amount_minor IS NOT NULL
      ${expenseRange.sql}
  `, expenseRange.values);

  const cashDate = dateFilters("event_date");
  const cashRows = await this.queryAll(`
    WITH cash_events AS (
      SELECT 'inflow'::text AS direction, 'sale'::text AS source,
        p.payment_method, p.tender_currency_code AS currency_code,
        p.tender_amount_minor AS amount_minor,
        CASE WHEN p.base_currency_code = ? THEN p.base_amount_minor ELSE NULL END AS base_amount_minor,
        CASE WHEN p.base_currency_code = ? THEN p.base_currency_code ELSE NULL END AS base_currency_code,
        p.paid_at::date AS event_date
      FROM sales_order_payments p
      UNION ALL
      SELECT 'outflow', 'purchase', pp.payment_method, po.currency_code,
        pp.amount_minor,
        CASE WHEN pp.base_currency_code = ? THEN pp.base_amount_minor ELSE NULL END,
        CASE WHEN pp.base_currency_code = ? THEN pp.base_currency_code ELSE NULL END,
        pp.paid_at::date
      FROM purchase_order_payments pp
      JOIN purchase_orders po ON po.id = pp.order_id
      UNION ALL
      SELECT 'outflow', 'operating_expense', e.payment_method, e.currency_code,
        e.amount_minor,
        CASE WHEN e.base_currency_code = ? THEN e.base_amount_minor ELSE NULL END,
        CASE WHEN e.base_currency_code = ? THEN e.base_currency_code ELSE NULL END,
        e.expense_date::date
      FROM operating_expenses e
    )
    SELECT direction, source, payment_method, currency_code, base_currency_code,
      COUNT(*)::integer AS event_count,
      COALESCE(SUM(amount_minor),0)::bigint AS amount_minor,
      SUM(base_amount_minor)::bigint AS base_amount_minor,
      COUNT(*) FILTER (WHERE base_amount_minor IS NULL)::integer AS unconverted_count
    FROM cash_events
    WHERE 1=1 ${cashDate.sql}
    GROUP BY direction, source, payment_method, currency_code, base_currency_code
    ORDER BY direction, source, currency_code, payment_method
  `, [baseCurrency, baseCurrency, baseCurrency, baseCurrency, baseCurrency, baseCurrency, ...cashDate.values]);

  const reconciliationRangeSales = dateFilters("o.sold_at", [baseCurrency]);
  const reconciliationSales = await this.queryAll(`
    WITH payment_totals AS (
      SELECT order_id, COALESCE(SUM(amount_minor),0)::bigint AS recorded_paid_minor
      FROM sales_order_payments GROUP BY order_id
    )
    SELECT 'sales'::text AS source, o.currency_code,
      COUNT(*)::integer AS order_count,
      COUNT(*) FILTER (WHERE COALESCE(p.recorded_paid_minor,0) <> o.paid_minor)::integer AS mismatch_count,
      COALESCE(SUM(ABS(COALESCE(p.recorded_paid_minor,0) - o.paid_minor)),0)::bigint AS difference_minor
    FROM sales_orders o LEFT JOIN payment_totals p ON p.order_id = o.id
    WHERE o.base_currency_code = ? ${reconciliationRangeSales.sql}
    GROUP BY o.currency_code
  `, reconciliationRangeSales.values);
  const reconciliationRangePurchases = dateFilters("po.purchased_at", [baseCurrency]);
  const reconciliationPurchases = await this.queryAll(`
    WITH payment_totals AS (
      SELECT order_id, COALESCE(SUM(amount_minor),0)::bigint AS recorded_paid_minor
      FROM purchase_order_payments GROUP BY order_id
    )
    SELECT 'purchases'::text AS source, po.currency_code,
      COUNT(*)::integer AS order_count,
      COUNT(*) FILTER (WHERE COALESCE(p.recorded_paid_minor,0) <> po.paid_minor)::integer AS mismatch_count,
      COALESCE(SUM(ABS(COALESCE(p.recorded_paid_minor,0) - po.paid_minor)),0)::bigint AS difference_minor
    FROM purchase_orders po LEFT JOIN payment_totals p ON p.order_id = po.id
    WHERE po.base_currency_code = ? ${reconciliationRangePurchases.sql}
    GROUP BY po.currency_code
  `, reconciliationRangePurchases.values);

  const unconvertedRangeSales = dateFilters("sold_at");
  const unconvertedRangePurchases = dateFilters("purchased_at");
  const unconvertedRangeExpenses = dateFilters("expense_date");
  const unconvertedRows = await this.queryAll(`
    SELECT
      (SELECT COUNT(*) FROM sales WHERE 1=1 ${unconvertedRangeSales.sql})::integer AS legacy_sales,
      (SELECT COUNT(*) FROM sales_orders o WHERE (o.base_currency_code IS NULL OR o.base_currency_code <> ?)
        ${dateFilters("o.sold_at").sql})::integer AS sales_orders,
      (SELECT COUNT(*) FROM purchase_orders po WHERE (po.base_currency_code IS NULL OR po.base_currency_code <> ?)
        ${unconvertedRangePurchases.sql})::integer AS purchases,
      (SELECT COUNT(*) FROM operating_expenses e WHERE (e.base_currency_code IS NULL OR e.base_currency_code <> ?)
        ${unconvertedRangeExpenses.sql})::integer AS operating_expenses,
      (SELECT COUNT(*) FROM sales_order_payments p WHERE
        (p.base_currency_code IS NULL OR p.base_currency_code <> ?)
        ${dateFilters("p.paid_at").sql})::integer AS sales_payments,
      (SELECT COUNT(*) FROM purchase_order_payments pp WHERE
        (pp.base_currency_code IS NULL OR pp.base_currency_code <> ?)
        ${dateFilters("pp.paid_at").sql})::integer AS purchase_payments
  `, [
    ...unconvertedRangeSales.values,
    baseCurrency, ...dateFilters("o.sold_at").values,
    baseCurrency, ...unconvertedRangePurchases.values,
    baseCurrency, ...unconvertedRangeExpenses.values,
    baseCurrency, ...dateFilters("p.paid_at").values,
    baseCurrency, ...dateFilters("pp.paid_at").values,
  ]);
  const rateRows = await this.queryAll(`
    SELECT source, event_date, currency_code, base_currency_code, exchange_rate,
      COUNT(*)::integer AS event_count,
      COALESCE(SUM(amount_minor),0)::bigint AS amount_minor,
      COALESCE(SUM(base_amount_minor),0)::bigint AS base_amount_minor
    FROM (
      SELECT 'sale invoice'::text AS source, o.sold_at::date AS event_date,
        o.currency_code, o.base_currency_code, o.base_exchange_rate AS exchange_rate,
        o.total_minor AS amount_minor, o.base_total_minor AS base_amount_minor
      FROM sales_orders o
      WHERE o.base_currency_code IS NOT NULL AND o.base_exchange_rate IS NOT NULL
        AND o.base_total_minor IS NOT NULL
      UNION ALL
      SELECT 'sale collection', p.paid_at::date, p.tender_currency_code, p.base_currency_code,
        p.exchange_rate_to_base, p.tender_amount_minor, p.base_amount_minor
      FROM sales_order_payments p
      WHERE p.base_currency_code IS NOT NULL AND p.exchange_rate_to_base IS NOT NULL
        AND p.base_amount_minor IS NOT NULL
      UNION ALL
      SELECT 'purchase invoice', po.purchased_at::date, po.currency_code, po.base_currency_code,
        po.exchange_rate, po.total_minor, po.base_total_minor
      FROM purchase_orders po
      WHERE po.base_currency_code IS NOT NULL AND po.exchange_rate IS NOT NULL
        AND po.base_total_minor IS NOT NULL
      UNION ALL
      SELECT 'purchase payment', pp.paid_at::date, po.currency_code, pp.base_currency_code,
        pp.exchange_rate_to_base, pp.amount_minor, pp.base_amount_minor
      FROM purchase_order_payments pp JOIN purchase_orders po ON po.id = pp.order_id
      WHERE pp.base_currency_code IS NOT NULL AND pp.exchange_rate_to_base IS NOT NULL
        AND pp.base_amount_minor IS NOT NULL
      UNION ALL
      SELECT 'operating expense', e.expense_date::date, e.currency_code, e.base_currency_code,
        e.exchange_rate_to_base, e.amount_minor, e.base_amount_minor
      FROM operating_expenses e
      WHERE e.base_currency_code IS NOT NULL AND e.exchange_rate_to_base IS NOT NULL
        AND e.base_amount_minor IS NOT NULL
    ) snapshots
    WHERE 1=1 ${dateFilters("event_date").sql}
    GROUP BY source, event_date, currency_code, base_currency_code, exchange_rate
    ORDER BY event_date DESC, source, currency_code
    LIMIT 100
  `, dateFilters("event_date").values);

  const summary = salesRows[0] ?? {};
  const expenses = Number(expenseRows[0]?.operating_expense_minor ?? 0);
  const reconciliation = [...reconciliationSales, ...reconciliationPurchases].map(row => {
    const scale = 10 ** (currencyMap.get(row.currency_code)?.minorUnit ?? 2);
    return {
      source: row.source, currency: row.currency_code, orderCount: Number(row.order_count ?? 0),
      mismatchCount: Number(row.mismatch_count ?? 0),
      difference: Number(row.difference_minor ?? 0) / scale,
    };
  });
  const cashMovements = cashRows.map(row => {
    const scale = 10 ** (currencyMap.get(row.currency_code)?.minorUnit ?? 2);
    return {
      direction: row.direction, source: row.source, paymentMethod: row.payment_method,
      currency: row.currency_code, eventCount: Number(row.event_count ?? 0),
      amount: Number(row.amount_minor ?? 0) / scale,
      baseCurrency: row.base_currency_code ?? null,
      baseAmount: row.base_amount_minor == null ? null : Number(row.base_amount_minor) / baseScale,
      unconvertedCount: Number(row.unconverted_count ?? 0),
    };
  });
  const rateAudit = rateRows.map(row => ({
    source: String(row.source), date: String(row.event_date), currency: String(row.currency_code),
    baseCurrency: String(row.base_currency_code), exchangeRate: Number(row.exchange_rate),
    amount: Number(row.amount_minor ?? 0) / (10 ** (currencyMap.get(row.currency_code)?.minorUnit ?? 2)),
    baseAmount: Number(row.base_amount_minor ?? 0) /
      (10 ** (currencyMap.get(row.base_currency_code)?.minorUnit ?? 2)),
    eventCount: Number(row.event_count ?? 0),
  }));
  const missing = unconvertedRows[0] ?? {};
  const unconverted = {
    legacySales: Number(missing.legacy_sales ?? 0), salesOrders: Number(missing.sales_orders ?? 0),
    purchases: Number(missing.purchases ?? 0), operatingExpenses: Number(missing.operating_expenses ?? 0),
    salesPayments: Number(missing.sales_payments ?? 0), purchasePayments: Number(missing.purchase_payments ?? 0),
  };
  return {
    baseCurrency,
    exchangeRate: settings?.usdToNioRate ?? null,
    summary: {
      saleOrderCount: Number(summary.order_count ?? 0),
      revenue: Number(summary.revenue_minor ?? 0) / baseScale,
      collected: Number(summary.collected_minor ?? 0) / baseScale,
      outstanding: Number(summary.outstanding_minor ?? 0) / baseScale,
      cost: Number(summary.cost_minor ?? 0) / baseScale,
      sellingExpenses: Number(summary.selling_expense_minor ?? 0) / baseScale,
      operatingExpenses: expenses / baseScale,
      grossProfit: (Number(summary.revenue_minor ?? 0) - Number(summary.cost_minor ?? 0)) / baseScale,
      netProfit: (Number(summary.revenue_minor ?? 0) - Number(summary.cost_minor ?? 0) -
        Number(summary.selling_expense_minor ?? 0)) / baseScale - expenses / baseScale,
    },
    cashMovements, reconciliation, rateAudit, unconverted,
  };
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
      SET stock_quantity = products.stock_quantity + removed.quantity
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
export async function listOperatingExpenses({ from = null, to = null, limit = 100 } = {}) {
  const safeLimit = Number.isSafeInteger(limit) ? Math.min(Math.max(limit, 1), 300) : 100;
  const filters = [], values = [];
  if (from) { filters.push("e.expense_date >= ?"); values.push(from); }
  if (to) { filters.push("e.expense_date <= ?"); values.push(to); }
  const where = filters.length ? "WHERE " + filters.join(" AND ") : "";
  const rows = await this.queryAll(`
    SELECT e.id, e.description, e.category, e.currency_code, e.amount_minor,
      e.payment_method, e.base_currency_code, e.base_amount_minor, e.exchange_rate_to_base,
      e.expense_date, e.notes, e.created_at, c.minor_unit,
      base_currency.minor_unit AS base_minor_unit
    FROM operating_expenses e
    JOIN currencies c ON c.code = e.currency_code
    LEFT JOIN currencies base_currency ON base_currency.code = e.base_currency_code
    ${where}
    ORDER BY e.expense_date DESC, e.created_at DESC, e.id DESC
    LIMIT ?
  `, [...values, safeLimit]);
  return rows.map(row => ({
    id: String(row.id), description: String(row.description), category: String(row.category),
    currency: String(row.currency_code),
    amount: Number(row.amount_minor) / (10 ** (Number.isInteger(row.minor_unit) ? row.minor_unit : 2)),
    paymentMethod: String(row.payment_method ?? "other"),
    baseCurrency: row.base_currency_code == null ? null : String(row.base_currency_code),
    baseAmount: row.base_amount_minor == null ? null :
      Number(row.base_amount_minor) / (10 ** (Number.isInteger(row.base_minor_unit) ? row.base_minor_unit : 2)),
    exchangeRateToBase: row.exchange_rate_to_base == null ? null : Number(row.exchange_rate_to_base),
    expenseDate: String(row.expense_date), notes: String(row.notes ?? ""),
    createdAt: String(row.created_at ?? ""),
  }));
}
export async function createOperatingExpense(expense) {
  if (!expense?.id || !expense?.description || !expense?.currency ||
      !Number.isSafeInteger(expense.amountMinor) || expense.amountMinor <= 0 ||
      !["cash", "transfer", "card", "other"].includes(expense.paymentMethod) ||
      !expense.baseCurrency || !Number.isSafeInteger(expense.baseAmountMinor) || expense.baseAmountMinor < 0 ||
      !Number.isFinite(expense.exchangeRateToBase) || expense.exchangeRateToBase <= 0) {
    throw new TypeError("A validated operating expense with accounting snapshot is required");
  }
  const timestampValue = this.clock();
  const createdAt = (timestampValue instanceof Date ? timestampValue : new Date(timestampValue)).toISOString();
  await this.queryRun(`
    INSERT INTO operating_expenses
      (id, description, category, currency_code, amount_minor, payment_method,
       base_currency_code, base_amount_minor, exchange_rate_to_base,
       expense_date, notes, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `, [String(expense.id), String(expense.description), String(expense.category),
    String(expense.currency), expense.amountMinor, String(expense.paymentMethod),
    String(expense.baseCurrency), expense.baseAmountMinor, String(expense.exchangeRateToBase),
    String(expense.expenseDate), String(expense.notes ?? ""), createdAt]);
  return (await this.listOperatingExpenses({ limit: 300 })).find(item => item.id === String(expense.id)) ?? null;
}
export async function deleteOperatingExpense(expenseId) {
  const row = await this.queryFirst("DELETE FROM operating_expenses WHERE id = ? RETURNING id", [String(expenseId)]);
  return Boolean(row?.id);
}
