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


test("existing-photo derivatives are cleaned after a definite product-save rejection", () => {
  assert.match(admin, /async function discardExistingTransparentVariant\(item\)/u);
  assert.match(admin, /await api\("\/api\/admin\/photos\/"\+encodeURIComponent\(item\.image\.key\)\+"\/transparent",\{method:"DELETE"\}\)/u);
  assert.match(admin, /Promise\.allSettled\(editingImages\.map\(discardExistingTransparentVariant\)\)/u);
  assert.match(admin, /Number\.isInteger\(status\)&&status>=400&&status<500/u);
  assert.match(admin, /No se pudieron limpiar .*variante\(s\) transparente\(s\) temporal\(es\)/u);
});

test("ambiguous product-save outcomes preserve uploaded media to avoid breaking a committed product", () => {
  assert.match(admin, /The server may have committed the product even if its response was lost/u);
  assert.match(admin, /item\.transparentUploadedThisSession=false;\s*item\.uploadedThisSession=false/u);
  assert.match(admin, /Se conservaron las fotografías porque no se pudo confirmar si el producto llegó a guardarse/u);
});

test("removing or discarding images awaits cleanup of temporary R2 objects", () => {
  assert.match(admin, /async function deleteNewSessionImage\(item\)/u);
  assert.match(admin, /await discardExistingTransparentVariant\(item\)/u);
  assert.match(admin, /Promise\.allSettled\(items\.map\(deleteNewSessionImage\)\)/u);
  assert.match(admin, /no se pudo limpiar del almacenamiento/u);
});

test("unapplied studio proposals keep the original as the main editor photo", () => {
  const start = admin.indexOf("function generateProductImageStudio(");
  const end = admin.indexOf("function applyProductImageStudio(", start);
  assert.ok(start >= 0 && end > start);
  const generator = admin.slice(start, end);
  assert.match(generator, /item\.previewStudio=false/u);
  assert.doesNotMatch(generator, /item\.previewStudio=true/u);
  assert.match(generator, /La fotografía principal sigue siendo la original/u);
  assert.match(admin, /item\.studioOpen&&item\.studioPreviewUrl[\\s\\S]*?item\.previewStudio\\?item\.studioPreviewUrl/u);
  assert.match(admin, /item\\.studioApplied&&item\\.studioAppliedPreviewUrl/u);
  assert.match(admin, /imageItemSource\\(item\\)/u);
});

test("editor keeps the original as the main image until a studio result is explicitly applied", () => {
  const start = admin.indexOf("function renderImagePreview()");
  const end = admin.indexOf("function updateImageItemProgress()", start);
  assert.ok(start >= 0 && end > start, "the image editor renderer must exist");
  const renderer = admin.slice(start, end);
  assert.ok(renderer.includes("item.studioOpen&&item.studioPreviewUrl"));
  assert.ok(renderer.includes("item.previewStudio?item.studioPreviewUrl:(item.studioSourcePreviewUrl||imageItemSource(item))"));
  assert.ok(renderer.includes(":item.studioApplied&&item.studioAppliedPreviewUrl"));
  assert.ok(renderer.includes("?item.studioAppliedPreviewUrl:imageItemSource(item)"));
});
