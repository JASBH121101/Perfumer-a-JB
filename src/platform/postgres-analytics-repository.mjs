import { normalizeAnalyticsDateRange } from "../domain/jb-analytics.mjs";

/**
 * First-party aggregate analytics persistence.
 * Only coarse, allowlisted event metadata is stored; no IP or raw User-Agent.
 */
export class PostgresAnalyticsRepository {
  constructor(database, { clock = () => new Date(), idFactory } = {}) {
    if (!database || typeof database.prepare !== "function") {
      throw new TypeError("A PostgreSQL database adapter is required");
    }
    this.db = database;
    this.clock = clock;
    this.idFactory = idFactory;
  }

  async queryAll(sql, values = []) {
    const statement = this.db.prepare(sql);
    const bound = values.length ? statement.bind(...values) : statement;
    const result = await bound.all();
    if (result?.success === false) throw new Error("Analytics query failed");
    return Array.isArray(result?.results) ? result.results : [];
  }

  async queryFirst(sql, values = []) {
    const statement = this.db.prepare(sql);
    const bound = values.length ? statement.bind(...values) : statement;
    const result = await bound.first();
    return result ?? null;
  }

  async recordEvent(event) {
    if (!event || typeof event !== "object" || !event.id || !event.sessionId || !event.eventType) {
      throw new TypeError("A normalized analytics event is required");
    }
    let productId = null;
    if (event.productId) {
      const product = await this.queryFirst(
        "SELECT id FROM products WHERE id = ? AND status IN ('active', 'published') LIMIT 1",
        [event.productId],
      );
      productId = product?.id == null ? null : String(product.id);
    }
    if (["product_view", "product_click", "cart_add"].includes(event.eventType) && !productId) {
      return { recorded: false, reason: "product_unavailable" };
    }

    const statement = this.db.prepare(`
      INSERT INTO analytics_events
        (id, session_id, event_type, product_id, page_path, traffic_source,
         device_type, country_code, region, city, contact_channel, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT (id) DO NOTHING
    `).bind(
      String(event.id), String(event.sessionId), String(event.eventType), productId,
      String(event.pagePath || "/"), String(event.trafficSource || "direct"),
      String(event.deviceType || "unknown"), event.countryCode || null,
      event.region || null, event.city || null, event.contactChannel || null,
      String(event.createdAt || this.clock().toISOString()),
    );
    const result = await statement.run();
    if (result?.success === false) throw new Error("Analytics event could not be stored");
    return { recorded: Number(result?.meta?.changes ?? 1) > 0 };
  }

  async getDashboard({ from = null, to = null } = {}) {
    const range = normalizeAnalyticsDateRange({ from, to }, this.clock());
    const values = [range.fromInclusive, range.toExclusive];
    // Existing sales ledgers store sold_at as YYYY-MM-DD text, not timestamps.
    // Keep their inclusive/exclusive bounds in the same date-only format so
    // activity on both the first and final report day is counted.
    const salesToExclusive = new Date(Date.parse(range.to + "T00:00:00.000Z") + 86_400_000)
      .toISOString().slice(0, 10);
    const salesValues = [range.from, salesToExclusive];
    const where = "created_at >= ? AND created_at < ?";
    const productWhere = "e.created_at >= ? AND e.created_at < ?";

    const [summaryRow, productRows, sourceRows, deviceRows, geographyRows, channelRows, salesRow, onlineOrderRow] = await Promise.all([
      this.queryFirst(`
        SELECT
          COUNT(*) FILTER (WHERE event_type = 'page_view')::integer AS visits,
          COUNT(DISTINCT session_id)::integer AS sessions,
          COUNT(*) FILTER (WHERE event_type = 'product_view')::integer AS product_views,
          COUNT(*) FILTER (WHERE event_type = 'product_click')::integer AS product_clicks,
          COUNT(*) FILTER (WHERE event_type = 'cart_add')::integer AS cart_adds,
          COUNT(*) FILTER (WHERE event_type = 'whatsapp_click')::integer AS whatsapp_clicks
        FROM analytics_events WHERE ${where}
      `, values),
      this.queryAll(`
        SELECT p.id AS product_id, p.name AS product_name,
          COUNT(*) FILTER (WHERE e.event_type = 'product_view')::integer AS views,
          COUNT(*) FILTER (WHERE e.event_type = 'product_click')::integer AS clicks,
          COUNT(*) FILTER (WHERE e.event_type = 'cart_add')::integer AS cart_adds,
          COUNT(*) FILTER (WHERE e.event_type = 'whatsapp_click')::integer AS whatsapp_clicks,
          COUNT(*) FILTER (WHERE e.event_type IN ('product_view','product_click','cart_add','whatsapp_click'))::integer AS interest
        FROM analytics_events e
        INNER JOIN products p ON p.id = e.product_id
        WHERE ${productWhere}
        GROUP BY p.id, p.name
        ORDER BY interest DESC, views DESC, lower(p.name)
        LIMIT 8
      `, values),
      this.queryAll(`
        SELECT traffic_source AS source, COUNT(*)::integer AS visits
        FROM analytics_events WHERE ${where} AND event_type = 'page_view'
        GROUP BY traffic_source ORDER BY visits DESC, source LIMIT 8
      `, values),
      this.queryAll(`
        SELECT device_type AS device, COUNT(DISTINCT session_id)::integer AS sessions
        FROM analytics_events WHERE ${where}
        GROUP BY device_type ORDER BY sessions DESC, device
      `, values),
      this.queryAll(`
        SELECT country_code, region, city, COUNT(DISTINCT session_id)::integer AS sessions
        FROM analytics_events WHERE ${where} AND country_code IS NOT NULL
        GROUP BY country_code, region, city
        ORDER BY sessions DESC, country_code, region, city
        LIMIT 10
      `, values),
      this.queryAll(`
        SELECT COALESCE(contact_channel, 'Otro') AS channel, COUNT(*)::integer AS clicks
        FROM analytics_events WHERE ${where} AND event_type = 'whatsapp_click'
        GROUP BY contact_channel ORDER BY clicks DESC, channel
      `, values),
      this.queryFirst(`
        SELECT
          ((SELECT COUNT(*) FROM sales WHERE sold_at >= ? AND sold_at < ?) +
           (SELECT COUNT(*) FROM sales_orders WHERE sold_at >= ? AND sold_at < ? AND is_historical = 0))::integer AS registered_sales,
          ((SELECT COUNT(*) FROM sales WHERE sold_at >= ? AND sold_at < ?) +
           (SELECT COUNT(*) FROM sales_orders WHERE sold_at >= ? AND sold_at < ?
             AND is_historical = 0 AND balance_minor <= 0))::integer AS paid_sales,
          (SELECT COUNT(*) FROM sales_orders WHERE sold_at >= ? AND sold_at < ?
             AND is_historical = 0 AND balance_minor > 0)::integer AS receivable_sales,
          ((SELECT COALESCE(SUM(quantity),0) FROM sales WHERE sold_at >= ? AND sold_at < ?) +
           (SELECT COALESCE(SUM(i.quantity),0) FROM sales_order_items i
             INNER JOIN sales_orders o ON o.id = i.order_id
             WHERE o.sold_at >= ? AND o.sold_at < ? AND o.is_historical = 0))::integer AS registered_units,
          ((SELECT COALESCE(SUM(quantity),0) FROM sales WHERE sold_at >= ? AND sold_at < ?) +
           (SELECT COALESCE(SUM(i.quantity),0) FROM sales_order_items i
             INNER JOIN sales_orders o ON o.id = i.order_id
             WHERE o.sold_at >= ? AND o.sold_at < ?
               AND o.is_historical = 0 AND o.balance_minor <= 0))::integer AS paid_units,
          (SELECT COALESCE(SUM(i.quantity),0) FROM sales_order_items i
             INNER JOIN sales_orders o ON o.id = i.order_id
             WHERE o.sold_at >= ? AND o.sold_at < ?
               AND o.is_historical = 0 AND o.balance_minor > 0)::integer AS receivable_units
      `, [
        ...salesValues, ...salesValues, ...salesValues, ...salesValues, ...salesValues,
        ...salesValues, ...salesValues, ...salesValues, ...salesValues, ...salesValues,
      ]),,
      this.queryFirst(`
        SELECT
          COUNT(*)::integer AS requests,
          COUNT(*) FILTER (WHERE o.status IN ('accepted','preparing','in_transit','delivered','completed'))::integer AS accepted,
          COUNT(*) FILTER (WHERE o.status = 'completed')::integer AS completed,
          COUNT(*) FILTER (WHERE o.status IN ('cancelled','rejected'))::integer AS closed_lost,
          COUNT(*) FILTER (WHERE o.status = 'received')::integer AS awaiting_first_response,
          COALESCE(AVG(EXTRACT(EPOCH FROM (response.first_response_at - o.created_at)))
            FILTER (WHERE response.first_response_at IS NOT NULL), 0)::numeric AS average_first_response_seconds,
          COALESCE(PERCENTILE_CONT(0.5) WITHIN GROUP (
            ORDER BY EXTRACT(EPOCH FROM (response.first_response_at - o.created_at))
          ) FILTER (WHERE response.first_response_at IS NOT NULL), 0)::numeric AS median_first_response_seconds
        FROM public_orders o
        LEFT JOIN (
          SELECT order_id, MIN(created_at) AS first_response_at
          FROM public_order_events
          WHERE actor_type = 'admin'
          GROUP BY order_id
        ) response ON response.order_id = o.id
        WHERE o.created_at >= ? AND o.created_at < ?
      `, values)
    ]);

    // Procurement uses the same requested calendar range, but respects two distinct dates:
    // purchased_at for orders/reservations and received_at for inventory actually received.
    const procurementPeriodValues = [range.from, salesToExclusive];
    const [purchaseSummaryRow, investmentRows, payableRows, supplierRows, productPurchaseRows, categoryPurchaseRows] = await Promise.all([
      this.queryFirst(`
        SELECT
          (SELECT COUNT(*) FROM purchase_orders po
           WHERE po.purchased_at >= ? AND po.purchased_at < ?)::integer AS registered_orders,
          (SELECT COUNT(*) FROM purchase_orders po
           WHERE po.status = 'received' AND COALESCE(po.received_at, po.purchased_at) >= ?
             AND COALESCE(po.received_at, po.purchased_at) < ?)::integer AS received_orders,
          (SELECT COUNT(*) FROM purchase_orders po
           WHERE po.status = 'reserved' AND po.purchased_at >= ? AND po.purchased_at < ?)::integer AS reserved_orders,
          (SELECT COALESCE(SUM(i.quantity), 0) FROM purchase_order_items i
           INNER JOIN purchase_orders po ON po.id = i.order_id
           WHERE po.status = 'received' AND COALESCE(po.received_at, po.purchased_at) >= ?
             AND COALESCE(po.received_at, po.purchased_at) < ?)::integer AS received_units,
          (SELECT COALESCE(SUM(i.quantity), 0) FROM purchase_order_items i
           INNER JOIN purchase_orders po ON po.id = i.order_id
           WHERE po.status = 'reserved' AND po.purchased_at >= ? AND po.purchased_at < ?)::integer AS reserved_units
      `, [
        ...procurementPeriodValues, ...procurementPeriodValues, ...procurementPeriodValues,
        ...procurementPeriodValues, ...procurementPeriodValues,
      ]),
      this.queryAll(`
        SELECT po.base_currency_code AS currency, c.minor_unit,
          COUNT(*)::integer AS order_count,
          COALESCE(SUM(po.base_total_minor), 0)::bigint AS investment_minor
        FROM purchase_orders po
        INNER JOIN currencies c ON c.code = po.base_currency_code
        WHERE po.status = 'received'
          AND COALESCE(po.received_at, po.purchased_at) >= ?
          AND COALESCE(po.received_at, po.purchased_at) < ?
        GROUP BY po.base_currency_code, c.minor_unit
        ORDER BY po.base_currency_code
      `, procurementPeriodValues),
      // Current supplier liabilities are intentionally all-time, not restricted to the selected period.
      this.queryAll(`
        SELECT po.currency_code AS currency, c.minor_unit,
          COUNT(*)::integer AS order_count,
          COALESCE(SUM(po.balance_minor), 0)::bigint AS payable_minor
        FROM purchase_orders po
        INNER JOIN currencies c ON c.code = po.currency_code
        WHERE po.balance_minor > 0
        GROUP BY po.currency_code, c.minor_unit
        ORDER BY po.currency_code
      `),
      this.queryAll(`
        WITH item_totals AS (
          SELECT order_id, SUM(quantity)::integer AS received_units
          FROM purchase_order_items GROUP BY order_id
        )
        SELECT s.name AS supplier_name, po.base_currency_code AS currency, bc.minor_unit,
          COUNT(*)::integer AS order_count,
          COALESCE(SUM(item_totals.received_units), 0)::integer AS received_units,
          COALESCE(SUM(po.base_total_minor), 0)::bigint AS supplier_investment_minor
        FROM purchase_orders po
        INNER JOIN suppliers s ON s.id = po.supplier_id
        INNER JOIN currencies bc ON bc.code = po.base_currency_code
        LEFT JOIN item_totals ON item_totals.order_id = po.id
        WHERE po.status = 'received'
          AND COALESCE(po.received_at, po.purchased_at) >= ?
          AND COALESCE(po.received_at, po.purchased_at) < ?
        GROUP BY s.id, s.name, po.base_currency_code, bc.minor_unit
        ORDER BY supplier_investment_minor DESC, lower(s.name)
        LIMIT 8
      `, procurementPeriodValues),
      this.queryAll(`
        SELECT i.product_name AS product_name,
          SUM(i.quantity)::integer AS product_units,
          COUNT(DISTINCT po.id)::integer AS order_count
        FROM purchase_order_items i
        INNER JOIN purchase_orders po ON po.id = i.order_id
        WHERE po.status = 'received'
          AND COALESCE(po.received_at, po.purchased_at) >= ?
          AND COALESCE(po.received_at, po.purchased_at) < ?
        GROUP BY i.product_id, i.product_name
        ORDER BY product_units DESC, lower(i.product_name)
        LIMIT 8
      `, procurementPeriodValues),
      this.queryAll(`
        SELECT COALESCE(NULLIF(trim(cc.name), ''), NULLIF(trim(p.product_type), ''), 'Sin categoría') AS category,
          SUM(i.quantity)::integer AS category_units,
          COUNT(DISTINCT po.id)::integer AS order_count
        FROM purchase_order_items i
        INNER JOIN purchase_orders po ON po.id = i.order_id
        LEFT JOIN products p ON p.id = i.product_id
        LEFT JOIN catalog_categories cc ON cc.id = p.catalog_category_id
        WHERE po.status = 'received'
          AND COALESCE(po.received_at, po.purchased_at) >= ?
          AND COALESCE(po.received_at, po.purchased_at) < ?
        GROUP BY 1
        ORDER BY category_units DESC, category
      `, procurementPeriodValues),
    ]);

    const summary = {
      visits: Number(summaryRow?.visits ?? 0),
      sessions: Number(summaryRow?.sessions ?? 0),
      productViews: Number(summaryRow?.product_views ?? 0),
      productClicks: Number(summaryRow?.product_clicks ?? 0),
      cartAdds: Number(summaryRow?.cart_adds ?? 0),
      whatsappClicks: Number(summaryRow?.whatsapp_clicks ?? 0),
      registeredSales: Number(salesRow?.registered_sales ?? 0),
      paidSales: Number(salesRow?.paid_sales ?? 0),
      receivableSales: Number(salesRow?.receivable_sales ?? 0),
      registeredUnits: Number(salesRow?.registered_units ?? 0),
      paidUnits: Number(salesRow?.paid_units ?? 0),
      receivableUnits: Number(salesRow?.receivable_units ?? 0),
    };
    const onlineOrders = {
      requests: Number(onlineOrderRow?.requests ?? 0),
      accepted: Number(onlineOrderRow?.accepted ?? 0),
      completed: Number(onlineOrderRow?.completed ?? 0),
      closedLost: Number(onlineOrderRow?.closed_lost ?? 0),
      awaitingFirstResponse: Number(onlineOrderRow?.awaiting_first_response ?? 0),
      averageFirstResponseSeconds: Math.max(0, Number(onlineOrderRow?.average_first_response_seconds ?? 0)),
      medianFirstResponseSeconds: Math.max(0, Number(onlineOrderRow?.median_first_response_seconds ?? 0)),
    };

    return {
      range: { from: range.from, to: range.to },
      summary,
      onlineOrders: {
        ...onlineOrders,
        acceptanceRate: onlineOrders.requests ? onlineOrders.accepted / onlineOrders.requests : 0,
        completionRate: onlineOrders.requests ? onlineOrders.completed / onlineOrders.requests : 0,
        funnel: [
          { key: "requests", label: "Solicitudes recibidas", value: onlineOrders.requests },
          { key: "accepted", label: "Pedidos aceptados", value: onlineOrders.accepted },
          { key: "completed", label: "Pedidos completados", value: onlineOrders.completed },
        ],
      },
      procurement: {
        summary: {
          registeredOrders: Number(purchaseSummaryRow?.registered_orders ?? 0),
          receivedOrders: Number(purchaseSummaryRow?.received_orders ?? 0),
          reservedOrders: Number(purchaseSummaryRow?.reserved_orders ?? 0),
          receivedUnits: Number(purchaseSummaryRow?.received_units ?? 0),
          reservedUnits: Number(purchaseSummaryRow?.reserved_units ?? 0),
        },
        investmentByCurrency: investmentRows.map(row => ({
          currency: String(row.currency),
          amount: Number(row.investment_minor ?? 0) / (10 ** (Number.isInteger(row.minor_unit) ? row.minor_unit : 2)),
          orderCount: Number(row.order_count ?? 0),
        })),
        outstandingByCurrency: payableRows.map(row => ({
          currency: String(row.currency),
          amount: Number(row.payable_minor ?? 0) / (10 ** (Number.isInteger(row.minor_unit) ? row.minor_unit : 2)),
          orderCount: Number(row.order_count ?? 0),
        })),
        suppliers: supplierRows.map(row => ({
          name: String(row.supplier_name), currency: String(row.currency),
          receivedUnits: Number(row.received_units ?? 0), orderCount: Number(row.order_count ?? 0),
          investment: Number(row.supplier_investment_minor ?? 0) / (10 ** (Number.isInteger(row.minor_unit) ? row.minor_unit : 2)),
        })),
        topProducts: productPurchaseRows.map(row => ({
          name: String(row.product_name), units: Number(row.product_units ?? 0),
          orderCount: Number(row.order_count ?? 0),
        })),
        categories: categoryPurchaseRows.map(row => ({
          name: String(row.category), units: Number(row.category_units ?? 0),
          orderCount: Number(row.order_count ?? 0),
        })),
        periodBasis: {
          orders: "purchased_at",
          receivedInventory: "COALESCE(received_at, purchased_at)",
          outstandingBalances: "all_open_supplier_orders",
        },
      },
      funnel: [
        { key: "visits", label: "Visitas", value: summary.visits },
        { key: "productViews", label: "Productos vistos", value: summary.productViews },
        { key: "cartAdds", label: "Agregados al pedido", value: summary.cartAdds },
        { key: "whatsappClicks", label: "Clics a WhatsApp", value: summary.whatsappClicks },
      ],
      topProducts: productRows.map(row => ({
        id: String(row.product_id),
        name: String(row.product_name),
        views: Number(row.views ?? 0),
        clicks: Number(row.clicks ?? 0),
        cartAdds: Number(row.cart_adds ?? 0),
        whatsappClicks: Number(row.whatsapp_clicks ?? 0),
        interest: Number(row.interest ?? 0),
      })),
      trafficSources: sourceRows.map(row => ({ source: String(row.source), visits: Number(row.visits ?? 0) })),
      devices: deviceRows.map(row => ({ device: String(row.device), sessions: Number(row.sessions ?? 0) })),
      geography: geographyRows.map(row => ({
        country: row.country_code == null ? null : String(row.country_code),
        region: row.region == null ? null : String(row.region),
        city: row.city == null ? null : String(row.city),
        sessions: Number(row.sessions ?? 0),
      })),
      whatsappChannels: channelRows.map(row => ({ channel: String(row.channel), clicks: Number(row.clicks ?? 0) })),
      privacy: {
        storesIpAddresses: false,
        storesRawUserAgents: false,
        storesFullReferrerUrls: false,
        usesPreciseGps: false,
      },
    };
  }
}
