import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const source = readFileSync(new URL("../public/assets/admin-v2.js", import.meta.url), "utf8");

test("async owner setup and independent login never call form.reset after awaiting the API", async () => {
  const setupStart = source.indexOf('$("#setup-form").addEventListener("submit"');
  const logoutStart = source.indexOf('$("#logout-button").addEventListener("click"');
  const authSource = readFileSync(new URL("../public/assets/admin-auth-ui.js", import.meta.url), "utf8");

  assert.ok(setupStart >= 0 && logoutStart > setupStart);
  const setupHandler = source.slice(setupStart, logoutStart);
  const loginStart = authSource.indexOf('form.addEventListener("submit"');
  assert.ok(loginStart >= 0);
  const loginHandler = authSource.slice(loginStart);

  assert.ok(setupHandler.includes("const formElement=event.currentTarget"));
  assert.ok(setupHandler.includes("new FormData(formElement)"));
  assert.ok(!setupHandler.includes(".reset("));
  assert.ok(setupHandler.includes("querySelectorAll('input[type=\"password\"]')"));

  assert.ok(loginHandler.includes("new FormData(form)"));
  assert.ok(!loginHandler.includes(".reset("));
  assert.ok(loginHandler.includes("readAdminSessionToken() !== login.sessionToken"));
  assert.ok(loginHandler.includes('new URL("auth/me", apiRoot)'));
  assert.ok(loginHandler.includes('passwordInput.value = ""'));
  assert.ok(loginHandler.includes("window.location.reload()"));
  assert.ok(!source.includes('$("#login-form").addEventListener("submit"'));
});

const adminMarkup = readFileSync(new URL("../public/admin/index.html", import.meta.url), "utf8");
const storefrontMarkup = readFileSync(new URL("../public/index.html", import.meta.url), "utf8");
const adminStyles = readFileSync(new URL("../public/assets/styles.css", import.meta.url), "utf8");
const adminMobileStyles = readFileSync(new URL("../public/assets/admin-mobile-pwa.css", import.meta.url), "utf8");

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
const productDetailSource = readFileSync(new URL("../public/assets/product-detail-page.mjs", import.meta.url), "utf8");

test("inspiration reference fields appear conditionally and are required in the admin form", () => {
  assert.match(source, /\["inspiredBy","Perfume de referencia","text"\]/u);
  assert.match(source, /\["inspiredBrand","Marca original","text"\]/u);
  assert.match(source, /isInspirationClassification\(values\.classification\)/u);
  assert.match(source, /event\.target\.name==="attribute:classification"/u);
  assert.match(source, /aria-required="true"/u);
  assert.match(source, /inspiredBrand/u);
});

test("storefront keeps short product cards sensory and the full inspiration reference in product detail", () => {
  const cardStart = storefrontSource.indexOf('function renderProducts(products, targetGrid = $("#product-grid"))');
  const cardEnd = storefrontSource.indexOf("\nfunction renderOccasionDiscoverySections", cardStart);
  const cardRenderer = storefrontSource.slice(cardStart, cardEnd);
  assert.ok(cardStart >= 0 && cardEnd > cardStart);
  assert.doesNotMatch(cardRenderer, /getInspirationLabel|product-inspiration/u);
  assert.match(cardRenderer, /product-sensory-family/u);
  assert.match(cardRenderer, /product-key-notes/u);
  assert.match(productDetailSource, /getInspirationLabel\(productAttributes\)/u);
  assert.match(productDetailSource, /detail-product-inspiration/u);
  assert.match(productDetailSource, /"classification","commercialFamily","inspiredBy","inspiredBrand"/u);
});

test("admin form separates tags with Enter and explains catalogue sort order", () => {
  assert.match(adminMarkup, /<textarea name="tags" rows="3"/u);
  assert.match(adminMarkup, /Una etiqueta por línea\. Usá «Edición Limitada» para incluir el producto en ese filtro público/u);
  assert.match(adminMarkup, /Los destacados aparecen primero/u);
  assert.match(adminMarkup, /el número menor va antes/u);
});

test("admin form renders the requested olfactory profile as a separate section", () => {
  assert.match(source, /Perfil y notas olfativas/u);
  assert.match(source, /Familia olfativa específica/u);
  assert.match(source, /Notas de salida/u);
  assert.match(source, /Notas de corazón/u);
  assert.match(source, /Notas de fondo/u);
  assert.match(source, /Escribí una nota y presioná Enter para agregar la siguiente/u);
  assert.match(source, /serializeOlfactoryNotes/u);
  assert.match(adminStyles, /grid-template-columns:minmax\(0,1fr\)/u);
});

test("admin exposes commercial perfume style independently from Original, Inspiración or Genérico classification", () => {
  assert.match(source, /\["commercialFamily","Familia comercial","select",\["Árabe","Diseñador","Nicho"\]\]/u);
  assert.match(source, /commercialFamilyField\[1\]="Categoría \/ estilo"/u);
  assert.doesNotMatch(source, /key==="commercialFamily"&&!\["Original","Inspiración"\]\.includes\(values\.classification\)/u);
  assert.match(source, /\["longevity","Duración estimada","select",\["4–6 horas","6–8 horas","8–10 horas","10\+ horas","Por confirmar"\]/u);
  assert.match(source, /const isCommercialFamily=key==="commercialFamily"/u);
  assert.match(source, /commercialFamilyField\[1\]="Categoría \/ estilo"/u);
  assert.doesNotMatch(source, /key==="commercialFamily"&&!\["Original","Inspiración"\]\.includes\(values\.classification\)/u);
  assert.match(source, /if\(commercialFamilyField\)commercialFamilyField\[1\]="Categoría \/ estilo"/u);
  assert.match(source, /event\.target\.name==="attribute:classification"/u);
  assert.match(source, /commercialFamilyDraftValue/u);
  assert.match(storefrontSource, /async function showDetail\(slug,\s*\{/u);
  assert.match(storefrontSource, /await productDetailPage\.render\(productSlug,\s*\{\s*signal:\s*controller\.signal\s*\}\)/u);
  assert.match(productDetailSource, /product\.attributes\?\.commercialFamily/u);
  assert.doesNotMatch(storefrontSource, /async const PRODUCT_ATTRIBUTE_LABELS/u);
});

test("product editor exposes one Tipo selector and keeps catalog category as a hidden mapped value", () => {
  assert.match(adminMarkup, /<label>Tipo <span class="required-mark" aria-hidden="true">\*<\/span><select id="template-category"/u);
  assert.doesNotMatch(adminMarkup, /Categoría de plantilla/u);
  assert.doesNotMatch(adminMarkup, /Categoría comercial/u);
  assert.match(adminMarkup, /<input type="hidden" name="catalogCategoryId" id="catalog-category"/u);
  assert.match(source, /function syncTemplateCategoryFields\(\)/u);
  assert.match(source, /selectedOption\?\.dataset\.templateId/u);
  assert.ok(source.includes('$("#catalog-category").value=selectedCatalogCategoryId;'));
  assert.equal(source.includes('$("#catalog-category").innerHTML'), false);
});

test("Tipo is populated from every active catalog category and keeps the template mapping hidden", () => {
  assert.match(source, /getTemplateCategories\(data\.categories,selectedCatalogCategoryId,data\.productTemplates\)/u);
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


test("inventory shows gross profit and per-unit gross margin in the Admin UI", () => {
  assert.match(adminMarkup, /<th>Margen bruto<\/th>/u);
  assert.match(adminMarkup, /admin-v2\.js\?v=\d{8}-[a-z0-9-]+/u);
  assert.match(source, /from "\.\/inventory-metrics\.js\?v=\d{8}-[a-z0-9-]+"/u);
  assert.match(source, /buildInventoryKpiGroups\(data\.products\)/u);
  assert.match(source, /getProductUnitEconomics\(product\)/u);
  assert.match(source, /economics\.grossMargin===null\?"—"/u);
});

test("admin loads a fresh module URL for the inspiration field rerender fix", () => {
  assert.match(adminMarkup, /admin-v2\.js\?v=\d{8}-[a-z0-9-]+/u);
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
  assert.ok(source.includes("const showPreviewError = error =>"), "Admin must show a visible diagnostic instead of leaving a blank PDF popup");
  assert.ok(source.includes("catalogPdfModulePromise = null;"), "Admin must allow retry after the PDF module import fails");
  assert.ok(source.includes("printWindow.document.write('<!doctype html><html lang=\"es\"><meta charset=\"utf-8\"><title>Preparando catálogo</title>"), "Admin opens a preparation page synchronously before awaiting module imports");
  assert.match(source, /void waitForAssets\(\)\.catch\(error =>/u, "PDF asset preparation failures must be visible");
  assert.match(source, /renderPdfFilters\(\)/u);
  assert.match(adminMarkup, /admin-v2\.js\?v=\d{8}-[a-z0-9-]+/u);
});


test("product editor supports publish, draft and non-public states with contextual unpublish wording", () => {
  assert.match(adminMarkup, /name="status"><option value="inactive">No publicar<\/option><option value="published">Publicar<\/option><option value="draft">Borrador<\/option>/u);
  assert.match(adminMarkup, /id="product-status-filter"[^]*?<option value="inactive">No publicados<\/option>/u);
  assert.match(source, /statusField\.value=product\?\.status\|\|"draft"/u);
  assert.match(source, /inactiveStatusOption\.textContent=product\?\.status==="published"\?"Despublicar":"No publicar"/u);
  assert.match(source, /product\.status==="inactive"\?"No publicado"/u);
});

test("Admin labels the existing controlled audience selector as target audience", () => {
  assert.match(source, /\["audience","Público objetivo","select",\["Dama","Caballero","Unisex"\]\]/u);
  assert.match(source, /normalizeAdminAudienceOptionValue/u);
  assert.match(legacyAdminSource, /normalizeLegacyAdminAudience/u);
  assert.match(legacyAdminSource, /normalizeLegacyAdminAudience\(value\)===normalizeLegacyAdminAudience\(option\)/u);
});

test("Admin exposes availability editing and JB Advisor fragrance profile fields", () => {
  assert.match(adminMarkup, /name="attribute:availability"/u);
  assert.match(source, /form\.elements\["attribute:availability"\]/u);
  assert.ok(source.includes('.replace(/[\\s-]+/gu,"_")'), "Admin recognizes legacy availability separators");
  assert.ok(source.includes('["on_order","bajo_pedido","por_encargo","pedido"].includes(availability)'), "Admin preserves under-order values when editing");
  assert.match(source, /key==="classification"&&option==="Inspiración"\?"Inspiración"/u);
  assert.doesNotMatch(source, /Inspiración olfativa/u);
  for (const key of ["characterTraits", "intensityLevel", "projectionLevel", "sillageLevel", "timesOfDay", "climateTags"]) {
    assert.ok(source.includes('["' + key + '",'), "Admin field renderer is missing " + key);
  }
  assert.match(source, /const profileKeys=new Set\(/u);
});


test("Admin cache key points to the unified inspiration-capable PDF module", () => {
  assert.match(adminMarkup, /admin-v2\.js\?v=\d{8}-[a-z0-9-]+/u);
  assert.ok(source.includes("catalog-pdf.js?v=20261222-audience-terminology-v1"));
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
  assert.ok(storefrontMarkup.includes("styles.css?v=20261210-maison-jb-cache-fix-v3"));
});


const legacyAdminSource = readFileSync(new URL("../public/assets/admin.js", import.meta.url), "utf8");

test("All static and dynamic Admin registration text fields start empty", () => {
  assert.ok(!adminMarkup.includes("placeholder="));
  assert.doesNotMatch(adminMarkup,/type="(?:text|search|email|tel)"[^>]*value="/u,"Admin text inputs must start empty");
  assert.doesNotMatch(adminMarkup,/id="supplier-country"[^>]*value=/u);
  assert.doesNotMatch(adminMarkup,/id="admin-passkey-name"[^>]*value=/u);
  assert.ok(!source.includes('placeholder="'));
  assert.ok(!source.includes(".placeholder ="));
  assert.ok(!legacyAdminSource.includes("placeholder="));
  for (const modulePath of ["admin-commerce-operations.js","admin-public-orders.js","admin-security-management.js"]) {
    const moduleSource=readFileSync(new URL("../public/assets/"+modulePath,import.meta.url),"utf8");
    assert.ok(!moduleSource.includes(".placeholder ="),modulePath+" must not inject example text");
    if(modulePath==="admin-locations.js")assert.ok(!moduleSource.includes("input.placeholder"),"location text inputs must not contain examples");
  }
});


test("image optimizer is loaded only when the owner uploads a product photo", () => {
  assert.doesNotMatch(source, /^import\s+\{\s*optimizeProductImage\s*\}\s+from\s+["']\.\/product-image-optimizer\.js["'];/mu);
  assert.match(source, /async function optimizeProductImageFile\(file\)/u);
  assert.match(source, /import\(["']\.\/product-image-optimizer\.js["']\)/u);
  assert.match(source, /optimizeProductImageFile\(file\)/u);
});


test("PDF prepares and frames loaded product photos before enabling print", () => {
  assert.ok(source.includes('catalog-pdf.js?v=20261222-audience-terminology-v1'));
  assert.ok(source.includes("printButton.disabled = true"));
  assert.ok(source.includes('frameAdminProductImage(image, image.closest(".product-visual"), { timeoutMs: 5000 })'));
  assert.ok(source.includes("printButton.disabled = false"));
  assert.ok(source.includes("void waitForAssets().catch(error =>"), "PDF image preparation starts immediately and reports failures inside the preview");
  assert.ok(source.includes("waitWithTimeout(image.decode(), 8000)"), "PDF image decoding has a bounded safe fallback");
  assert.ok(source.includes("{ timeoutMs: 5000 }"), "PDF framing analysis cannot indefinitely block printing");
  assert.ok(source.includes("controller.abort()"), "A stalled image-analysis request is cancelled");
});


test("Admin category creation can select a product template and dynamic fields support typed values", () => {
  assert.match(adminMarkup, /id="category-template"[^>]*aria-label="Plantilla técnica de producto"/u);
  assert.match(adminMarkup, /id="category-department"[^>]*aria-label="Departamento comercial"/u);
  assert.match(adminMarkup, /value="beauty">BEAUTY/u);
  assert.match(adminMarkup, /value="fashion">FASHION/u);
  assert.match(adminMarkup, /value="lifestyle">LIFESTYLE/u);
  assert.match(source, /departmentId=\$\("#category-department"\)\?\.value\|\|null/u);
  assert.match(source, /departmentLabels=\{beauty:"BEAUTY",fashion:"FASHION",lifestyle:"LIFESTYLE"\}/u);
  assert.match(source, /data-category-department/u);
  assert.match(source, /updateCategoryDepartment\(select\.dataset\.categoryDepartment,select\.value\|\|null\)/u);
  assert.match(source, /\/department["]/u);
  assert.match(source, /getTemplateCategories\(data\.categories,selectedCatalogCategoryId,data\.productTemplates\)/u);
  assert.match(source, /resolveTemplateFieldTuples\(categoryId\)/u);
  assert.match(source, /resolveTemplateProductTypes\(categoryId\)/u);
  assert.match(source, /type==="multiselect"/u);
  assert.match(source, /type==="boolean"/u);
  assert.match(source, /inputType=\["text","number","date"\]\.includes\(type\)/u);
  assert.match(source, /fieldType==="number"/u);
  assert.match(source, /fieldType==="multiselect"/u);
  assert.match(source, /fieldType==="boolean"/u);
  assert.match(source, /for\(const systemKey of \["availabilityMode","availability"\]\)/u);
  assert.match(source, /JSON\.stringify\(payload\)/u);
  assert.match(source, /body:JSON\.stringify\(\{name,templateId,departmentId,parentCategoryId\}\)/u);
});

test("perfume aromatic profiles use the shared Spanish taxonomy and override stale stored-template options", async () => {
  const { AROMATIC_PROFILE_OPTIONS } = await import("../public/assets/aromatic-profiles.mjs");
  assert.deepEqual(AROMATIC_PROFILE_OPTIONS, [
    "Cítrico","Dulce","Gourmand","Amaderado","Aromático","Fresco","Acuático","Especiado",
    "Floral","Frutal","Avainillado","Ambarado","Atalcado","Cuero","Almizclado","Verde",
    "Herbal","Terroso","Ahumado","Resinoso","Cremoso","Mineral","Ozónico","Musgoso",
  ]);
  assert.match(source, /normalizeAromaticProfiles\(values\[key\],4\)/u);
  assert.match(source, /aromaticField\[3\]=\[\.\.\.AROMATIC_PROFILE_OPTIONS\]/u);
  assert.match(source, /aromaticField\[5\]=\{\.\.\.\(aromaticField\[5\]\|\|\{\}\),minSelections:2,maxSelections:4\}/u);
  assert.ok(source.includes('class="aromatic-profile-picker field-wide"'));
  assert.ok(source.includes('name="attribute:aromaticProfiles" value='));
  assert.ok(source.includes("function syncAromaticProfilePicker(picker)"));
  assert.ok(source.includes("input.disabled=!input.checked&&selectedCount>=maximum;"));
  assert.ok(source.includes('data-aromatic-profile-count'));
  assert.ok(source.includes('fieldType==="multiselect" && fieldKey==="aromaticProfiles"'));
  assert.ok(source.includes('syncAromaticProfilePicker(event.target.closest(".aromatic-profile-picker"))'));
  assert.match(source, /Clasificación técnica independiente\. No se muestra como etiqueta en las tarjetas ni en el carrusel/u);
});

const wizardSource = readFileSync(new URL("../public/assets/admin-product-wizard.js", import.meta.url), "utf8");

test("mobile perfume wizard exposes bottle size shortcuts and editable description template", () => {
  assert.match(wizardSource, /data-bottle-size/u);
  for (const size of ["30","50","100"]) assert.ok(wizardSource.includes('"'+size+'"'));
  assert.match(wizardSource, /Otro tamaño/u);
  assert.match(wizardSource, /Autocompletar plantilla/u);
  for (const key of ["topNotes","heartNotes","baseNotes","timesOfDay","longevity"]) {
    assert.ok(wizardSource.includes('getValue("'+key+'")'),"The generated description must use entered "+key);
  }
  assert.match(wizardSource, /textarea\.value=current\+"\\n\\n"\+generated/u);
});

test("global Admin invalid handler keeps the wizard's exact missing-field message", () => {
  assert.match(source, /const wizardProgress=\$\("#product-wizard-progress"\)/u);
  assert.match(source, /if\(step&&wizardProgress&&!wizardProgress\.hidden\)/u);
  assert.match(source, /message\("#editor-message","Falta completar: "\+label/u);
  assert.match(source, /describedBy\.add\("editor-message"\)/u);
  assert.match(source, /field\.setAttribute\("aria-describedby",\[\.\.\.describedBy\]\.join\(" "\)\)/u);
  assert.match(source, /field\.setAttribute\("aria-errormessage","editor-message"\)/u);
  assert.match(source, /field\.removeAttribute\("aria-errormessage"\)/u);
  assert.match(source, /filter\(id=>id&&id!=="editor-message"\)/u);
  assert.match(source, /Completa los campos obligatorios antes de guardar\./u);
});

test("mobile wizard names the missing field when Continue is blocked", () => {
  assert.match(wizardSource, /function requiredFieldLabel\(control\)/u);
  assert.match(wizardSource, /Falta completar: "\+label\+"\."/u);
  assert.match(wizardSource, /invalid\.focus\?\.\(\{preventScroll:true\}\)/u);
  assert.match(wizardSource, /invalid\.setAttribute\("aria-invalid","true"\)/u);
  assert.match(wizardSource, /function clearRequiredFieldFeedback\(control\)/u);
  assert.match(wizardSource, /form\?\.addEventListener\("input"/u);
  assert.match(wizardSource, /form\?\.addEventListener\("change"/u);
  assert.match(wizardSource, /editorMessage\.textContent\.startsWith\("Falta completar:"\)/u);
});

test("product editor keeps availability visible and explains original-image size before compression", () => {
  assert.match(adminMarkup, /product-availability-fields/u);
  assert.match(adminMarkup, /12 MB origen · 5 MB carga/u);
  assert.match(adminMarkup, /Foto principal/u);
  assert.match(adminMarkup, /Fragancias/u);
  assert.match(adminMarkup, /admin-v2\.js\?v=20261221-stock-only-sales-v1/u);
  assert.match(adminMarkup, /admin-product-wizard\.js\?v=20261221-no-auto-keyboard-v1/u);
});


test("occasion checkbox groups survive Admin field rerenders and preserve an explicitly empty selection", () => {
  assert.ok(source.includes('if(["attribute:aromaticProfiles","attribute:timesOfDay"].includes(field.name)&&field.type==="checkbox")'));
  assert.ok(source.includes('field.closest(field.name==="attribute:timesOfDay"?".occasion-picker":".aromatic-profile-picker")'));
  assert.ok(source.includes('const hasSavedSelection=Array.isArray(value)||String(value??"").trim()!==""'));
  assert.ok(source.includes("const selected=hasSavedSelection?selectedValues:starterDefaults"));
});


test("Admin registration text inputs and textareas stay empty without example placeholders", () => {
  assert.ok(!adminMarkup.includes("placeholder="));
  assert.ok(!source.includes('placeholder="'));
  assert.ok(!source.includes(".placeholder ="));
  assert.doesNotMatch(adminMarkup,/type="(?:text|search|email|tel)"[^>]*value="/u,"Admin text inputs must start empty");
  for (const modulePath of ["admin-commerce-operations.js","admin-public-orders.js","admin-security-management.js","admin-date-format.js","admin-locations.js"]) {
    const moduleSource=readFileSync(new URL("../public/assets/"+modulePath,import.meta.url),"utf8");
    assert.ok(!moduleSource.includes(".placeholder ="),modulePath+" must not inject example text");
  }
});


test("aromatic profiles show an unmistakable checked state and all Admin form grids are compact", () => {
  assert.match(adminMobileStyles,/aromatic-profile-option input:checked\+span::after/u);
  assert.match(adminMobileStyles,/content:"✓"/u);
  assert.match(adminMobileStyles,/min-height:42px/);
  assert.match(adminMobileStyles,/\.admin-body form\.form-grid\{gap:10px\}/u);
  assert.match(adminMobileStyles,/\.admin-body form\.stack-form\{gap:10px\}/u);
});
