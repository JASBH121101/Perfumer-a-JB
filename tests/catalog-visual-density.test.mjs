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
test("occasion carousel is compact without clipping the product photography", () => {
  assert.match(html, /catalog-visual-density\.css\?v=20261216-balanced-mobile-density-v1/u);
  assert.match(densityCss, /grid-template-columns:\s*minmax\(0, 40%\) minmax\(0, 1fr\)/u);
  assert.match(densityCss, /min-height:\s*260px/u);
  assert.match(densityCss, /max-height:\s*220px/u);
  assert.match(densityCss, /object-fit:\s*contain/u);
  assert.match(densityCss, /-webkit-line-clamp:\s*3/u);
  assert.match(carouselCss, /\.maison-occasion-slide__image-open\s*\{/u);
});

test("occasion carousel uses one crisp product photo over a solid full-stage brand background", () => {
  assert.doesNotMatch(store, /maison-occasion-slide__backdrop|media\.append\(backdrop/u);
  assert.match(store, /imageOpen\.append\(image\);\s*media\.append\(imageOpen\)/u);
  assert.match(globalThemeCss, /\.maison-occasion-slide__media\s*\{[\s\S]*?background: #472B35 !important/u);
  assert.doesNotMatch(globalThemeCss, /maison-occasion-slide__backdrop|product-visual__backdrop|detail-gallery-backdrop/u);
  assert.match(globalThemeCss, /\.maison-occasion-slide__image\s*\{[\s\S]*?object-fit: contain[\s\S]*?filter: none !important/u);
  assert.doesNotMatch(cleanCarouselCss, /\.maison-occasion-slide__image\s*\{[^}]*filter: drop-shadow/u);
  assert.doesNotMatch(globalThemeCss, /\.maison-occasion-slide__backdrop\s*\{[^}]*filter:\s*blur/u);
});

test("occasion carousel continues autoplay on hover and slides the full fragrance from right to left", () => {
  assert.match(store, /dailyOccasionAutoplayTimer = window\.setInterval\([\s\S]*?activateSlide\(activeSlideIndex \+ 1\),\s*4000/u);
  assert.doesNotMatch(store, /pointerInside|carousel\.addEventListener\("mouseenter"/u);
  assert.match(store, /pause\.addEventListener\("click",[\s\S]*?manuallyPaused = !manuallyPaused/u);
  assert.match(store, /focusInside = event\.target\?\.matches\?\.\(":focus-visible"\) === true/u);
  assert.match(store, /previousSlide\.classList\.add\("is-leaving-to-left"\)/u);
  assert.match(store, /previousSlide\.hidden = false;[\s\S]*?event\.animationName === "maison-occasion-slide-exit-left"[\s\S]*?previousSlide\.hidden = true/u);
  assert.match(store, /nextSlide\.classList\.add\("is-entering-from-right"\)/u);
  assert.match(store, /activateSlide\(0, false\)/u);
  assert.match(cleanCarouselCss, /\.maison-occasion-slide\.is-entering-from-right:not\(\[hidden\]\)[\s\S]*?animation: maison-occasion-slide-enter-left/u);
  assert.match(cleanCarouselCss, /\.maison-occasion-slide\.is-leaving-to-left:not\(\[hidden\]\)[\s\S]*?animation: maison-occasion-slide-exit-left/u);
  assert.match(cleanCarouselCss, /@keyframes maison-occasion-slide-enter-left[\s\S]*?translate3d\(100%, 0, 0\)[\s\S]*?translate3d\(0, 0, 0\)/u);
  assert.match(cleanCarouselCss, /@keyframes maison-occasion-slide-exit-left[\s\S]*?translate3d\(0, 0, 0\)[\s\S]*?translate3d\(-100%, 0, 0\)/u);
  assert.match(cleanCarouselCss, /prefers-reduced-motion: reduce[\s\S]*?animation: none !important/u);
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

test("mobile occasion carousel restores readable label and description sizes over compact base styles", () => {
  assert.ok(html.includes("catalog-mobile-carousel-readability.css?v=20261217-mobile-carousel-readability-v1"));
  assert.ok(densityCss.includes("font-size: 10.5px"), "The original compact base remains in place outside the mobile override.");
  assert.ok(mobileCarouselCss.includes("font-size: 13px"), "The occasion label and profile chips use readable mobile type.");
  assert.ok(mobileCarouselCss.includes("font-size: 15.5px"), "The commercial description uses readable mobile type.");
  assert.ok(mobileCarouselCss.includes("font-size: 16px"), "The price has a clear mobile hierarchy.");
});

test("mobile occasion carousel stacks the image above full-width copy without changing desktop layout", () => {
  assert.ok(mobileCarouselCss.includes("@media (max-width: 650px)"));
  assert.ok(mobileCarouselCss.includes("grid-template-columns: minmax(0, 1fr)"));
  assert.ok(mobileCarouselCss.includes("grid-template-rows: 174px auto"));
  assert.ok(mobileCarouselCss.includes("max-height: 160px"));
  assert.ok(mobileCarouselCss.includes("@media (max-width: 380px)"));
  assert.ok(mobileCarouselCss.includes("grid-template-rows: 158px auto"));
  assert.ok(mobileCarouselCss.includes("prefers-reduced-motion: reduce"));
});

test("occasion carousel uses a minimal image, aromatic profile labels and the fragrance CTA", () => {
  assert.match(html, /maison-jb-copy-advisor-polish\.css\?v=20261216-full-copy-advisor-mobile-v1/u);
  assert.doesNotMatch(store, /maison-occasion-intro|introduction\.textContent|maison-occasion-slide__occasion/u);
  assert.match(store, /maison-occasion-slide__description/u);
  assert.match(cleanCarouselCss, /@media \(min-width: 651px\)[\s\S]*?grid-template-columns: minmax\(0, 44%\) minmax\(0, 1fr\)/u);
  assert.match(store, /maison-occasion-slide__profiles/u);
  assert.match(store, /maison-occasion-slide__profile/u);
  assert.match(store, /action\.textContent = "VER FRAGANCIA"/u);
  assert.match(html, /maison-jb-clean-fragrance-carousel\.css\?v=20261218-carousel-visibility-typography-v2/u);
  assert.doesNotMatch(store, /maison-occasion-intro/u);
  assert.doesNotMatch(html, /maison-occasion-intro/u);
  for (const [name, source] of [["visual density CSS", densityCss], ["catalog experience CSS", catalogExperienceCss], ["advisor final CSS", finalUxCss]]) {
    assert.doesNotMatch(source, /maison-occasion-intro/u, name + " must not retain a selector for the removed intro markup");
  }
});

test("desktop carousel places product storytelling beside the perfume while mobile stays compact", () => {
  assert.match(html, /maison-jb-clean-fragrance-carousel\.css\?v=20261218-carousel-visibility-typography-v2/u);
  assert.match(store, /editorialTitle\.textContent = String\(product\?\.name/u);
  assert.match(store, /description\.textContent = commercialDescription/u);
  assert.match(cleanCarouselCss, /grid-template-columns: minmax\(0, 44%\) minmax\(0, 1fr\)/u);
  assert.match(cleanCarouselCss, /border-left: 1px solid rgba\(212, 175, 55, \.28\)/u);
  assert.ok(cleanCarouselCss.includes("display: none !important;"));
});

test("occasion carousel has no orphaned description-expansion styles or controls", () => {
  const obsoleteDescriptionUi = /description-toggle|is-description-expanded|maison-occasion-slide__description\.is-expanded/u;
  for (const [name, source] of [
    ["store runtime", store],
    ["public shell", html],
    ["advisor polish stylesheet", polishCss],
    ["advisor final stylesheet", finalUxCss],
    ["mobile carousel stylesheet", mobileCarouselCss],
  ]) {
    assert.doesNotMatch(source, obsoleteDescriptionUi, name + " must not reference controls the carousel no longer renders");
  }
  assert.match(finalUxCss, /\.maison-occasion-slide__description\s*\{[\s\S]*?-webkit-line-clamp:\s*3/u);
  assert.match(mobileCarouselCss, /#occasion-discovery-sections \.maison-occasion-slide__description\s*\{[\s\S]*?font-size:\s*15\.5px/u);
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
test("clean fragrance carousel uses a strict vertical media stage with a non-overlapping copy boundary", () => {
  assert.ok(html.includes("maison-jb-clean-fragrance-carousel.css?v=20261218-carousel-visibility-typography-v2"));
  assert.ok(cleanCarouselCss.includes(".maison-occasion-slide[hidden]"));
  assert.ok(cleanCarouselCss.includes("display: none !important;"));
  assert.ok(cleanCarouselCss.includes("display: flex;"));
  assert.ok(cleanCarouselCss.includes("flex-direction: column;"));
  assert.ok(cleanCarouselCss.includes("flex: 0 0 clamp(320px,42vw,460px);"));
  assert.ok(cleanCarouselCss.includes("flex-basis: clamp(245px,64vw,310px);"));
  assert.ok(cleanCarouselCss.includes("position: absolute;"));
  assert.ok(cleanCarouselCss.includes("inset: 0;"));
  assert.ok(cleanCarouselCss.includes("height: 100% !important;"));
  assert.ok(cleanCarouselCss.includes("object-fit: contain;"));
  assert.ok(cleanCarouselCss.includes("filter: none !important;"));
  assert.ok(cleanCarouselCss.includes("border-top: 1px solid rgba(212,175,55,.28);"));
  assert.ok(cleanCarouselCss.includes(".maison-occasion-slide__media::before"));
  assert.ok(cleanCarouselCss.includes("content: none !important;"));
  assert.ok(cleanCarouselCss.includes("font-size: clamp(16px, 1.18vw, 18px);"));
  assert.ok(cleanCarouselCss.includes("font-size: 15px;"));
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
