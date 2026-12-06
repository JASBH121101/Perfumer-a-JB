import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const analyticsClient = await readFile(new URL("../public/assets/jb-analytics.js", import.meta.url), "utf8");
const catalogCommercial = await readFile(new URL("../public/assets/catalog-commercial-ui.mjs", import.meta.url), "utf8");
const productDetail = await readFile(new URL("../public/assets/product-detail-page.mjs", import.meta.url), "utf8");
const storefront = await readFile(new URL("../public/assets/store.js", import.meta.url), "utf8");

test("storefront analytics listener receives window-dispatched product and cart events", () => {
  assert.match(analyticsClient, /window\.addEventListener\("jb:analytics-track"/u);
  assert.doesNotMatch(analyticsClient, /document\.addEventListener\("jb:analytics-track"/u);
  assert.match(catalogCommercial, /window\.dispatchEvent\(new CustomEvent\("jb:analytics-track"/u);
  assert.match(productDetail, /window\.dispatchEvent\(new CustomEvent\("jb:analytics-track"/u);
  assert.match(storefront, /window\.dispatchEvent\(new CustomEvent\("jb:analytics-track"/u);
});

test("the client validates tracking event details before sending analytics", () => {
  assert.match(analyticsClient, /if \(!detail \|\| typeof detail\.type !== "string"\) return;/u);
  assert.match(analyticsClient, /track\(detail\.type/u);
});
