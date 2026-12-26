import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const html = await readFile(new URL("../public/admin/index.html", import.meta.url), "utf8");
const css = await readFile(new URL("../public/assets/admin-mobile-pwa.css", import.meta.url), "utf8");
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

test("Block 2 keeps save actions visible while only the product fields region scrolls", () => {
  const block = css.slice(css.lastIndexOf("/* Block 2 — product editor"));
  assert.ok(block.length > 0, "Block 2 product editor rules exist");
  assert.match(block, /#product-editor:not\(\[hidden\]\)\s*\{[\s\S]*?display:flex;[\s\S]*?overflow:hidden/u);
  assert.match(block, /#product-editor \.product-form-scroll\s*\{[\s\S]*?overflow:auto/u);
  assert.match(block, /#product-editor \.product-form-actions\s*\{[\s\S]*?flex:0 0 auto/u);
  assert.match(block, /#product-editor \.product-form-actions button\[type=submit\]\s*\{[\s\S]*?min-height:48px/u);
  assert.match(block, /env\(safe-area-inset-bottom/u);
  assert.match(block, /@media\(max-width:380px\)/u);
});

test("Block 5 sizes the mobile product editor to the visual viewport and reveals the focused field", () => {
  assert.match(css, /--admin-visual-viewport-height,100dvh/u);
  assert.match(css, /inset-block-start:calc\(var\(--admin-visual-viewport-offset-top,0px\) \+ 6px\)/u);
  assert.match(css, /height:min\(880px,calc\(var\(--admin-visual-viewport-height,100dvh\) - 12px\)\)/u);
  assert.match(css, /overflow:hidden;[\s\S]*?box-sizing:border-box/u);
  assert.match(js, /window\.visualViewport\?\.addEventListener\("resize",syncAdminVisualViewport/u);
  assert.match(js, /window\.visualViewport\?\.addEventListener\("scroll",syncAdminVisualViewport/u);
  assert.match(js, /function alignFocusedProductEditorField\(/u);
  assert.match(js, /requestAnimationFrame\(alignFocusedProductEditorField\)/u);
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
  assert.match(worker, /perfumeria-jb-admin-shell-v121/u);
  assert.doesNotMatch(worker, /perfumeria-jb-admin-shell-v18/u);
});


test("Block 7 anchors Save Product to the fixed editor panel without covering scrollable fields", () => {
  const block = css.slice(css.lastIndexOf("/* Block 7 — keep product-save actions attached"));
  const panel = css.slice(css.lastIndexOf("/* Block 5 — keep the product editor"));
  assert.match(panel, /#product-editor:not\(\[hidden\]\)\s*\{[\s\S]*?position:fixed/u);
  assert.match(panel, /height:min\(880px,calc\(var\(--admin-visual-viewport-height,100dvh\) - 12px\)\)/u);
  assert.match(block, /#product-editor \.product-form-actions\s*\{[\s\S]*?position:absolute;[\s\S]*?inset-block-end:0/u);
  assert.match(block, /inset-inline:0/u);
  assert.match(block, /margin-block-end:calc\(104px \+ env\(safe-area-inset-bottom,0px\)\)/u);
  assert.match(js, /window\.visualViewport\?\.addEventListener\("resize",syncAdminVisualViewport/u);
  assert.match(html, /type="submit" class="button button-dark" aria-describedby="editor-message"/u);
});


test("Mobile product editor stacks above the fixed Admin navigation while Save stays attached to its panel", () => {
  const block = css.slice(css.lastIndexOf("/* Block 7 — keep product-save actions attached"));
  const panel = css.slice(css.lastIndexOf("/* Block 5 — keep the product editor"));
  assert.ok(block.includes("z-index:140;"));
  assert.match(panel, /#product-editor:not\(\[hidden\]\)\s*\{[\s\S]*?position:fixed/u);
  assert.ok(block.includes("position:absolute;"));
  assert.ok(block.includes("inset-block-end:0;"));
  assert.ok(css.includes(".admin-body .admin-nav{\n    position:fixed;\n    z-index:90;"));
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
