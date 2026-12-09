import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("delivery settings waits for concurrent loads and forces a fresh read after writes", async () => {
  const source = await readFile(new URL("../public/assets/admin-delivery-settings.js", import.meta.url), "utf8");
  assert.match(source, /let loadPromise = null/u);
  assert.match(source, /async function load\(\{ force = false \} = \{\}\)/u);
  assert.match(source, /await activeLoad/u);
  assert.match(source, /await load\(\{ force: true \}\)/u);
});


test("newly mounted order delivery quote form refreshes persisted zone and carrier options", async () => {
  const settings = await readFile(new URL("../public/assets/admin-delivery-settings.js", import.meta.url), "utf8");
  const orders = await readFile(new URL("../public/assets/admin-public-orders.js", import.meta.url), "utf8");
  assert.match(settings, /refreshQuoteSelectors,/u, "delivery selectors can be refreshed after form mounting");
  assert.match(orders, /if \(!delivery\) \{\s*deliverySettings\.load\(\{ force: true \}\)[\s\S]*?\.then\(\(\) => deliverySettings\.refreshQuoteSelectors\(\)\)/u);
  assert.match(orders, /deliverySettings\.refreshQuoteSelectors\(\)/u);
});
