import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const html = await readFile(new URL("../public/index.html", import.meta.url), "utf8");
const store = await readFile(new URL("../public/assets/store.js", import.meta.url), "utf8");
const cardCss = await readFile(new URL("../public/assets/catalog-compact-visual-refinements.css", import.meta.url), "utf8");
const sharingCss = await readFile(new URL("../public/assets/catalog-sharing.css", import.meta.url), "utf8");
const mobileCardsCss = await readFile(new URL("../public/assets/catalog-mobile-compact-cards.css", import.meta.url), "utf8");
const themeCss = await readFile(new URL("../public/assets/catalog-global-theme.css", import.meta.url), "utf8");

test("product availability is a separate row and never overlays the photo", () => {
  assert.match(store, /statusStrip\.className = "product-status-strip"/u);
  assert.match(store, /statusStrip\.append\(availabilityLabel\)/u);
  assert.match(store, /article\.append\(statusStrip, visual, openProduct\)/u);
  assert.doesNotMatch(store, /product-availability--overlay/u);
  assert.doesNotMatch(sharingCss, /\.product-visual\s*>\s*\.product-availability/u);
  assert.doesNotMatch(mobileCardsCss, /Availability is pinned to the image corner/u);
  assert.match(cardCss, /product-card--sensory\s*>\s*\.product-status-strip/u);
});

test("availability is plain text inside its status strip and aromatic chips are rectangular", () => {
  assert.ok(cardCss.includes("border: 0 !important"));
  assert.ok(cardCss.includes("border-radius: 0 !important"));
  assert.ok(cardCss.includes("background: transparent !important"));
  assert.ok(cardCss.includes("border-radius: 2px !important"));
  assert.ok(cardCss.includes("product-sensory-family"));
  assert.ok(themeCss.includes("border-radius: 2px !important"));
  assert.ok(themeCss.includes(".product-status-strip .product-availability {"));
  assert.ok(themeCss.includes("background: transparent !important"));
});

test("modified availability assets use fresh cache keys", () => {
  assert.ok(html.includes("catalog-sharing.css") && html.includes("photo-status-strip=20261221-v1"));
  assert.ok(html.includes("catalog-mobile-compact-cards.css") && html.includes("availability-strip=20261221-v1"));
  assert.ok(html.includes("store.js") && html.includes("availability-strip=20261221-v1"));
  assert.ok(html.includes("catalog-compact-visual-refinements.css?v=20261221-compact-media-v7"));
  assert.ok(html.includes("catalog-global-theme.css?v=20261221-global-theme-v3"));
  assert.ok(!html.includes("photo-availability-overlay=20261218-v1"));
  assert.ok(!html.includes("availability-overlay=20261218-v1"));
});

test("product imagery keeps contain semantics and the smart frame owns the photo area only", () => {
  assert.match(store, /image\.dataset\.productImageFrame = ""/u);
  assert.match(store, /article\.append\(statusStrip, visual, openProduct\)/u);
  assert.match(cardCss, /object-fit: contain !important/u);
  assert.ok(cardCss.includes("height: clamp(190px, 21vw, 270px) !important"));
  assert.ok(cardCss.includes("height: calc(50vw - 20px) !important"));
  assert.ok(cardCss.includes("aspect-ratio: 1 / 1 !important"));
  assert.ok(cardCss.includes("aspect-ratio: 4 / 4.5 !important"));
  assert.ok(cardCss.includes("#catalogo #product-grid"));
  assert.ok(cardCss.includes("grid-row: 1 !important"));
  assert.ok(cardCss.includes("grid-row: 2 !important"));
  assert.ok(cardCss.includes("grid-row: 3 !important"));
  assert.ok(cardCss.includes("flex-flow: row nowrap !important"));
  assert.ok(cardCss.includes("min-height: 36px !important"));
  assert.ok(cardCss.includes("height: auto !important"));
  assert.ok(cardCss.includes("position: relative !important"));
  assert.ok(cardCss.includes("grid-row: 1 !important"));
  assert.ok(cardCss.includes("grid-row: 2 !important"));
  assert.ok(cardCss.includes("grid-row: 3 !important"));
  assert.ok(cardCss.includes("grid-template-rows: 30px minmax(130px,auto) auto !important"));
  assert.match(html, /catalog-compact-visual-refinements\.css/u);
});
