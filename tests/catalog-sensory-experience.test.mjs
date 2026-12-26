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


test("Occasion carousel zoom and responsive overrides load from their isolated stylesheet", () => {
  assert.match(html, /catalog-occasion-carousel\.css\?v=20261217-clean-fragrance-carousel-v1/u);
  assert.doesNotMatch(occasionCss, /maison-occasion-tabs|maison-occasion-tab/u);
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

test("Occasion discovery is a single product-aware linear carousel between filters and the full catalogue", () => {
  const discovery = html.indexOf('id="occasion-discovery-sections"');
  const searchAndFilters = html.indexOf('class="catalog-tools"');
  const inventory = html.indexOf('id="product-grid"');
  const house = html.indexOf('id="la-casa"');
  assert.ok(discovery > searchAndFilters);
  assert.ok(discovery < inventory);
  assert.ok(discovery < house);
  assert.doesNotMatch(html, /aromatic-discovery-sections|commercial-line-sections/u);
  assert.ok(store.includes("buildOccasionCarouselSequence(Array.isArray(products) ? products : [],"));
  assert.doesNotMatch(store, /maison-occasion-intro|introduction\.textContent/u);
  assert.ok(store.includes('className = "maison-occasion-carousel"'));
  assert.ok(store.includes('className = "maison-occasion-slide"'));
  assert.ok(store.includes('document.createElement("div");'));
  assert.ok(store.includes('slide.className = "maison-occasion-slide"'));
  assert.match(store, /const slide = document\.createElement\("div"\);/u);
  assert.ok(store.includes('className = "maison-occasion-slide__profiles"'));
  assert.ok(store.includes('className = "maison-occasion-slide__profile"'));
  assert.ok(store.includes('action.textContent = "VER FRAGANCIA"'));
  assert.match(store, /maison-occasion-slide__description/u);
  assert.match(store, /product\?\.description/u);
  assert.match(cleanCarouselCss, /grid-template-columns:\s*minmax\(0, 44%\) minmax\(0, 1fr\)/u);
  assert.match(cleanCarouselCss, /maison-occasion-slide__description[\s\S]*?-webkit-line-clamp:\s*5/u);
  assert.match(cleanCarouselCss, /grid-template-rows:\s*minmax\(560px, auto\)/u);
  assert.match(cleanCarouselCss, /maison-occasion-slide__description\s*\{[\s\S]*?overflow:\s*visible/u);
  assert.match(cleanCarouselCss, /@media \(max-width: 650px\)[\s\S]*?maison-occasion-slide__description[\s\S]*?display: none !important/u);
  assert.ok(store.includes("imageOpen.dataset.imagePreview = originalCover"));
  assert.ok(store.includes("() => activateSlide(activeSlideIndex + 1)"));
  assert.ok(store.includes("4000"));
  assert.ok(store.includes('pause.textContent = manuallyPaused ? "Reanudar" : "Pausar"'));
  assert.ok(store.includes("new IntersectionObserver"));
  assert.ok(store.includes('window.matchMedia?.("(prefers-reduced-motion: reduce)")'));
  assert.doesNotMatch(store, /maison-occasion-tabs|occasionTabs|occasionDescriptions|renderGroup|buildDailyOccasionCopy/u);
  assert.match(css, /\.maison-occasion-carousel__controls/u);
  assert.match(css, /\.maison-occasion-carousel__position/u);
  assert.match(css, /\.maison-occasion-carousel__pause/u);
  assert.match(css, /\.maison-occasion-slide__occasion/u);
  assert.match(css, /prefers-reduced-motion:reduce[\s\S]*?maison-occasion-slide/u);
  assert.doesNotMatch(occasionCss, /maison-occasion-tabs|maison-occasion-tab/u);
  assert.match(occasionCss, /\.maison-occasion-slide__image-open\s*\{/u);
  const profileStart = css.indexOf(".maison-occasion-slide__profile {");
  const profileEnd = css.indexOf(".maison-occasion-slide__occasion {", profileStart);
  const profileStyle = css.slice(profileStart, profileEnd);
  assert.match(profileStyle, /border-radius:0/u);
  assert.doesNotMatch(profileStyle, /border-radius:999px/u);
  assert.ok(html.includes('<option value="" selected>Todas</option>'));
  assert.ok(html.includes("clean-fragrance-carousel-v1"));
  assert.ok(html.includes("maison-jb-clean-fragrance-carousel.css?v=20261218-carousel-visibility-typography-v2"));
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
