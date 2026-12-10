import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { DEFAULT_STOREFRONT_BRAND } from "../public/assets/storefront-brand.mjs";
import { buildCatalogPdfHtml } from "../public/assets/catalog-pdf.js";
import { initializeProductDetailPage } from "../public/assets/product-detail-page.mjs";

const read = path => readFile(new URL(path, import.meta.url), "utf8");

test("MAISON JB brand defaults match the approved identity", () => {
  assert.equal(DEFAULT_STOREFRONT_BRAND.name, "MAISON JB");
  assert.equal(DEFAULT_STOREFRONT_BRAND.tagline, "Tu estilo, tu esencia.");
  assert.equal(DEFAULT_STOREFRONT_BRAND.logoAlt, "Emblema JB");
});

test("PDF defaults to MAISON JB and retains a dedicated cover slot", () => {
  const html = buildCatalogPdfHtml({ products: [], coverImageUrl: "/assets/maison-jb-cover.png" });
  assert.match(html, /<title>MAISON JB — Catálogo<\/title>/u);
  assert.match(html, /Portada del catálogo/u);
});

test("product detail renders a skeleton immediately and exposes an accessible error state", async () => {
  const detail = { innerHTML: "", attributes: {}, setAttribute(name, value) { this.attributes[name] = value; } };
  const page = initializeProductDetailPage({
    $: selector => selector === "#product-detail" ? detail : null,
    request: () => Promise.reject(new Error("API no disponible")),
    escapeHtml: value => String(value),
  });
  await page.render("born-in-roma");
  assert.match(detail.innerHTML, /No se pudo cargar este producto/u);
  assert.match(detail.innerHTML, /Volver al catálogo/u);
  assert.equal(detail.attributes["aria-busy"], "false");
});

test("out-of-order detail failures from an older request cannot replace the latest state", async () => {
  const pending = new Map();
  const detail = { innerHTML: "", attributes: {}, setAttribute(name, value) { this.attributes[name] = value; } };
  const page = initializeProductDetailPage({
    $: selector => selector === "#product-detail" ? detail : null,
    request: url => new Promise((resolve, reject) => pending.set(decodeURIComponent(url.split("/").pop().split("?")[0]), { resolve, reject })),
    escapeHtml: value => String(value),
  });
  const older = page.render("born-in-roma");
  assert.match(detail.innerHTML, /product-detail-skeleton/u);
  const latest = page.render("invictus");
  assert.match(detail.innerHTML, /product-detail-skeleton/u);
  pending.get("born-in-roma").reject(new Error("respuesta antigua"));
  await older;
  pending.get("invictus").reject(new Error("fallo vigente"));
  await latest;
  assert.match(detail.innerHTML, /fallo vigente/u);
  assert.doesNotMatch(detail.innerHTML, /respuesta antigua/u);
});

test("store navigation rejects stale product navigation completions", async () => {
  const store = await read("../public/assets/store.js");
  assert.match(store, /let productDetailNavigationRequest = 0/u);
  assert.match(store, /const navigationRequest = \+\+productDetailNavigationRequest/u);
  assert.match(store, /if \(navigationRequest !== productDetailNavigationRequest\) return/u);
});

test("detail skeleton is responsive and honors reduced-motion preferences", async () => {
  const css = await read("../public/assets/styles.css");
  assert.match(css, /\.product-detail-skeleton\{[\s\S]*?grid-template-columns/u);
  assert.match(css, /@media\(max-width:700px\)\{\.product-detail-skeleton/u);
  assert.match(css, /prefers-reduced-motion:reduce\)\{\.product-detail-skeleton/u);
});
