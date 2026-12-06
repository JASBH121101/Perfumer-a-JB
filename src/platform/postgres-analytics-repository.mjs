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

    const [summaryRow, productRows, sourceRows, deviceRows, geographyRows, channelRows, salesRow] = await Promise.all([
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
      ]),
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

    return {
      range: { from: range.from, to: range.to },
      summary,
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
