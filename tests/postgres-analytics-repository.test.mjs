import test from "node:test";
import assert from "node:assert/strict";
import { PostgresAnalyticsRepository } from "../src/platform/postgres-analytics-repository.mjs";

const NOW = new Date("2026-12-06T12:00:00.000Z");
const event = {
  id: "223e4567-e89b-42d3-a456-426614174000",
  sessionId: "123e4567-e89b-42d3-a456-426614174000",
  eventType: "product_view",
  productId: "product-1",
  pagePath: "/producto/santal-33",
  trafficSource: "social",
  deviceType: "mobile",
  countryCode: "NI",
  region: "Granada",
  city: "Granada",
  contactChannel: null,
  createdAt: "2026-12-06T11:00:00.000Z",
};

class AnalyticsDatabase {
  constructor() { this.statements = []; }
  prepare(sql) {
    const database = this;
    let values = [];
    return {
      bind(...args) { values = args; return this; },
      async first() {
        database.statements.push({ kind: "first", sql, values });
        if (sql.includes("SELECT id FROM products")) return { id: "product-1" };
        if (sql.includes("AS requests")) return {
          requests: 10, accepted: 6, completed: 3, closed_lost: 2, awaiting_first_response: 1,
          average_first_response_seconds: 900, median_first_response_seconds: 600,
        };
        if (sql.includes("AS registered_sales")) return {
          registered_sales: 5, paid_sales: 3, receivable_sales: 2,
          registered_units: 5, paid_units: 3, receivable_units: 2,
        };
        if (sql.includes("AS registered_orders")) return {
          registered_orders: 4, received_orders: 2, reserved_orders: 2,
          received_units: 6, reserved_units: 3,
        };
        if (sql.includes("AS visits")) return {
          visits: 12, sessions: 8, product_views: 5, product_clicks: 4, cart_adds: 3, whatsapp_clicks: 2,
        };
        return null;
      },
      async all() {
        database.statements.push({ kind: "all", sql, values });
        if (sql.includes("FROM analytics_events e")) return {
          results: [{ product_id: "product-1", product_name: "Santal 33", views: 5, clicks: 4, cart_adds: 3, whatsapp_clicks: 1, interest: 13 }],
        };
        if (sql.includes("AS investment_minor")) return {
          results: [{ currency: "NIO", minor_unit: 2, order_count: 2, investment_minor: 125000 }],
        };
        if (sql.includes("AS payable_minor")) return {
          results: [{ currency: "NIO", minor_unit: 2, order_count: 1, payable_minor: 80000 }],
        };
        if (sql.includes("AS supplier_investment_minor")) return {
          results: [{ supplier_name: "Aromáticos Nicaragua", currency: "NIO", minor_unit: 2, order_count: 2, received_units: 6, supplier_investment_minor: 125000 }],
        };
        if (sql.includes("AS product_units")) return {
          results: [{ product_name: "Santal 33", product_units: 4, order_count: 2 }],
        };
        if (sql.includes("AS category_units")) return {
          results: [{ category: "Inspiraciones", category_units: 4, order_count: 2 }],
        };
        if (sql.includes("GROUP BY traffic_source")) return { results: [{ source: "social", visits: 6 }] };
        if (sql.includes("GROUP BY device_type")) return { results: [{ device: "mobile", sessions: 7 }] };
        if (sql.includes("GROUP BY country_code")) return { results: [{ country_code: "NI", region: "Granada", city: "Granada", sessions: 5 }] };
        if (sql.includes("GROUP BY contact_channel")) return { results: [{ channel: "Claro", clicks: 2 }] };
        return { results: [] };
      },
      async run() {
        database.statements.push({ kind: "run", sql, values });
        return { success: true, meta: { changes: 1 } };
      },
    };
  }
}

test("stores a normalized event only for an existing published product", async () => {
  const database = new AnalyticsDatabase();
  const repository = new PostgresAnalyticsRepository(database, { clock: () => NOW });
  const result = await repository.recordEvent(event);
  assert.deepEqual(result, { recorded: true });
  assert.equal(database.statements.length, 2);
  const insert = database.statements.find(item => item.kind === "run");
  assert.match(insert.sql, /INSERT INTO analytics_events/u);
  assert.deepEqual(insert.values, [
    event.id, event.sessionId, event.eventType, event.productId, event.pagePath,
    event.trafficSource, event.deviceType, event.countryCode, event.region, event.city,
    event.contactChannel, event.createdAt,
  ]);
  assert.equal(insert.sql.includes("ip_address"), false);
  assert.equal(insert.sql.includes("user_agent"), false);
});

test("does not store a product event after the product is no longer published", async () => {
  const database = new AnalyticsDatabase();
  database.prepare = function(sql) {
    const statement = AnalyticsDatabase.prototype.prepare.call(this, sql);
    if (sql.includes("SELECT id FROM products")) statement.first = async () => null;
    return statement;
  };
  const repository = new PostgresAnalyticsRepository(database, { clock: () => NOW });
  assert.deepEqual(await repository.recordEvent(event), { recorded: false, reason: "product_unavailable" });
  assert.equal(database.statements.some(item => item.kind === "run"), false);
});

test("aggregates visits, funnel, product interest, geography and registered sales", async () => {
  const database = new AnalyticsDatabase();
  const repository = new PostgresAnalyticsRepository(database, { clock: () => NOW });
  const dashboard = await repository.getDashboard({ from: "2026-12-01", to: "2026-12-06" });
  assert.deepEqual(dashboard.summary, {
    visits: 12, sessions: 8, productViews: 5, productClicks: 4, cartAdds: 3,
    whatsappClicks: 2, registeredSales: 5, paidSales: 3, receivableSales: 2,
    registeredUnits: 5, paidUnits: 3, receivableUnits: 2,
  });
  assert.equal(dashboard.topProducts[0].name, "Santal 33");
  const productQuery = database.statements.find(item => item.sql.includes("FROM analytics_events e"));
  assert.match(productQuery.sql, /WHERE e[.]created_at >= [?] AND e[.]created_at < [?]/u);
  assert.doesNotMatch(productQuery.sql, /WHERE e[.]created_at >= [?] AND created_at/u);
  assert.equal(dashboard.topProducts[0].whatsappClicks, 1);
  assert.deepEqual(dashboard.procurement.summary, {
    registeredOrders: 4, receivedOrders: 2, reservedOrders: 2,
    receivedUnits: 6, reservedUnits: 3,
  });
  assert.deepEqual(dashboard.procurement.investmentByCurrency[0], {
    currency: "NIO", amount: 1250, orderCount: 2,
  });
  assert.deepEqual(dashboard.procurement.outstandingByCurrency[0], {
    currency: "NIO", amount: 800, orderCount: 1,
  });
  assert.equal(dashboard.procurement.suppliers[0].name, "Aromáticos Nicaragua");
  assert.equal(dashboard.procurement.topProducts[0].units, 4);
  assert.equal(dashboard.procurement.topProducts[0].orderCount, 2);
  assert.equal(dashboard.procurement.categories[0].name, "Inspiraciones");
  assert.equal(dashboard.procurement.categories[0].orderCount, 2);
  assert.equal(dashboard.trafficSources[0].source, "social");
  assert.equal(dashboard.devices[0].device, "mobile");
  assert.equal(dashboard.geography[0].city, "Granada");
  assert.equal(dashboard.whatsappChannels[0].channel, "Claro");
  assert.deepEqual(dashboard.funnel.map(item => item.value), [12, 5, 3, 2]);
  assert.deepEqual(dashboard.onlineOrders, {
    requests: 10, accepted: 6, completed: 3, closedLost: 2, awaitingFirstResponse: 1,
    averageFirstResponseSeconds: 900, medianFirstResponseSeconds: 600,
    acceptanceRate: 0.6, completionRate: 0.3,
    funnel: [
      { key: "requests", label: "Solicitudes recibidas", value: 10 },
      { key: "accepted", label: "Pedidos aceptados", value: 6 },
      { key: "completed", label: "Pedidos completados", value: 3 },
    ],
  });
  const orderServiceQuery = database.statements.find(item => item.sql.includes("FROM public_orders o"));
  assert.match(orderServiceQuery.sql, /MIN\(created_at\) AS first_response_at/u);
  assert.match(orderServiceQuery.sql, /actor_type = 'admin'/u);
  assert.deepEqual(orderServiceQuery.values, ["2026-12-01T06:00:00.000Z", "2026-12-07T06:00:00.000Z"]);
  assert.equal(dashboard.funnel[3].label, "Clics a WhatsApp");
  assert.equal(dashboard.privacy.storesIpAddresses, false);
  assert.equal(dashboard.privacy.usesPreciseGps, false);
  const procurementSummary = database.statements.find(item => item.sql.includes("AS registered_orders"));
  assert.equal(procurementSummary.values.length, 10);
  assert.deepEqual(procurementSummary.values, Array.from({ length: 5 }, () => ["2026-12-01", "2026-12-07"]).flat());
  assert.match(procurementSummary.sql, /status = 'reserved'/u);
  assert.match(procurementSummary.sql, /COALESCE\(po[.]received_at, po[.]purchased_at\)/u);
  const investment = database.statements.find(item => item.sql.includes("AS investment_minor"));
  assert.match(investment.sql, /po[.]status = 'received'/u);
  assert.match(investment.sql, /COALESCE\(po[.]received_at, po[.]purchased_at\)/u);
  const payables = database.statements.find(item => item.sql.includes("AS payable_minor"));
  assert.match(payables.sql, /po[.]balance_minor > 0/u);
  assert.doesNotMatch(payables.sql, /purchased_at >=/u);
  const sales = database.statements.find(item => item.sql.includes("AS registered_sales"));
  assert.equal(sales.values.length, 20);
  assert.deepEqual(sales.values, Array.from({ length: 10 }, () => ["2026-12-01", "2026-12-07"]).flat());
  assert.match(sales.sql, /FROM sales_orders/u);
  assert.match(sales.sql, /is_historical = 0/u);
  assert.match(sales.sql, /o[.]is_historical = 0/u);
  assert.match(sales.sql, /balance_minor <= 0/u);
  assert.match(sales.sql, /balance_minor > 0/u);
});
