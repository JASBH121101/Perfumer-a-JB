import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("../public/index.html", import.meta.url), "utf8");
const store = readFileSync(new URL("../public/assets/store.js", import.meta.url), "utf8");
const detail = readFileSync(new URL("../public/assets/product-detail-page.mjs", import.meta.url), "utf8");

test("storefront preconnects to the photo and API origin", () => {
  assert.match(html, /<link rel="preconnect" href="https:\/\/perfumeria-jb-stage\.jaredblancoh19\.workers\.dev" crossorigin>/u);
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

test("occasion carousel uses a compact rendition and opens the original", () => {
  assert.match(store, /const occasionImage = \(Array\.isArray\(product\?\.images\) \? product\.images : \[\]\)/u);
  assert.match(store, /imageOpen\.dataset\.imagePreview = originalCover/u);
});

test("product detail keeps its hero at full resolution and uses small gallery thumbnails", () => {
  assert.match(detail, /src:publicImageUrl\(image\),\s*thumbnail:publicImageUrl\(image,"thumb"\)/u);
  assert.match(detail, /imageEntries\[index\]\?\.thumbnail \|\| src/u);
  assert.match(detail, /id="product-main-image"/u);
});
