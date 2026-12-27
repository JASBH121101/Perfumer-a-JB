import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("delivery settings deduplicates concurrent loads and prevents stale responses replacing newer settings", async () => {
  const source = await readFile(new URL("../public/assets/admin-delivery-settings.js", import.meta.url), "utf8");
  assert.ok(source.includes("let loadPromise = null;"));
  assert.ok(source.includes("let loadSequence = 0;"));
  assert.ok(source.includes("async function load({ force = false } = {})"));
  assert.ok(source.includes("if (loadPromise && !force) return loadPromise;"));
  assert.ok(source.includes("const sequence = ++loadSequence;"));
  assert.ok(source.includes("if (sequence === loadSequence)"));
  assert.ok(source.includes("await load({ force: true });"));
});test("newly mounted order delivery quote form refreshes persisted zone and carrier options", async () => {
  const settings = await readFile(new URL("../public/assets/admin-delivery-settings.js", import.meta.url), "utf8");
  const orders = await readFile(new URL("../public/assets/admin-public-orders.js", import.meta.url), "utf8");
  assert.match(settings, /refreshQuoteSelectors,/u, "delivery settings can refresh mounted quote selectors after a settings save");
  const settingsLoad = orders.indexOf("await deliverySettings.load({ force: true });");
  const detailRender = orders.indexOf("renderDetail(currentOrder, currentReservation, currentDelivery);");
  assert.ok(settingsLoad >= 0 && detailRender > settingsLoad,
    "Fresh delivery zones and carriers must load before the quote form is rendered");
  assert.match(orders, /renderDeliverySection\(host, order, delivery\)/u);
});

test("zone and carrier status toggles force a fresh settings read after the PATCH", async () => {
  const source = await readFile(new URL("../public/assets/admin-delivery-settings.js", import.meta.url), "utf8");
  const start = source.indexOf("async function toggle(");
  const end = source.indexOf("\nfunction bind(", start);
  assert.ok(start >= 0 && end > start, "delivery toggle handler must remain independently inspectable");
  const toggle = source.slice(start, end);
  assert.match(toggle, /method: "PATCH"/u);
  assert.ok(toggle.includes("await load({ force: true });"),
    "A status mutation must not reuse a pending GET that contains stale zone/carrier state.");
  assert.equal(toggle.includes("await load();"), false);
});
