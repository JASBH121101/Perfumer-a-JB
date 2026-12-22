import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const admin = await readFile(new URL("../public/assets/admin-v2.js", import.meta.url), "utf8");
const styles = await readFile(new URL("../public/assets/admin-mobile-pwa.css", import.meta.url), "utf8");

test("saved product photos can be reviewed in-place without replacing their source", () => {
  assert.ok(admin.includes("async function prepareExistingProductImage(item)"));
  assert.ok(admin.includes("imageItemOriginalSource(item)"));
  assert.ok(admin.includes("await removeProductBackground(file)"));
  assert.ok(admin.includes('generate.dataset.generateTransparent="true"'));
  assert.ok(admin.includes('label:"ORIGINAL"'));
  assert.ok(admin.includes('label:"RECORTE PROPUESTO"'));
});

test("a saved transparent derivative is uploaded only after final product confirmation", () => {
  const confirmIndex = admin.indexOf("if(!await confirmAdminRecordReview(");
  const uploadIndex = admin.indexOf("payload.images=await uploadAllProductImages()", confirmIndex);
  const derivativeUploadIndex = admin.indexOf("async function uploadExistingTransparentVariant(item)");
  const uploadInvocationIndex = admin.indexOf("await uploadExistingTransparentVariant(item)");
  assert.ok(confirmIndex >= 0 && uploadIndex > confirmIndex, "product confirmation must precede photo uploads");
  assert.ok(derivativeUploadIndex >= 0 && uploadInvocationIndex > derivativeUploadIndex);
  assert.ok(admin.includes('method:"POST",body:form'));
  assert.ok(admin.includes('"/transparent"'));
});

test("the local preview never calls a storage endpoint or mutates product data", () => {
  const start = admin.indexOf("async function prepareExistingProductImage(item){");
  const end = admin.indexOf("async function uploadExistingTransparentVariant(item){", start);
  assert.ok(start >= 0 && end > start);
  const preview = admin.slice(start, end);
  assert.ok(preview.includes("fetch(source"));
  assert.ok(preview.includes("removeProductBackground(file)"));
  assert.ok(!preview.includes("uploadExistingTransparentVariant"));
  assert.ok(!preview.includes('api("/api/admin/photos'));
  assert.ok(!preview.includes('method:"POST"'));
  assert.ok(!preview.includes('method:"PUT"'));
});

test("canceling an unsaved saved-photo derivative removes only that derivative", () => {
  assert.ok(admin.includes("transparentUploadedThisSession&&item.image?.key"));
  assert.ok(admin.includes('"/transparent",{method:"DELETE"}'));
  assert.ok(admin.includes("item.transparentUploadedThisSession=false"));
});


test("transparent photo comparison previews keep the whole bottle visible on mobile", () => {
  const start = styles.indexOf(".admin-body .product-image-comparison__stage{");
  const end = styles.indexOf(".admin-body .product-image-comparison__item figcaption", start);
  assert.ok(start >= 0 && end > start);
  const comparisonStyles = styles.slice(start, end);
  assert.ok(comparisonStyles.includes("aspect-ratio:3/4"));
  assert.ok(comparisonStyles.includes("object-fit:contain"));
  assert.ok(comparisonStyles.includes("object-position:center center"));
  assert.ok(comparisonStyles.includes("max-height:100%"));
});

test("background-removal processing reports output quality and is cache-busted independently from the saved original photo", () => {
  assert.ok(admin.includes('import("./product-image-background-removal.js?v=20261222-white-cream-edge-v7")'));
  assert.ok(admin.includes('"WebP calidad "+Math.round((candidate.outputQuality??1)*100)+" %"'));
  assert.ok(admin.includes("reducida desde"));
});

test("unsafe or fragmented cutouts are rejected without replacing the saved original", () => {
  assert.match(admin, /["']foreground-fragmented["'][\s\S]*?candidate\?\.reason/u);
  assert.match(admin, /no pudo conservar una silueta continua del frasco/u);
  assert.match(admin, /item\.useTransparentBackground=false/u);
});

test("new product photo upload explains the actual cutout failure instead of calling every background unsuitable", () => {
  assert.match(admin, /function describeProductBackgroundRemovalFailure\(candidate\)/u);
  assert.match(admin, /Algunas zonas claras del frasco se confunden con el fondo/u);
  assert.match(admin, /candidate\.coverage\)>0\.92/u);
  assert.doesNotMatch(admin, /Fondo no apto para recorte automático · se conserva la imagen/u);
  assert.match(admin, /item\.uploadState = "ready"/u);
});
