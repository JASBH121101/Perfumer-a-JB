import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const admin = readFileSync(new URL("../public/assets/admin-v2.js", import.meta.url), "utf8");
const styles = readFileSync(new URL("../public/assets/admin-mobile-pwa.css", import.meta.url), "utf8");
const worker = readFileSync(new URL("../src/worker/index.mjs", import.meta.url), "utf8");

test("photo editor displays original and transparent candidate together before approval", () => {
  assert.match(admin, /product-image-comparison/u);
  assert.match(admin, /Fotografía original/u);
  assert.match(admin, /Propuesta con fondo transparente/u);
  assert.match(admin, /Aprobar recorte/u);
  assert.match(admin, /Rechazar recorte · usar original/u);
  assert.match(admin, /Pendiente de aprobación\. Se conservará la fotografía original\./u);
});

test("product confirmation previews exactly the selected image variants before saving", () => {
  assert.match(admin, /function productImageReviewMarkup\(items\)/u);
  assert.match(admin, /productImageReviewMarkup\(editingImages\)/u);
  assert.match(admin, /item\.useTransparentBackground===true&&Boolean\(item\.transparentPreviewUrl&&item\.transparentFile\)/u);
  assert.match(admin, /data-product-review-image/u);
  assert.match(admin, /Así se verá el producto/u);
  assert.match(admin, /La primera fotografía será la portada/u);
  assert.match(admin, /\["Descripción",payload\.description\|\|"Sin descripción"\]/u);
});

test("product confirmation includes every configured template attribute before photo upload", () => {
  assert.match(admin, /const templateReviewRows=resolveTemplateFieldTuples\(submittedTemplateId\)/u);
  assert.match(admin, /getProductTypeLabel\(payload\.productType\)/u);
  assert.match(admin, /\.\.\.templateReviewRows/u);
  const confirmation = admin.indexOf("if(!await confirmAdminRecordReview(");
  const upload = admin.indexOf("payload.images=await uploadAllProductImages()");
  assert.ok(confirmation >= 0 && upload > confirmation, "The final confirmation must happen before photo uploads.");
});

test("photo approval and final review remain responsive on the Admin dark surface", () => {
  assert.match(styles, /\.product-image-comparison/u);
  assert.match(styles, /\.admin-product-review-gallery/u);
  assert.match(styles, /@media\(max-width:520px\)/u);
  assert.match(styles, /#111114/u);
});

test("saved photo transparency uses an isolated R2 variant route and never replaces the source", () => {
  assert.match(admin, /async function prepareExistingProductImage/u);
  assert.match(admin, /async function uploadExistingTransparentVariant/u);
  assert.match(admin, /Aprobar recorte/u);
  assert.match(admin, /Rechazar recorte · usar original/u);
  assert.match(worker, /photoTransparentMatch && request\.method === "POST"/u);
  assert.match(worker, /photoTransparentMatch && request\.method === "DELETE"/u);
  assert.match(worker, /transparentKey/u);
  assert.match(worker, /await env\.PHOTOS\.get\(key\)/u);
  assert.match(worker, /await env\.PHOTOS\.put\(transparentKey, photo\.bytes/u);
  assert.match(worker, /await env\.PHOTOS\.delete\(transparentKey\)/u);
  assert.match(worker, /transparent_variant_already_exists/u);
});
