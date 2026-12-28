import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const stylesheet = readFileSync(new URL("../public/assets/catalog-sharing.css", import.meta.url), "utf8");
const storefront = readFileSync(new URL("../public/index.html", import.meta.url), "utf8");

test("mobile storefront fills portrait product photo frames without changing fullscreen fit", () => {
  assert.match(stylesheet, /@media\(max-width:650px\)\s*\{\s*#product-grid>\.product-card \.product-image-frame>img\s*\{\s*object-fit:cover;\s*object-position:center center;/u);
  assert.match(stylesheet, /\.product-image-lightbox__image\s*\{[\s\S]*?object-fit:contain;/u);
  assert.match(stylesheet, /\.product-image-lightbox:not\(\[hidden\]\)\s*\{[\s\S]*?height:100dvh;/u);
});

test("storefront requests the refreshed image-layout stylesheet asset", () => {
  assert.match(storefront, /catalog-sharing\.css\?v=20261228-lightbox-zoom-controls-v2/u);
});
