import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const html = await readFile(new URL("../public/index.html", import.meta.url), "utf8");
const store = await readFile(new URL("../public/assets/store.js", import.meta.url), "utf8");
const css = await readFile(new URL("../public/assets/catalog-experience.css", import.meta.url), "utf8");
const occasionCss = await readFile(new URL("../public/assets/catalog-occasion-carousel.css", import.meta.url), "utf8");
const cleanCarouselCss = await readFile(new URL("../public/assets/maison-jb-clean-fragrance-carousel.css", import.meta.url), "utf8");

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


test("immersive discovery carousel uses its own responsive stylesheet and contained bottle photography", async () => {
  const immersiveCss = await readFile(new URL("../public/assets/storefront-immersive-fragrance-explorer.css", import.meta.url), "utf8");
  assert.match(html, /storefront-immersive-fragrance-explorer\.css\?v=20261228-carousel-pause-photo-zoom-v2/u);
  assert.match(immersiveCss, /#occasion-discovery-sections\.aromatic-discovery\[data-hero-mode="carousel"\]/u);
  assert.match(immersiveCss, /\.maison-hero-slide__image\s*\{[\s\S]*?object-fit: contain/u);
  assert.match(immersiveCss, /@media \(max-width: 900px\)/u);
  assert.match(immersiveCss, /prefers-reduced-motion: reduce/u);
  assert.doesNotMatch(immersiveCss, /#inicio\[data-hero-mode="carousel"\]/u);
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

test("Occasion discovery uses the existing recommendation sequence in the immersive carousel slot", async () => {
  const immersive = await readFile(new URL("../public/assets/storefront-immersive-fragrance-explorer.mjs", import.meta.url), "utf8");
  const immersiveCss = await readFile(new URL("../public/assets/storefront-immersive-fragrance-explorer.css", import.meta.url), "utf8");
  const discovery = html.indexOf('id="occasion-discovery-sections"');
  const searchAndFilters = html.indexOf('class="catalog-tools"');
  const inventory = html.indexOf('id="product-grid"');
  const house = html.indexOf('id="la-casa"');
  assert.ok(discovery > searchAndFilters);
  assert.ok(discovery < inventory);
  assert.ok(discovery < house);
  assert.match(html, /id="occasion-discovery-sections" class="aromatic-discovery"[^>]*hidden/u);
  assert.match(store, /const sequence = buildOccasionCarouselSequence\(Array\.isArray\(products\) \? products : \[\]/u);
  assert.match(store, /const recommendedProducts = sequence\.map\(entry => entry\.product\)\.filter\(Boolean\)/u);
  assert.match(store, /renderMaisonImmersiveHero\(recommendedProducts,\s*\{\s*root: container/u);
  assert.match(store, /container\.hidden = !rendered/u);
  assert.match(immersive, /const mountRoot = root \|\| document\.querySelector\("#inicio"\)/u);
  assert.match(immersive, /copy\.append\(eyebrow, title, price\)/u);
  assert.match(immersive, /if \(olfactoryProfile\) copy\.append\(olfactoryProfile\)/u);
  assert.match(immersive, /copy\.append\(cta\)/u);
  assert.match(immersive, /maison-hero-slide__olfactory-profile/u);
  assert.doesNotMatch(immersive, /topNotes|heartNotes|baseNotes|attributes\.olfactoryFamily/u);
  assert.match(immersive, /"ELEGÍ TU FRAGANCIA"/u);
  assert.match(immersive, /"VER FRAGANCIA"/u);
  assert.match(immersive, /onSelect\(text\(product\.slug\)\)/u);
  assert.match(immersiveCss, /#occasion-discovery-sections\.aromatic-discovery\[data-hero-mode="carousel"\]/u);
  assert.match(immersiveCss, /grid-template-columns: minmax\(0, \.92fr\) minmax\(0, 1\.08fr\)/u);
  assert.match(immersiveCss, /object-fit: contain/u);
  assert.doesNotMatch(store, /maison-occasion-slide|maison-occasion-carousel|dailyOccasionAutoplayTimer|dailyOccasionVisibilityHandler/u);
  assert.match(store, /profileLabel\.textContent = "Perfil aromático"/u);
  assert.match(store, /notes\.className = "product-key-notes"/u);
  assert.match(store, /notes\.setAttribute\("aria-label", "Notas principales: "/u);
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

test("La Casa displays every valid public WhatsApp contact with the primary first", () => {
  assert.match(html, /id="la-casa"/u);
  assert.match(html, /href="#la-casa"/u);
  assert.match(html, /Elegí tu fragancia/u);
  assert.match(html, /Consultá por WhatsApp/u);
  assert.match(html, /Coordiná tu entrega/u);
  assert.match(html, /<div id="maison-house-whatsapp" class="maison-house-whatsapp-group"/u);
  assert.match(store, /for \(const \{ contact, url \} of validContacts\)/u);
  assert.match(store, /validContacts\.length === 1/u);
  assert.match(store, /houseGroup\.replaceChildren\(fragment\)/u);
  assert.match(store, /\.sort\(\(a, b\) => Number\(b\.primary\) - Number\(a\.primary\)\)/u);
  assert.match(css, /\.maison-house-whatsapp-group\{display:flex;flex-wrap:wrap/u);
  assert.match(css, /\.maison-house-howto[\s\S]*?grid-template-columns:repeat\(3/u);
  assert.match(css, /@media\(max-width:650px\)[\s\S]*?maison-house-howto\{grid-template-columns:minmax\(0,1fr\)/u);
});

test("The public store cache key is refreshed for the sensory catalogue experience", () => {
  assert.match(html, /sensory-catalog=20261214-v1/u);
  assert.match(html, /catalog-experience\.css\?v=20261216-linear-fragrance-copy-v1/u);
});
