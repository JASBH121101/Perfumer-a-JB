import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const [html,controller,navigation,catalogNavigation,adminJs,styles,worker,commerce,analytics,bank]=await Promise.all([
  readFile(new URL("../public/admin/index.html",import.meta.url),"utf8"),
  readFile(new URL("../public/assets/admin-operations-navigation.js",import.meta.url),"utf8"),
  readFile(new URL("../public/assets/admin-navigation.js",import.meta.url),"utf8"),
  readFile(new URL("../public/assets/admin-catalog-navigation.js",import.meta.url),"utf8"),
  readFile(new URL("../public/assets/admin-v2.js",import.meta.url),"utf8"),
  readFile(new URL("../public/assets/admin-mobile-pwa.css",import.meta.url),"utf8"),
  readFile(new URL("../public/admin/sw.js",import.meta.url),"utf8"),
  readFile(new URL("../public/assets/admin-commerce-operations.js",import.meta.url),"utf8"),
  readFile(new URL("../public/assets/jb-analytics-admin.js",import.meta.url),"utf8"),
  readFile(new URL("../public/assets/admin-bank-accounts.js",import.meta.url),"utf8")
]);

const operationModules={
  sales:["register","summary","history"],
  expenses:["register","summary","history"],
  credits:["customer-form","customer-directory","portfolio"],
  pdf:["filters","design"],
  settings:["currency","storefront","data","contacts"],
  security:["audit-backups","staff","account"]
};

test("Sales module separates registration, financial summary and transaction history",()=>{
  const start=html.indexOf('id="admin-panel-sales"');
  const end=html.indexOf('id="admin-panel-expenses"',start);
  const panel=html.slice(start,end);
  assert.match(panel,/data-operation-view="menu"/u);
  for(const view of operationModules.sales){
    assert.match(panel,new RegExp('data-operation-view="'+view+'"'));
    assert.match(panel,new RegExp('data-operation-view="'+view+'"[^>]*hidden'));
  }
  for(const action of operationModules.sales)assert.match(panel,new RegExp('data-operation-open="'+action+'"'));
  assert.match(panel,/class="sales-entry-details"/u);
  assert.match(panel,/id="sales-summary-cards"/u);
  assert.match(panel,/id="sales-table"/u);
});

test("Expenses module separates registration, monthly results and expense movements",()=>{
  const start=html.indexOf('id="admin-panel-expenses"');
  const end=html.indexOf('id="admin-panel-home"',start);
  const panel=html.slice(start,end);
  for(const view of operationModules.expenses){
    assert.match(panel,new RegExp('data-operation-view="'+view+'"'));
    assert.match(panel,new RegExp('data-operation-open="'+view+'"'));
  }
  assert.match(panel,/id="expenses-month"/u);
  assert.match(panel,/id="operating-expense-form"/u);
  assert.match(panel,/id="operating-expense-summary"/u);
  assert.match(panel,/id="operating-expenses-list"/u);
});

test("Credits module separates customer form, customer directory and credit portfolio",()=>{
  const start=html.indexOf('id="admin-panel-credits"');
  const end=html.indexOf('id="admin-panel-pdf"',start);
  const panel=html.slice(start,end);
  for(const view of operationModules.credits){
    assert.match(panel,new RegExp('data-operation-view="'+view+'"'));
    assert.match(panel,new RegExp('data-operation-view="'+view+'"[^>]*hidden'));
  }
  assert.match(panel,/id="new-customer"/u);
  assert.match(panel,/id="customer-form"/u);
  assert.match(panel,/id="customers-list"/u);
  assert.match(panel,/id="credits-credit-outstanding"/u);
  assert.match(panel,/id="credit-orders-table"/u);
  assert.match(panel,/id="credit-new-order"/u);
  assert.match(panel,/class="catalog-module-card credits-menu-action"/u);
  assert.match(panel,/Registrar venta a crédito/u);
  assert.match(panel,/id="credit-payment-dialog"/u);
});

test("PDF module separates product filters from design and campaign options",()=>{
  const start=html.indexOf('id="admin-panel-pdf"');
  const end=html.indexOf('id="pdf-design-dialog"',start);
  const panel=html.slice(start,end);
  for(const view of operationModules.pdf){
    assert.match(panel,new RegExp('data-operation-view="'+view+'"'));
  }
  for(const id of ["pdf-availability","pdf-classification","pdf-product-type","pdf-category","preview-pdf","export-pdf"]){
    assert.match(panel,new RegExp('id="'+id+'"'));
  }
  assert.match(panel,/data-operation-action="open-pdf-design"/u);
  assert.match(html,/id="pdf-template"/u);
  assert.match(html,/id="pdf-campaign"/u);
  const dialogStart=html.indexOf('<dialog id="pdf-design-dialog"');
  const dialogEnd=html.indexOf("</dialog>",dialogStart);
  const pdfDesignDialog=html.slice(dialogStart,dialogEnd);
  assert.doesNotMatch(pdfDesignDialog,/pdf-watermark|Marca de agua|Opacidad/iu);
  assert.doesNotMatch(adminJs,/pdf-watermark|watermarkMode|watermarkOpacity|watermarkSize|watermarkPosition/u);
});

test("Operation navigation supports back focus, resets on module changes and accepts quick-operation routes",()=>{
  assert.match(controller,/function initializeAdminOperationNavigation\(\)/u);
  assert.match(controller,/data-operation-open/u);
  assert.match(controller,/data-operation-back/u);
  assert.match(controller,/returnFocus\.set\(module, opener\)/u);
  assert.match(controller,/jb:admin-module-change/u);
  assert.match(controller,/jb:admin-operation-open/u);
  assert.ok(controller.includes('if (focusTarget) panel.scrollIntoView({ block: "start", behavior: "instant" });'));
  assert.match(controller,/data-operation-action="open-pdf-design"/u);
  assert.match(navigation,/jb:admin-operation-open/u);
  assert.match(catalogNavigation,/jb:admin-operation-open/u);
  assert.match(adminJs,/jb:admin-operation-open/u);
});

test("Existing business-operation IDs and event handlers remain unique",()=>{
  for(const id of [
    "sale-form","sales-period","sales-summary-cards","sales-table",
    "operating-expense-form","expenses-month","operating-expense-summary","operating-expenses-list",
    "customer-form","customer-full-name","customers-list","credit-new-order","credit-orders-table",
    "credit-payment-dialog","credit-payment-form","credit-payment-history",
    "pdf-availability","pdf-classification","pdf-product-type","pdf-category",
    "preview-pdf","export-pdf","pdf-design-dialog","pdf-design-generate"
  ]){
    assert.equal((html.match(new RegExp('id="'+id+'"',"g"))||[]).length,1,"Expected one existing hook for "+id);
  }
  assert.match(adminJs,/function initializeSalesForm\(\)/u);
  assert.match(adminJs,/function initializeOperatingExpenses\(\)/u);
  assert.match(adminJs,/function openCreditSaleFromWallet\(\)/u);
  assert.match(adminJs,/async function generateCatalogPdf/u);
  assert.match(adminJs,/\$\("#credit-new-order"\)\?\.addEventListener\("click", openCreditSaleFromWallet\)/u);
});

test("All Admin modules remain dashboard siblings and client profile is an integrated Credits view",()=>{
  const dashboardStart=html.indexOf('<section id="dashboard"');
  const dashboardEnd=html.indexOf('</main>',dashboardStart);
  const dashboard=html.slice(dashboardStart,dashboardEnd);
  for(const module of ["home","catalog","sales","orders","expenses","credits","pdf","settings","security"]){
    assert.match(dashboard,new RegExp('<section id="admin-panel-'+module+'"[^>]*data-admin-panel="'+module+'"'));
  }
  const profile=html.match(/<section id="customer-profile-dialog"[^>]*>/u)?.[0]||"";
  assert.match(profile,/data-admin-inline-module="credits"/u);
  assert.match(profile,/data-operation-view="customer-profile"/u);
  assert.match(controller,/panel\.querySelectorAll\("\[data-operation-view\]"\)/u);
  assert.match(navigation,/panel\.hidden = panel !== activePanel/u);
  assert.match(controller,/jb:admin-inline-operation-open/u);
  assert.match(controller,/jb:admin-inline-operation-close/u);
  const pdfStart=html.indexOf('<section id="admin-panel-pdf"');
  const dashboardClose=html.lastIndexOf("</section>\n  </main>");
  assert.ok(dashboardClose>pdfStart,"PDF module must remain inside the dashboard root");
});

test("Operation menus and subviews remain touch-friendly and responsive",()=>{
  assert.match(styles,/\.admin-operation-subview-heading/u);
  assert.match(styles,/\.admin-operation-menu-intro h2\{[^}]*font-size:clamp\(20px,2\.5vw,22px\)/u);
  assert.match(styles,/\.admin-operation-back\{[^}]*min-height:44px/u);
  assert.ok(styles.includes(".admin-body .admin-operation-view[hidden]{display:none!important;}"));
  assert.match(styles,/\.catalog-module-card:focus-visible/u);
  assert.match(styles,/@media\(max-width:650px\)/u);
});


test("Settings owns global configuration and local catalog export without Security controls",()=>{
  const start=html.indexOf('id="admin-panel-settings"');
  const end=html.indexOf('id="admin-panel-security"',start);
  const panel=html.slice(start,end);
  assert.match(panel,/data-operation-view="menu"/u);
  for(const view of operationModules.settings){
    assert.match(panel,new RegExp('data-operation-view="'+view+'"'));
    assert.match(panel,new RegExp('data-operation-view="'+view+'"[^>]*hidden'));
    assert.match(panel,new RegExp('data-operation-open="'+view+'"'));
  }
  const settingsMenu=panel.slice(panel.indexOf('aria-labelledby="settings-menu-title"'),panel.indexOf('data-operation-view="currency"'));
  assert.match(settingsMenu,/data-operation-open="data"/u);
  for(const action of ["staff","audit-backups","account"]) {
    assert.doesNotMatch(settingsMenu,new RegExp('data-operation-open="'+action+'"'));
  }
  for(const id of ["currency-settings-form","accounting-base-currency","usd-to-nio-rate","currency-settings-summary","save-currency-settings","currency-settings-message","open-public-catalog","public-catalog-url","copy-public-catalog-url","catalog-settings-form","storefront-form","export-json","export-csv","verify-catalog-backup","catalog-backup-file","contact-form","contact-list"]){
    assert.equal((panel.match(new RegExp('id="'+id+'"',"g"))||[]).length,1,"Expected one settings control: "+id);
  }
  for(const id of ["remember-session-setting","logout-button","admin-security-management","admin-staff-form","admin-passkeys-card"]) {
    assert.equal(panel.includes('id="'+id+'"'),false,id+" belongs to Security");
  }
  for(const id of ["public-catalog-share","catalog-settings-card","storefront-admin-card"])assert.match(panel.slice(panel.indexOf('data-operation-view="storefront"'),panel.indexOf('data-operation-view="data"')),new RegExp(id));
  assert.match(panel.slice(panel.indexOf('data-operation-view="data"'),panel.indexOf('data-operation-view="contacts"')),/admin-backup-card/u);
  assert.match(panel.slice(panel.indexOf('data-operation-view="contacts"'),panel.length),/contact-form/u);
});

test("Security and Users owns its own panel, subviews, session controls and encrypted audit backups",()=>{
  const start=html.indexOf('id="admin-panel-security"');
  const end=html.indexOf('id="product-editor"',start);
  const panel=html.slice(start,end);
  assert.match(panel,/data-admin-panel="security"/u);
  for(const view of ["security-menu","audit-backups","staff","account"]){
    assert.match(panel,new RegExp('data-operation-view="'+view+'"'));
  }
  const menu=panel.slice(panel.indexOf('data-operation-view="security-menu"'),panel.indexOf('data-operation-view="audit-backups"'));
  for(const action of ["staff","audit-backups","account"])assert.match(menu,new RegExp('data-operation-open="'+action+'"'));
  assert.doesNotMatch(menu,/data-operation-open="data"/u);
  const backup=panel.slice(panel.indexOf('data-operation-view="audit-backups"'),panel.indexOf('data-operation-view="staff"'));
  for(const id of ["admin-security-management","admin-security-audit-list","security-backup-create","security-backup-register-form","security-backup-list"])assert.match(backup,new RegExp('id="'+id+'"'));
  const account=panel.slice(panel.indexOf('data-operation-view="account"'));
  for(const id of ["logout-button","admin-passkeys-card","remember-session-setting","remember-session-setting-message"])assert.match(account,new RegExp('id="'+id+'"'));
  for(const id of ["admin-staff-form","admin-staff-list","admin-staff-audit-list"])assert.match(panel,new RegExp('id="'+id+'"'));
  assert.match(controller,/module === "security"\) return "security-menu"/u);
  assert.match(controller,/\["home", "sales", "expenses", "credits", "pdf", "settings", "security"\]/u);
  assert.match(navigation,/security: \{ panel: "security", owner: "security", operationView: "security-menu" \}/u);
});
test("Home summary is compact and separates reports into four subviews",()=>{
  const start=html.indexOf('<section id="admin-panel-home"');
  const end=html.indexOf('<section id="admin-panel-',start+35);
  const panel=html.slice(start,end);
  assert.match(panel,/data-operation-view="menu"/u);
  for(const view of ["analytics","finance","cash","inventory"]){
    assert.match(panel,new RegExp('data-operation-view="'+view+'"[^>]*hidden'));
    assert.match(panel,new RegExp('data-operation-open="'+view+'"'));
    assert.match(panel,new RegExp('data-operation-back'));
  }
  for(const id of ["stat-products","stat-published","stat-drafts","jb-analytics-root","dashboard-finance-summary","finance-consolidated-summary","cash-register-open-form","inventory-stock-alerts","inventory-intelligence-table","stock-movements-table"]){
    assert.match(panel,new RegExp(id));
  }
  assert.match(panel,/Privacidad y uso de datos/u);
  assert.doesNotMatch(panel,/<small><\/small>/u);
  assert.match(controller,/\["home", "sales", "expenses", "credits", "pdf", "settings", "security"\]/u);
  assert.match(controller,/jb:admin-operation-view-change/u);
});

test("Catalog owns combo configuration while Logistics owns delivery and after-sales",()=>{
  const catalogStart=html.indexOf('id="admin-panel-catalog"');
  const productEditorStart=html.indexOf('id="product-editor"',catalogStart);
  const ordersStart=html.indexOf('id="admin-panel-orders"');
  const financeStart=html.indexOf('id="admin-panel-expenses"');
  assert.ok(productEditorStart>catalogStart,"Product editor follows the catalog module");
  const catalog=html.slice(catalogStart,productEditorStart);
  const logistics=html.slice(ordersStart,financeStart);
  assert.match(catalog,/id="catalog-bundles-view"[^>]*data-catalog-view="bundles"/u);
  assert.match(catalog,/id="commerce-bundle-form"/u);
  assert.match(catalog,/id="commerce-bundles-message"/u);
  assert.doesNotMatch(logistics,/commerce-bundle-form|commerce-bundle-product|commerce-bundle-list/u);
  assert.match(logistics,/public-orders-settings-group/u);
  assert.match(logistics,/id="delivery-settings"/u);
  assert.match(logistics,/id="commerce-after-sales-form"/u);
  assert.match(logistics,/id="commerce-after-sales-list"/u);
  assert.match(logistics,/id="commerce-after-sales-refresh"/u);
});

test("Bundle API loads are isolated from the Orders and Logistics routes",()=>{
  const bundleStart=commerce.indexOf("async function refreshBundles");
  const afterSalesStart=commerce.indexOf("async function refreshAfterSales");
  const bundleFormStart=commerce.indexOf('$("#commerce-bundle-form")');
  assert.ok(bundleStart>=0&&afterSalesStart>bundleStart&&bundleFormStart>afterSalesStart);
  const bundleLoader=commerce.slice(bundleStart,afterSalesStart);
  const afterSalesLoader=commerce.slice(afterSalesStart,bundleFormStart);
  assert.match(bundleLoader,/loadProducts\(\)[\s\S]*?loadBundles\(\)/u);
  assert.doesNotMatch(bundleLoader,/loadOrders|loadCases|after-sales/u);
  assert.match(afterSalesLoader,/loadOrders\(\)[\s\S]*?loadCases\(\)/u);
  assert.doesNotMatch(afterSalesLoader,/loadProducts|loadBundles|commerce\/bundles/u);
  assert.match(commerce,/const route=event\.detail\?\.route;[\s\S]*?route==="catalog"[\s\S]*?refreshBundles/u);
  assert.match(commerce,/const route=event\.detail\?\.route;[\s\S]*?route==="orders"\|\|route==="logistics"[\s\S]*?refreshAfterSales/u);
});

test("Analytics data loads only when the Reports route and analytics subview are active",()=>{
  assert.match(analytics,/const maybeLoad = \(\) => \{/u);
  assert.match(analytics,/!dashboard\.hidden[\s\S]*home && !home\.hidden[\s\S]*analyticsView && !analyticsView\.hidden/u);
  assert.match(analytics,/observer\.observe\(analyticsView, \{ attributes: true, attributeFilter: \["hidden"\] \}\)/u);
  assert.match(analytics,/event\.detail\?\.route === "reports"/u);
  assert.match(analytics,/event\.detail\?\.module === "home" && event\.detail\?\.view === "analytics"/u);
  assert.doesNotMatch(analytics,/event\.detail\?\.route === "inventory"/u);
});

test("Bank account options are deferred until a payment workflow asks for them",()=>{
  assert.match(bank,/event\.detail\?\.route === "sales"/u);
  assert.match(bank,/target\.value === "transfer"[\s\S]*?loadAccountOptions\(\)/u);
  assert.doesNotMatch(bank,/syncAllPaymentSelectors\(\);\s*loadAccountOptions\(\)\.catch/u);
});


test("Payment reconciliation belongs to Finance and no longer sits inside Logistics",()=>{
  const financeStart=html.indexOf('id="admin-panel-expenses"');
  const homeStart=html.indexOf('id="admin-panel-home"',financeStart);
  const ordersStart=html.indexOf('id="admin-panel-orders"');
  const finance=html.slice(financeStart,homeStart);
  const orders=html.slice(ordersStart,financeStart);
  assert.match(finance,/data-operation-view="reconciliation"/u);
  assert.match(finance,/id="payment-reconciliation"/u);
  assert.match(finance,/data-operation-open="reconciliation"/u);
  assert.doesNotMatch(orders,/id="payment-reconciliation"/u);

});

test("PWA shell precaches the operation controller and rotates its shell cache",()=>{
  assert.match(html,/admin-operations-navigation\.js\?v=20261221-security-panel-v3/u);
  assert.match(worker,/perfumeria-jb-admin-shell-v121/u);
  assert.match(worker,/"\/assets\/admin-operations-navigation\.js"/u);
  assert.match(worker,/"\/assets\/admin-public-orders\.js"/u);
  assert.match(worker,/cache\.addAll\(STATIC_ASSETS\)/u);
});
