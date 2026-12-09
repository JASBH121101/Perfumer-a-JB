// QA trigger: fixed Admin navigation keeps 44px touch targets and scrolls inside the viewport.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const html = await readFile(new URL("../public/admin/index.html", import.meta.url), "utf8");
const styles = await readFile(new URL("../public/assets/admin-mobile-pwa.css", import.meta.url), "utf8");
const worker = await readFile(new URL("../public/admin/sw.js", import.meta.url), "utf8");
const adminScript = await readFile(new URL("../public/assets/admin-v2.js", import.meta.url), "utf8");
const previewServer = await readFile(new URL("../scripts/performance-preview-server.mjs", import.meta.url), "utf8");

test("Admin loads responsive overrides after the base stylesheet", () => {
  const base = html.indexOf("styles.css?v=");
  const responsive = html.indexOf("admin-mobile-pwa.css?v=");
  assert.ok(base >= 0, "base stylesheet is present");
  assert.ok(responsive > base, "responsive overrides load after the base stylesheet");
  assert.match(html, /viewport-fit=cover/);
});

test("Admin layout has tablet and compact-phone breakpoints", () => {
  assert.match(styles, /@media\s*\(max-width:\s*900px\)/);
  assert.match(styles, /@media\s*\(max-width:\s*650px\)/);
  assert.match(styles, /@media\s*\(max-width:\s*380px\)/);
  assert.match(styles, /\.admin-layout\s*\{\s*grid-template-columns:\s*minmax\(0,1fr\)/);
  assert.match(styles, /\.form-grid,\s*\.field-grid\s*\{\s*grid-template-columns:\s*minmax\(0,1fr\)/);
});

test("Product and sales tables switch to labelled mobile cards", () => {
  assert.match(html, /admin-table-wrap products-table-wrap/);
  assert.match(html, /admin-table-wrap sales-table-wrap/);
  for (const label of ["Producto", "Tipo", "Precio", "Stock", "Ganancia \/ unidad", "Margen bruto", "Estado", "Acciones", "Fecha", "Cantidad", "Venta", "Costo", "Ganancia neta", "Acción"]) {
    assert.ok(adminScript.includes(`data-label="${label}"`), `mobile data label exists: ${label}`);
  }
  assert.match(styles, /\.admin-table-wrap tbody td::before\s*\{\s*content:\s*attr\(data-label\)/);
  assert.match(styles, /\.products-table-wrap tbody td:first-child,[\s\S]*\.products-table-wrap tbody td:last-child/);
});

test("Mobile controls remain touch-friendly and content is not globally clipped", () => {
  assert.match(styles, /\.table-actions button,[\s\S]*min-height:\s*40px/);
  assert.match(styles, /\.admin-actions \.button\s*\{\s*width:\s*100%/);
  assert.doesNotMatch(styles, /(?:html|body)\s*\{[^}]*overflow-x:\s*hidden/s);
});


test("Block 4 unifies touch targets, form controls and narrow mobile table actions", () => {
  const block = styles.slice(styles.lastIndexOf("/* Block 4 — responsive consistency"));
  assert.ok(block.length > 0, "Block 4 responsive rules are present");
  assert.match(block, /\.admin-body \.table-actions button,[\s\S]*?min-height:\s*44px/u);
  assert.match(block, /\.admin-body \.form-grid input:not\(\[type=checkbox\]\):not\(\[type=radio\]\)[\s\S]*?min-height:\s*44px/u);
  assert.match(block, /\.admin-body \.admin-table-wrap \.table-actions button\s*\{[\s\S]*?min-height:\s*44px/u);
  assert.match(block, /grid-template-columns:minmax\(0,1fr\) minmax\(0,auto\)/u);
});

test("Block 4 supports tablet and short landscape layouts without clipping the document", () => {
  const block = styles.slice(styles.lastIndexOf("/* Block 4 — responsive consistency"));
  assert.match(block, /@media \(min-width:651px\) and \(max-width:900px\)/u);
  assert.match(block, /@media \(max-width:900px\) and \(max-height:450px\)/u);
  assert.match(block, /max-height:calc\(100dvh - 8px\)/u);
  assert.match(block, /safe-area-inset-bottom/u);
  assert.doesNotMatch(block, /(?:html|body)\s*\{[^}]*overflow-x:\s*hidden/su);
});

test("Admin references the refreshed responsive stylesheet and PWA shell cache", () => {
  assert.match(html, /admin-mobile-pwa\.css\?v=20261209-luxury-dark-admin-v2/u);
  assert.match(worker, /perfumeria-jb-admin-shell-v77/u);
});


test("Block 6 unifies Admin typography, focus, disabled states and module quick actions", () => {
  const block = styles.slice(styles.lastIndexOf("/* Block 6 — consistent typography"));
  assert.ok(block.length > 0, "Block 6 visual consistency rules exist");
  assert.match(block, /\.admin-body \.admin-module h2\s*\{[\s\S]*?font-size:clamp\(18px,2vw,21px\)/u);
  assert.match(block, /\.admin-body \.admin-module :is\(button,\.button,a\.button\)\s*\{[\s\S]*?min-height:44px/u);
  assert.match(block, /:focus-visible\s*\{[\s\S]*?outline:3px solid var\(--gold-contrast\)/u);
  assert.match(block, /:disabled[\s\S]*?opacity:\.58/u);
  assert.match(block, /\.admin-module-actions\s*\{[\s\S]*?display:flex/u);
  assert.match(html, /data-admin-nav="sales" data-open-sale-form/u);
  assert.match(html, /data-admin-nav="catalog">Ver inventario/u);
});


test("Block 6 applies the premium Admin visual refresh without weakening responsive access", () => {
  const block = styles.slice(styles.lastIndexOf("/* Block 6 — premium Admin visual refresh"));
  assert.ok(block.length > 0, "Premium Admin visual refresh exists");
  assert.match(block, /--admin-accent:#713447/u);
  assert.match(block, /\.admin-shell #dashboard>\.admin-title[\s\S]*?linear-gradient\(118deg/u);
  assert.match(block, /\.admin-home-dashboard \.stat-card::before/u);
  assert.match(block, /\.admin-module>\.admin-card[\s\S]*?border-radius:15px/u);
  assert.match(block, /\.admin-table-wrap thead th[\s\S]*?background:#f7f0e8/u);
  assert.match(block, /\.product-list-toolbar[\s\S]*?background:linear-gradient/u);
  assert.match(block, /@media\(max-width:650px\)[\s\S]*?admin-title \.admin-actions/u);
  assert.match(block, /@media\(prefers-reduced-motion:reduce\)/u);
});


test("Tablet inventory turnover report stays within the viewport and keeps supporting text legible", () => {
  assert.match(styles, /@media \(min-width:701px\) and \(max-width:900px\)/u);
  assert.match(styles, /\.inventory-rotation-panel \.admin-table-wrap table\s*\{[\s\S]*?display:block[\s\S]*?min-width:0/u);
  assert.match(styles, /\.inventory-rotation-panel \.admin-table-wrap tbody tr\s*\{[\s\S]*?grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/u);
  assert.match(styles, /\.inventory-rotation-panel \.inventory-rotation-status\s*\{[\s\S]*?font-size:12px/u);
  assert.match(styles, /\.admin-body \.eyebrow,\s*\.admin-body small,[\s\S]*?font-size:12px/u);
  assert.match(html, /inventory-rotation-table/u);
});


test("Synthetic mobile audit preview arms the delete-recovery bootstrap failure explicitly", () => {
  assert.match(previewServer, /pathname === "\/__qa\/fail-next-bootstrap"/u);
  assert.match(previewServer, /if \(payload\.name === "QA Simulated Refresh Failure"\) syntheticBootstrapFailures = 1/u);
  assert.match(previewServer, /syntheticBootstrapFailures = 1;[\s\S]*?armed: true/u);
});


test("Admin mobile keeps the fixed navigation outside the scroll viewport and restores WCAG AA contrast", () => {
  assert.ok(styles.includes(".admin-body .admin-shell #dashboard{"));
  assert.ok(styles.includes("height:100%;"));
  assert.ok(styles.includes("overflow-y:auto;"));
  assert.ok(styles.includes("color:#201b17;"));
  assert.ok(styles.includes("border-color:#766554;"));
  assert.ok(styles.includes("background:#fffefa;"));
  assert.ok(styles.includes("color:#76552f;"));
});


test("Chromium mobile navigation remains inside the viewport without ancestor clipping", () => {
  const remediation = styles.slice(styles.lastIndexOf("/* Chromium remediation — fixed lower navigation"));
  assert.match(remediation, /\.admin-body\s*\{[^}]*height:auto;[^}]*overflow-x:clip;[^}]*overflow-y:visible;/u);
  assert.match(remediation, /\.admin-body \.admin-shell\s*\{[^}]*overflow:visible;/u);
  assert.match(remediation, /\.admin-body \.admin-shell #dashboard\s*\{[^}]*overflow:visible;/u);
  const displayFlex = remediation.indexOf("display:flex;");
  const horizontalScroll = remediation.indexOf("overflow-x:auto;", displayFlex);
  assert.ok(displayFlex >= 0 && horizontalScroll > displayFlex,
    "Fixed Admin navigation must use a horizontal flex row with horizontal scrolling");
  assert.match(remediation, /flex:1 0 44px;/u);
  assert.match(remediation, /padding:6px 4px;/u);
  assert.match(remediation, /button:not\(\[aria-current="page"\]\) > span\s*\{[^}]*color:var\(--gold-contrast\)/u);
  assert.match(remediation, /button\[aria-current="page"\]\s*\{[^}]*border:1px solid var\(--gold-contrast\)/u);
});
