import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("delivery settings deduplicates concurrent loads and prevents stale responses replacing newer settings", async () => {
  const source = await readFile(new URL("../public/assets/admin-delivery-settings.js", import.meta.url), "utf8");
  assert.match(source, /let loadPromise = null/u);
  assert.match(source, /async function load\(\{ force = false \} = \{\}\)/u);
  assert.match(source, /let loadSequence = 0/u);
  assert.match(source, /sequence === loadSequence/u);
  assert.match(source, /await load\(\{ force: true \}\)/u);
});


test("newly mounted order delivery quote form refreshes persisted zone and carrier options", async () => {
  const settings = await readFile(new URL("../public/assets/admin-delivery-settings.js", import.meta.url), "utf8");
  const orders = await readFile(new URL("../public/assets/admin-public-orders.js", import.meta.url), "utf8");
  assert.match(settings, /refreshQuoteSelectors,/u, "delivery selectors can be refreshed after form mounting");
  const render = orders.indexOf("renderDetail(currentOrder, currentReservation, currentDelivery);");
  assert.ok(render >= 0 && orders.indexOf("deliverySettings.refreshQuoteSelectors();", render) > render);
  assert.match(orders, /await deliverySettings\.load\(\{ force: true \}\)/u);
});
