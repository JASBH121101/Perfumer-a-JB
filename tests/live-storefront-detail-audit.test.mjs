import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const audit = await readFile(new URL("../scripts/measure-live-storefront.mjs", import.meta.url), "utf8");

test("Live storefront detail audit waits for a real API response and visible product page", () => {
  assert.match(audit, /timeout:\s*45000/u);
  assert.match(audit, /#product-page:not\(\[hidden\]\)/u);
  assert.match(audit, /productPageOpened/u);
  assert.match(audit, /item\.productDetail\.status === 200/u);
});
