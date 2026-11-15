import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const source = readFileSync(new URL("../public/assets/admin-v2.js", import.meta.url), "utf8");

test("async owner setup and login never call form.reset after awaiting the API", () => {
  const setupStart = source.indexOf('$("#setup-form").addEventListener("submit"');
  const loginStart = source.indexOf('$("#login-form").addEventListener("submit"');
  const logoutStart = source.indexOf('$("#logout-button").addEventListener("click"');

  assert.ok(setupStart >= 0 && loginStart > setupStart && logoutStart > loginStart);
  const setupHandler = source.slice(setupStart, loginStart);
  const loginHandler = source.slice(loginStart, logoutStart);

  for (const handler of [setupHandler, loginHandler]) {
    assert.match(handler, /const formElement\s*=\s*event\.currentTarget;/u);
    assert.match(handler, /new FormData\(formElement\)/u);
    assert.doesNotMatch(handler, /\.reset\s*\(/u);
    assert.match(handler, /querySelector(All)?\(/u);
  }
  assert.match(source, /formElement\.querySelectorAll\('input\[type="password"\]'\)/u);
  assert.match(source, /if\(passwordInput\) passwordInput\.value=""/u);
});

const adminMarkup = readFileSync(new URL("../public/admin/index.html", import.meta.url), "utf8");
const adminStyles = readFileSync(new URL("../public/assets/styles.css", import.meta.url), "utf8");

test("product form includes an accessible multi-image gallery and individual retry controls", () => {
  assert.match(adminMarkup, /id="product-images"[^>]*multiple/u);
  assert.match(adminMarkup, /id="product-image-gallery"/u);
  assert.match(adminMarkup, /id="image-upload-status"/u);
  assert.match(adminMarkup, /id="retry-photo-uploads"/u);
  assert.match(adminMarkup, /id="attribute-fields"/u);
  assert.doesNotMatch(adminMarkup, /<label>Tipo de producto<select name="productType"/u);
  assert.match(source, /Keep the product subtype in the payload without showing a duplicate selector/u);
  assert.match(source, /<input type="hidden" name="productType" id="product-type"/u);
  assert.doesNotMatch(source, /<select name="productType" id="product-type"/u);
  assert.match(source, /const IMAGE_UPLOAD_CONCURRENCY = 3/u);
  assert.match(source, /xhr\.upload\.addEventListener\("progress"/u);
  assert.match(source, /URL\.createObjectURL\(file\)/u);
  assert.ok(source.includes("dataset.moveImage"));
  assert.match(source, /Reintentar subidas/u);
});

test("multiple photo uploads use the Worker R2 endpoint and preserve progress", () => {
  assert.match(source, /new URL\("admin\/photos", API_ROOT\)/u);
  assert.match(source, /form\.append\("file", optimized\.file, optimized\.file\.name\)/u);
  assert.match(source, /uploadAllProductImages\(\)/u);
  assert.match(source, /item\.uploadProgress=percent/u);
  assert.match(source, /getProductTypeLabel\(product\.productType\)/u);
});

test("admin browser modules pass Node syntax validation", () => {
  const browserModules = [
    new URL("../public/assets/admin-v2.js", import.meta.url),
    new URL("../public/assets/catalog-options.js", import.meta.url),
    new URL("../public/assets/product-image-optimizer.js", import.meta.url),
  ];
  for (const url of browserModules) {
    execFileSync(process.execPath, ["--check", fileURLToPath(url)], { stdio: "pipe" });
  }
});

const storefrontSource = readFileSync(new URL("../public/assets/store.js", import.meta.url), "utf8");

test("inspiration reference fields appear conditionally and are required in the admin form", () => {
  assert.match(source, /\["inspiredBy","Perfume de referencia","text"\]/u);
  assert.match(source, /\["inspiredBrand","Marca original","text"\]/u);
  assert.match(source, /isInspirationClassification\(values\.classification\)/u);
  assert.match(source, /event\.target\.name==="attribute:classification"/u);
  assert.match(source, /aria-required="true"/u);
  assert.match(source, /inspiredBrand/u);
});

test("storefront renders the inspiration label in product cards and product detail", () => {
  assert.match(storefrontSource, /getInspirationLabel\(product\.attributes\s*\|\|\s*\{\}\)/u);
  assert.match(storefrontSource, /product-inspiration/u);
  assert.match(storefrontSource, /detail-product-inspiration/u);
  assert.match(storefrontSource, /"classification","commercialFamily","inspiredBy","inspiredBrand"/u);
});

test("admin form separates tags with Enter and explains catalogue sort order", () => {
  assert.match(adminMarkup, /<textarea name="tags" rows="3"/u);
  assert.match(adminMarkup, /Presioná Enter para agregar la siguiente/u);
  assert.match(adminMarkup, /Los destacados aparecen primero/u);
  assert.match(adminMarkup, /el número menor va antes/u);
});

test("admin form renders the requested olfactory profile as a separate section", () => {
  assert.match(source, /Perfil y notas olfativas/u);
  assert.match(source, /Familia olfativa específica/u);
  assert.match(source, /Notas de salida/u);
  assert.match(source, /Notas de corazón/u);
  assert.match(source, /Notas de fondo/u);
  assert.match(adminStyles, /grid-template-columns:minmax\(0,1fr\)/u);
});

test("admin displays commercial family only for Original classification", () => {
  assert.match(source, /\["commercialFamily","Familia comercial","select",\["Árabe","Diseñador","Nicho"\]\]/u);
  assert.match(source, /key==="commercialFamily"&&values\.classification!=="Original"/u);
  assert.match(source, /const isCommercialFamily=key==="commercialFamily"/u);
  assert.match(source, /event\.target\.name==="attribute:classification"/u);
  assert.match(source, /commercialFamilyDraftValue/u);
  assert.match(storefrontSource, /async function showDetail\(slug\)/u);
  assert.match(storefrontSource, /product\.attributes\?\.commercialFamily/u);
  assert.doesNotMatch(storefrontSource, /async const PRODUCT_ATTRIBUTE_LABELS/u);
});

test("product editor exposes one Tipo selector and keeps catalog category as a hidden mapped value", () => {
  assert.match(adminMarkup, /<label>Tipo<select id="template-category"/u);
  assert.doesNotMatch(adminMarkup, /Categoría de plantilla/u);
  assert.doesNotMatch(adminMarkup, /Categoría comercial/u);
  assert.match(adminMarkup, /<input type="hidden" name="catalogCategoryId" id="catalog-category"/u);
  assert.match(source, /function syncTemplateCategoryFields\(\)/u);
  assert.match(source, /selectedOption\?\.dataset\.templateId/u);
  assert.ok(source.includes('$("#catalog-category").value=selectedCatalogCategoryId;'));
  assert.equal(source.includes('$("#catalog-category").innerHTML'), false);
});

test("Tipo is populated from every active catalog category and keeps the template mapping hidden", () => {
  assert.match(source, /getTemplateCategories\(data\.categories,selectedCatalogCategoryId\)/u);
  assert.match(source, /data-template-id=/u);
  assert.match(source, /category\.catalogCategoryId/u);
  assert.match(source, /category\.templateId/u);
  assert.match(source, /options\.find\(item=>item\.active&&item\.templateId===preferredTemplateId\)/u);
  assert.ok(source.includes('$("#template-category-id").value=categoryId;'));
  assert.ok(source.includes('$("#catalog-category").value=selectedCatalogCategoryId;'));
});

test("changing perfume classification keeps the selected template ID when rerendering inspiration fields", () => {
  assert.ok(source.includes('const categoryId=$("#template-category-id").value||$("#template-category").selectedOptions[0]?.dataset.templateId||"perfumes";'));
  assert.ok(source.includes('renderTemplateFields(categoryId,values);'));
  assert.ok(source.includes('renderProductTypes(categoryId,selectedProductType);'));
});

test("admin loads a fresh module URL for the inspiration field rerender fix", () => {
  assert.match(adminMarkup, /admin-v2\.js\?v=20261115-jbae-fragrance-v1/u);
});

test("admin exposes a PDF export for published products only", () => {
  assert.match(adminMarkup, /id="export-pdf"[^>]*>Catálogo PDF/u);
  assert.match(source, /function exportAvailableProductsPDF\(\)/u);
  assert.match(source, /\.filter\(product=>product\.status==="published"\)/u);
  assert.match(source, /printWindow\.print\(\)/u);
  assert.match(source, /Productos publicados y disponibles en el catálogo de Perfumería JB/u);
  assert.match(adminMarkup, /admin-v2\.js\?v=20261115-jbae-fragrance-v1/u);
});


test("Admin renders the optional fragrance profile fields needed by JB Advisor", () => {
  for (const key of ["characterTraits", "intensityLevel", "projectionLevel", "sillageLevel", "timesOfDay", "climateTags"]) {
    assert.ok(source.includes('["' + key + '",'), "Admin field renderer is missing " + key);
  }
  assert.ok(source.includes('const profileKeys=new Set(["olfactoryFamily","topNotes","heartNotes","baseNotes","characterTraits","intensityLevel","projectionLevel","sillageLevel","timesOfDay","climateTags"])'));
  assert.ok(adminMarkup.includes("admin-v2.js?v=20261115-jbae-fragrance-v1&availability=3"));
});
