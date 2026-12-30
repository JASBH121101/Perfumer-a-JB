import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("../public/index.html", import.meta.url), "utf8");
const store = readFileSync(new URL("../public/assets/store.js", import.meta.url), "utf8");
const detail = readFileSync(new URL("../public/assets/product-detail-page.mjs", import.meta.url), "utf8");
const immersiveCarousel = readFileSync(new URL("../public/assets/storefront-immersive-fragrance-explorer.mjs", import.meta.url), "utf8");
const immersiveCarouselCss = readFileSync(new URL("../public/assets/storefront-immersive-fragrance-explorer.css", import.meta.url), "utf8");

test("storefront preconnects to the photo and API origin", () => {
  assert.match(html, /<link rel="preconnect" href="https:\/\//perfumeria-jb-staging\\.jaredblancoh19\\.workers\\.dev/u" crossorigin>/u);
});

test("catalog module URLs are versioned to bypass stale browser-cached image logic", () => {
  assert.match(html, /image-delivery=20261224-v1/u);
  assert.match(store, /responsive-images=20261224-v1/u);
});

test("catalog cards request a compact rendition but preserve the original for zoom", () => {
  assert.match(store, /card: publicImageUrl\(image, "card"\)/u);
  assert.match(store, /imageOpen\.dataset\.imagePreview = originalCover/u);
  assert.match(store, /image\.src = cover/u);
});

test("immersive discovery carousel uses the original product photo and decodes without blocking the page", () => {
  assert.match(immersiveCarousel, /function productImage\(product, getImageUrl\)/u);
  assert.match(immersiveCarousel, /const images = Array\.isArray\(product\?\.images\) \? product\.images : \[\]/u);
  assert.match(immersiveCarousel, /const url = getImageUrl\?\.\(image\)/u);
  assert.match(immersiveCarousel, /image\.src = imageUrl/u);
  assert.match(immersiveCarousel, /image\.loading = index === 0 \? "eager" : "lazy"/u);
  assert.match(immersiveCarousel, /image\.decoding = "async"/u);
  assert.match(immersiveCarouselCss, /object-fit: contain/u);
});

test("product detail keeps its hero at full resolution and uses small gallery thumbnails", () => {
  assert.match(detail, /src:publicImageUrl\(image\),\s*thumbnail:publicImageUrl\(image,"thumb"\)/u);
  assert.match(detail, /imageEntries\[index\]\?\.thumbnail \|\| src/u);
  assert.match(detail, /id="product-main-image"/u);
});
