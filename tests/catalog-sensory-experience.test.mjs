import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const html = await readFile(new URL("../public/index.html", import.meta.url), "utf8");
const store = await readFile(new URL("../public/assets/store.js", import.meta.url), "utf8");
const css = await readFile(new URL("../public/assets/catalog-experience.css", import.meta.url), "utf8");

test("Storefront keeps its existing search, collection and availability controls in a compact filter toolbar", () => {
  assert.match(html, /id="search"/u);
  assert.match(html, /id="collection-navigation"/u);
  assert.match(html, /id="product-type-navigation"/u);
  assert.match(html, /id="classification-navigation"/u);
  assert.match(html, /id="family-navigation"/u);
  assert.match(html, /id="availability-filter"/u);
  assert.match(store, /state\.availability\) params\.set\("availability", state\.availability\)/u);
  assert.match(css, /\.catalog-tools\s*\{[\s\S]*?grid-template-columns/u);
  assert.match(css, /catalog-collection-tabs[\s\S]*?overflow-x:auto/u);
  assert.match(css, /availability-filter-wrap[\s\S]*?position:static/u);
});

test("Quick catalogue filters expose only all, Arabic, designer and tag-backed limited-edition choices", async () => {
  const adminHtml = await readFile(new URL("../public/admin/index.html", import.meta.url), "utf8");
  assert.match(store, /allowedSegmentIds = new Set\(\["family:arabe", "family:disenador", "tag:edicion-limitada"\]\)/u);
  assert.match(store, /const minimumOptions = visibility === "show" \? 1 : visibility === "hide" \? Number\.MAX_SAFE_INTEGER : 1/u);
  assert.match(store, /id === "family:arabe"/u);
  assert.match(store, /id === "family:disenador"/u);
  assert.match(store, /Edición Limitada/u);
  assert.match(adminHtml, /Usá «Edición Limitada» para incluir el producto en ese filtro público/u);
});

test("Occasion discovery is one public Diario carousel between filters and the full catalogue", () => {
  const discovery = html.indexOf('id="occasion-discovery-sections"');
  const searchAndFilters = html.indexOf('class="catalog-tools"');
  const inventory = html.indexOf('id="product-grid"');
  const house = html.indexOf('id="la-casa"');
  assert.ok(discovery > searchAndFilters);
  assert.ok(discovery < inventory);
  assert.ok(discovery < house);
  assert.doesNotMatch(html, /aromatic-discovery-sections|commercial-line-sections/u);
  assert.match(store, /buildOccasionDiscoveryGroups\(/u);
  assert.match(store, /minimumProducts:\s*1/u);
  assert.match(store, /catalogTagKey\(group\.label\) === "diario"/u);
  assert.match(store, /function buildDailyOccasionCopy\(product\)/u);
  assert.match(store, /Su perfil .* ideal para acompañarte durante el día/u);
  assert.match(store, /className = "maison-occasion-carousel"/u);
  assert.match(store, /className = "maison-occasion-slide"/u);
  assert.match(store, /className = "maison-occasion-slide__cta"/u);
  assert.match(store, /window\.setInterval\(\(\) => activateSlide\(activeIndex \+ 1\), 6500\)/u);
  assert.match(store, /prefers-reduced-motion: reduce/u);
  assert.doesNotMatch(store, /selectionReason|aromatic-discovery__selection-note|Ocasión registrada en Admin|No se infieren demanda/u);
  assert.match(css, /\.maison-occasion-slide\s*\{[\s\S]*?grid-template-columns:minmax\(0,\.92fr\) minmax\(0,1\.08fr\)/u);
  assert.match(css, /\.maison-occasion-carousel__controls/u);
  assert.match(css, /\.maison-occasion-carousel__dot\[aria-current="true"\]/u);
  assert.match(css, /@media\(max-width:650px\)[\s\S]*?grid-template-columns:minmax\(112px,38%\)/u);
  assert.match(css, /prefers-reduced-motion:reduce[\s\S]*?maison-occasion-slide\s*\{animation:none\}/u);
});

test("Product cards show olfactory family, three principal notes and concentration without repeating inspiration copy", () => {
  const cardStart = store.indexOf("function renderProducts(");
  const cardEnd = store.indexOf("\nfunction renderOccasionDiscoverySections", cardStart);
  const card = store.slice(cardStart, cardEnd);
  assert.match(card, /product-sensory-family/u);
  assert.match(card, /topNotes/u);
  assert.match(card, /heartNotes/u);
  assert.match(card, /baseNotes/u);
  assert.match(card, /product-key-notes/u);
  assert.match(card, /product-card-specs/u);
  assert.doesNotMatch(card, /product-inspiration/u);
  assert.match(card, /getAvailabilityPresentation/u);
  assert.match(card, /product\.availableQuantity/u);
});

test("La Casa introduces MAISON JB and explains the three WhatsApp ordering steps", () => {
  assert.match(html, /id="la-casa"/u);
  assert.match(html, /href="#la-casa"/u);
  assert.match(html, /Elegí tu fragancia/u);
  assert.match(html, /Consultá por WhatsApp/u);
  assert.match(html, /Coordiná tu entrega/u);
  assert.match(html, /id="maison-house-whatsapp"/u);
  assert.match(store, /safeWhatsAppContactUrl\(firstValidContact, storefrontBrand\.contactMessage\)/u);
  assert.match(css, /\.maison-house-howto[\s\S]*?grid-template-columns:repeat\(3/u);
  assert.match(css, /@media\(max-width:650px\)[\s\S]*?maison-house-howto\{grid-template-columns:minmax\(0,1fr\)/u);
});

test("The public store cache key is refreshed for the sensory catalogue experience", () => {
  assert.match(html, /sensory-catalog=20261214-v1/u);
  assert.match(html, /catalog-experience\.css\?v=20261214-sensory-discovery-v1/u);
});
