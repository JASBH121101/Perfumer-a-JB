import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const html = await readFile(new URL("../public/index.html", import.meta.url), "utf8");
const densityCss = await readFile(new URL("../public/assets/catalog-visual-density.css", import.meta.url), "utf8");
const carouselCss = await readFile(new URL("../public/assets/catalog-occasion-carousel.css", import.meta.url), "utf8");
const polishCss = await readFile(new URL("../public/assets/maison-jb-copy-advisor-polish.css", import.meta.url), "utf8");
const finalUxCss = await readFile(new URL("../public/assets/maison-jb-copy-advisor-final.css", import.meta.url), "utf8");
const mobileCarouselCss = await readFile(new URL("../public/assets/catalog-mobile-carousel-readability.css", import.meta.url), "utf8");
const store = await readFile(new URL("../public/assets/store.js", import.meta.url), "utf8");

test("availability filter visibly defaults to Todas and preserves every stock state", () => {
  const selector = html.match(/<select id="availability-filter"[\s\S]*?<\/select>/u)?.[0] || "";
  assert.match(selector, /<option value="" selected>Todas<\/option>/u);
  for (const option of [
    '<option value="available">Disponible</option>',
    '<option value="on_order">Bajo pedido</option>',
    '<option value="out_of_stock">Agotado</option>',
  ]) assert.ok(selector.includes(option), "Missing availability option: " + option);
  assert.match(densityCss, /#availability-filter\s*\{[\s\S]*?-webkit-text-fill-color:\s*#F3EEE9/u);
  assert.match(densityCss, /min-width:\s*72px/u);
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

test("mobile occasion carousel restores readable label and description sizes over compact base styles", () => {
  assert.match(html, /catalog-mobile-carousel-readability\\.css\\?v=20261217-mobile-carousel-readability-v1/u);
  assert.match(densityCss, /\\.maison-occasion-slide__description\\s*\\{[\\s\\S]*?font-size:\\s*10\\.5px/u);
  assert.match(mobileCarouselCss, /\\.maison-occasion-slide__occasion\\s*\\{[\\s\\S]*?font-size:\\s*13px/u);
  assert.match(mobileCarouselCss, /\\.maison-occasion-slide__description\\s*\\{[\\s\\S]*?font-size:\\s*15\\.5px/u);
  assert.match(mobileCarouselCss, /\\.maison-occasion-slide__description-toggle\\s*\\{[\\s\\S]*?font-size:\\s*13px/u);
  assert.match(mobileCarouselCss, /\\.maison-occasion-slide__price\\s*\\{[\\s\\S]*?font-size:\\s*16px/u);
});

test("mobile occasion carousel stacks the image above full-width copy without changing desktop layout", () => {
  assert.match(mobileCarouselCss, /@media \\(max-width: 650px\\)[\\s\\S]*?grid-template-columns:\\s*minmax\\(0, 1fr\\)/u);
  assert.match(mobileCarouselCss, /grid-template-rows:\\s*174px auto/u);
  assert.match(mobileCarouselCss, /max-height:\\s*160px/u);
  assert.match(mobileCarouselCss, /@media \\(max-width: 380px\\)[\\s\\S]*?grid-template-rows:\\s*158px auto/u);
  assert.match(mobileCarouselCss, /prefers-reduced-motion:\\s*reduce/u);
});

test("occasion copy appears only once and expands fully on demand", () => {
  assert.match(html, /maison-jb-copy-advisor-polish\.css\?v=20261216-full-copy-advisor-mobile-v1/u);
  assert.doesNotMatch(store, /maison-occasion-intro|introduction\.textContent/u);
  assert.match(store, /maison-occasion-slide__description-toggle/u);
  assert.match(store, /descriptionToggle\.textContent = "Ver más"/u);
  assert.match(store, /descriptionToggle\.textContent = willExpand \? "Ver menos" : "Ver más"/u);
  assert.match(store, /expandedDescriptionIndex !== null/u);
  assert.match(polishCss, /\.maison-occasion-slide__description\.is-expanded\s*\{[\s\S]*?display:\s*block/u);
  assert.match(polishCss, /\.maison-occasion-slide\.is-description-expanded/u);
  assert.match(html, /maison-jb-copy-advisor-final\.css\?v=20261216-copy-advisor-ux-v2/u);
  assert.match(finalUxCss, /\.maison-occasion-intro\s*\{[\s\S]*?display:\s*none !important/u);
  assert.match(store, /descriptionToggle\.hidden = description\.textContent\.length < 85/u);
});

test("mobile advisor textarea uses readable dark-mode contrast and compact floating action", () => {
  assert.match(html, /class="advisor-fab-label"/u);
  assert.match(html, /aria-label="Abrir asesor MAISON JB"/u);
  assert.match(polishCss, /#advisor-dialog \.advisor-form textarea\s*\{[\s\S]*?background:\s*#171417 !important/u);
  assert.match(polishCss, /-webkit-text-fill-color:\s*#F3EEE9 !important/u);
  assert.match(polishCss, /textarea::placeholder\s*\{[\s\S]*?color:\s*#AFA3A8/u);
  assert.match(polishCss, /#advisor-fab \{[\s\S]*?min-height:\s*40px/u);
  assert.match(polishCss, /content:\s*"Asesor"/u);
  assert.match(finalUxCss, /#advisor-dialog #advisor-message[\s\S]*?background-color:\s*#171417 !important/u);
  assert.match(finalUxCss, /-webkit-text-fill-color:\s*#F3EEE9 !important/u);
  assert.match(finalUxCss, /#advisor-fab[\s\S]*?max-width:\s*124px !important/u);
  assert.match(finalUxCss, /content:\s*"Asesor"/u);
});
