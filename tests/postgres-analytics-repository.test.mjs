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
        if (sql.includes("AS registered_sales")) return {
          registered_sales: 5, paid_sales: 3, receivable_sales: 2,
          registered_units: 5, paid_units: 3, receivable_units: 2,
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
  assert.equal(dashboard.trafficSources[0].source, "social");
  assert.equal(dashboard.devices[0].device, "mobile");
  assert.equal(dashboard.geography[0].city, "Granada");
  assert.equal(dashboard.whatsappChannels[0].channel, "Claro");
  assert.deepEqual(dashboard.funnel.map(item => item.value), [12, 5, 3, 2]);
  assert.equal(dashboard.funnel[3].label, "Clics a WhatsApp");
  assert.equal(dashboard.privacy.storesIpAddresses, false);
  assert.equal(dashboard.privacy.usesPreciseGps, false);
  const sales = database.statements.find(item => item.sql.includes("AS registered_sales"));
  assert.equal(sales.values.length, 24);
  assert.deepEqual(sales.values, Array.from({ length: 12 }, () => ["2026-12-01", "2026-12-07"]).flat());
  assert.match(sales.sql, /FROM sales_orders/u);
  assert.match(sales.sql, /is_historical = 0/u);
  assert.match(sales.sql, /o[.]is_historical = 0/u);
  assert.match(sales.sql, /balance_minor <= 0/u);
  assert.match(sales.sql, /balance_minor > 0/u);
});
