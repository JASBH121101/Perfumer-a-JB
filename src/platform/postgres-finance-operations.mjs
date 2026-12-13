/**
 * finance persistence operations.
 * These functions execute with a PostgresCatalogRepository instance as `this`.
 */

function toIsoTimestamp(value) {
  const date = value instanceof Date ? value : new Date(value);
  if (!Number.isFinite(date.getTime())) throw new TypeError("Invalid cash-register timestamp");
  return date.toISOString();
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
  const openedAt = toIsoTimestamp(session.opened_at);
  const closedAt = session.closed_at == null ? null : toIsoTimestamp(session.closed_at);
  const nowValue = this.clock();
  const until = closedAt ?? toIsoTimestamp(nowValue);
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
    openedAt, until,
    openedAt, until,
    openedAt, until,
    String(session.id), openedAt, until,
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
      openedAt,
      closedAt,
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
        COUNT(*) FILTER (WHERE p.base_currency_code = ? AND p.exchange_rate_to_base IS NOT NULL AND p.base_amount_minor IS NOT NULL)::integer AS base_payment_count,
        COALESCE(SUM(p.base_amount_minor)
          FILTER (WHERE p.base_currency_code = ? AND p.exchange_rate_to_base IS NOT NULL AND p.base_amount_minor IS NOT NULL), 0)::bigint AS collected_minor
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
    WHERE o.base_currency_code = ? AND o.base_exchange_rate IS NOT NULL
      AND o.base_total_minor IS NOT NULL AND o.base_extra_expense_minor IS NOT NULL
      AND i.item_count > 0 AND i.item_count = i.base_cost_count
      AND COALESCE(p.payment_count,0) = COALESCE(p.base_payment_count,0)
      ${salesRange.sql}
  `, [baseCurrency, baseCurrency, baseCurrency, baseCurrency, baseCurrency, ...salesRange.values]);
  const expenseRange = dateFilters("expense_date", [baseCurrency]);
  const expenseRows = await this.queryAll(`
    SELECT COALESCE(SUM(base_amount_minor),0)::bigint AS operating_expense_minor,
      COUNT(*)::integer AS included_count
    FROM operating_expenses
    WHERE base_currency_code = ? AND exchange_rate_to_base IS NOT NULL AND base_amount_minor IS NOT NULL
      ${expenseRange.sql}
  `, expenseRange.values);

  const cashDate = dateFilters("event_date");
  const cashRows = await this.queryAll(`
    WITH cash_events AS (
      SELECT 'inflow'::text AS direction, 'sale'::text AS source,
        p.payment_method, p.tender_currency_code AS currency_code,
        p.tender_amount_minor AS amount_minor,
        CASE WHEN p.base_currency_code = ? AND p.exchange_rate_to_base IS NOT NULL
          THEN p.base_amount_minor ELSE NULL END AS base_amount_minor,
        CASE WHEN p.base_currency_code = ? AND p.exchange_rate_to_base IS NOT NULL
          THEN p.base_currency_code ELSE NULL END AS base_currency_code,
        p.paid_at::date AS event_date
      FROM sales_order_payments p
      UNION ALL
      SELECT 'outflow', 'purchase', pp.payment_method, po.currency_code,
        pp.amount_minor,
        CASE WHEN pp.base_currency_code = ? AND pp.exchange_rate_to_base IS NOT NULL
          THEN pp.base_amount_minor ELSE NULL END,
        CASE WHEN pp.base_currency_code = ? AND pp.exchange_rate_to_base IS NOT NULL
          THEN pp.base_currency_code ELSE NULL END,
        pp.paid_at::date
      FROM purchase_order_payments pp
      JOIN purchase_orders po ON po.id = pp.order_id
      UNION ALL
      SELECT 'outflow', 'operating_expense', e.payment_method, e.currency_code,
        e.amount_minor,
        CASE WHEN e.base_currency_code = ? AND e.exchange_rate_to_base IS NOT NULL
          THEN e.base_amount_minor ELSE NULL END,
        CASE WHEN e.base_currency_code = ? AND e.exchange_rate_to_base IS NOT NULL
          THEN e.base_currency_code ELSE NULL END,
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
      (SELECT COUNT(*) FROM sales_orders o
        WHERE (o.base_currency_code IS DISTINCT FROM ? OR o.base_exchange_rate IS NULL
          OR o.base_total_minor IS NULL OR o.base_extra_expense_minor IS NULL
          OR NOT EXISTS (SELECT 1 FROM sales_order_items i WHERE i.order_id = o.id)
          OR EXISTS (SELECT 1 FROM sales_order_items i WHERE i.order_id = o.id
            AND (i.base_cost_currency_code IS DISTINCT FROM ? OR i.base_unit_cost_minor IS NULL))
          OR EXISTS (SELECT 1 FROM sales_order_payments p WHERE p.order_id = o.id
            AND (p.base_currency_code IS DISTINCT FROM ? OR p.exchange_rate_to_base IS NULL
              OR p.base_amount_minor IS NULL)))
        ${dateFilters("o.sold_at").sql})::integer AS sales_orders,
      (SELECT COUNT(*) FROM purchase_orders po
        WHERE (po.base_currency_code IS DISTINCT FROM ? OR po.exchange_rate IS NULL OR po.base_total_minor IS NULL)
        ${unconvertedRangePurchases.sql})::integer AS purchases,
      (SELECT COUNT(*) FROM operating_expenses e
        WHERE (e.base_currency_code IS DISTINCT FROM ? OR e.exchange_rate_to_base IS NULL OR e.base_amount_minor IS NULL)
        ${unconvertedRangeExpenses.sql})::integer AS operating_expenses,
      (SELECT COUNT(*) FROM sales_order_payments p
        WHERE (p.base_currency_code IS DISTINCT FROM ? OR p.exchange_rate_to_base IS NULL OR p.base_amount_minor IS NULL)
        ${dateFilters("p.paid_at").sql})::integer AS sales_payments,
      (SELECT COUNT(*) FROM purchase_order_payments pp
        WHERE (pp.base_currency_code IS DISTINCT FROM ? OR pp.exchange_rate_to_base IS NULL OR pp.base_amount_minor IS NULL)
        ${dateFilters("pp.paid_at").sql})::integer AS purchase_payments
  `, [
    ...unconvertedRangeSales.values,
    baseCurrency, baseCurrency, baseCurrency, ...dateFilters("o.sold_at").values,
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

export async function listOperatingExpenses({ from = null, to = null, expenseId = null, limit = 100 } = {}) {
  const safeLimit = Number.isSafeInteger(limit) ? Math.min(Math.max(limit, 1), 300) : 100;
  const filters = [], values = [];
  if (from) { filters.push("e.expense_date >= ?"); values.push(from); }
  if (to) { filters.push("e.expense_date <= ?"); values.push(to); }
  if (expenseId) { filters.push("e.id = ?"); values.push(String(expenseId)); }
  const where = filters.length ? "WHERE " + filters.join(" AND ") : "";
  const rows = await this.queryAll(\`
    SELECT e.id, e.description, e.category, e.currency_code, e.amount_minor,
      COALESCE((
        SELECT p.payment_method
        FROM operating_expense_payments p
        WHERE p.expense_id = e.id
        ORDER BY p.payment_number ASC
        LIMIT 1
      ), e.payment_method) AS payment_method,
      e.base_currency_code, e.base_amount_minor, e.exchange_rate_to_base,
      e.expense_date, e.notes, e.created_at, e.planned_payment_count, c.minor_unit,
      base_currency.minor_unit AS base_minor_unit,
      COALESCE(payment_totals.paid_minor, 0) AS paid_minor,
      COALESCE(payment_totals.payment_count, 0) AS payment_count
    FROM operating_expenses e
    JOIN currencies c ON c.code = e.currency_code
    LEFT JOIN currencies base_currency ON base_currency.code = e.base_currency_code
    LEFT JOIN LATERAL (
      SELECT SUM(p.amount_minor)::bigint AS paid_minor, COUNT(*)::integer AS payment_count
      FROM operating_expense_payments p
      WHERE p.expense_id = e.id
    ) payment_totals ON true
    \${where}
    ORDER BY e.expense_date DESC, e.created_at DESC, e.id DESC
    LIMIT ?
  \`, [...values, safeLimit]);
  return rows.map(row => {
    const scale = 10 ** (Number.isInteger(row.minor_unit) ? row.minor_unit : 2);
    const totalMinor = Number(row.amount_minor);
    const paidMinor = Number(row.paid_minor ?? 0);
    return {
      id: String(row.id), description: String(row.description), category: String(row.category),
      currency: String(row.currency_code), amount: totalMinor / scale,
      paid: paidMinor / scale, balance: Math.max(0, totalMinor - paidMinor) / scale,
      paymentCount: Number(row.payment_count ?? 0),
      plannedPaymentCount: Number(row.planned_payment_count ?? 1),
      paymentMethod: String(row.payment_method ?? "other"),
      baseCurrency: row.base_currency_code == null ? null : String(row.base_currency_code),
      baseAmount: row.base_amount_minor == null ? null :
        Number(row.base_amount_minor) / (10 ** (Number.isInteger(row.base_minor_unit) ? row.base_minor_unit : 2)),
      exchangeRateToBase: row.exchange_rate_to_base == null ? null : Number(row.exchange_rate_to_base),
      expenseDate: String(row.expense_date), notes: String(row.notes ?? ""),
      createdAt: String(row.created_at ?? ""),
    };
  });
}

export async function getOperatingExpenseById(expenseId) {
  const rows = await this.listOperatingExpenses({ expenseId: String(expenseId), limit: 1 });
  return rows[0] ?? null;
}

export async function listOperatingExpensePayments(expenseId) {
  const expense = await this.getOperatingExpenseById(expenseId);
  if (!expense) return null;
  const rows = await this.queryAll(\`
    SELECT p.id, p.payment_number, p.currency_code, p.amount_minor, p.payment_method,
      p.bank_account_id, p.paid_at, p.base_currency_code, p.base_amount_minor,
      p.exchange_rate_to_base, p.created_at, c.minor_unit,
      bc.minor_unit AS base_minor_unit, ba.bank_name, ba.account_alias
    FROM operating_expense_payments p
    JOIN currencies c ON c.code = p.currency_code
    LEFT JOIN currencies bc ON bc.code = p.base_currency_code
    LEFT JOIN bank_accounts ba ON ba.id = p.bank_account_id
    WHERE p.expense_id = ?
    ORDER BY p.payment_number ASC, p.paid_at ASC, p.created_at ASC
  \`, [String(expenseId)]);
  const payments = rows.map(row => ({
    id: String(row.id), paymentNumber: Number(row.payment_number),
    amount: Number(row.amount_minor) / (10 ** (Number.isInteger(row.minor_unit) ? row.minor_unit : 2)),
    currency: String(row.currency_code), paymentMethod: String(row.payment_method),
    bankAccountId: row.bank_account_id == null ? null : String(row.bank_account_id),
    bankAccountLabel: row.bank_name
      ? String(row.bank_name) + " · " + String(row.account_alias ?? "")
      : null,
    paidAt: String(row.paid_at),
    baseCurrency: row.base_currency_code == null ? null : String(row.base_currency_code),
    baseAmount: row.base_amount_minor == null ? null :
      Number(row.base_amount_minor) / (10 ** (Number.isInteger(row.base_minor_unit) ? row.base_minor_unit : 2)),
    exchangeRateToBase: row.exchange_rate_to_base == null ? null : Number(row.exchange_rate_to_base),
    createdAt: String(row.created_at ?? ""),
  }));
  return { expense, payments };
}

export async function createOperatingExpense(expense) {
  if (!expense?.id || !expense?.description || !expense?.currency ||
      !Number.isSafeInteger(expense.amountMinor) || expense.amountMinor <= 0 ||
      !Number.isSafeInteger(expense.plannedPaymentCount) || expense.plannedPaymentCount < 1 || expense.plannedPaymentCount > 24 ||
      !Number.isSafeInteger(expense.initialPaymentMinor) || expense.initialPaymentMinor < 0 ||
      expense.initialPaymentMinor > expense.amountMinor ||
      !["cash", "transfer", "card", "other"].includes(expense.initialPaymentMethod) ||
      (expense.initialPaymentMethod === "transfer" && expense.initialPaymentMinor > 0 && !expense.initialBankAccountId) ||
      (expense.initialPaymentMethod !== "transfer" && expense.initialBankAccountId) ||
      !expense.baseCurrency || !Number.isSafeInteger(expense.baseAmountMinor) || expense.baseAmountMinor < 0 ||
      !Number.isSafeInteger(expense.initialPaymentBaseAmountMinor) || expense.initialPaymentBaseAmountMinor < 0 ||
      !Number.isFinite(expense.exchangeRateToBase) || expense.exchangeRateToBase <= 0) {
    throw new TypeError("A validated operating expense with an installment and accounting snapshot is required");
  }
  const timestampValue = this.clock();
  const createdAt = (timestampValue instanceof Date ? timestampValue : new Date(timestampValue)).toISOString();
  await this.queryFirst(\`
    WITH expense_row AS (
      INSERT INTO operating_expenses
        (id, description, category, currency_code, amount_minor, payment_method,
         base_currency_code, base_amount_minor, exchange_rate_to_base,
         expense_date, notes, created_at, bank_account_id, planned_payment_count)
      VALUES (?, ?, ?, ?, ?, 'other', ?, ?, ?, ?, ?, ?, NULL, ?)
      RETURNING id
    ),
    payment_row AS (
      INSERT INTO operating_expense_payments
        (id, expense_id, payment_number, currency_code, amount_minor, payment_method,
         bank_account_id, paid_at, base_currency_code, base_amount_minor,
         exchange_rate_to_base, created_at)
      SELECT ?, e.id, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?
      FROM expense_row e
      WHERE ? > 0
      RETURNING id, bank_account_id, currency_code, amount_minor, payment_method
    ),
    bank_movement AS (
      INSERT INTO bank_transactions
        (id, bank_account_id, currency_code, direction, transaction_type,
         amount_minor, description, source_type, source_id, created_at)
      SELECT 'bank-expense-payment-' || p.id, p.bank_account_id, p.currency_code,
        'outflow', 'operating_expense', p.amount_minor,
        LEFT('Pago de gasto operativo · ' || ?, 160),
        'operating_expense', p.id, ?
      FROM payment_row p
      WHERE p.payment_method = 'transfer'
      RETURNING id
    )
    SELECT id FROM expense_row
  \`, [
    String(expense.id), String(expense.description), String(expense.category),
    String(expense.currency), expense.amountMinor, String(expense.baseCurrency),
    expense.baseAmountMinor, String(expense.exchangeRateToBase),
    String(expense.expenseDate), String(expense.notes ?? ""), createdAt, expense.plannedPaymentCount,
    String(expense.initialPaymentId), String(expense.currency), expense.initialPaymentMinor,
    String(expense.initialPaymentMethod), expense.initialBankAccountId ?? null,
    String(expense.initialPaymentDate), String(expense.baseCurrency),
    expense.initialPaymentBaseAmountMinor, String(expense.exchangeRateToBase), createdAt,
    expense.initialPaymentMinor, String(expense.description), createdAt,
  ]);
  return this.getOperatingExpenseById(String(expense.id));
}

export async function registerOperatingExpensePayment(payment) {
  if (!payment?.id || !payment?.expenseId || !payment?.currency ||
      !Number.isSafeInteger(payment.amountMinor) || payment.amountMinor <= 0 ||
      !["cash", "transfer", "card", "other"].includes(payment.paymentMethod) ||
      (payment.paymentMethod === "transfer" && !payment.bankAccountId) ||
      (payment.paymentMethod !== "transfer" && payment.bankAccountId) ||
      !payment.baseCurrency || !Number.isSafeInteger(payment.baseAmountMinor) || payment.baseAmountMinor < 0 ||
      !Number.isFinite(payment.exchangeRateToBase) || payment.exchangeRateToBase <= 0) {
    throw new TypeError("A validated operating expense payment with accounting snapshot is required");
  }
  const timestampValue = this.clock();
  const createdAt = (timestampValue instanceof Date ? timestampValue : new Date(timestampValue)).toISOString();
  const inserted = await this.queryFirst(\`
    WITH locked_expense AS MATERIALIZED (
      SELECT e.id, e.amount_minor, e.currency_code, e.description, e.planned_payment_count
      FROM operating_expenses e
      WHERE e.id = ?
      FOR UPDATE
    ),
    paid_total AS MATERIALIZED (
      SELECT COALESCE(SUM(p.amount_minor), 0)::bigint AS paid_minor
      FROM locked_expense e
      LEFT JOIN operating_expense_payments p ON p.expense_id = e.id
    ),
    next_payment AS (
      SELECT (COALESCE(MAX(p.payment_number), 0) + 1)::smallint AS payment_number
      FROM locked_expense e
      LEFT JOIN operating_expense_payments p ON p.expense_id = e.id
    ),
    payment_row AS (
      INSERT INTO operating_expense_payments
        (id, expense_id, payment_number, currency_code, amount_minor, payment_method,
         bank_account_id, paid_at, base_currency_code, base_amount_minor,
         exchange_rate_to_base, created_at)
      SELECT ?, e.id, n.payment_number, ?, ?, ?, ?, ?, ?, ?, ?, ?
      FROM locked_expense e
      CROSS JOIN paid_total t
      CROSS JOIN next_payment n
      WHERE e.currency_code = ?
        AND ? <= e.amount_minor - t.paid_minor
        AND n.payment_number <= e.planned_payment_count
      RETURNING id, bank_account_id, currency_code, amount_minor, payment_method
    ),
    bank_movement AS (
      INSERT INTO bank_transactions
        (id, bank_account_id, currency_code, direction, transaction_type,
         amount_minor, description, source_type, source_id, created_at)
      SELECT 'bank-expense-payment-' || p.id, p.bank_account_id, p.currency_code,
        'outflow', 'operating_expense', p.amount_minor,
        LEFT('Abono de gasto operativo · ' || ?, 160),
        'operating_expense', p.id, ?
      FROM payment_row p
      WHERE p.payment_method = 'transfer'
      RETURNING id
    )
    SELECT id FROM payment_row
  \`, [
    String(payment.expenseId), String(payment.id), String(payment.currency), payment.amountMinor,
    String(payment.paymentMethod), payment.bankAccountId ?? null, String(payment.paidAt),
    String(payment.baseCurrency), payment.baseAmountMinor, String(payment.exchangeRateToBase),
    createdAt, String(payment.currency), payment.amountMinor, String(payment.expenseId), createdAt,
  ]);
  if (!inserted?.id) return null;
  return this.listOperatingExpensePayments(String(payment.expenseId));
}

export async function deleteOperatingExpense(expenseId) {
  const timestampValue = this.clock();
  const createdAt = (timestampValue instanceof Date ? timestampValue : new Date(timestampValue)).toISOString();
  const row = await this.queryFirst(\`
    WITH target AS MATERIALIZED (
      SELECT id, description
      FROM operating_expenses
      WHERE id = ?
      FOR UPDATE
    ),
    reversals AS (
      INSERT INTO bank_transactions
        (id, bank_account_id, currency_code, direction, transaction_type,
         amount_minor, description, source_type, source_id, created_at)
      SELECT 'bank-expense-reversal-' || p.id, p.bank_account_id, p.currency_code,
        'inflow', 'deposit', p.amount_minor,
        LEFT('Reverso por eliminación · ' || e.description, 160),
        'manual', 'expense-delete-reversal-' || p.id, ?
      FROM operating_expense_payments p
      JOIN target e ON e.id = p.expense_id
      WHERE p.payment_method = 'transfer'
      RETURNING id
    ),
    deleted AS (
      DELETE FROM operating_expenses e
      WHERE e.id IN (SELECT id FROM target)
        AND (SELECT COUNT(*) FROM reversals) >= 0
      RETURNING e.id
    )
    SELECT id FROM deleted
  \`, [String(expenseId), createdAt]);
  return Boolean(row?.id);
}
export async function deleteOperatingExpense(expenseId) {
  const row = await this.queryFirst("DELETE FROM operating_expenses WHERE id = ? RETURNING id", [String(expenseId)]);
  return Boolean(row?.id);
}
