import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const html = await readFile(new URL("../public/admin/index.html", import.meta.url), "utf8");
const css = await readFile(new URL("../public/assets/admin-mobile-pwa.css", import.meta.url), "utf8");
const fullPageCss = await readFile(new URL("../public/assets/admin-full-page-views.css", import.meta.url), "utf8");
const js = await readFile(new URL("../public/assets/admin-v2.js", import.meta.url), "utf8");
const wizard = await readFile(new URL("../public/assets/admin-product-wizard.js", import.meta.url), "utf8");
const worker = await readFile(new URL("../public/admin/sw.js", import.meta.url), "utf8");

test("Block 2 groups product data, photos and publication fields without removing controls", () => {
  const start = html.indexOf('<section id="product-editor"');
  const end = html.indexOf('</section>\n    </section>\n  </main>', start);
  assert.ok(start >= 0 && end > start, "Product editor exists inside the Admin dashboard");
  const editor = html.slice(start, end);
  for (const id of ["product-form-scroll", "attribute-fields", "price-fields", "product-images", "product-image-gallery", "editor-message"]) {
    assert.ok(editor.includes('id="' + id + '"'), "Product editor keeps " + id);
  }
  for (const label of ["PASO 1 DE 3", "Producto y fotografías", "PASO 2 DE 3", "Detalles y perfil olfativo", "PASO 3 DE 3", "Inventario y publicación"]) {
    assert.ok(editor.includes(label), "Product editor section is present: " + label);
  }
  for (const field of ['name="name"', 'id="template-category"', 'name="tags"', 'name="sortOrder"', 'name="isFeatured"', 'name="status"', 'name="attribute:availability"']) {
    assert.ok(editor.includes(field), "Existing product field remains: " + field);
  }
  const scrollStart = editor.indexOf('id="product-form-scroll"');
  const actionsStart = editor.indexOf('class="form-actions product-form-actions product-wizard-actions"');
  assert.ok(actionsStart > scrollStart, "Save actions follow the independently scrollable form content");
  assert.match(editor, /aria-describedby="editor-message"/u);
  assert.match(editor, /aria-live="polite" aria-atomic="true"/u);
});

test("Product fields and save actions flow in the full page instead of an independently scrolling modal", () => {
  assert.match(fullPageCss, /#product-editor \.product-form-scroll\s*\{[\s\S]*?overflow: visible !important/u);
  assert.match(fullPageCss, /#product-editor \.product-form-actions\s*\{[\s\S]*?position: static !important/u);
  assert.match(fullPageCss, /#product-editor \.product-form-actions button\[type="submit"\]\s*\{[\s\S]*?min-height: 48px/u);
});

test("Product editor is a full Catalog subview with browser-history navigation", () => {
  const start = html.indexOf('<section id="product-editor"');
  const opening = html.slice(start, html.indexOf(">", start) + 1);
  assert.match(opening, /data-catalog-view="product-editor"/u);
  assert.match(opening, /role="region"/u);
  assert.doesNotMatch(opening, /aria-modal|role="dialog"/u);
  assert.match(js, /jb:admin-product-editor-open/u);
  assert.match(js, /jb:admin-product-editor-close/u);
  assert.match(js, /history\.pushState\(\{\.\.\.history\.state,jbProductEditor:true\}/u);
});

test("Block 2 improves validation and save feedback without losing product form data", () => {
  assert.match(js, /field\.setAttribute\("aria-invalid","true"\)/u);
  assert.match(js, /addEventListener\("input",clearProductFieldError\)/u);
  assert.match(js, /addEventListener\("change",clearProductFieldError\)/u);
  assert.match(js, /form\.setAttribute\("aria-busy","true"\)/u);
  assert.match(js, /saveButton\.disabled=true;saveButton\.textContent="Revisando…"/u);
  assert.match(js, /await confirmAdminRecordReview\([\s\S]*?if\(saveButton\)saveButton\.textContent=pendingImageCount\?"Subiendo fotos…":"Guardando…"/u);
  assert.match(js, /saveButton\.disabled=previousSaveDisabled/u);
  assert.match(js, /\$\("#product-form-scroll"\)\.scrollTop=0/u);
});

test("Admin reloads the new form assets and invalidates the previous PWA shell cache", () => {
  assert.ok(html.includes("admin-mobile-pwa.css?v=20261214-product-photo-roles-v1"));
  assert.ok(html.includes("admin-mobile-ux.css?v=20261214-mobile-focus-wizard-v1"));
  assert.ok(html.includes("admin-product-wizard.js?v=20261221-no-auto-keyboard-v1"));
  assert.ok(worker.includes("\"/assets/admin-mobile-ux.css\""));
  assert.ok(worker.includes("\"/assets/admin-product-wizard.js\""));
  assert.ok(html.includes("admin-v2.js?v=20261221-stock-only-sales-v1"));
  assert.ok(html.includes("admin-full-page-views.css?v=20261225-full-page-views-v2"));
  assert.ok(worker.includes("\"/assets/admin-full-page-views.css\""));
  assert.match(worker, /perfumeria-jb-admin-shell-v120/u);
  assert.doesNotMatch(worker, /perfumeria-jb-admin-shell-v18/u);
});


test("Full-page product editor keeps Save in normal document flow", () => {
  assert.match(fullPageCss, /#product-editor:not\(\[hidden\]\)\s*\{[\s\S]*?position: relative !important/u);
  assert.match(fullPageCss, /#product-editor:not\(\[hidden\]\)[\s\S]*?height: auto !important/u);
  assert.match(fullPageCss, /#product-editor \.product-form-actions\s*\{[\s\S]*?position: static !important/u);
  assert.doesNotMatch(fullPageCss, /#product-editor \.product-form-actions\s*\{[^}]*position: absolute/u);
});


test("Mobile product editor fits the content column and uses a full-width return action", () => {
  assert.match(fullPageCss, /@media \(max-width: 650px\)/u);
  assert.match(fullPageCss, /\.product-editor-close\s*\{[\s\S]*?width: 100%/u);
  assert.match(html, /data-product-editor-back/u);
  assert.doesNotMatch(html, /aria-modal="true"/u);
});

test("Opening the product editor and changing wizard steps do not autofocus editable fields on mobile", () => {
  assert.match(js, /\(touchDevice\?editor:\(firstField\|\|editor\)\)\.focus\(\{preventScroll:true\}\)/u);
  assert.match(wizard, /previousButton\?\.addEventListener\("click",\(\)=>setWizardStep\(currentStep-1\)\)/u);
  assert.match(wizard, /setWizardStep\(currentStep\+1\);/u);
  assert.doesNotMatch(wizard, /setWizardStep\(currentStep\+1,\{focus:true\}\)/u);
  assert.doesNotMatch(wizard, /setWizardStep\(currentStep-1,\{focus:true\}\)/u);
});

test("Admin browser audit records product-form geometry, typography and overflow evidence", async () => {
  const audit = await readFile(new URL("../scripts/audit-admin-responsive-modules.mjs", import.meta.url), "utf8");
  for (const marker of [
    "productFormViewports:[]",
    "const measureProductForm=()=>editor.evaluate",
    "undersizedControls:",
    "smallLabels:",
    "smallSupportingText:",
    "undersizedActions:",
    "pageOverflowElements:",
    "editorOverflowElements:",
    'product-form-"+viewport.name+"-"+theme+".png',
  ]) assert.ok(audit.includes(marker), "Missing responsive product-form audit metric: " + marker);
});

test("Admin visual audit measures every product wizard step and advanced-field expansion", async () => {
  const audit = await readFile(new URL("../scripts/audit-admin-responsive-modules.mjs", import.meta.url), "utf8");
  for (const marker of [
    "for(let nextStep=2;nextStep<=3;nextStep++)",
    "step-1-product-and-photos",
    "step-2-details-and-olfactory-profile",
    "step-3-inventory-and-publication",
    "step-3-advanced-expanded",
    "QA visual temporal",
    "Never upload or submit files",
  ]) assert.ok(audit.includes(marker), "Missing wizard visual-audit phase: " + marker);
});
