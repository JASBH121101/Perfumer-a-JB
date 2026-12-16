import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const html = await readFile(new URL("../public/index.html", import.meta.url), "utf8");
const store = await readFile(new URL("../public/assets/store.js", import.meta.url), "utf8");
const css = await readFile(new URL("../public/assets/catalog-experience.css", import.meta.url), "utf8");
const occasionCss = await readFile(new URL("../public/assets/catalog-occasion-carousel.css", import.meta.url), "utf8");

test("Storefront keeps search, origin, category, classification and availability as independent toolbar filters", () => {
  assert.match(html, /id="search"/u);
  for (const id of ["inspiration-filter-wrap", "category-filter-wrap", "family-navigation", "availability-filter-wrap"]) {
    assert.ok(html.includes('id="' + id + '"'), "Missing independent catalogue filter: " + id);
  }
  for (const id of ["inspiration-filter", "category-filter", "family-filter", "availability-filter"]) {
    assert.ok(html.includes('id="' + id + '"'), "Missing filter control: " + id);
  }
  assert.match(store, /params\.set\("availability", state\.availability\)/u);
  assert.match(css, /\.catalog-tools\s*\{[\s\S]*?grid-template-columns/u);
  assert.match(css, /filter-select-wrap/u);
  assert.match(css, /availability-filter-wrap/u);
});


test("Occasion carousel zoom and responsive overrides load from their isolated stylesheet", () => {
  assert.match(html, /catalog-occasion-carousel\.css\?v=20261216-editorial-tabs-v1/u);
  assert.match(occasionCss, /\.maison-occasion-tabs\s*\{/u);
  assert.match(occasionCss, /\.maison-occasion-slide__image-open\s*\{/u);
  assert.match(occasionCss, /cursor:zoom-in/u);
  assert.match(occasionCss, /transform:scale\(1\.13\)/u);
  assert.match(occasionCss, /@media\(max-width:650px\)/u);
  assert.match(occasionCss, /@media\(max-width:380px\)/u);
  assert.match(occasionCss, /prefers-reduced-motion:reduce/u);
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

test("Occasion discovery is a dynamic multi-occasion carousel between filters and the full catalogue", () => {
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
  assert.match(store, /occasionDescriptions = new Map/u);
  assert.match(store, /className = "maison-occasion-tabs"/u);
  assert.match(store, /className = "maison-occasion-carousel"/u);
  assert.match(store, /className = "maison-occasion-slide"/u);
  assert.match(store, /imageOpen\.dataset\.imagePreview = cover/u);
  assert.match(store, /dailyOccasionAutoplayTimer = window\.setInterval\(\(\) => activateSlide\(activeSlideIndex \+ 1\), 6500\)/u);
  assert.match(store, /prefers-reduced-motion: reduce/u);
  assert.match(store, /occasionDescriptions = new Map/u);
  assert.match(css, /\.maison-occasion-slide\s*\{[\s\S]*?grid-template-columns:minmax\(0,\.92fr\) minmax\(0,1\.08fr\)/u);
  assert.match(css, /\.maison-occasion-carousel__controls/u);
  assert.match(css, /prefers-reduced-motion:reduce[\s\S]*?maison-occasion-slide/u);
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
  assert.match(html, /catalog-experience\.css\?v=20261216-occasion-photo-scale-v2/u);
});

 
 
test("Availability defaults to Todas and occasion controls no longer use capsule styling", () => {
  assert.ok(html.includes('<option value="">Todas</option>'));
  assert.ok(html.includes('<option value="available">Disponible</option>'));
  const tabStart = occasionCss.indexOf(".maison-occasion-tab{");
  const tabEnd = occasionCss.indexOf(".maison-occasion-tab[aria-pressed", tabStart);
  const tabStyle = occasionCss.slice(tabStart, tabEnd);
  assert.ok(tabStart >= 0 && tabEnd > tabStart);
  assert.match(tabStyle, /border-radius:2px/u);
  assert.doesNotMatch(tabStyle, /border-radius:999px/u);
  const profileStart = css.indexOf(".maison-occasion-slide__profile");
  const profileEnd = css.indexOf(".maison-occasion-slide__actions", profileStart);
  const profileStyle = css.slice(profileStart, profileEnd);
  assert.match(profileStyle, /border-radius:2px/u);
  assert.doesNotMatch(profileStyle, /border-radius:999px/u);
});

test("Editorial copy follows the product currently displayed by the occasion carousel", () => {
  assert.ok(store.includes("function buildOccasionProductCopy(product, occasionLabel)"));
  assert.ok(store.includes("const activeProduct = activeGroup?.products?.[activeSlideIndex]"));
  assert.ok(store.includes("buildOccasionProductCopy(activeProduct, activeGroup.label)"));
  assert.ok(store.includes("window.setInterval(() => activateSlide(activeSlideIndex + 1), 6500)"));
});
