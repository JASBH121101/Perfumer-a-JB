import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const html = await readFile(new URL("../public/admin/index.html", import.meta.url), "utf8");
const script = await readFile(new URL("../public/assets/admin-v2.js", import.meta.url), "utf8");
const adminScript = script;
const storeScript = await readFile(new URL("../public/assets/store.js", import.meta.url), "utf8");
const historyScript = await readFile(new URL("../public/assets/product-history-navigation.mjs", import.meta.url), "utf8");
const navigationScript = await readFile(new URL("../public/assets/admin-navigation.js", import.meta.url), "utf8");
const analyticsAdminScript = await readFile(new URL("../public/assets/jb-analytics-admin.js", import.meta.url), "utf8");
const styles = await readFile(new URL("../public/assets/styles.css", import.meta.url), "utf8");
const fullPageStyles = await readFile(new URL("../public/assets/admin-full-page-views.css", import.meta.url), "utf8");

const routes = ["home", "catalog", "purchases", "inventory", "sales", "orders", "logistics", "customers", "credits", "finance", "reports", "settings", "security", "creative"];
const physicalPanels = ["home", "sales", "orders", "catalog", "credits", "expenses", "pdf", "settings", "security", "creative"];
const existingHooks = [
  "setup-panel", "login-panel", "dashboard", "admin-panel-security", "admin-security-management", "admin-staff-form", "admin-passkeys-card", "remember-session-setting", "export-json", "export-csv", "verify-catalog-backup", "catalog-backup-file", "logout-button",
  "pdf-availability", "pdf-classification", "pdf-product-type", "pdf-category", "preview-pdf",
  "export-pdf", "sales-period", "sales-summary-cards", "sale-form", "sale-product", "sale-date",
  "sale-currency", "sale-message", "sales-table", "stat-products", "stat-published", "stat-drafts",
  "new-product", "admin-message", "products-table", "category-form", "category-name", "category-list",
  "contact-form", "contact-id", "contact-label", "contact-phone", "contact-primary", "contact-public",
  "admin-nav-expenses", "admin-panel-expenses", "expenses-month", "operating-expense-form", "operating-expense-currency", "operating-expense-date", "operating-expense-summary", "operating-expenses-list", "admin-nav-credits", "admin-panel-credits", "credit-new-order", "customer-form", "customer-id", "customer-full-name", "customer-phone", "customer-email", "customer-notes", "customer-active", "save-customer", "cancel-customer-edit", "customer-message", "customers-search", "customers-list", "credits-customer-total", "credits-customer-active", "dashboard-total-customers", "dashboard-active-customers", "new-customer",
  "save-contact", "cancel-contact-edit", "contact-message", "contact-list", "product-editor",
  "editor-title", "cancel-editor", "product-form", "inventory-type-chart", "inventory-capital-chart", "template-category", "template-category-id",
  "catalog-category", "attribute-fields", "price-fields", "product-images", "image-summary",
  "product-image-gallery", "image-upload-status", "retry-photo-uploads", "editor-message"
];

test("Admin exposes fourteen logical routes over ten physical panels, with Security separated", () => {
  for (const route of routes) assert.match(html, new RegExp('data-admin-nav="' + route + '"'));
  for (const panel of physicalPanels) assert.match(html, new RegExp('data-admin-panel="' + panel + '"'));
  assert.match(html, /aria-label="Secciones de administración"/);
  assert.match(html, /id="admin-panel-home"[^>]*data-admin-panel="home"[^>]*role="region"/u);
  assert.match(html, /id="admin-panel-pdf"[^>]*aria-labelledby="admin-nav-catalog"/u);
  assert.match(html, /id="admin-nav-security"[^>]*data-admin-nav="security"[^>]*aria-controls="admin-panel-security"/u);
  assert.match(html, /id="admin-panel-security"[^>]*data-admin-panel="security"[^>]*role="region"/u);
  assert.match(html, /admin-navigation\.js\?v=20261231-promotions-navigation-cache-v1&security-panel=20261221-security-panel-v3/u);
  assert.match(html, /admin-catalog-navigation\.js\?v=20261225-full-page-navigation-v2/u);
  assert.equal((html.match(/admin-navigation\.js/g) || []).length, 1);
  assert.match(html, /styles\.css\?v=\d{8}-[a-z0-9-]+/u);
});

test("Existing Admin DOM hooks remain unique and available", () => {
  for (const id of existingHooks) {
    const matches = html.match(new RegExp('id="' + id + '"', "g")) || [];
    assert.equal(matches.length, 1, "Expected one element with id " + id);
  }
});

test("Local catalog export stays in Settings while encrypted audit backups and account controls live in Security", () => {
  const titleStart = html.indexOf('<div class="admin-title">');
  const navStart = html.indexOf('<nav id="admin-nav" class="admin-nav"');
  const settingsStart = html.indexOf('id="admin-panel-settings"');
  const securityStart = html.indexOf('id="admin-panel-security"');
  const editorStart = html.indexOf('id="product-editor"');
  const settingsPanel = html.slice(settingsStart, securityStart);
  const securityPanel = html.slice(securityStart, editorStart);
  const header = html.slice(titleStart, navStart);

  assert.ok(titleStart >= 0 && navStart > titleStart);
  assert.ok(settingsStart >= 0 && securityStart > settingsStart && editorStart > securityStart);
  assert.match(settingsPanel, /data-operation-view="data"/u);
  for (const id of ["export-json", "export-csv", "verify-catalog-backup", "catalog-backup-file"]) {
    assert.equal(header.includes('id="' + id + '"'), false, id + " must not occupy the dashboard header");
    assert.equal((settingsPanel.match(new RegExp('id="' + id + '"', "g")) || []).length, 1, id + " remains in Settings");
    assert.equal(securityPanel.includes('id="' + id + '"'), false, id + " is not a PostgreSQL backup control");
  }
  assert.match(settingsPanel, /data-operation-open="data"/u);
  assert.match(settingsPanel, /id="admin-backup-title">Respaldo y exportación local/u);
  assert.match(settingsPanel, /Esto no es un respaldo cifrado de PostgreSQL/u);

  const securityMenuStart = securityPanel.indexOf('data-operation-view="security-menu"');
  const auditViewStart = securityPanel.indexOf('data-operation-view="audit-backups"');
  assert.ok(securityMenuStart >= 0 && auditViewStart > securityMenuStart);
  const securityMenu = securityPanel.slice(securityMenuStart, auditViewStart);
  for (const action of ["staff", "audit-backups", "account"]) {
    assert.match(securityMenu, new RegExp('data-operation-open="' + action + '"'));
  }
  assert.match(securityPanel, /id="admin-security-management"/u);
  assert.match(securityPanel, /id="admin-staff-form"/u);
  assert.match(securityPanel, /id="admin-staff-audit-list"/u);
  assert.match(securityPanel, /id="admin-passkeys-card"/u);
  assert.match(securityPanel, /id="logout-button"/u);
  assert.match(securityPanel, /id="remember-session-setting"/u);
  assert.match(settingsPanel, /class="admin-backup-actions" role="group" aria-label="Acciones de respaldo y exportación"/u);
  assert.match(settingsPanel, /class="button button-outline admin-backup-action"/u);
});

test("Sales entry is expanded by default without changing the existing sale form identifier", () => {
  const detailsStart = html.indexOf('<details class="sales-entry-details" open>');
  const formStart = html.indexOf('<form id="sale-form"');
  const detailsEnd = html.indexOf("</details>", detailsStart);
  assert.ok(detailsStart >= 0);
  assert.ok(formStart > detailsStart);
  assert.ok(detailsEnd > formStart);
  assert.match(script, /initializeSalesForm\(\)/);
});

test("Credits directory is linked to navigation and the dashboard without fabricated receivables", () => {
  assert.match(navigationScript, /"credits"/u);
  assert.match(html, /id="admin-nav-credits"[^>]*data-admin-nav="credits"[^>]*aria-controls="admin-panel-credits"/u);
  assert.match(html, /id="admin-panel-credits"[^>]*data-admin-panel="credits"[^>]*role="region"/u);
  assert.match(html, /id="customer-form"/u);
  assert.match(html, /id="credit-new-order"/u);
  assert.match(html, /class="catalog-module-card credits-menu-action"/u);
  assert.match(html, /Registrar venta a crédito/u);
  assert.match(script, /function openCreditSaleFromWallet\(\)[\s\S]*?salesNavigation\.click\(\)[\s\S]*?formDetails\.open = true[\s\S]*?paymentType\.value = "credit"/u);
  assert.match(script, /\$\("#credit-new-order"\)\?\.addEventListener\("click", openCreditSaleFromWallet\)/u);
  assert.match(html, /id="customers-list"/u);
  assert.match(script, /api\("\/api\/admin\/customers"\)/u);
  assert.match(script, /jb:admin-module-change[\s\S]*?module === "credits"[\s\S]*?ensureCustomersLoaded/u);
  assert.match(html, /La ganancia se calcula una vez sobre la venta neta/u);
  assert.match(html, /Los recordatorios de WhatsApp se preparan manualmente y solo se envían cuando vos los confirmás/u);
  const creditsPanel = html.slice(html.indexOf('id="admin-panel-credits"'), html.indexOf('id="admin-panel-pdf"'));
  assert.doesNotMatch(creditsPanel, /wa\.me|data-whatsapp|whatsapp-button/iu);
});

test("Admin mobile navigation exposes a named drawer trigger and close control", () => {
  assert.match(html, /id="admin-menu-toggle"[^>]*aria-expanded="false"[^>]*aria-controls="admin-nav"/u);
  assert.match(html, /id="admin-nav-backdrop"[^>]*aria-label="Cerrar menú de administración"/u);
  assert.match(navigationScript, /menuToggle\.setAttribute\("aria-expanded"/u);
  assert.match(navigationScript, /navigation\.inert = mobile && !open/u);
  assert.match(navigationScript, /event\.key === "Escape"/u);
});

test("Selecting a module closes the drawer without overriding destination focus", () => {
  const start = navigationScript.indexOf('navigation.addEventListener("click", event => {');
  const end = navigationScript.indexOf("const syncDrawerViewport", start);
  assert.ok(start >= 0 && end > start, "Navigation must register its module-selection close handler");
  const clickHandler = navigationScript.slice(start, end);
  assert.ok(clickHandler.includes("closeDrawer();"));
  assert.equal(clickHandler.includes("returnFocus"), false);
});

test("Navigation switches panels and communicates the active section", () => {
  assert.match(navigationScript, /function initializeAdminNavigation\(\)/);
  assert.match(navigationScript, /panel\.hidden = panel !== activePanel/);
  assert.match(navigationScript, /setAttribute\("aria-current", "page"\)/);
  assert.match(navigationScript, /hasAttribute\("data-open-sale-form"\)/);
  assert.ok(navigationScript.includes('window.scrollTo({ top: 0, behavior: "instant" })'));
  assert.match(html, /data-open-sale-form/);
  assert.match(navigationScript, /window\.history\.pushState\(currentState, "", url\)/u);
  assert.match(navigationScript, /window\.addEventListener\("popstate", syncFromLocation\)/u);
  assert.match(navigationScript, /window\.addEventListener\("hashchange", syncFromLocation\)/u);
  assert.match(navigationScript, /lastSyncedRoute[\s\S]*?if \(hash === lastSyncedRoute\) return/u);
  assert.match(navigationScript, /lastSyncedRoute = key;/u);
  assert.match(navigationScript, /jb:admin-module-change/u);
  assert.match(script, /initializeSalesForm\(\)/);
});

test("Module navigation provides working catalog-to-sales and sales-to-inventory quick actions", () => {
  assert.match(html, /class="admin-module-actions"[\s\S]*?data-admin-nav="sales" data-open-sale-form/u);
  assert.match(html, /class="sales-summary-toolbar"[\s\S]*?data-admin-nav="catalog">Ver inventario/u);
  assert.match(script, /jb:admin-module-change[\s\S]*?ensureSalesLoaded\(\)/u);
});

test("Compact navigation adapts to mobile while the product editor uses normal page flow", () => {
  assert.match(styles, /\.admin-nav\{[^}]*position:sticky/s);
  assert.match(styles, /@media\(max-width:650px\)/);
  assert.match(styles, /\.admin-nav\{[^}]*position:fixed/s);
  assert.match(fullPageStyles, /#product-editor:not\(\[hidden\]\)\s*\{[\s\S]*?position: relative !important/u);
  assert.match(fullPageStyles, /height: auto !important[\s\S]*?max-height: none !important/u);
  assert.doesNotMatch(fullPageStyles, /#product-editor:not\(\[hidden\]\)[^}]*position: fixed/u);
});

test("Product editor exposes accessible Catalog subview semantics and returns focus on close", () => {
  assert.match(html, /id="product-editor"[^>]*data-catalog-view="product-editor" role="region" aria-labelledby="editor-title"/u);
  assert.doesNotMatch(html, /id="product-editor"[^>]*aria-modal="true"/u);
  assert.match(script, /editorReturnFocus=document\.activeElement/);
  assert.match(script, /event\.key==="Escape"/);
  assert.doesNotMatch(script, /event\.shiftKey&&document\.activeElement===first/);
  assert.match(script, /returnTarget\.getClientRects\(\)\.length/);
  assert.match(script, /restoreProductEditorFocus\(\);[\s\S]*?await refresh\(\);/);
  assert.match(script, /catch\(refreshError\)[\s\S]*?Producto guardado, pero no se pudo actualizar la lista/u);
  assert.match(script, /focus\(\{preventScroll:true\}\)/);
});

test("WhatsApp contacts are collapsed by default and the canonical logout remains in Settings with a sidebar shortcut", () => {
  const settingsStart = html.indexOf('id="admin-panel-settings"');
  const settingsEnd = html.indexOf('id="product-editor"', settingsStart);
  const detailsStart = html.indexOf('<details class="admin-settings-details">', settingsStart);
  const detailsEnd = html.indexOf("</details>", detailsStart);
  const logoutIndex = html.indexOf('id="logout-button"', settingsStart);
  const headerEnd = html.indexOf("</div>", html.indexOf('class="admin-actions"'));
  assert.ok(settingsStart >= 0);
  assert.ok(detailsStart > settingsStart);
  assert.ok(detailsEnd > detailsStart);
  assert.ok(settingsEnd > logoutIndex);
  assert.ok(logoutIndex > detailsEnd);
  assert.equal(html.slice(detailsStart, detailsEnd).split(">")[0].includes(" open"), false);
  assert.equal((html.match(/id="logout-button"/g) || []).length, 1);
  assert.match(html, /data-admin-nav-logout[^>]*title="Cerrar sesión"/u);
  assert.match(navigationScript, /data-admin-nav-logout[\s\S]*?dashboard\.querySelector\("#logout-button"\)\?\.click\(\)/u);
  assert.ok(headerEnd < logoutIndex);
  assert.match(html, /<summary class="admin-settings-summary" aria-controls="contact-form">/);
  assert.match(html, /id="admin-session-title">Acceso de administrador/);
  assert.match(html, /styles\.css\?v=\d{8}-[a-z0-9-]+/u);
  assert.ok(script.includes('$("#logout-button").addEventListener("click"'));
});

test("Settings accordion and session controls have a mobile layout", () => {
  assert.match(styles, /\.admin-settings-details\{/);
  assert.match(styles, /\.admin-settings-summary:focus-visible/);
  assert.match(styles, /\.admin-session-card\.button|\.admin-session-card \.button/);
  assert.match(styles, /@media\(max-width:650px\)/);
});

test("Settings exposes the public catalog URL, open action and copy control", () => {
  const settingsStart = html.indexOf('id="admin-panel-settings"');
  const shareStart = html.indexOf('class="admin-card public-catalog-share"', settingsStart);
  const accordionStart = html.indexOf('<details class="admin-settings-details">', settingsStart);
  assert.ok(shareStart > settingsStart);
  assert.ok(accordionStart > shareStart);
  assert.match(html, /id="public-catalog-share-title">Catálogo público/);
  assert.match(html, /id="public-catalog-url" class="public-catalog-url" type="url" readonly/);
  assert.match(html, /id="copy-public-catalog-url"[^>]*>Copiar enlace/);
  assert.match(html, /id="open-public-catalog"[^>]*href="\.\.\/"[^>]*target="_blank"/);
  assert.match(html, /id="public-catalog-copy-status"[^>]*aria-live="polite"/);
  assert.match(html, /styles\.css\?v=\d{8}-[a-z0-9-]+/u);
});

test("Public catalog URL is derived from the app path and copied with a manual fallback", () => {
  assert.ok(script.includes('new URL("../", import.meta.url).href'));
  assert.ok(script.includes("navigator.clipboard?.writeText && window.isSecureContext"));
  assert.ok(script.includes("navigator.clipboard.writeText(publicCatalogUrl)"));
  assert.ok(script.includes('document.execCommand("copy")'));
  assert.ok(script.includes("Seleccioná el enlace y copialo"));
  assert.ok(script.includes("Enlace copiado. Ya podés compartirlo."));
});

test("Storefront search debounces typing and aborts requests made obsolete by newer filters", () => {
  assert.match(historyScript, /debounceMs = 280/u);
  assert.match(historyScript, /function bindSearchInput\(/u);
  assert.match(historyScript, /input\?\.addEventListener\("input"/u);
  assert.match(historyScript, /timer = setTimeout\(\(\) => commitSearch\(\), debounceMs\)/u);
  assert.match(historyScript, /function commitSearch\(\{ closeKeyboard = false \} = \{\}\)[\s\S]*?void loadCatalog\(\)/u);
  assert.match(historyScript, /clearTimeout\(timer\)/u);
  assert.match(historyScript, /abortCurrentRequest\?\.\(\)/u);
  assert.match(storeScript, /productHistoryNavigation\.bindSearchInput\(/u);
  assert.match(storeScript, /catalogAbortController\?\.abort\(\)/u);
  assert.match(storeScript, /signal: controller\.signal/u);
  assert.match(storeScript, /error\?\.name === "AbortError"/u);
});

test("Admin defers PDF code and sales requests until their sections are used", () => {
  assert.doesNotMatch(adminScript, /import\s*\{[^}]*buildCatalogPdfHtml[^}]*\}\s*from\s*["']\.\/catalog-pdf/);
  assert.match(adminScript, /import\("\.\/catalog-pdf\.js\?/);
  assert.match(adminScript, /async function generateCatalogPdf[\s\S]*?await loadCatalogPdfModule\(\)/);
  assert.match(adminScript, /async function refresh\(\)[\s\S]*?initializeSalesForm\(\);[\s\S]*?\n\}/);
  assert.match(adminScript, /jb:admin-module-change[\s\S]*?ensureSalesLoaded\(\)/);
  assert.match(adminScript, /let salesLoaded = false/);
});


test("Add-product trigger is an explicit, guarded action registered beside the editor", () => {
  assert.match(html, /<button id="new-product" type="button"[^>]*aria-controls="product-editor"/u);
  assert.doesNotMatch(html, /id="new-product"[^>]*aria-haspopup="dialog"/u);
  assert.match(script, /function handleNewProductClick\(event\)[\s\S]*?event\.preventDefault\(\)[\s\S]*?openEditor\(\)[\s\S]*?catch \(error\)/u);
  assert.match(script, /const newProductButton = \$\("#new-product"\);[\s\S]*?newProductButton\.addEventListener\("click", handleNewProductClick\)/u);
  assert.ok(script.indexOf("function openEditor(") < script.indexOf("function handleNewProductClick("));
  assert.ok(script.indexOf("function handleNewProductClick(") < script.indexOf("function restoreProductEditorFocus("));
});


test("Home dashboard exposes the inventory-by-type chart and renders it from current stock data", () => {
  assert.match(html, /id="inventory-type-chart-heading">Inventario por tipo/u);
  assert.match(html, /id="inventory-type-chart" class="inventory-type-chart" aria-live="polite"/u);
  assert.match(script, /function renderInventoryTypeChart\(\)/u);
  assert.match(script, /buildInventoryTypeBreakdown\(data\.products\)/u);
  assert.match(script, /renderInventoryTypeChart\(\)/u);
  assert.match(styles, /\.inventory-type-chart-layout/u);
  assert.match(styles, /\.inventory-type-legend/u);
});


test("Home dashboard exposes the current inventory value-by-type chart and binds it to current stock costs", () => {
  assert.match(html, /id="inventory-capital-chart-heading">Valor actual por tipo/u);
  assert.match(html, /id="inventory-capital-chart" class="inventory-capital-chart" aria-live="polite"/u);
  assert.match(script, /function renderInventoryCapitalChart\(\)/u);
  assert.match(script, /buildInventoryCapitalByType\(data\.products\)/u);
  assert.match(script, /renderInventoryCapitalChart\(\)/u);
  assert.match(styles, /\.inventory-capital-chart-layout/u);
  assert.match(styles, /\.inventory-capital-legend/u);
});


test("JB Analytics loads whenever its home operation view opens, not only through the reports route", () => {
  assert.match(html, /jb-analytics-admin\.js\?v=20261225-home-route-load-v2/u);
  assert.match(analyticsAdminScript, /event\.detail\?\.module === "home" && event\.detail\?\.view === "analytics"/u);
  assert.doesNotMatch(analyticsAdminScript, /event\.detail\?\.view === "analytics" &&[\s\S]{0,160}activeRoute === "reports"/u);
  assert.match(analyticsAdminScript, /home && !home\.hidden &&[\s\S]{0,100}analyticsView && !analyticsView\.hidden/u);
});
