import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const admin = readFileSync(new URL("../public/assets/admin-v2.js", import.meta.url), "utf8");
const styles = readFileSync(new URL("../public/assets/admin-mobile-pwa.css", import.meta.url), "utf8");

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


test("existing stored product photos can be processed, reviewed and approved without re-uploading the original", () => {
  assert.match(admin, /async function prepareExistingProductImage\(item\)/u);
  assert.match(admin, /existingPhotoOriginalSource\(item\)/u);
  assert.match(admin, /data-prepare-transparent/u);
  assert.ok(admin.includes('item.kind==="existing"&&!item.image?.transparentPath'));
  assert.ok(admin.includes('const approvedExisting=editingImages.filter(item=>item.kind==="existing"&&item.useTransparentBackground&&item.transparentFile&&!item.image?.transparentPath)'));
  assert.ok(admin.includes('new URL("admin/photos/"+encodeURIComponent(item.image.key)+"/transparent",API_ROOT)'));
  assert.match(admin, /discardExistingTransparentVariant/u);
});

test("the Admin uploads an existing-photo derivative only after explicit approval", () => {
  const upload = admin.indexOf("async function uploadExistingTransparentVariant(item)");
  const review = admin.indexOf("if(!await confirmAdminRecordReview(", admin.indexOf('$("#product-form").addEventListener("submit"'));
  const confirmedSave = admin.indexOf("payload.images=await uploadAllProductImages()");
  const batchUpload = admin.indexOf("async function uploadAllProductImages()");
  const derivativeUpload = admin.indexOf("await uploadExistingTransparentVariant(item)", batchUpload);
  assert.ok(upload >= 0 && review >= 0 && confirmedSave > review);
  assert.ok(batchUpload >= 0 && derivativeUpload > batchUpload);
  assert.match(admin, /item\.useTransparentBackground=!item\.useTransparentBackground/u);
  assert.match(admin, /item\.transparentUploadedThisSession=true/u);
});
