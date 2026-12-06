import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/worker/index.mjs";

const origin = "https://perfumeria.example";
const sessionId = "123e4567-e89b-42d3-a456-426614174000";

class EventDatabase {
  constructor() { this.inserts = []; }
  prepare(sql) {
    const database = this;
    let values = [];
    return {
      bind(...args) { values = args; return this; },
      async first() {
        if (sql.includes("SELECT id FROM products")) return { id: values[0] };
        return null;
      },
      async run() {
        database.inserts.push({ sql, values });
        return { success: true, meta: { changes: 1 } };
      },
    };
  }
}

function eventRequest(body, headers = {}) {
  return new Request(origin + "/api/analytics/events", {
    method: "POST",
    headers: {
      Origin: origin,
      "Content-Type": "application/json",
      "User-Agent": "Private test UA value",
      Referer: "https://social.example/private-path?token=must-not-persist",
      "CF-Connecting-IP": "203.0.113.20",
      ...headers,
    },
    body: JSON.stringify(body),
  });
}

test("public event endpoint persists normalized metadata without IP or raw browser values", async () => {
  const database = new EventDatabase();
  const response = await worker.fetch(eventRequest({
    type: "page_view",
    sessionId,
    pagePath: "/?email=private@example.com",
    utmSource: "facebook",
  }), { DB: database });
  assert.equal(response.status, 202);
  assert.deepEqual(await response.json(), { success: true, recorded: true });
  assert.equal(database.inserts.length, 1);
  const { sql, values } = database.inserts[0];
  assert.match(sql, /INSERT INTO analytics_events/u);
  assert.equal(values[1], sessionId);
  assert.equal(values[2], "page_view");
  assert.equal(values[4], "/");
  assert.equal(values[5], "social");
  assert.equal(values[6], "desktop");
  assert.equal(values.includes("203.0.113.20"), false);
  assert.equal(values.includes("Private test UA value"), false);
  assert.equal(values.includes("https://social.example/private-path?token=must-not-persist"), false);
});

test("public event endpoint rejects unsupported event types", async () => {
  const response = await worker.fetch(eventRequest({
    type: "purchase",
    sessionId,
  }), { DB: new EventDatabase() });
  assert.equal(response.status, 400);
  assert.equal((await response.json()).error, "validation_failed");
});

test("product events are associated with real published product IDs", async () => {
  const database = new EventDatabase();
  const response = await worker.fetch(eventRequest({
    type: "product_view",
    sessionId,
    productId: "product-42",
    pagePath: "/producto/santal-33",
  }), { DB: database });
  assert.equal(response.status, 202);
  assert.equal(database.inserts[0].values[3], "product-42");
});
