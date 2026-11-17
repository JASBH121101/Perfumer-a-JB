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
const storefrontMarkup = readFileSync(new URL("../public/index.html", import.meta.url), "utf8");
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
    new URL("../public/assets/finance-admin.js", import.meta.url),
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
  assert.match(adminMarkup, /admin-v2\.js\?v=20261117-sales-summary-v1/u);
});

test("admin exposes PDF preview and filters for availability, classification, type and category", () => {
  assert.match(adminMarkup, /id="preview-pdf"[^>]*>Vista previa/u);
  assert.match(adminMarkup, /id="export-pdf"[^>]*>Generar PDF/u);
  assert.match(adminMarkup, /id="pdf-availability"/u);
  assert.match(adminMarkup, /id="pdf-classification"/u);
  assert.match(adminMarkup, /id="pdf-product-type"/u);
  assert.match(adminMarkup, /id="pdf-category"/u);
  assert.match(source, /async function generateCatalogPdf/u);
  assert.match(source, /filterCatalogProductsForPdf\(data\.products,\s*data\.categories,\s*filters\)/u);
  assert.match(source, /buildCatalogPdfHtml\(/u);
  assert.match(source, /printWindow\.print\(\)/u);
  assert.match(source, /renderPdfFilters\(\)/u);
  assert.match(adminMarkup, /admin-v2\.js\?v=20261117-sales-summary-v1/u);
});


test("Admin exposes availability editing and JB Advisor fragrance profile fields", () => {
  assert.match(adminMarkup, /name="attribute:availability"/u);
  assert.match(source, /form\.elements\["attribute:availability"\]/u);
  assert.match(source, /Inspiración olfativa/u);
  for (const key of ["characterTraits", "intensityLevel", "projectionLevel", "sillageLevel", "timesOfDay", "climateTags"]) {
    assert.ok(source.includes('["' + key + '",'), "Admin field renderer is missing " + key);
  }
  assert.match(source, /const profileKeys=new Set\(/u);
});


test("Admin cache key points to the unified inspiration-capable PDF module", () => {
  assert.ok(adminMarkup.includes("admin-v2.js?v=20261117-sales-summary-v1"));
  assert.ok(source.includes("catalog-pdf.js?v=20261116-pdf-cover-storefront-hero-v1"));
});

test("PDF type selector is populated only from active template categories", () => {
  const start = adminMarkup.indexOf('<select id="pdf-product-type"');
  const end = adminMarkup.indexOf("</select>", start);
  const selector = adminMarkup.slice(start, end);
  assert.ok(selector.includes("Todos los tipos activos"));
  assert.ok(!selector.includes(">Sets<"));
  assert.ok(!selector.includes(">Decants<"));
  assert.ok(source.includes("getActiveTemplateTypeOptions(data.categories)"));
  assert.ok(source.includes("typeSelect.innerHTML"));
});

test("public advisor dialog floats over the catalogue and Admin dashboard remains compact", () => {
  assert.ok(adminStyles.includes(".advisor-dialog{width:min(590px"));
  assert.ok(adminStyles.includes(".advisor-fab{position:fixed"));
  assert.ok(adminStyles.includes(".catalog-section{padding:30px 18px 42px"));
  assert.ok(adminStyles.includes(".admin-shell{padding:22px 12px 36px"));
  assert.ok(adminStyles.includes(".pdf-export-panel{margin:10px 0 14px;padding:12px"));
});
test("storefront requests the current compact responsive stylesheet", () => {
  assert.ok(storefrontMarkup.includes("styles.css?v=20261116-dynamic-facets-advisor-modal-v1"));
});


const legacyAdminSource = readFileSync(new URL("../public/assets/admin.js", import.meta.url), "utf8");

test("all active storefront and admin text fields start without example placeholders", () => {
  for (const [name, markup] of [
    ["admin", adminMarkup],
    ["storefront", storefrontMarkup],
  ]) {
    assert.equal(markup.includes("placeholder="), false, name + " markup must not contain input examples");
  }
  assert.equal(source.includes(" placeholder="), false, "active admin renderer must not inject examples");
  assert.equal(legacyAdminSource.includes(" placeholder="), false, "legacy admin renderer must not inject examples");
  assert.doesNotMatch(adminMarkup, /name="username"[^>]*value=/u, "owner username must start empty");
});


test("admin includes a simple per-currency sales summary and temporary sales register", () => {
  for (const id of ["finance-section", "finance-summary", "finance-period", "finance-month", "sale-form", "sale-product", "sale-quantity", "sale-currency", "sale-price", "sale-cost", "sale-expense", "sales-table"]) {
    assert.ok(adminMarkup.includes('id="' + id + '"'), "Missing finance UI element: " + id);
  }
  assert.match(source, /setupFinanceAdminPanel/u);
  const financeUi = readFileSync(new URL("../public/assets/finance-admin.js", import.meta.url), "utf8");
  assert.match(financeUi, /Ganancia neta/u);
  assert.match(financeUi, /\/api\/admin\/finance\/sales/u);
  assert.match(financeUi, /Todavía no hay ventas/u);
});

test("sales register migration is kept separate and is not executed by CI", () => {
  const migration = readFileSync(new URL("../migrations/0002_sales_records.sql", import.meta.url), "utf8");
  assert.match(migration, /CREATE TABLE IF NOT EXISTS sales_records/u);
  assert.match(migration, /unit_sale_minor/u);
  assert.match(migration, /unit_cost_minor/u);
  assert.match(migration, /extra_expense_minor/u);
  assert.match(migration, /ON DELETE SET NULL/u);
  assert.match(migration, /sold_on TEXT NOT NULL CHECK \\(sold_on ~ '\^\[0-9\]\{4\}-\[0-9\]\{2\}-\[0-9\]\{2\}\
\\)/u);
  assert.equal(migration.split("CREATE TABLE IF NOT EXISTS sales_records").length - 1, 1);
  assert.equal(migration.split("product_id TEXT REFERENCES products(id)").length - 1, 1);
  assert.equal(migration.split("CREATE INDEX IF NOT EXISTS").length - 1, 3);
});
