import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const html = await readFile(new URL("../public/index.html", import.meta.url), "utf8");
const densityCss = await readFile(new URL("../public/assets/catalog-visual-density.css", import.meta.url), "utf8");
const carouselCss = await readFile(new URL("../public/assets/catalog-occasion-carousel.css", import.meta.url), "utf8");

test("availability filter visibly defaults to Todas and preserves every stock state", () => {
  const selector = html.match(/<select id="availability-filter"[\s\S]*?<\/select>/u)?.[0] || "";
  assert.match(selector, /<option value="" selected>Todas<\/option>/u);
  for (const option of [
    '<option value="available">Disponible</option>',
    '<option value="on_order">Bajo pedido</option>',
    '<option value="out_of_stock">Agotado</option>',
  ]) assert.ok(selector.includes(option), "Missing availability option: " + option);
  assert.match(densityCss, /#availability-filter\s*\{[\s\S]*?-webkit-text-fill-color:\s*#F3EEE9/u);
  assert.match(densityCss, /min-width:\s*72px/u);
});

test("occasion carousel is compact without clipping the product photography", () => {
  assert.match(html, /catalog-visual-density\.css\?v=20261216-balanced-mobile-density-v1/u);
  assert.match(densityCss, /grid-template-columns:\s*minmax\(0, 40%\) minmax\(0, 1fr\)/u);
  assert.match(densityCss, /min-height:\s*260px/u);
  assert.match(densityCss, /max-height:\s*220px/u);
  assert.match(densityCss, /object-fit:\s*contain/u);
  assert.match(densityCss, /-webkit-line-clamp:\s*3/u);
  assert.match(carouselCss, /\.maison-occasion-slide__image-open\s*\{/u);
});

test("storefront typography stays compact and readable at mobile widths", () => {
  assert.match(densityCss, /\.maison-occasion-intro\s*\{[\s\S]*?font-size:\s*11px/u);
  assert.match(densityCss, /\.maison-occasion-slide__title\s*\{[\s\S]*?font-size:\s*clamp\(18px/u);
  assert.match(densityCss, /\.maison-occasion-slide__description\s*\{[\s\S]*?font-size:\s*10\.5px/u);
  assert.match(densityCss, /-webkit-line-clamp:\s*2/u);
});
