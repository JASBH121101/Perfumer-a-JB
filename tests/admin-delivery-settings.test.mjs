import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("delivery settings deduplicates concurrent loads and prevents stale responses replacing newer settings", async () => {
  const source = await readFile(new URL("../public/assets/admin-delivery-settings.js", import.meta.url), "utf8");
  assert.match(source, /let loadPromise = null/u);
  assert.match(source, /let loadSequence = 0/u);
  assert.match(source, /async function load\\(\\{ force = false \\} = \\{\\}\\)/u);
  assert.match(source, /if \\(loadPromise && !force\\) return loadPromise/u);
  assert.match(source, /const sequence = \\+\\+loadSequence/u);
  assert.match(source, /if \\(sequence === loadSequence\\)/u);
  assert.match(source, /await load\\(\\{ force: true \\}\\)/u);
});;


test("newly mounted order delivery quote form refreshes persisted zone and carrier options", async () => {
  const settings = await readFile(new URL("../public/assets/admin-delivery-settings.js", import.meta.url), "utf8");
  const orders = await readFile(new URL("../public/assets/admin-public-orders.js", import.meta.url), "utf8");
  assert.match(settings, /refreshQuoteSelectors,/u, "delivery settings can refresh mounted quote selectors after a settings save");
  const settingsLoad = orders.indexOf("await deliverySettings.load({ force: true });");
  const detailRender = orders.indexOf("renderDetail(currentOrder, currentReservation, currentDelivery);");
  assert.ok(settingsLoad >= 0 && detailRender > settingsLoad,
    "Fresh delivery zones and carriers must load before the quote form is rendered");
  assert.match(orders, /renderDeliverySection\(host, order, delivery\)/u);
});
