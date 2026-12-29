import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL("../" + path, import.meta.url), "utf8");

test("Admin retains explicit aromatic-profile controls and product detail retains commercial-line identity", () => {
  const adminHtml = read("public/admin/index.html");
  const admin = read("public/assets/admin-v2.js");
  const storefront = read("public/assets/store.js");
  const detail = read("public/assets/product-detail-page.mjs");
  assert.match(adminHtml, /admin-v2\.js\?v=20261228-customer-codes-reminders-v1[^"]*aromatic-profiles=20261214-v4&visual-picker=20261214-v1/u);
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

test("occasion recommendations keep Carousel Intelligence ordering and use the immersive catalogue renderer", () => {
  const html = read("public/index.html");
  const store = read("public/assets/store.js");
  const intelligence = read("public/assets/hero-carousel-intelligence.mjs");
  const explorer = read("public/assets/storefront-immersive-fragrance-explorer.mjs");
  const explorerCss = read("public/assets/storefront-immersive-fragrance-explorer.css");
  const toolbar = html.indexOf('class="catalog-tools"');
  const inventory = html.indexOf('id="product-grid"');
  const occasions = html.indexOf('id="occasion-discovery-sections"');
  const house = html.indexOf('id="la-casa"');
  assert.ok(occasions > toolbar && occasions < inventory && occasions < house);
  assert.match(store, /const sequence = buildOccasionCarouselSequence\(Array\.isArray\(products\) \? products : \[\]/u);
  assert.match(store, /const recommendedProducts = sequence\.map\(entry => entry\.product\)\.filter\(Boolean\)/u);
  assert.match(store, /renderMaisonImmersiveHero\(recommendedProducts,\s*\{\s*root: container/u);
  assert.match(explorer, /copy\.append\(eyebrow, title, price\)/u);
  assert.match(explorer, /if \(olfactoryProfile\) copy\.append\(olfactoryProfile\)/u);
  assert.match(explorer, /copy\.append\(cta\)/u);
  assert.match(explorer, /maison-hero-slide__olfactory-profile/u);
  assert.doesNotMatch(explorer, /topNotes|heartNotes|baseNotes|attributes\.olfactoryFamily/u);
  assert.match(explorer, /"VER FRAGANCIA"/u);
  assert.match(explorer, /getScene\(attributes\)/u);
  const cardStart = store.indexOf('function renderProducts(products, targetGrid = $("#product-grid"))');
  const cardEnd = store.indexOf("\nfunction renderOccasionDiscoverySections", cardStart);
  const cardRenderer = store.slice(cardStart, cardEnd);
  assert.ok(cardStart >= 0 && cardEnd > cardStart);
  assert.match(cardRenderer, /normalizeAromaticProfiles\(attributes\.aromaticProfiles, 4\)/u);
  assert.match(cardRenderer, /attributes\.topNotes|attributes\.heartNotes|attributes\.baseNotes/u);
  assert.doesNotMatch(cardRenderer, /attributes\.olfactoryFamily/u);
  assert.match(store, /parseOlfactoryNotes|catalogTagValues/u);
  assert.match(store, /profileLabel\.textContent = "Perfil aromático"/u);
  assert.match(cardRenderer, /notes\.className = "product-key-notes"/u);
  assert.match(cardRenderer, /notes\.setAttribute\("aria-label", "Notas principales: "/u);
  assert.doesNotMatch(store, /maison-occasion-slide|maison-occasion-carousel|dailyOccasionAutoplayTimer|dailyOccasionVisibilityHandler/u);
  assert.match(explorerCss, /\.maison-hero-slide__image\s*\{[\s\S]*?object-fit: contain/u);
  assert.match(explorerCss, /@media \(max-width: 900px\)/u);
  assert.match(intelligence, /CURATED_STARTER_OCCASIONS/u);
  assert.match(intelligence, /Object\.prototype\.hasOwnProperty\.call\(attributes, "timesOfDay"\)/u);
  assert.match(intelligence, /buildOccasionCarouselSequence/u);
  assert.match(intelligence, /canonicalPublicOccasion\(group\.label\)|entry\.occasions\.push\(publicOccasion\)/u);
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
