import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const html = await readFile(new URL("../public/index.html", import.meta.url), "utf8");
const densityCss = await readFile(new URL("../public/assets/catalog-visual-density.css", import.meta.url), "utf8");
const carouselCss = await readFile(new URL("../public/assets/catalog-occasion-carousel.css", import.meta.url), "utf8");
const polishCss = await readFile(new URL("../public/assets/maison-jb-copy-advisor-polish.css", import.meta.url), "utf8");
const finalUxCss = await readFile(new URL("../public/assets/maison-jb-copy-advisor-final.css", import.meta.url), "utf8");
const mobileCarouselCss = await readFile(new URL("../public/assets/catalog-mobile-carousel-readability.css", import.meta.url), "utf8");
const cleanCarouselCss = await readFile(new URL("../public/assets/maison-jb-clean-fragrance-carousel.css", import.meta.url), "utf8");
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
  assert.ok(html.includes("catalog-mobile-carousel-readability.css?v=20261217-mobile-carousel-readability-v1"));
  assert.ok(densityCss.includes("font-size: 10.5px"), "The original compact base remains in place outside the mobile override.");
  assert.ok(mobileCarouselCss.includes("font-size: 13px"), "The occasion label and expand action use readable mobile type.");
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
  assert.doesNotMatch(store, /maison-occasion-intro|introduction\.textContent|maison-occasion-slide__description|maison-occasion-slide__occasion/u);
  assert.match(store, /maison-occasion-slide__profiles/u);
  assert.match(store, /maison-occasion-slide__profile/u);
  assert.match(store, /action\.textContent = "VER FRAGANCIA"/u);
  assert.match(html, /maison-jb-clean-fragrance-carousel\.css\?v=20261217-media-stage-v2/u);
  assert.match(finalUxCss, /\.maison-occasion-intro\s*\{[\s\S]*?display:\s*none !important/u);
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
test("clean fragrance carousel uses a strict vertical media stage with a non-overlapping copy boundary", () => {
  assert.match(html, /maison-jb-clean-fragrance-carousel\\.css\\?v=20261217-media-stage-v3/u);
  assert.match(cleanCarouselCss, /#occasion-discovery-sections \\.maison-occasion-slide\\s*\\{[\\s\\S]*?display:\\s*flex;[\\s\\S]*?flex-direction:\\s*column;[\\s\\S]*?overflow:\\s*hidden;/u);
  assert.match(cleanCarouselCss, /#occasion-discovery-sections \\.maison-occasion-slide__media\\s*\\{[\\s\\S]*?flex:\\s*0 0 clamp\\(320px,42vw,460px\\);[\\s\\S]*?overflow:\\s*hidden;/u);
  assert.match(cleanCarouselCss, /#occasion-discovery-sections \\.maison-occasion-slide__image-open\\s*\\{[\\s\\S]*?display:\\s*grid;[\\s\\S]*?overflow:\\s*hidden;/u);
  assert.match(cleanCarouselCss, /#occasion-discovery-sections \\.maison-occasion-slide__image\\s*\\{[\\s\\S]*?position:\\s*static;[\\s\\S]*?object-fit:\\s*contain;[\\s\\S]*?filter:\\s*none !important;/u);
  assert.match(cleanCarouselCss, /#occasion-discovery-sections \\.maison-occasion-slide__copy\\s*\\{[\\s\\S]*?flex:\\s*0 0 auto;[\\s\\S]*?border-top:/u);
  assert.match(cleanCarouselCss, /@media \\(max-width:650px\\)[\\s\\S]*?flex-basis:\\s*clamp\\(245px,64vw,310px\\);/u);
  assert.match(cleanCarouselCss, /\.maison-occasion-slide__media::before,[\\s\\S]*?content:\\s*none !important;/u);
});
