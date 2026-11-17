import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("../public/index.html", import.meta.url), "utf8");
const store = readFileSync(new URL("../public/assets/store.js", import.meta.url), "utf8");
const worker = readFileSync(new URL("../src/worker/index.mjs", import.meta.url), "utf8");
const css = readFileSync(new URL("../public/assets/styles.css", import.meta.url), "utf8");

test("public page proceeds from the hero directly to the catalogue", () => {
  const heroIndex = html.indexOf('<section class="hero hero-image"');
  const catalogIndex = html.indexOf('<section class="catalog-section" id="catalogo">');
  assert.ok(heroIndex >= 0);
  assert.ok(catalogIndex > heroIndex);
  assert.equal(html.includes('class="advisor-section"'), false);
  assert.equal(html.includes('id="asesor"'), false);
  assert.equal(html.includes('href="#asesor"'), false);
});

test("catalogue exposes data-driven fragrance type and category selectors", () => {
  assert.ok(html.includes('id="segment-filter-wrap"'));
  assert.ok(html.includes('id="segment-filter"'));
  assert.ok(html.includes('id="category-filter-wrap"'));
  assert.match(store, /function renderSegments\(segments\)/u);
  assert.match(store, /options\.length === 0/u);
  assert.match(store, /categories\.length > 1/u);
  assert.match(store, /params\.set\("segment", state\.segment\)/u);
  assert.match(store, /data\.segments \|\| \[\]/u);
  assert.match(worker, /segment: url\.searchParams\.get\("segment"\) \|\| ""/u);
});

test("hero advisor action and persistent floating action open the same modal", () => {
  assert.match(html, /data-open-advisor[^>]*aria-controls="advisor-dialog"/u);
  assert.ok(html.includes('id="advisor-fab"'));
  assert.ok(html.includes('<dialog id="advisor-dialog"'));
  assert.ok(html.includes('id="advisor-form"'));
  assert.match(store, /document\.querySelectorAll\("\[data-open-advisor\]"\)/u);
  assert.match(store, /\$\("#advisor-fab"\)\?\.addEventListener\("click", openAdvisorDialog\)/u);
  assert.match(store, /function openAdvisorDialog\(\)/u);
  assert.match(store, /dialog\.showModal\(\)/u);
  assert.match(css, /\.hero-image-hotspot-advisor\{appearance:none;border:0;padding:0;background:transparent/u);
});

test("shared advisor links still prefill and open the modal instead of scrolling to a removed section", () => {
  assert.match(store, /get\("asesoria"\)/u);
  assert.match(store, /input\.value = "Me interesa "/u);
  assert.match(store, /openAdvisorDialog\(\)/u);
  assert.equal(store.includes('$("#asesor")?.scrollIntoView'), false);
});

test("advisor result navigation closes its modal before opening a product detail dialog", () => {
  assert.match(store, /const dialog = \$\("#advisor-dialog"\);[\s\S]*?if \(dialog\?\.open\) dialog\.close\(\);[\s\S]*?showDetail\(button\.dataset\.advisorProduct\)/u);
});

test("storefront debounces rapid search input and aborts superseded catalogue requests", () => {
  assert.match(store, /CATALOG_SEARCH_DEBOUNCE_MS = 280/u);
  assert.match(store, /let catalogAbortController = null/u);
  assert.match(store, /catalogAbortController\?\.abort\(\)/u);
  assert.match(store, /state\.query = query;[\s\S]*?catalogAbortController\?\.abort\(\)/u);
  assert.match(store, /new AbortController\(\)/u);
  assert.match(store, /request\("\/api\/catalog\?" \+ params, \{ signal: controller\.signal \}\)/u);
  assert.match(store, /setTimeout\(\(\) => \{[\s\S]*?void loadCatalog\(\);[\s\S]*?\}, CATALOG_SEARCH_DEBOUNCE_MS\)/u);
});

test("storefront product photography decodes asynchronously while remaining lazy", () => {
  assert.match(store, /loading="lazy" decoding="async"/u);
});
