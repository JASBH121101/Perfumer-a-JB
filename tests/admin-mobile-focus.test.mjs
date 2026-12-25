import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const html = await readFile(new URL("../public/admin/index.html", import.meta.url), "utf8");
const css = await readFile(new URL("../public/assets/admin-mobile-ux.css", import.meta.url), "utf8");
const fullPageCss = await readFile(new URL("../public/assets/admin-full-page-views.css", import.meta.url), "utf8");
const wizard = await readFile(new URL("../public/assets/admin-product-wizard.js", import.meta.url), "utf8");
const adminJs = await readFile(new URL("../public/assets/admin-v2.js", import.meta.url), "utf8");

test("Product editor is a three-step mobile flow and retains core product fields", () => {
  const start = html.indexOf('<section id="product-editor"');
  const end = html.indexOf('</section>\n    </section>\n  </main>', start);
  assert.ok(start >= 0 && end > start);
  const editor = html.slice(start, end);
  for (const step of ["1", "2", "3"]) assert.match(editor, new RegExp('data-product-wizard-step="' + step + '"'));
  for (const field of ['name="name"', 'id="template-category"', 'id="product-images"', 'id="attribute-fields"', 'id="price-fields"', 'name="status"']) {
    assert.ok(editor.includes(field), "Retains " + field);
  }
  assert.ok(adminJs.includes('name="purchaseCost"'));
  assert.ok(adminJs.includes('name="stockQuantity"'));
  assert.match(editor, /role="progressbar"/u);
  assert.match(editor, /aria-valuemax="3"/u);
  assert.match(editor, /data-product-wizard-prev/u);
  assert.match(editor, /data-product-wizard-next/u);
  assert.match(editor, /Guardar producto/u);
});

test("Unnecessary technical photo instructions are removed from the product form", () => {
  const editor = html.slice(html.indexOf('<section id="product-editor"'));
  assert.doesNotMatch(editor, /El original se conserva en R2|segmentación con IA|No agregues etiquetas digitales|Ante cualquier duda/u);
  assert.match(editor, /Foto principal y ambiental/u);
});

test("Advanced publication fields are collapsed without deleting their controls", () => {
  assert.match(html, /<details class="product-advanced-fields field-wide">/u);
  for (const field of ['name="tags"', 'name="sortOrder"', 'name="isFeatured"', 'name="attribute:availabilityMode"', 'name="attribute:availability"']) {
    assert.ok(html.includes(field));
  }
});

test("Mobile dashboard offers four primary actions and folds secondary information", () => {
  const home = html.slice(html.indexOf('class="admin-home-mobile-actions"'), html.indexOf('class="admin-home-secondary"'));
  for (const label of ["Registrar venta", "Nuevo producto", "Pedidos pendientes", "Inventario / stock"]) assert.ok(home.includes(label));
  assert.match(html, /<details class="admin-home-secondary">/u);
  assert.match(wizard, /secondaryHome\.open=false/u);
});

test("Mobile wizard validates each step and reveals the first invalid field before saving", () => {
  assert.match(wizard, /firstInvalidWithin\(activeStep\)/u);
  assert.match(wizard, /firstInvalidWithin\(form\)/u);
  assert.match(wizard, /invalid\.reportValidity\?\.\(\)/u);
  assert.match(wizard, /invalid\.setAttribute\("aria-invalid","true"\)/u);
  assert.match(wizard, /form\?\.addEventListener\("click"/u);
  assert.match(wizard, /data-product-wizard-step/u);
  assert.match(wizard, /admin-quick-new-product/u);
});

test("Olfactory occasions use checkboxes while climate recommendations keep touch-friendly chips", () => {
  assert.ok(adminJs.includes('occasionOptions=["Diario","Oficina / Trabajo","Salida nocturna","Fiesta / Eventos","Cita romántica","Formal / Ocasión especial","Casual / Fin de semana","Gimnasio / Actividad deportiva"]'));
  assert.ok(wizard.includes('checkboxFields.filter(node=>node.checked).map(node=>node.value).join(", ")'));
  assert.ok(wizard.includes('climateTags:["Calor","Clima fresco","Frío","Templado","Húmedo"]'));
  assert.equal(wizard.includes("timesOfDay:["),false,"Legacy text chips must not compete with Admin occasion checkboxes");
  assert.match(wizard, /aria-pressed/u);
  assert.ok(wizard.includes('dispatchEvent(new Event("input"'));
});
test("Mobile dashboard keeps transient PWA errors visually quiet and the install action compact", () => {
  assert.ok(css.includes("[data-admin-pwa-status]"), "PWA status selector remains available to assistive tech");
  assert.ok(css.includes("clip-path:inset(50%)"), "PWA status remains visually unobtrusive on mobile");
  assert.ok(css.includes("[data-admin-pwa-install]") && css.includes("flex:0 0 auto"), "Install action stays compact");
});

test("Escape returns from the product editor while normal Tab navigation remains available", () => {
  assert.ok(adminJs.includes('document.addEventListener("keydown",event=>'));
  assert.ok(adminJs.includes('if(event.key==="Escape"){'));
  assert.ok(adminJs.includes('$("#cancel-editor").click();'));
  assert.doesNotMatch(adminJs, /if\(event\.key!=="Tab"\|\|!editor\.contains\(document\.activeElement\)\)return;/u);
});

test("Mobile product editor uses a full-width page layout and reachable actions", () => {
  assert.match(css, /@media\(max-width:767px\)/u);
  assert.ok(css.includes(".admin-home-mobile-actions{display:grid"));
  assert.equal(css.includes("\\n"),false,"Stylesheet must not contain escaped newline tokens");
  assert.match(fullPageCss, /@media \(max-width: 650px\)/u);
  assert.match(fullPageCss, /\.product-editor-close\s*\{[\s\S]*?width: 100%/u);
  assert.match(fullPageCss, /product-form-actions[\s\S]*?grid-template-columns: minmax\(0, 1fr\) !important/u);
});
