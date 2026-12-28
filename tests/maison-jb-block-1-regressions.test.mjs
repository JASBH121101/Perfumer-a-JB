import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("../public/index.html", import.meta.url), "utf8");
const adminHtml = readFileSync(new URL("../public/admin/index.html", import.meta.url), "utf8");
const store = readFileSync(new URL("../public/assets/store.js", import.meta.url), "utf8");
const luxuryCss = readFileSync(new URL("../public/assets/maison-jb-dark-luxury.css", import.meta.url), "utf8");
const adminCss = readFileSync(new URL("../public/assets/admin-mobile-pwa.css", import.meta.url), "utf8");
const brand = readFileSync(new URL("../public/assets/storefront-brand.mjs", import.meta.url), "utf8");

test("Block 1 loads the approved fragrance description with a fresh module URL", () => {
  assert.ok(html.includes("./assets/store.js?v=20261228-carousel-pause-fullscreen-zoom-v3"));
  assert.ok(store.includes("./storefront-brand.mjs?v=20261211-maison-jb-block-1-recert-v2"));
  assert.ok(html.includes("data-brand-about-description>Una selección de fragancias para acompañarte en cada momento, con atención cercana y asesoría personalizada.</"));
  assert.ok(brand.includes('aboutDescription: "Una selección de fragancias para acompañarte en cada momento, con atención cercana y asesoría personalizada."'));
  assert.doesNotMatch(brand, /Belleza, moda y estilo de vida/u);
});

test("Block 1 product-detail inspiration label uses Dark Luxury, not an ivory surface", () => {
  assert.ok(html.includes("./assets/maison-jb-dark-luxury.css?v=20261212-phase2-accessibility-polish-v2"));
  assert.match(luxuryCss, /\.detail-product-inspiration\s*\{[\s\S]*?background:#30242A;[\s\S]*?color:#D4AF37;/u);
});

test("Block 1 Admin quick-action labels remain visible on dark shortcut cards", () => {
  assert.ok(adminHtml.includes("../assets/admin-mobile-pwa.css?v=20261214-product-photo-roles-v1"));
  assert.match(adminCss, /Block 1 visual repair: keep Admin shortcut labels readable[\s\S]*?\.catalog-module-card > span:nth-child\(2\),[\s\S]*?\.catalog-module-card > span:nth-child\(2\) strong\s*\{\s*color:#F3EEE9!important;/u);
  for (const label of ["Análisis del negocio", "Ventas y finanzas", "Caja y arqueo", "Inventario"]) {
    assert.ok(adminHtml.includes(label), "Missing dashboard shortcut label: " + label);
  }
});
