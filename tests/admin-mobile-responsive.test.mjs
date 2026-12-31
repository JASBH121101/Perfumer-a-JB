import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const html = await readFile(new URL("../public/admin/index.html", import.meta.url), "utf8");
const styles = await readFile(new URL("../public/assets/admin-mobile-pwa.css", import.meta.url), "utf8");
const worker = await readFile(new URL("../public/admin/sw.js", import.meta.url), "utf8");
const adminScript = await readFile(new URL("../public/assets/admin-v2.js", import.meta.url), "utf8");
const previewServer = await readFile(new URL("../scripts/performance-preview-server.mjs", import.meta.url), "utf8");
const functionalAudit = await readFile(new URL("../scripts/audit-admin-mobile-functional.mjs", import.meta.url), "utf8");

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
  for (const label of ["Producto", "Tipo", "Precio", "Stock", "Ganancia / unidad", "Margen bruto", "Estado", "Acciones"]) {
    assert.ok(adminScript.includes(`setAttribute("data-label","${label}")`), `mobile product detail label exists: ${label}`);
  }
  for (const label of ["Fecha", "Cantidad", "Venta", "Costo", "Ganancia neta", "Acción"]) {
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
  assert.match(html, /admin-mobile-pwa\.css\?v=20261214-product-photo-roles-v1/u);
  assert.match(worker, /perfumeria-jb-admin-shell-v126/u);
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


test("Synthetic mobile audit uses explicit one-shot bootstrap failure injection for recovery scenarios", () => {
  assert.match(previewServer, /pathname === "\/__qa\/fail-next-bootstrap"/u);
  assert.match(previewServer, /syntheticBootstrapFailures = 1;[\s\S]*?armed: true/u);
  assert.match(functionalAudit, /fetch\("\/__qa\/fail-next-bootstrap"/u);
  assert.match(functionalAudit, /armCreateRefreshFailure[\s\S]*?createRefreshFailure[\s\S]*?Producto guardado, pero no se pudo actualizar la lista/u);
  assert.doesNotMatch(previewServer, /if \(payload\.name === "QA Simulated Refresh Failure"\)/u);
});

test("Responsive Admin auditor classifies settings-style module headers as primary headings", async () => {
  const audit = await readFile(new URL("../scripts/audit-admin-responsive-modules.mjs", import.meta.url), "utf8");
  const admin = await readFile(new URL("../public/admin/index.html", import.meta.url), "utf8");
  assert.match(audit, /primaryHeadingSizes=visibleHeadings\.filter\(node=>!node\.closest\("\.card-heading,\.admin-locations-module \.admin-settings-heading"\)\)/u);
  assert.match(audit, /cardHeadingSizes=visibleHeadings\.filter\(node=>node\.closest\("\.card-heading,\.admin-locations-module \.admin-settings-heading"\)\)/u);
  assert.ok(admin.includes('<header class="admin-settings-heading public-orders-heading">'));
  assert.ok(admin.includes("<h2>Pedidos públicos</h2>"));
});

test("Compact Admin typography keeps route headings at 18px and secondary inventory headings compact", async () => {
  const compact = await readFile(new URL("../public/assets/admin-mobile-ux-category-hierarchy.css", import.meta.url), "utf8");
  assert.ok(compact.includes(".admin-body .admin-module .card-heading h2,"));
  assert.ok(compact.includes(".admin-body .admin-module .admin-locations-module .admin-settings-heading h2{"));
  assert.ok(compact.includes("font-size:clamp(15px,1.2vw,18px);"));
  assert.ok(compact.includes(".admin-body .admin-module .admin-settings-heading h2{"));
  assert.ok(compact.includes("font-size:clamp(18px,2vw,21px);"));
});

test("Responsive Admin auditor records heading identities and a failing Inventory screenshot", async () => {
  const audit = await readFile(new URL("../scripts/audit-admin-responsive-modules.mjs", import.meta.url), "utf8");
  assert.match(audit, /const headingDetails=visibleHeadings\.map\(node=>/u);
  assert.match(audit, /cardHeadingClass:/u);
  assert.match(audit, /operationHeadingClass:/u);
  assert.match(audit, /narrow-mobile-light-inventory-heading-failure\.png/u);
  assert.match(audit, /primaryHeadingSizes:metrics\.primaryHeadingSizes,headingDetails:metrics\.headingDetails/u);
});

test("Responsive Admin auditor covers all six current Catalog operations", async () => {
  const audit = await readFile(new URL("../scripts/audit-admin-responsive-modules.mjs", import.meta.url), "utf8");
  for (const action of ["products","new-product","sale","suppliers","bundles","pdf"]) {
    assert.ok(audit.includes('"'+action+'"'), "Catalog responsive audit must include " + action);
  }
  assert.match(audit, /menuButtons\.every\(item=>item\.height>=44\)/u);
});

test("Admin responsive audit covers PC breakpoints including 1280px, 1440px and 1920px", async () => {
  const audit = await readFile(new URL("../scripts/audit-admin-responsive-modules.mjs", import.meta.url), "utf8");
  assert.match(audit, /name:"desktop-min-1280",width:1280,height:900/u);
  assert.match(audit, /name:"desktop",width:1365,height:900/u);
  assert.match(audit, /name:"desktop-1440",width:1440,height:900/u);
  assert.match(audit, /name:"wide-desktop-1920",width:1920,height:1080/u);
  assert.match(audit, /const themes=\["light","dark"\]/u);
  assert.match(audit, /buttonTargets|smallSupportingText|undersizedActions/u);
});


test("Current JB Expert QA desktop audit records PC text, button and overflow evidence", async () => {
  const audit = await readFile(new URL("../scripts/audit-pc-desktop-with-current-engine.mjs", import.meta.url), "utf8");
  assert.match(audit, /desktop-breakpoint-1280[\s\S]*?width: 1280/u);
  assert.match(audit, /desktop-reference-1365[\s\S]*?width: 1365/u);
  assert.match(audit, /desktop-1440[\s\S]*?width: 1440/u);
  assert.match(audit, /wide-desktop-1920[\s\S]*?width: 1920/u);
  assert.match(audit, /const themes = \["light", "dark"\]/u);
  assert.match(audit, /interactionExploration: false/u);
  assert.match(audit, /buttonLabelMetrics/u);
  assert.match(audit, /wordWrapMetrics/u);
  assert.match(audit, /viewportOverflow/u);
  assert.match(audit, /targetLanguage: "es"/u);
});
