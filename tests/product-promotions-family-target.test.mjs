import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const [html, editor, worker, serviceWorker] = await Promise.all([
  readFile(new URL("../public/admin/index.html", import.meta.url), "utf8"),
  readFile(new URL("../public/assets/admin-promotions.js", import.meta.url), "utf8"),
  readFile(new URL("../src/worker/index.mjs", import.meta.url), "utf8"),
  readFile(new URL("../public/admin/sw.js", import.meta.url), "utf8"),
]);

test("promotion editor exposes product, commercial-family and category scopes", () => {
  assert.match(html, /id="promotion-target-type"[^>]*>[\s\S]*?value="product"/u);
  assert.match(html, /value="commercial_family">Tipo de fragancia/u);
  assert.match(html, /value="category">Categoría del catálogo/u);
  assert.match(html, /id="promotion-target-label"/u);
  assert.match(editor, /state\.families=Array\.isArray\(result\.families\)/u);
  assert.match(editor, /Tipo de fragancia/u);
});

test("only product-level promotions enable fixed promotional prices", () => {
  assert.match(editor, /fixedOption\.disabled = type !== "product"/u);
  assert.match(editor, /if \(type !== "product" && select\.value === "fixed_price"\)/u);
  assert.match(html, /El precio fijo se reserva para productos individuales/u);
});

test("Worker supplies only the real commercial-family options and PWA refreshes the editor", () => {
  assert.match(worker, /families: getProductPromotionFamilyOptions\(products\)/u);
  assert.match(serviceWorker, /target scopes or fragrance-family options change/u);
  assert.match(serviceWorker, /cache\.delete\("\/assets\/admin-promotions\.js"\)/u);
});
