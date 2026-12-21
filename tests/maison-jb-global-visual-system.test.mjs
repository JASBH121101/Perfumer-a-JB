import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const html = await readFile(new URL("../public/index.html", import.meta.url), "utf8");
const store = await readFile(new URL("../public/assets/store.js", import.meta.url), "utf8");
const cardCss = await readFile(new URL("../public/assets/catalog-compact-visual-refinements.css", import.meta.url), "utf8");
const sharingCss = await readFile(new URL("../public/assets/catalog-sharing.css", import.meta.url), "utf8");
const mobileCardsCss = await readFile(new URL("../public/assets/catalog-mobile-compact-cards.css", import.meta.url), "utf8");

test("product availability is a separate row and never overlays the photo", () => {
  assert.match(store, /statusStrip\.className = "product-status-strip"/u);
  assert.match(store, /statusStrip\.append\(availabilityLabel\)/u);
  assert.match(store, /article\.append\(statusStrip, visual, openProduct\)/u);
  assert.doesNotMatch(store, /product-availability--overlay/u);
  assert.doesNotMatch(sharingCss, /\.product-visual\s*>\s*\.product-availability/u);
  assert.doesNotMatch(mobileCardsCss, /Availability is pinned to the image corner/u);
  assert.match(cardCss, /product-card--sensory\s*>\s*\.product-status-strip/u);
});

test("modified availability assets use fresh cache keys", () => {
  assert.match(html, /catalog-sharing\\.css\\?[^"]*photo-status-strip=20261221-v1/u);
  assert.match(html, /catalog-mobile-compact-cards\\.css\\?[^"]*availability-strip=20261221-v1/u);
  assert.match(html, /store\\.js\\?[^"]*availability-strip=20261221-v1/u);
  assert.match(html, /catalog-compact-visual-refinements\\.css\\?v=20261221-compact-media-v2/u);
  assert.match(html, /catalog-global-theme\\.css\\?v=20261221-global-theme-v2/u);
  assert.doesNotMatch(html, /photo-availability-overlay=20261218-v1|availability-overlay=20261218-v1/u);
});

test("product imagery keeps contain semantics and the smart frame owns the photo area only", () => {
  assert.match(store, /image\.dataset\.productImageFrame = ""/u);
  assert.match(store, /article\.append\(statusStrip, visual, openProduct\)/u);
  assert.match(cardCss, /object-fit: contain !important/u);
  assert.ok(cardCss.includes("height: clamp(190px, 21vw, 270px) !important"));
  assert.ok(cardCss.includes("height: calc(50vw - 20px) !important"));
  assert.ok(cardCss.includes("aspect-ratio: 1 / 1 !important"));
  assert.ok(cardCss.includes("aspect-ratio: 4 / 4.5 !important"));
  assert.match(html, /catalog-compact-visual-refinements\.css/u);
});
