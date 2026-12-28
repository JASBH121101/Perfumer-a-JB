import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const html = await readFile(new URL("../public/index.html", import.meta.url), "utf8");
const densityCss = await readFile(new URL("../public/assets/catalog-visual-density.css", import.meta.url), "utf8");
const catalogExperienceCss = await readFile(new URL("../public/assets/catalog-experience.css", import.meta.url), "utf8");
const carouselCss = await readFile(new URL("../public/assets/catalog-occasion-carousel.css", import.meta.url), "utf8");
const polishCss = await readFile(new URL("../public/assets/maison-jb-copy-advisor-polish.css", import.meta.url), "utf8");
const finalUxCss = await readFile(new URL("../public/assets/maison-jb-copy-advisor-final.css", import.meta.url), "utf8");
const mobileCarouselCss = await readFile(new URL("../public/assets/catalog-mobile-carousel-readability.css", import.meta.url), "utf8");
const cleanCarouselCss = await readFile(new URL("../public/assets/maison-jb-clean-fragrance-carousel.css", import.meta.url), "utf8");
const compactCardsCss = await readFile(new URL("../public/assets/catalog-mobile-compact-cards.css", import.meta.url), "utf8");
const compactFiltersCss = await readFile(new URL("../public/assets/catalog-mobile-compact-filters.css", import.meta.url), "utf8");
const visualRefinementsCss = await readFile(new URL("../public/assets/catalog-compact-visual-refinements.css", import.meta.url), "utf8");
const globalThemeCss = await readFile(new URL("../public/assets/catalog-global-theme.css", import.meta.url), "utf8");
const immersiveCarouselCss = await readFile(new URL("../public/assets/storefront-immersive-fragrance-explorer.css", import.meta.url), "utf8");
const immersiveCarouselModule = await readFile(new URL("../public/assets/storefront-immersive-fragrance-explorer.mjs", import.meta.url), "utf8");

const store = await readFile(new URL("../public/assets/store.js", import.meta.url), "utf8");

test("availability filter keeps all stock states and uses compact theme-aware controls", () => {
  const start = html.indexOf('<select id="availability-filter"');
  const end = html.indexOf("</select>", start);
  const selector = start >= 0 && end > start ? html.slice(start, end + 9) : "";
  assert.ok(selector.includes('<option value="" selected>Todas</option>'));
  for (const option of [
    '<option value="available">Disponible</option>',
    '<option value="on_order">Bajo pedido</option>',
    '<option value="out_of_stock">Agotado</option>',
  ]) assert.ok(selector.includes(option), "Missing availability option: " + option);
  assert.ok(visualRefinementsCss.includes("height: 40px !important"));
  assert.ok(visualRefinementsCss.includes("min-height: 60px !important"));
  assert.ok(visualRefinementsCss.includes("min-height: 39px !important"));
  assert.ok(globalThemeCss.includes('.product-status-strip .product-availability[data-availability="on-order"]'));
  assert.ok(store.includes("statusStrip.append(availabilityLabel)"));
});
test("immersive catalogue carousel replaces the occasion card with a contained full-bottle stage", () => {
  assert.match(html, /storefront-immersive-fragrance-explorer\.css\?v=20261228-carousel-pause-photo-zoom-v2/u);
  assert.match(immersiveCarouselModule, /renderMaisonImmersiveHero/u);
  assert.match(immersiveCarouselModule, /image\.src = imageUrl/u);
  assert.match(immersiveCarouselModule, /image\.decoding = "async"/u);
  assert.match(immersiveCarouselCss, /\.maison-hero-slide__image\s*\{[\s\S]*?object-fit: contain/u);
  assert.match(immersiveCarouselCss, /\.maison-hero-slide__media\s*\{[\s\S]*?overflow: hidden/u);
  assert.doesNotMatch(immersiveCarouselModule, /maison-occasion-slide|maison-occasion-carousel/u);
  assert.doesNotMatch(store, /maison-occasion-slide|maison-occasion-carousel/u);
});
test("La Casa owns the only public footer-free WhatsApp CTA", () => {
  assert.match(html, /id="maison-house-whatsapp"/u);
  assert.doesNotMatch(html, /id="contact-links"|class="footer-contact"/u);
  assert.doesNotMatch(store, /\$\("#contact-links"\)/u);
  assert.match(store, /const houseGroup = \$\("#maison-house-whatsapp"\)/u);
  assert.match(store, /const validContacts = \(Array\.isArray\(contacts\) \? contacts : \[\]\)/u);
  assert.match(store, /for \(const \{ contact, url \} of validContacts\)/u);
  assert.match(store, /link\.href = url/u);
  assert.match(store, /houseGroup\.replaceChildren\(fragment\)/u);
  assert.match(store, /houseGroup\.hidden = validContacts\.length === 0/u);
  assert.match(globalThemeCss, /#la-casa \.maison-house-whatsapp\s*\{[\s\S]*?justify-self:\s*center[\s\S]*?min-height:\s*58px/u);
  assert.match(globalThemeCss, /\.site-footer\s*\{[\s\S]*?grid-template-columns:\s*auto minmax\(0,1fr\) auto/u);
});

test("mobile immersive carousel keeps the bottle, copy, CTA and selector in a compact responsive layout", () => {
  assert.match(immersiveCarouselCss, /@media \(max-width: 900px\)/u);
  assert.match(immersiveCarouselCss, /grid-template-columns: minmax\(0, \.92fr\) minmax\(0, 1\.08fr\)/u);
  assert.match(immersiveCarouselCss, /grid-template-rows: clamp\(260px, 70vw, 320px\) auto auto/u);
  assert.match(immersiveCarouselCss, /\.maison-hero-slide__cta\s*\{[\s\S]*?font-size:\s*11px;/u);
  assert.match(immersiveCarouselCss, /\.maison-immersive-selector__label\s*\{[\s\S]*?font-size:\s*9px;/u);
  assert.match(immersiveCarouselCss, /\.maison-hero-slide__image\s*\{[\s\S]*?object-fit: contain/u);
  assert.match(immersiveCarouselCss, /prefers-reduced-motion: reduce/u);
  assert.match(immersiveCarouselModule, /image\.loading = index === 0 \? "eager" : "lazy"/u);
});

test("immersive discovery carousel stays minimal and uses its own cache-busted stylesheet", () => {
  assert.match(html, /storefront-immersive-fragrance-explorer\.css\?v=20261228-carousel-pause-photo-zoom-v2/u);
  assert.match(immersiveCarouselModule, /copy\.append\(eyebrow, title, price\)/u);
  assert.match(immersiveCarouselModule, /if \(olfactoryProfile\) copy\.append\(olfactoryProfile\)/u);
  assert.match(immersiveCarouselModule, /copy\.append\(cta\)/u);
  assert.match(immersiveCarouselModule, /maison-hero-slide__olfactory-profile/u);
  assert.doesNotMatch(immersiveCarouselModule, /topNotes|heartNotes|baseNotes|attributes\.olfactoryFamily/u);
  assert.match(immersiveCarouselModule, /"ELEGÍ TU FRAGANCIA"/u);
  assert.match(immersiveCarouselModule, /"VER FRAGANCIA"/u);
  assert.doesNotMatch(immersiveCarouselModule, /maison-occasion-slide|olfactoryFamily/iu);
  assert.doesNotMatch(store, /maison-occasion-slide|maison-occasion-carousel/u);
});

test("desktop immersive carousel balances editorial copy beside the contained bottle", () => {
  assert.match(immersiveCarouselCss, /\.maison-hero-slide\s*\{[\s\S]*?grid-template-columns: minmax\(0, \.88fr\) minmax\(0, 1\.12fr\)/u);
  assert.match(immersiveCarouselCss, /\.maison-hero-slide__media\s*\{[\s\S]*?grid-column: 2/u);
  assert.match(immersiveCarouselCss, /\.maison-hero-slide__copy\s*\{[\s\S]*?grid-column: 1/u);
  assert.match(immersiveCarouselCss, /\.maison-immersive-controls\s*\{[\s\S]*?position: relative/u);
  assert.match(immersiveCarouselCss, /grid-row: 3/u);
});

test("immersive carousel has no legacy occasion-description expansion controls", () => {
  assert.doesNotMatch(immersiveCarouselModule, /description-toggle|is-description-expanded|maison-occasion-slide__description\.is-expanded/u);
  assert.match(immersiveCarouselCss, /\.maison-hero-slide__title/u);
  assert.match(immersiveCarouselCss, /\.maison-hero-slide__cta/u);
});
test("mobile advisor textarea uses readable dark-mode contrast and compact floating action", () => {
  assert.match(html, /class="advisor-fab-label"/u);
  assert.match(html, /aria-label="Abrir Asesor JB"/u);
  assert.match(polishCss, /#advisor-dialog \.advisor-form textarea\s*\{[\s\S]*?background:\s*#171417 !important/u);
  assert.match(polishCss, /-webkit-text-fill-color:\s*#F3EEE9 !important/u);
  assert.match(polishCss, /textarea::placeholder\s*\{[\s\S]*?color:\s*#AFA3A8/u);
  assert.match(polishCss, /#advisor-fab \{[\s\S]*?min-height:\s*40px/u);
  assert.match(finalUxCss, /#advisor-fab \.advisor-fab-label\s*\{[\s\S]*?font-size:\s*11px !important/u);
  assert.match(finalUxCss, /#advisor-fab \.advisor-fab-label::after\s*\{\s*content:\s*none;/u);
  assert.match(finalUxCss, /#advisor-dialog #advisor-message[\s\S]*?background-color:\s*#171417 !important/u);
  assert.match(finalUxCss, /-webkit-text-fill-color:\s*#F3EEE9 !important/u);
  assert.match(finalUxCss, /max-width:\s*min\(112px, calc\(100vw - 20px\)\) !important/u);
});
test("immersive carousel keeps its controls in flow and prevents the bottle from overlapping copy", () => {
  assert.match(immersiveCarouselCss, /\.maison-hero-slide__media\s*\{[\s\S]*?overflow: hidden/u);
  assert.match(immersiveCarouselCss, /\.maison-hero-slide__image\s*\{[\s\S]*?object-fit: contain/u);
  assert.match(immersiveCarouselCss, /\.maison-immersive-controls\s*\{[\s\S]*?position: relative/u);
  assert.match(immersiveCarouselCss, /grid-row: 3/u);
  assert.match(immersiveCarouselCss, /\.maison-immersive-selector\s*\{[\s\S]*?grid-row: 2/u);
});
test("public catalog labels keep the mobile 12px readability floor", () => {
  assert.ok(compactCardsCss.includes("font-size:12px !important"));
  assert.ok(visualRefinementsCss.includes("font-size: 12px !important"));
});
test("651px tablet-edge filter layout preserves a usable availability select", () => {
  assert.match(compactFiltersCss, /@media \(min-width: 651px\) and \(max-width: 820px\)[\s\S]*?grid-template-columns: repeat\(2, minmax\(0, 1fr\)\)/u);
  assert.doesNotMatch(compactFiltersCss, /@media \(min-width: 651px\) and \(max-width: 900px\)/u);
  assert.match(compactFiltersCss, /filter-select-wrap select\s*\{[^}]*min-width:\s*0;[^}]*font-size:\s*12px/u);
});
