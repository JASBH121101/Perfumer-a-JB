import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL("../" + path, import.meta.url), "utf8");

test("Admin retains explicit aromatic-profile controls and product detail retains commercial-line identity", () => {
  const adminHtml = read("public/admin/index.html");
  const admin = read("public/assets/admin-v2.js");
  const storefront = read("public/assets/store.js");
  const detail = read("public/assets/product-detail-page.mjs");
  assert.match(adminHtml, /admin-v2\.js\?v=20261221-stock-only-sales-v1[^"]*aromatic-profiles=20261214-v4&visual-picker=20261214-v1/u);
  assert.match(admin, /aromaticProfiles/u);
  assert.match(admin, /aromatic-profile-picker/u);
  assert.match(admin, /type="checkbox" name="attribute:aromaticProfiles"/u);
  assert.match(storefront, /product-sensory-family/u);
  assert.match(storefront, /product-key-notes/u);
  assert.match(storefront, /targetGrid\.replaceChildren\(\.\.\.cards\)/u);
  assert.doesNotMatch(storefront, /targetGrid\.innerHTML\s*=/u);
  assert.match(detail, /PUBLIC_COMMERCIAL_LINE_IDS/u);
  assert.match(detail, /data-commercial-line=/u);
});

test("storefront uses filters for commercial line navigation instead of a second commercial-line product block", () => {
  const html = read("public/index.html");
  const store = read("public/assets/store.js");
  assert.ok(html.includes('id="category-filter-wrap"'));
  assert.ok(html.includes('id="inspiration-filter-wrap"'));
  assert.ok(html.includes('id="family-navigation"'));
  assert.ok(html.includes('id="availability-filter-wrap"'));
  assert.ok(html.includes('id="occasion-discovery-sections"'));
  assert.equal(html.includes('id="commercial-line-sections"'), false);
  assert.match(store, /renderProducts\(currentCatalogProducts\)/u);
  assert.doesNotMatch(store, /COMMERCIAL_LINE_RENDER_ORDER|renderCommercialLineSections/u);
});

test("occasion discovery uses Carousel Intelligence and separates olfactory profiles from fragrance notes", () => {
  const html = read("public/index.html");
  const store = read("public/assets/store.js");
  const intelligence = read("public/assets/hero-carousel-intelligence.mjs");
  const carouselCss = read("public/assets/maison-jb-clean-fragrance-carousel.css");
  const toolbar = html.indexOf('class="catalog-tools"');
  const inventory = html.indexOf('id="product-grid"');
  const occasions = html.indexOf('id="occasion-discovery-sections"');
  const house = html.indexOf('id="la-casa"');
  assert.ok(occasions > toolbar && occasions < inventory && occasions < house);
  assert.match(store, /buildOccasionCarouselSequence/u);
  assert.match(store, /const product = entry\.product/u);
  assert.match(store, /normalizeAromaticProfiles\(attributes\.aromaticProfiles, 4\)/u);
  const carouselProfileStart = store.indexOf("const profileValues = normalizeAromaticProfiles(attributes.aromaticProfiles, 4);");
  const carouselActionStart = store.indexOf("const action = document.createElement(\"button\")", carouselProfileStart);
  const carouselProfileRenderer = store.slice(carouselProfileStart, carouselActionStart);
  assert.ok(carouselProfileStart >= 0 && carouselActionStart > carouselProfileStart);
  assert.doesNotMatch(carouselProfileRenderer, /attributes\.olfactoryFamily/u);
  assert.ok(store.includes('import { parseOlfactoryNotes } from "./olfactory-notes.js?'));
  assert.ok(store.includes("const noteValues = parseOlfactoryNotes(["));
  assert.ok(store.includes("attributes.topNotes"));
  assert.ok(store.includes("attributes.heartNotes"));
  assert.ok(store.includes("attributes.baseNotes"));
  assert.ok(store.includes('profileLabel.textContent = "Perfil olfativo"'));
  assert.ok(store.includes('notesLabel.textContent = "Notas olfativas"'));
  assert.ok(store.includes('notes.textContent = noteValues.join(" · ")'));
  assert.ok(carouselCss.includes(".maison-occasion-slide__sensory {"));
  assert.ok(carouselCss.includes(".maison-occasion-slide__sensory-label {"));
  assert.ok(carouselCss.includes(".maison-occasion-slide__notes {"));
  assert.match(store, /maison-occasion-slide__profiles/u);
  assert.match(store, /action\.textContent = "VER FRAGANCIA"/u);
  assert.match(store, /startAutoplay/u);
  assert.match(store, /window\.setInterval/u);
  assert.match(store, /4000/u);
  assert.match(store, /focusInside \|\| manuallyPaused/u);
  assert.match(store, /maison-occasion-slide__description/u);
  assert.match(store, /description\.textContent = commercialDescription/u);
  assert.match(carouselCss, /@media \(min-width: 651px\)[\s\S]*?grid-template-columns: minmax\(0, 44%\) minmax\(0, 1fr\)/u);
  assert.match(carouselCss, /@media \(max-width: 650px\)[\s\S]*?maison-occasion-slide__description[\s\S]*?display: none !important/u);
  assert.doesNotMatch(store, /maison-occasion-slide__(?:occasion|price)/u);
  assert.match(store, /position\.textContent/u);
  assert.doesNotMatch(store, /maison-occasion-tabs|occasionTabs|occasionDescriptions/u);
  assert.match(intelligence, /CURATED_STARTER_OCCASIONS/u);
  assert.match(intelligence, /Object\.prototype\.hasOwnProperty\.call\(attributes, "timesOfDay"\)/u);
  assert.match(intelligence, /buildOccasionCarouselSequence/u);
  assert.match(intelligence, /canonicalPublicOccasion\(group\.label\)|entry\.occasions\.push\(publicOccasion\)/u);
  assert.doesNotMatch(store, /Familias olfativas/u);
});
 
test("product cards do not interpolate catalogue data into dynamic HTML sinks", () => {
  const store = read("public/assets/store.js");
  const start = store.indexOf('function renderProducts(products, targetGrid = $("#product-grid"))');
  const end = store.indexOf("\nfunction renderOccasionDiscoverySections", start);
  const renderer = store.slice(start, end);
  assert.ok(start >= 0 && end > start);
  assert.doesNotMatch(renderer, /\.innerHTML\s*=/u);
  assert.doesNotMatch(store, /\.innerHTML\s*=/u);
  assert.match(renderer, /const productName = String\(product\.name \|\| ""\)\.trim\(\)/u);
  assert.match(renderer, /title\.textContent = productName/u);
  assert.match(renderer, /tag\.textContent = aromaticProfile/u);
  assert.doesNotMatch(renderer, /attributes\.olfactoryFamily/u);
  assert.match(renderer, /targetGrid\.replaceChildren\(\.\.\.cards\)/u);
});

test("mobile occasion cards expand to fit title, family, price and details without clipping", () => {
  const css = read("public/assets/catalog-experience.css");
  assert.match(css, /#occasion-discovery-sections[\s\S]*?height:auto !important/u);
  assert.match(css, /min-height:174px/u);
  assert.match(css, /overflow:visible !important/u);
  assert.match(css, /object-fit:contain/u);
});

test("product detail keeps each approved MAISON JB commercial line", () => {
  const detail = read("public/assets/product-detail-page.mjs");
  assert.match(detail, /PUBLIC_COMMERCIAL_LINE_IDS = new Set/u);
  assert.match(detail, /PUBLIC_COMMERCIAL_LINE_IDS\.has\(product\.commercialLine\?\.id\)/u);
});

test("aromatic profiles retain their premium color identities in Admin and public cards", () => {
  const admin = read("public/assets/admin-v2.js");
  const taxonomy = read("public/assets/aromatic-profiles.mjs");
  const adminCss = read("public/assets/admin-mobile-pwa.css");
  const store = read("public/assets/store.js");
  const publicCss = read("public/assets/catalog-experience.css");
  const cardCss = read("public/assets/catalog-mobile-compact-cards.css");
  const cardRefinements = read("public/assets/catalog-compact-visual-refinements.css");
  const publicHtml = read("public/index.html");
  assert.match(store, /tag\.dataset\.profile = catalogTagKey\(aromaticProfile\)/u);
  for (const key of ["citrico","dulce","gourmand","amaderado","aromatico","fresco","acuatico","especiado","floral","frutal","avainillado","ambarado","atalcado","cuero","almizclado","verde","herbal","terroso","ahumado","resinoso","cremoso","mineral","ozonico","musgoso"]) {
    assert.ok(adminCss.includes('[data-profile="' + key + '"]'));
    assert.ok(publicCss.includes('.product-sensory-family[data-profile="' + key + '"]'));
  }
  assert.match(admin, /aromaticProfiles/u);
  assert.match(admin, /AROMATIC_PROFILE_OPTIONS/u);
  assert.match(taxonomy, /"Gourmand"/u);
  assert.match(store, /profileLabel\.textContent = "Perfil aromático"/u);
  assert.match(cardCss, /\.product-sensory-profile\s*\{[^}]*column-gap:\s*8px;[^}]*row-gap:\s*6px/u);
  assert.match(cardCss, /\.product-sensory-profile__label\s*\{[^}]*flex:\s*0 0 100%/u);
  assert.match(cardCss, /\.product-sensory-family\s*\{\s*margin:\s*0/u);
  assert.match(cardRefinements, /\.product-card--sensory \.product-sensory-profile\s*\{[^}]*column-gap:\s*8px !important;[^}]*row-gap:\s*6px !important/u);
  assert.match(publicHtml, /catalog-mobile-compact-cards\.css\?[^"]*profile-chip-spacing=20261222-v1/u);
});
