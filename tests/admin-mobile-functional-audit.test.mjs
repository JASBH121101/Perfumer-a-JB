import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const audit = await readFile(new URL("../scripts/audit-admin-mobile-functional.mjs", import.meta.url), "utf8");
const performancePreview = await readFile(new URL("../scripts/performance-preview-server.mjs", import.meta.url), "utf8");
const pushCss = await readFile(new URL("../public/assets/admin-push-notifications.css", import.meta.url), "utf8");
const mobilePwaCss = await readFile(new URL("../public/assets/admin-mobile-pwa.css", import.meta.url), "utf8");
const pushJs = await readFile(new URL("../public/assets/admin-push-notifications.js", import.meta.url), "utf8");
const adminScript = await readFile(new URL("../public/assets/admin-v2.js", import.meta.url), "utf8");
const productWizard = await readFile(new URL("../public/assets/admin-product-wizard.js", import.meta.url), "utf8");
const adminHtml = await readFile(new URL("../public/admin/index.html", import.meta.url), "utf8");
const creativeAudit = await readFile(new URL("../scripts/lib/audit-admin-creative-studio.mjs", import.meta.url), "utf8");
const publicOrdersModule = await readFile(new URL("../public/assets/admin-public-orders.js", import.meta.url), "utf8");
const deliverySettingsModule = await readFile(new URL("../public/assets/admin-delivery-settings.js", import.meta.url), "utf8");
const locationsModule = await readFile(new URL("../public/assets/admin-locations.js", import.meta.url), "utf8");
const qaWorkflow = await readFile(new URL("../.github/workflows/jb-expert-qa.yml", import.meta.url), "utf8");
const apiSmokeWorkflow = await readFile(new URL("../.github/workflows/api-smoke-diagnostics.yml", import.meta.url), "utf8");
const projectTestsWorkflow = await readFile(new URL("../.github/workflows/project-tests.yml", import.meta.url), "utf8");

test("Location success feedback is set only after the full refresh for every mutation", () => {
  const loadStart = locationsModule.indexOf("async function loadAll(");
  const transitionStart = locationsModule.indexOf("async function transition(");
  const branchStart = locationsModule.indexOf('$("#location-branch-form").addEventListener("submit"');
  const warehouseStart = locationsModule.indexOf('$("#location-warehouse-form").addEventListener("submit"');
  const transferStart = locationsModule.indexOf('$("#location-transfer-add-item").addEventListener("click"');
  const loadAll = locationsModule.slice(loadStart, transitionStart);
  const transition = locationsModule.slice(transitionStart, branchStart);
  const branch = locationsModule.slice(branchStart, warehouseStart);
  const warehouse = locationsModule.slice(warehouseStart, transferStart);
  const transfer = locationsModule.slice(transferStart);

  assert.ok(loadAll.indexOf("await loadStock()") < loadAll.indexOf("setMessage(successMessage)"),
    "The success message must follow all refresh work, including stock.");
  assert.match(loadAll, /return true;/u);
  assert.match(loadAll, /return false;/u);
  assert.match(transition, /await loadAll\(action === "dispatch" \? "Transferencia despachada\." :[\s\S]*?"Recepción registrada\." : "Transferencia cancelada\."\)/u);
  assert.match(branch, /await loadAll\("Sucursal creada con su bodega principal\."\)/u);
  assert.match(warehouse, /await loadAll\("Bodega creada\. Ingresá existencias mediante una transferencia\."\)/u);
  assert.match(transfer, /await loadAll\("Transferencia creada\. Las cantidades quedaron reservadas en origen\."\)/u);
});

test("Locations refresh click does not pass the DOM event as a success message", () => {
  assert.match(locationsModule, /\$\("#locations-refresh"\)\.addEventListener\("click",\s*\(\)\s*=>\s*loadAll\(\)\);/u);
  assert.doesNotMatch(locationsModule, /\$\("#locations-refresh"\)\.addEventListener\("click",\s*loadAll\s*\);/u);
});

test("Mobile CRUD and catalog settings audits enter the new Products subview before accessing product controls", async () => {
  const mobileAudit = await readFile(new URL("../scripts/audit-admin-mobile-functional.mjs", import.meta.url), "utf8");
  const catalogAudit = await readFile(new URL("../scripts/audit-admin-catalog-settings.mjs", import.meta.url), "utf8");
  assert.match(mobileAudit, /data-catalog-open="products"/u);
  assert.match(mobileAudit, /data-catalog-open="products"[\s\S]*?locator\("#catalog-products-view"\)\.waitFor\(\{\s*state:\s*"visible"\s*\}\)/u);
  assert.match(catalogAudit, /data-catalog-open="products"/u);
  assert.match(catalogAudit, /data-catalog-open="products"[\s\S]*?locator\("#catalog-products-view"\)\.waitFor\(\{\s*state:\s*"visible"\s*\}\)/u);
});

test("Admin mobile functional audit is confined to local synthetic preview", () => {
  assert.match(audit, /127\.0\.0\.1","localhost/);
  assert.match(audit, /isolated local preview/);
  assert.match(audit, /__qa\/reset-products/);
  assert.match(audit, /navigateModule\("settings"\)/u);
  assert.match(audit, /#logout-button/);
  assert.match(audit, /Synthetic product dataset is isolated and empty/);
  assert.match(audit, /serviceWorkers:"block"/);
  assert.match(audit, /acceptDownloads:true/);
  assert.match(audit, /Synthetic-Password-123!/);
  assert.ok(audit.includes("Only explicit authenticated synthetic auth, CRUD, sales, public-order, inventory and settings writes may mutate in this audit"));
  assert.match(audit, /categories.*status/);
  assert.match(audit, /customers.*status/);
  assert.match(audit,/contactWrites=result\.apiMutations\.filter\(item=>item\.path==="\/api\/admin\/contacts"\)/u);
  assert.match(audit,/catalogSettingsWrites=result\.apiMutations\.filter\(item=>item\.path==="\/api\/admin\/catalog-settings"\)/u);
  assert.match(audit,/storefrontSettingsWrites=result\.apiMutations\.filter\(item=>item\.path==="\/api\/admin\/storefront-settings"\)/u);
  assert.ok(audit.includes("Installment writes must use the synthetic owner session"));
  assert.ok(audit.includes("Operating expense create must use the synthetic owner session"));
  assert.ok(audit.includes("Operating expense delete must use the synthetic owner session"));
  assert.ok(audit.includes("Operating expense create must use the synthetic owner session"));
  assert.ok(audit.includes("Operating expense delete must use the synthetic owner session"));
  assert.match(audit, /#credit-new-order/);
  assert.match(audit, /Credits shortcut must preselect credit as the payment type/);
  assert.match(audit, /credit-payment-history/);
  assert.match(audit, /Successful product update must use the synthetic owner session/);
  assert.match(audit, /Successful product deletion must use the synthetic owner session/);
  assert.match(audit, /Unauthenticated PUT must return HTTP 401/);
  assert.match(audit, /Unauthenticated DELETE must return HTTP 401/);
});

test("Contacts, catalog and storefront writes stay inside the synthetic local preview", async () => {
  const preview = await readFile(new URL("../scripts/performance-preview-server.mjs", import.meta.url), "utf8");
  assert.match(preview, /request\.method === "POST" && pathname === "\/api\/admin\/contacts"[\s\S]{0,180}?isSyntheticAdminRequest\(request\)/u);
  assert.match(preview, /request\.method === "PUT" && pathname === "\/api\/admin\/catalog-settings"[\s\S]{0,180}?isSyntheticAdminRequest\(request\)/u);
  assert.match(preview, /request\.method === "PUT" && pathname === "\/api\/admin\/storefront-settings"[\s\S]{0,180}?isSyntheticAdminRequest\(request\)/u);
  assert.match(preview, /Catalog configuration writes are synthetic and isolated to this preview process/u);
  assert.match(preview, /Storefront settings is also a synthetic, in-memory write; no Neon\/R2 access/u);
});

test("Customer edit action opens the correct form view and its cancel action resets the draft", () => {
  const start=adminScript.indexOf("function editCustomer(customer)");
  const end=adminScript.indexOf("async function setCustomerActive",start);
  const handler=adminScript.slice(start,end);
  assert.match(handler,/jb:admin-operation-open/u);
  assert.match(handler,/module:\s*"credits",\s*view:\s*"customer-form"/u);
  assert.match(audit,/locator\("\[data-edit-customer\]"\)/u);
  assert.match(audit,/locator\("#cancel-customer-edit"\)\.click\(\)/u);
  assert.match(audit,/Customer edit opens its form/u);
});

test("Mobile audit treats an operation menu as a destination state, not as an opener", () => {
  const start=audit.indexOf("const openOperationView=async");
  const end=audit.indexOf("const openProductDeleteAction",start);
  const helper=audit.slice(start,end);
  const menuGuard=helper.indexOf("if(isOperationMenu(view))return;");
  const openerLookup=helper.indexOf("const opener=panel.locator");
  assert.ok(menuGuard>=0,"The helper must recognize a requested menu state.");
  assert.ok(openerLookup>menuGuard,"The menu-state guard must run before searching for an operation-open control.");
  assert.match(audit,/openOperationView\("expenses","menu"\)/u);
  assert.match(audit,/openOperationView\("settings","menu"\)/u);
});

test("Payment reconciliation remains a child operation of the Finance panel", () => {
  const panelStart=adminHtml.indexOf('<section id="admin-panel-expenses"');
  const reconciliation=adminHtml.indexOf('data-operation-view="reconciliation"',panelStart);
  const nextPanel=adminHtml.indexOf('<section id="admin-panel-home"',panelStart);
  assert.ok(panelStart>=0&&reconciliation>panelStart&&nextPanel>reconciliation,
    "Finance reconciliation must be declared between the Finance panel opening and the next Admin panel.");
  const beforeReconciliation=adminHtml.slice(panelStart,reconciliation);
  const sectionDepth=[...beforeReconciliation.matchAll(/<section\b[^>]*>|<\/section>/gu)]
    .reduce((depth,match)=>match[0].startsWith("</")?depth-1:depth+1,0);
  assert.equal(sectionDepth,1,
    "Exactly the Finance panel must remain open before its reconciliation subview is declared.");
  assert.match(adminHtml.slice(reconciliation,nextPanel),/id="finance-reconciliation-title"/u);
});

test("Both Home inventory shortcuts are independently audited", () => {
  assert.ok(audit.includes("const inventoryOpeners=homePanel.locator"));
  assert.ok(audit.includes("await inventoryOpeners.count(),2"));
  assert.ok(audit.includes("inventoryOpeners.nth(index).click()"));
  assert.ok(audit.includes("Inventory shortcut "));
});

test("Home navigation, local QR/backup controls and security read-only refreshes are exercised", () => {
  for(const phrase of [
    "Home shortcut opens ",
    "Locations refresh and per-warehouse stock query render read-only synthetic fixtures",
    "Public catalog QR generates an SVG locally and its download button saves a valid SVG file",
    "Security staff refresh button reloads the synthetic staff directory",
    "Security audit refresh button reloads read-only synthetic events",
    "Passkey refresh button reloads the empty local credential list",
  ]) assert.ok(audit.includes(phrase),"Missing button interaction evidence: "+phrase);
  assert.match(audit,/waitForEvent\("filechooser"\)/u);
  assert.match(audit,/validJsonChooser\.setFiles/u);
  assert.match(audit,/validCsvChooser\.setFiles/u);
  assert.match(audit,/invalidJsonChooser\.setFiles/u);
  assert.match(audit,/\.admin-home-secondary/u);
});

test("Home quick-create and Admin auxiliary refresh controls have real browser assertions", () => {
  assert.match(productWizard,/admin-quick-new-product[\s\S]*?data-admin-nav="catalog"[\s\S]*?data-catalog-open="products"[\s\S]*?#new-product/u);
  assert.match(audit,/Home quick-create navigates into Catalog, opens the full-page product editor and restores Products on return/u);
  assert.match(audit,/Tapping the mobile navigation backdrop closes the drawer/u);
  assert.match(audit,/Public orders refresh button completes a read-only GET/u);
  assert.match(audit,/After-sales refresh button completes both synthetic read-only loads/u);
  assert.match(audit,/operating-expense-payment-close/u);
  assert.match(audit,/PDF design top close button dismisses the dialog/u);
  assert.match(audit,/PDF Vista previa opens a rendered catalog preview/u);
  assert.match(audit,/Locations refresh and per-warehouse stock query/u);
  assert.match(audit,/Public catalog QR generates an SVG locally/u);
});

test("Functional audit covers sixteen logical routes, full-page views, forms, PDF and exports", () => {
  for (const name of ["home","catalog","organization","promotions","purchases","inventory","sales","orders","logistics","customers","credits","finance","reports","settings","security","creative"]) assert.ok(audit.includes('"'+name+'"'));
  assert.match(audit, /44px minimum touch targets/);
  assert.match(audit, /\.admin-nav \[data-admin-nav\]/);
  assert.ok(audit.includes('.admin-nav [data-admin-nav="${section}"]'));
  assert.match(audit, /Product editor opens, closes, reopens and closes with Escape/i);
  assert.match(audit, /fieldsUseDocumentFlow/);
  assert.match(audit, /footerWithinEditor/);
  assert.ok(audit.includes("documentCanScroll:document.scrollingElement.scrollHeight>document.scrollingElement.clientHeight+24"));
  assert.match(audit, /editor.getAttribute\("role"\),"region"/);
  assert.match(audit, /editor.getAttribute\("data-catalog-view"\),"product-editor"/);
  assert.match(audit, /panelUsesDocumentFlow:scrollStyle.position!=="fixed"&&scrollStyle.overflowY==="visible"/);
  assert.ok(audit.includes("documentCanScroll:document.scrollingElement.scrollHeight>document.scrollingElement.clientHeight+24"));
  assert.match(audit, /editor.getAttribute\("role"\),"region"/);
  assert.match(audit, /editor.getAttribute\("data-catalog-view"\),"product-editor"/);
  assert.match(audit, /PDF preview opens accessible design dialog/);
  assert.match(audit, /JSON backup downloads a valid schema document/);
  assert.match(audit, /CSV export downloads the expected column header/);
  assert.match(audit, /JSON backup validation reads the file locally/);
  assert.match(audit, /CSV validation reads the file locally/);
  assert.match(audit, /Invalid backup is rejected locally/);
  assert.match(audit, /must not write to the API/);
  assert.match(audit, /Logout clears the synthetic session/);
  assert.match(audit, /Admin login keeps the user on the login screen and shows the API error for invalid credentials/u);
  assert.match(audit, /Synthetic preview authenticates through the visible Admin login form before opening the dashboard/u);
  assert.ok(audit.includes("Authenticated session survives reload and is revalidated through /api/auth/me"));
  assert.match(audit, /External requests were observed/);
  assert.match(audit, /Runtime errors \(including unexpected HTTP responses\):/);
  assert.match(audit, /expectedApiResponses\.some\(item=>item\.method==="POST"&&item\.path==="\/api\/admin\/products"&&item\.status===401\)/);
  assert.match(audit, /expectedApiResponses\.some\(item=>item\.method==="POST"&&item\.path==="\/api\/admin\/products"&&item\.status===422\)/);
  assert.match(audit, /expectedNetworkConsoleErrors/);
  assert.match(audit, /expectedBootstrapFailure/);
  assert.match(audit, /json\.metadata\.productCount,json\.catalog\.products\.length/);
  assert.match(audit, /QA Perfume Create Success/);
  assert.match(audit, /QA Perfume CRUD Edited/);
  assert.match(audit, /Product update failure preserves the editor/);
  assert.match(audit, /Canceling product deletion preserves the record/);
  assert.match(audit, /Successful DELETE followed by refresh failure/);
  assert.match(audit, /QA Body Mist Create Success/);
  assert.match(audit, /QA Simulated Refresh Failure/);
});


test("Synthetic Admin audit explicitly leaves real authentication and production sales persistence pending", () => {
  assert.match(audit, /authMode:"synthetic-local-fixture"/u);
  assert.match(audit, /realOwnerAuthentication:"PENDING"/u);
  assert.match(audit, /productionSalesPersistence:"PENDING"/u);
  assert.match(audit, /uiWithSyntheticFixtures:"PENDING"/u);
  assert.match(audit, /result\.certification\.uiWithSyntheticFixtures="PASS"/u);
  assert.match(audit, /Login password visibility works independently of the main Admin module/u);
});

test("Admin login is exercised through the real visible form without a pre-seeded browser session", () => {
  assert.ok(audit.includes("Wrong-Password-123!"));
  assert.ok(audit.includes('data-visibility-target="login-secret"'));
  assert.ok(audit.includes("Credenciales inválidas en laboratorio."));
  assert.ok(audit.includes("sessionStorage.getItem(\"jb_session_token\")"));
  assert.ok(audit.includes("Synthetic-Password-123!"));
  assert.equal(audit.includes('sessionStorage.setItem("jb_session_token", "synthetic-qa-session")'), false);
  assert.equal(audit.includes("Synthetic owner session must exist before Admin makes authenticated supplier/procurement reads"), false);
  assert.ok(audit.includes('page.locator(\'#login-form button[type="submit"]\').click()'));
});

test("Local preview runtime config does not inject a synthetic owner session", async () => {
  const preview = await readFile(new URL("../scripts/performance-preview-server.mjs", import.meta.url), "utf8");
  const configRoute=preview.slice(preview.indexOf('if (pathname === "/assets/runtime-config.js")'),preview.indexOf('if (pathname.startsWith("/api/"))'));
  assert.ok(configRoute.includes("window.PERFUMERIA_CONFIG"));
  assert.equal(configRoute.includes("sessionStorage.setItem('jb_session_token'"), false);
});

test("Admin setup and bootstrap recovery guard the returned owner session and restore the login screen after load failure", () => {
  assert.ok(adminScript.includes('api("/api/admin/bootstrap-data",{timeoutMs:15000})'));
  assert.ok(adminScript.includes('const setupResult=await api("/api/auth/setup",{method:"POST",timeoutMs:15000,body:JSON.stringify({'));
  assert.ok(adminScript.includes("setupResult?.owner"));
  assert.ok(adminScript.includes("readAdminSessionToken()"));
  assert.ok(adminScript.includes("showLogin();"));
  assert.ok(adminScript.includes("El acceso se creó correctamente, pero el panel no pudo cargar."));
});

test("Required forms are validated only while their containing UI is visible", () => {
  const categoryCheck=audit.indexOf("const categoryValid=");
  const categoryNav=audit.lastIndexOf('navigateModule("catalog")',categoryCheck);
  assert.ok(categoryNav>=0&&categoryNav<categoryCheck,"Category validation must occur after opening the catalog module");
  const contactCheck=audit.indexOf("const contactValid=");
  const contactExpand=audit.lastIndexOf("contactDetails.locator",contactCheck);
  assert.ok(contactExpand>=0&&contactExpand<contactCheck,"Contact validation must occur after expanding its settings details");
});

test("CSV export audit accounts for the UTF-8 BOM before checking the schema header", () => {
  assert.ok(audit.includes('csv.startsWith("\\uFEFF"+csvHeader)'));
  assert.ok(audit.includes('replace(/^\\uFEFF/u,"")'));
  assert.ok(adminScript.includes('"\\uFEFF"+content'));
  assert.ok(adminScript.includes("exportProductsCSV(data.products)"));
});

test("Admin username validation pattern is compatible with modern RegExp v mode", () => {
  const usernameInputs=[...adminHtml.matchAll(/<input\b[^>]*\bname="username"[^>]*>/gu)].map(match=>match[0]);
  const patterns=usernameInputs.map(input=>/pattern="([^"]+)"/u.exec(input)?.[1]).filter(Boolean);
  assert.equal(patterns.length,3,"Setup, login and staff creation must define the username pattern");
  for(const pattern of patterns)assert.doesNotThrow(()=>new RegExp(pattern,"v"));
});

test("Admin mobile functional audit parses as valid Node ESM", () => {
  execFileSync(process.execPath, ["--check", fileURLToPath(new URL("../scripts/audit-admin-mobile-functional.mjs", import.meta.url))], { stdio: "pipe" });
});

test("Admin product editor formats gross margin and restores focus without recursion", () => {
  assert.match(adminScript, /function formatGrossMargin\(salePrice,cost\)/);
  assert.match(adminScript, /\(sale-purchase\)\/sale/);
  assert.match(adminScript, /function restoreProductEditorFocus\(\)\s*\{\s*const target=editorReturnFocus;/);
  assert.doesNotMatch(adminScript, /function restoreProductEditorFocus\(\)\s*\{\s*restoreProductEditorFocus\(\);/);
});


test("Admin uses one shared, browser-safe transfer contract for backup exports and verification", () => {
  assert.match(adminScript, /loadCatalogTransferModule/);
  assert.match(adminScript, /exportCatalogJSON: serializeCatalog/);
  assert.match(adminScript, /exportProductsCSV\(data\.products\)/);
  assert.match(adminScript, /importCatalogJSON\(contents\)/);
  assert.match(adminScript, /importProductsCSV\(contents\)/);
  assert.match(adminScript, /Solo se verificó su contenido; no se restauró ni modificó ningún dato/);
  assert.match(adminHtml, /id="verify-catalog-backup"/);
  assert.match(adminHtml, /id="catalog-backup-file"/);
  assert.match(adminHtml, /accept="\.json,\.csv,application\/json,text\/csv"/);
});

test("Browser audit exercises cart orders, credit balances, stock ledger and generated PDF flows", () => {
  for (const phrase of [
    "Editing product stock creates a visible positive adjustment",
    "Cart blocks quantities above stock before the order can be submitted",
    "Synthetic order API independently rejects an over-stock cart",
    "Cash cart records the discounted order total, costs, expenses and stock deduction once",
    "Customer directory creates a customer through the synthetic preview API",
    "Credit order links one customer to two distinct products, applies the duo discount once, collects the initial payment, and preserves revenue/inventory consistency",
    "Financial ledger reconciles cash and credit orders, discounts, costs, expenses, receivables, split payment methods and every product stock movement",
    "Final settlement reconciles customer collections to the order total without changing revenue, profit or inventory",
    "Dashboard current inventory value, units, potential revenue and gross profit reconcile with product stock and fit the mobile viewport",
    "Expanded inventory charts remain legible and within mobile viewport bounds",
    "Credit payment history records the initial payment and two installments, rejects overpayment, and settles the balance",
    "Inventory ledger displays initial stock, adjustment, and cash/credit order deductions",
    "PDF button creates a rendered, non-empty PDF",
  ]) assert.ok(audit.includes(phrase), "Missing browser interaction: " + phrase);
  assert.ok(audit.includes('pdfPopup.pdf({format:"A4",printBackground:true})'));
  assert.ok(audit.includes('salesWrites.filter(item=>item.method==="POST"&&Boolean(item.authorization)).length>=5'));
  assert.ok(audit.includes('customerWrites.some(item=>item.method==="POST"&&Boolean(item.authorization))'));
});


test("Financial and inventory reconciliation audit stays isolated from production", async () => {
  assert.match(audit, /\/api\/admin\/sales\/summary\?period=all/u);
  assert.match(audit, /\/api\/admin\/sales\/credit-summary/u);
  assert.match(audit, /\/api\/admin\/stock-movements/u);
  assert.match(audit, /movementNet,product\.stock/u);
  const preview = await readFile(new URL("../scripts/performance-preview-server.mjs", import.meta.url), "utf8");
  assert.match(preview, /itemCount: items\.length/u);
  assert.match(preview, /Array\.isArray\(payload\.initialPayments\)/u);
  assert.match(preview, /initialPayments\.map\(payment => \(\{/u);
  assert.match(preview, /Array\.isArray\(payload\.payments\)/u);
  assert.match(preview, /order\.payments\.unshift\(\.\.\.rows\)/u);
  assert.match(audit, /persistedCreditOrder\.itemCount,2/u);
  assert.match(audit, /totalCost,500/u);
  assert.match(audit, /grossProfit,1400/u);
  assert.match(audit, /netProfit,1324\.5/u);
  assert.match(audit, /inventory-summary-cards/u);
  assert.match(audit, /financial-inventory-dashboard-mobile\.png/u);
  assert.match(audit, /const creditSaleDetails=page\.locator\("\.sales-entry-details"\)/u);
  assert.match(audit, /page\.locator\("#credit-new-order"\)\.click\(\)/u);
  assert.match(audit, /creditSaleDetails\.evaluate\(node=>node\.open\)/u);
  assert.match(audit, /restricted to isolated local preview/u);
});

test("Browser audit permits only authenticated operating expense installment writes", () => {
  assert.ok(audit.includes('const expensePaymentWrites=expenseWrites.filter(item=>/^\\/api\\/admin\\/operating-expenses\\/[^/]+\\/payments$/u.test(item.path));'));
  assert.ok(audit.includes('assert.ok(expensePaymentWrites.some(item=>item.method==="POST"&&Boolean(item.authorization))'));
});

test("Browser audit verifies the product editor uses document flow and keeps Save reachable", () => {
  assert.match(audit, /product-form-scroll/u);
  assert.match(audit, /product-form-actions/u);
  assert.ok(audit.includes("footerOutsideScroller:actions.parentElement===form&&scroller.parentElement===form"));
  assert.match(audit, /const activeFormAction=await page\.locator\("\[data-product-wizard-next\]"\)\.isVisible\(\)/u);
  assert.ok(audit.includes('fieldsUseDocumentFlow:scrollerStyle.overflowY==="visible"&&scrollerStyle.position!=="fixed"'));
  assert.match(audit, /Product editor keeps the active step action in normal document flow and reachable by page scrolling/u);
});

test("Browser audit exercises the dashboard disclosure and local product inventory controls", () => {
  for (const selector of ["#inventory-insights", "#stock-movement-details", "#product-search", "#product-stock-filter", "#product-status-filter", "#product-sort"]) {
    assert.ok(adminHtml.includes(selector.slice(1)), "Admin markup includes " + selector);
  }
  for (const phrase of [
    'productSearch.fill("jb qa")',
    'selectOption("published")',
    'selectOption("available")',
    'selectOption("low")',
    'selectOption("out")',
    'selectOption("name-asc")',
    "Product catalogue search, stock filters, publication filters and sorting work locally",
  ]) assert.ok(audit.includes(phrase), "Browser audit covers " + phrase);
});


test("Mobile functional navigation explicitly covers sixteen logical Admin routes", () => {
  assert.ok(audit.includes('assert.equal(touchTargets.length,16,"All sixteen logical Admin routes must be present")'));
  for (const route of ["home","catalog","organization","promotions","purchases","inventory","sales","orders","logistics","customers","credits","finance","reports","settings","security","creative"]) {
    assert.ok(audit.includes(route), "Mobile functional audit covers " + route);
  }
  assert.ok(audit.includes("All sixteen logical routes navigate and expose the active ARIA state"));
});


test("Synthetic preview exposes public-order payment history as an authenticated read-only route", async () => {
  const preview = await readFile(new URL("../scripts/performance-preview-server.mjs", import.meta.url), "utf8");
  const readOnlySection = preview.slice(
    preview.indexOf("function isSyntheticReadOnlyAdminRequest"),
    preview.indexOf("function apiResponse")
  );
  assert.match(readOnlySection, /request\.method !== "GET"/u);
  assert.match(readOnlySection, /public-orders[^\n]+payments/u);
  assert.match(preview, /publicOrderPaymentsMatch = pathname\.match/u);
  assert.match(preview, /summary:\s*\{[\s\S]*?totalDueMinor,[\s\S]*?paidMinor,[\s\S]*?balanceMinor:/u);
  assert.match(preview, /payments: structuredClone\(payments\)/u);
});


test("Public-order detail loads current delivery zones before mounting the quote form", () => {
  const settingsLoad = publicOrdersModule.indexOf("await deliverySettings.load({ force: true });");
  const detailRender = publicOrdersModule.indexOf("renderDetail(currentOrder, currentReservation, currentDelivery);");
  const formRender = publicOrdersModule.indexOf("renderDeliverySection(host, order, delivery)");
  assert.ok(settingsLoad >= 0 && detailRender > settingsLoad,
    "Persisted zones and carriers must be loaded before rendering order detail");
  assert.ok(formRender > 0, "The order detail must render the delivery quote form");
  assert.match(publicOrdersModule, /deliverySettings\.zones\.filter\(entry => entry\.active\)/u);
  assert.match(publicOrdersModule, /deliverySettings\.carriers\.filter\(entry => entry\.active\)/u);
  assert.match(deliverySettingsModule, /refreshQuoteSelectors,/u);
  assert.match(publicOrdersModule, /admin-delivery-settings\.js\?v=20261226-delivery-settings-v8/u);
});



test("Only the latest concurrent public-order detail load may replace the Admin detail panel", () => {
  assert.match(publicOrdersModule, /let orderLoadSequence = 0/u);
  assert.match(publicOrdersModule, /const sequence = \+\+orderLoadSequence/u);
  const staleGuard = publicOrdersModule.indexOf("if (sequence !== orderLoadSequence || currentOrderId !== orderId) return;");
  const publishOrder = publicOrdersModule.indexOf("currentOrder = loadedOrder;");
  const publishPayments = publicOrdersModule.indexOf("currentPayments = loadedPayments;");
  assert.ok(staleGuard >= 0 && publishOrder > staleGuard && publishPayments > staleGuard,
    "A stale order request must be discarded before mutating shared order state or rendering the quote form");
  assert.match(publicOrdersModule, /orderLoadSequence \+= 1;[\s\S]*?currentOrderId = null/u,
    "Clearing the selected order must invalidate any pending detail request");
});

test("Admin mobile inbox transition audit inspects the status API response before checking the refreshed badge", () => {
  assert.match(audit, /page\.waitForResponse\(response => \{/u);
  assert.match(audit, /Order status API rejected/u);
  assert.match(audit, /Order status API response did not persist/u);
  assert.match(audit, /Admin detail did not refresh/u);
});


test("Category activation audit reads the accessible switch state after each change", async () => {
  const catalogAudit = await readFile(new URL("../scripts/audit-admin-catalog-settings.mjs", import.meta.url), "utf8");
  assert.match(catalogAudit, /getAttribute\("aria-checked"\) === "false"/u);
  assert.match(catalogAudit, /getAttribute\("aria-checked"\) === "true"/u);
  assert.match(catalogAudit, /data-toggle-category/u);
});

test("Mobile product wizard audit targets the footer action outside the active step section", () => {
  assert.ok(audit.includes('await page.locator("[data-product-wizard-next]").waitFor({state:"visible"});'));
  assert.ok(audit.includes('await page.locator("[data-product-wizard-step=\\"1\\"] [data-product-wizard-next]").waitFor') === false);
  assert.match(adminHtml, /class="form-actions product-form-actions product-wizard-actions"[\s\S]*?data-product-wizard-next hidden/u);
});

test("Admin product wizard serializes occasion checkbox groups and does not attach legacy text chips to them", () => {
  assert.match(productWizard, /checkboxFields\.filter\(node=>node\.checked\)\.map\(node=>node\.value\)\.join\(", "\)/u);
  assert.match(productWizard, /input\.type!=="text"/u);
  assert.doesNotMatch(productWizard, /timesOfDay:\["Día","Noche","Oficina","Citas","Diario","Eventos"\]/u);
  assert.match(audit, /input\[name="attribute:timesOfDay"\]\[value="Diario"\]'/u);
  assert.match(audit, /input\[name="attribute:timesOfDay"\]\[value="Oficina \/ Trabajo"\]'/u);
  assert.ok(audit.includes("Ocasión: Diario, Oficina / Trabajo"));
});

test("Credit settlement audit verifies Pendientes and Pagados as separate portfolio views", () => {
  assert.ok(audit.includes('await page.locator(\'[data-credit-orders-filter="pending"]\').click();'));
  assert.ok(audit.includes('assert.equal(await page.locator(\'#credit-orders-table tr\').filter({hasText:"QA Credit Customer"}).count(),0'));
  assert.ok(audit.includes('await page.locator(\'[data-credit-orders-filter="settled"]\').click();'));
  assert.ok(audit.includes('The final installment must appear with zero balance in Pagados'));
  assert.ok(adminScript.includes("groupCreditOrdersByCustomer(creditOrders)"));
  assert.ok(adminScript.includes('filterCreditAccounts(accounts,"pending")'));
  assert.ok(adminScript.includes('filterCreditAccounts(accounts,"settled")'));
  assert.ok(adminScript.includes("credit-account-sale__heading"));
  assert.ok(adminScript.includes("data-credit-customer-profile"));
});


test("Admin functional audit opens Settings data and Security account subviews through their owning routes", () => {
  assert.match(audit, /await navigateModule\("settings"\);\s*await openOperationView\("settings","data"\)/u);
  assert.equal((audit.match(/await navigateModule\("security"\);\s*await openOperationView\("security","account"\)/gu) || []).length, 2);
  assert.doesNotMatch(audit, /openOperationView\("settings","account"\)/u);
  const settingsStart = adminHtml.indexOf('<section id="admin-panel-settings"');
  const securityStart = adminHtml.indexOf('<section id="admin-panel-security"');
  assert.ok(settingsStart >= 0 && securityStart > settingsStart, "Settings and Security must remain distinct physical panels");
  const settingsPanel = adminHtml.slice(settingsStart, securityStart);
  const securityPanel = adminHtml.slice(securityStart);
  assert.match(settingsPanel, /data-operation-view="data"/u);
  assert.match(securityPanel, /data-operation-view="account"/u);
});

  
test("Admin functional audit captures persistent per-button click evidence and reports uncovered controls honestly", () => {
  assert.match(audit, /__jb_qa_admin_button_click_trace_v1/u);
  assert.match(audit, /document\.addEventListener\("click"/u);
  assert.match(audit, /buttonAudit=await page\.evaluate/u);
  assert.match(audit, /staticButtonCount/u);
  assert.match(audit, /activeUnclickedCount/u);
  assert.match(audit, /RESULT_VERIFIED/u);
  assert.match(audit, /CLICKED_RESULT_PENDING/u);
  assert.match(audit, /DISABLED_BOUNDARY_VALIDATED/u);
  assert.match(audit, /PENDING_BUTTON_RESULT_ASSERTIONS/u);
  assert.match(audit, /PASS_WITH_UNEXERCISED_ALTERNATIVES/u);
  assert.match(audit, /__jb_qa_admin_button_inventory_v1/u);
  assert.match(audit, /new MutationObserver/u);
  assert.match(audit, /observedButtonCount/u);
  assert.match(audit, /finalDomButtonCount/u);
  assert.match(audit, /everVisibleEnabled&&entry.clickCount===0/u);
  assert.match(audit, /NEVER_VISIBLE_IN_AUDIT/u);
  assert.match(audit, /-button-matrix\.json/u);
  assert.match(audit, /result\.certification\.buttons=result\.buttonAudit\.status/u);
  assert.match(audit, /result\.buttonAudit\.status\)/u);
  assert.match(audit, /unmatchedClicks\.length===0/u);
});


test("Button audit identity remains stable when navigation initialization and state labels change", () => {
  assert.match(audit, /volatileDataAttributes=new Set\(\["data-admin-nav-initialized","data-active","data-next-active"\]\)/u);
  assert.match(audit, /const semanticIdentity=stableData\|\|candidateLabel/u);
  assert.match(audit, /candidate\.form\?\.id\|\|candidate\.closest\("form"\)\?\.id/u);
  assert.equal((audit.match(/const identityBase=candidate=>/gu)||[]).length,2,
    "Initial observation and final DOM inventory must use the same stable identity function.");
});


test("Admin button matrix requires result assertions and records only verified boundary-disabled controls", () => {
  assert.ok(audit.includes("buttonResultAssertions:[]"));
  assert.ok(audit.includes("const verifyButton=async"));
  assert.ok(audit.includes("result.buttonResultAssertions.push"));
  assert.ok(audit.includes("resultAssertionCount"));
  assert.ok(audit.includes("DISABLED_BOUNDARY_VALIDATED"));
  assert.ok(audit.includes("activeUnverifiedCount"));
  assert.ok(audit.includes("creativeTraceKey"));
  assert.ok(audit.includes("creativeClickEvidence"));
  assert.ok(audit.includes("verifiedButtonClicks:creativeVerifiedKeys.size"));
  assert.ok(audit.includes("PENDING_BUTTON_RESULT_ASSERTIONS"));
  assert.ok(audit.includes("PASS_WITH_UNEXERCISED_ALTERNATIVES"));
  assert.ok(audit.includes("verificationMode:\"scenario\""));
  assert.ok(audit.includes("PASS_WITH_UNEXERCISED_ALTERNATIVES"));
  assert.ok(audit.includes('verificationMode:"scenario"'));
  assert.ok(audit.includes("qaBank.accounts"));
  assert.ok(audit.includes("qaStaff.items"));
  assert.ok(audit.includes("qaBackups.items"));
  assert.ok(audit.includes("never reach Neon, R2"));
  assert.ok(creativeAudit.includes('result.buttonBoundaryAssertions.push({layerId:item.id,action:"raise"'));
  assert.ok(creativeAudit.includes('result.buttonBoundaryAssertions.push({layerId:item.id,action:"lower"'));
});

test("Routine JB Expert QA report artifacts exclude screenshot galleries to reduce storage use", async () => {
  const workflow = await readFile(new URL("../.github/workflows/jb-expert-qa.yml", import.meta.url), "utf8");
  const reportUpload = workflow.slice(workflow.indexOf("name: Publicar reportes compactos de QA"), workflow.indexOf("name: Publicar galería visual completa bajo demanda"));
  assert.ok(reportUpload.includes("path: .jb-expert-qa/reports/**/*.json"));
  for (const evidencePath of ["admin-*-evidence", "performance-evidence", "visual-evidence", "storefront-variant-evidence", "studio-compositions"]) {
    assert.equal(reportUpload.includes(evidencePath), false, "Routine QA artifact upload must omit " + evidencePath);
  }
});


test("Credit sale and credit payment flows use an account ID present in the synthetic bank fixture", () => {
  assert.ok(audit.includes('{id:"qa-bank-nio-a",bankName:"LAFISE"'));
  assert.ok(audit.includes('option[value="qa-bank-nio-a"]'));
  assert.ok(audit.includes('selectOption("qa-bank-nio-a")'));
  assert.equal(audit.includes("qa-bank-account-nio"), false);
});

test("Live storefront measurement requires a dedicated manual opt-in in addition to full QA", () => {
  assert.ok(qaWorkflow.includes('run_live_storefront:\n        description: "Autorizar explícitamente lecturas reales de la tienda pública (Neon/R2); solo con QA completo"\n        required: false\n        default: false\n        type: boolean'));
  assert.ok(qaWorkflow.includes("if: steps.qa_scope.outputs.run_live == 'true' && github.event_name == 'workflow_dispatch' && inputs.run_full_qa && inputs.run_live_storefront"));
});


test("Production stage API smoke test requires explicit manual authorization", () => {
  assert.ok(apiSmokeWorkflow.includes('run_live_api_smoke:\n        description: "Autorizar consultas reales a Neon y creación de desafíos temporales de Passkey en stage"\n        required: false\n        default: false\n        type: boolean'));
  assert.ok(apiSmokeWorkflow.includes("if: github.event_name == 'workflow_dispatch' && inputs.run_live_api_smoke"));
});


test("Mobile Admin button sweep isolates and verifies the legacy PWA install branch", () => {
  assert.ok(audit.includes('Object.defineProperty(Navigator.prototype,"install",{configurable:true,value:undefined})'));
  assert.ok(audit.includes('assert.equal(installPromptDispatch.defaultPrevented,true'));
  assert.ok(audit.includes('assert.equal(installPromptDispatch.nativeInstallAvailable,false'));
  assert.ok(audit.includes('assert.equal(installPromptDispatch.buttonHidden,false'));
  assert.ok(audit.includes('window.__jbMobilePwaPromptCalls'));
  assert.ok(audit.includes('assert.equal(await page.evaluate(()=>window.__jbMobilePwaPromptCalls||0),1'));
  assert.match(audit, /PWA install control handles the synthetic accepted legacy install prompt/u);
});

test("Contacts, catalog and storefront writes stay inside the synthetic local preview", async () => {
  const preview = await readFile(new URL("../scripts/performance-preview-server.mjs", import.meta.url), "utf8");
  assert.match(preview, /request\.method === "POST" && pathname === "\/api\/admin\/contacts"[\s\S]{0,180}?isSyntheticAdminRequest\(request\)/u);
  assert.match(preview, /request\.method === "PUT" && pathname === "\/api\/admin\/catalog-settings"[\s\S]{0,180}?isSyntheticAdminRequest\(request\)/u);
  assert.match(preview, /request\.method === "PUT" && pathname === "\/api\/admin\/storefront-settings"[\s\S]{0,180}?isSyntheticAdminRequest\(request\)/u);
  assert.match(preview, /Catalog configuration writes are synthetic and isolated to this preview process/u);
  assert.match(preview, /Storefront settings is also a synthetic, in-memory write; no Neon\/R2 access/u);
});

test("Customer edit action opens the correct form view and its cancel action resets the draft", () => {
  const start=adminScript.indexOf("function editCustomer(customer)");
  const end=adminScript.indexOf("async function setCustomerActive",start);
  const handler=adminScript.slice(start,end);
  assert.match(handler,/jb:admin-operation-open/u);
  assert.match(handler,/module:\s*"credits",\s*view:\s*"customer-form"/u);
  assert.match(audit,/locator\("\[data-edit-customer\]"\)/u);
  assert.match(audit,/locator\("#cancel-customer-edit"\)\.click\(\)/u);
  assert.match(audit,/Customer edit opens its form/u);
});

test("Mobile audit treats an operation menu as a destination state, not as an opener", () => {
  const start=audit.indexOf("const openOperationView=async");
  const end=audit.indexOf("const openProductDeleteAction",start);
  const helper=audit.slice(start,end);
  const menuGuard=helper.indexOf("if(isOperationMenu(view))return;");
  const openerLookup=helper.indexOf("const opener=panel.locator");
  assert.ok(menuGuard>=0,"The helper must recognize a requested menu state.");
  assert.ok(openerLookup>menuGuard,"The menu-state guard must run before searching for an operation-open control.");
  assert.match(audit,/openOperationView\("expenses","menu"\)/u);
  assert.match(audit,/openOperationView\("settings","menu"\)/u);
});

test("Payment reconciliation remains a child operation of the Finance panel", () => {
  const panelStart=adminHtml.indexOf('<section id="admin-panel-expenses"');
  const reconciliation=adminHtml.indexOf('data-operation-view="reconciliation"',panelStart);
  const nextPanel=adminHtml.indexOf('<section id="admin-panel-home"',panelStart);
  assert.ok(panelStart>=0&&reconciliation>panelStart&&nextPanel>reconciliation,
    "Finance reconciliation must be declared between the Finance panel opening and the next Admin panel.");
  const beforeReconciliation=adminHtml.slice(panelStart,reconciliation);
  const sectionDepth=[...beforeReconciliation.matchAll(/<section\b[^>]*>|<\/section>/gu)]
    .reduce((depth,match)=>match[0].startsWith("</")?depth-1:depth+1,0);
  assert.equal(sectionDepth,1,
    "Exactly the Finance panel must remain open before its reconciliation subview is declared.");
  assert.match(adminHtml.slice(reconciliation,nextPanel),/id="finance-reconciliation-title"/u);
});

test("Both Home inventory shortcuts are independently audited", () => {
  assert.ok(audit.includes("const inventoryOpeners=homePanel.locator"));
  assert.ok(audit.includes("await inventoryOpeners.count(),2"));
  assert.ok(audit.includes("inventoryOpeners.nth(index).click()"));
  assert.ok(audit.includes("Inventory shortcut "));
});

test("Home navigation, local QR/backup controls and security read-only refreshes are exercised", () => {
  for(const phrase of [
    "Home shortcut opens ",
    "Locations refresh and per-warehouse stock query render read-only synthetic fixtures",
    "Public catalog QR generates an SVG locally and its download button saves a valid SVG file",
    "Security staff refresh button reloads the synthetic staff directory",
    "Security audit refresh button reloads read-only synthetic events",
    "Passkey refresh button reloads the empty local credential list",
  ]) assert.ok(audit.includes(phrase),"Missing button interaction evidence: "+phrase);
  assert.match(audit,/waitForEvent\("filechooser"\)/u);
  assert.match(audit,/validJsonChooser\.setFiles/u);
  assert.match(audit,/validCsvChooser\.setFiles/u);
  assert.match(audit,/invalidJsonChooser\.setFiles/u);
  assert.match(audit,/\.admin-home-secondary/u);
});

test("Home quick-create and Admin auxiliary refresh controls have real browser assertions", () => {
  assert.match(productWizard,/admin-quick-new-product[\s\S]*?data-admin-nav="catalog"[\s\S]*?data-catalog-open="products"[\s\S]*?#new-product/u);
  assert.match(audit,/Home quick-create navigates into Catalog, opens the full-page product editor and restores Products on return/u);
  assert.match(audit,/Tapping the mobile navigation backdrop closes the drawer/u);
  assert.match(audit,/Public orders refresh button completes a read-only GET/u);
  assert.match(audit,/After-sales refresh button completes both synthetic read-only loads/u);
  assert.match(audit,/operating-expense-payment-close/u);
  assert.match(audit,/PDF design top close button dismisses the dialog/u);
  assert.match(audit,/PDF Vista previa opens a rendered catalog preview/u);
  assert.match(audit,/Locations refresh and per-warehouse stock query/u);
  assert.match(audit,/Public catalog QR generates an SVG locally/u);
});

test("Functional audit covers sixteen logical routes, full-page product editor, forms, PDF and exports", () => {
  for (const name of ["home","catalog","organization","promotions","purchases","inventory","sales","orders","logistics","customers","credits","finance","reports","settings","security","creative"]) assert.ok(audit.includes('"'+name+'"'));
  assert.match(audit, /44px minimum touch targets/);
  assert.match(audit, /\.admin-nav \[data-admin-nav\]/);
  assert.ok(audit.includes('.admin-nav [data-admin-nav="${section}"]'));
  assert.match(audit, /Product editor opens, closes, reopens and closes with Escape/i);
  assert.match(audit, /fieldsUseDocumentFlow/);
  assert.match(audit, /footerWithinEditor/);
  assert.ok(audit.includes("documentCanScroll:document.scrollingElement.scrollHeight>document.scrollingElement.clientHeight+24"));
  assert.match(audit, /editor.getAttribute\("role"\),"region"/);
  assert.match(audit, /editor.getAttribute\("data-catalog-view"\),"product-editor"/);
  assert.match(audit, /PDF preview opens accessible design dialog/);
  assert.match(audit, /JSON backup downloads a valid schema document/);
  assert.match(audit, /CSV export downloads the expected column header/);
  assert.match(audit, /JSON backup validation reads the file locally/);
  assert.match(audit, /CSV validation reads the file locally/);
  assert.match(audit, /Invalid backup is rejected locally/);
  assert.match(audit, /must not write to the API/);
  assert.match(audit, /Logout clears the synthetic session/);
  assert.match(audit, /Admin login keeps the user on the login screen and shows the API error for invalid credentials/u);
  assert.match(audit, /Synthetic preview authenticates through the visible Admin login form before opening the dashboard/u);
  assert.ok(audit.includes("Authenticated session survives reload and is revalidated through /api/auth/me"));
  assert.match(audit, /External requests were observed/);
  assert.match(audit, /Runtime errors \(including unexpected HTTP responses\):/);
  assert.match(audit, /expectedApiResponses\.some\(item=>item\.method==="POST"&&item\.path==="\/api\/admin\/products"&&item\.status===401\)/);
  assert.match(audit, /expectedApiResponses\.some\(item=>item\.method==="POST"&&item\.path==="\/api\/admin\/products"&&item\.status===422\)/);
  assert.match(audit, /expectedNetworkConsoleErrors/);
  assert.match(audit, /expectedBootstrapFailure/);
  assert.match(audit, /json\.metadata\.productCount,json\.catalog\.products\.length/);
  assert.match(audit, /QA Perfume Create Success/);
  assert.match(audit, /QA Perfume CRUD Edited/);
  assert.match(audit, /Product update failure preserves the editor/);
  assert.match(audit, /Canceling product deletion preserves the record/);
  assert.match(audit, /Successful DELETE followed by refresh failure/);
  assert.match(audit, /QA Body Mist Create Success/);
  assert.match(audit, /QA Simulated Refresh Failure/);
});


test("Synthetic Admin audit explicitly leaves real authentication and production sales persistence pending", () => {
  assert.match(audit, /authMode:"synthetic-local-fixture"/u);
  assert.match(audit, /realOwnerAuthentication:"PENDING"/u);
  assert.match(audit, /productionSalesPersistence:"PENDING"/u);
  assert.match(audit, /uiWithSyntheticFixtures:"PENDING"/u);
  assert.match(audit, /result\.certification\.uiWithSyntheticFixtures="PASS"/u);
  assert.match(audit, /Login password visibility works independently of the main Admin module/u);
});

test("Admin login is exercised through the real visible form without a pre-seeded browser session", () => {
  assert.ok(audit.includes("Wrong-Password-123!"));
  assert.ok(audit.includes('data-visibility-target="login-secret"'));
  assert.ok(audit.includes("Credenciales inválidas en laboratorio."));
  assert.ok(audit.includes("sessionStorage.getItem(\"jb_session_token\")"));
  assert.ok(audit.includes("Synthetic-Password-123!"));
  assert.equal(audit.includes('sessionStorage.setItem("jb_session_token", "synthetic-qa-session")'), false);
  assert.equal(audit.includes("Synthetic owner session must exist before Admin makes authenticated supplier/procurement reads"), false);
  assert.ok(audit.includes('page.locator(\'#login-form button[type="submit"]\').click()'));
});

test("Local preview runtime config does not inject a synthetic owner session", async () => {
  const preview = await readFile(new URL("../scripts/performance-preview-server.mjs", import.meta.url), "utf8");
  const configRoute=preview.slice(preview.indexOf('if (pathname === "/assets/runtime-config.js")'),preview.indexOf('if (pathname.startsWith("/api/"))'));
  assert.ok(configRoute.includes("window.PERFUMERIA_CONFIG"));
  assert.equal(configRoute.includes("sessionStorage.setItem('jb_session_token'"), false);
});

test("Admin setup and bootstrap recovery guard the returned owner session and restore the login screen after load failure", () => {
  assert.ok(adminScript.includes('api("/api/admin/bootstrap-data",{timeoutMs:15000})'));
  assert.ok(adminScript.includes('const setupResult=await api("/api/auth/setup",{method:"POST",timeoutMs:15000,body:JSON.stringify({'));
  assert.ok(adminScript.includes("setupResult?.owner"));
  assert.ok(adminScript.includes("readAdminSessionToken()"));
  assert.ok(adminScript.includes("showLogin();"));
  assert.ok(adminScript.includes("El acceso se creó correctamente, pero el panel no pudo cargar."));
});

test("Required forms are validated only while their containing UI is visible", () => {
  const categoryCheck=audit.indexOf("const categoryValid=");
  const categoryNav=audit.lastIndexOf('navigateModule("catalog")',categoryCheck);
  assert.ok(categoryNav>=0&&categoryNav<categoryCheck,"Category validation must occur after opening the catalog module");
  const contactCheck=audit.indexOf("const contactValid=");
  const contactExpand=audit.lastIndexOf("contactDetails.locator",contactCheck);
  assert.ok(contactExpand>=0&&contactExpand<contactCheck,"Contact validation must occur after expanding its settings details");
});

test("CSV export audit accounts for the UTF-8 BOM before checking the schema header", () => {
  assert.ok(audit.includes('csv.startsWith("\\uFEFF"+csvHeader)'));
  assert.ok(audit.includes('replace(/^\\uFEFF/u,"")'));
  assert.ok(adminScript.includes('"\\uFEFF"+content'));
  assert.ok(adminScript.includes("exportProductsCSV(data.products)"));
});

test("Admin username validation pattern is compatible with modern RegExp v mode", () => {
  const usernameInputs=[...adminHtml.matchAll(/<input\b[^>]*\bname="username"[^>]*>/gu)].map(match=>match[0]);
  const patterns=usernameInputs.map(input=>/pattern="([^"]+)"/u.exec(input)?.[1]).filter(Boolean);
  assert.equal(patterns.length,3,"Setup, login and staff creation must define the username pattern");
  for(const pattern of patterns)assert.doesNotThrow(()=>new RegExp(pattern,"v"));
});

test("Admin mobile functional audit parses as valid Node ESM", () => {
  execFileSync(process.execPath, ["--check", fileURLToPath(new URL("../scripts/audit-admin-mobile-functional.mjs", import.meta.url))], { stdio: "pipe" });
});

test("Admin product editor formats gross margin and restores focus without recursion", () => {
  assert.match(adminScript, /function formatGrossMargin\(salePrice,cost\)/);
  assert.match(adminScript, /\(sale-purchase\)\/sale/);
  assert.match(adminScript, /function restoreProductEditorFocus\(\)\s*\{\s*const target=editorReturnFocus;/);
  assert.doesNotMatch(adminScript, /function restoreProductEditorFocus\(\)\s*\{\s*restoreProductEditorFocus\(\);/);
});


test("Admin uses one shared, browser-safe transfer contract for backup exports and verification", () => {
  assert.match(adminScript, /loadCatalogTransferModule/);
  assert.match(adminScript, /exportCatalogJSON: serializeCatalog/);
  assert.match(adminScript, /exportProductsCSV\(data\.products\)/);
  assert.match(adminScript, /importCatalogJSON\(contents\)/);
  assert.match(adminScript, /importProductsCSV\(contents\)/);
  assert.match(adminScript, /Solo se verificó su contenido; no se restauró ni modificó ningún dato/);
  assert.match(adminHtml, /id="verify-catalog-backup"/);
  assert.match(adminHtml, /id="catalog-backup-file"/);
  assert.match(adminHtml, /accept="\.json,\.csv,application\/json,text\/csv"/);
});

test("Browser audit exercises cart orders, credit balances, stock ledger and generated PDF flows", () => {
  for (const phrase of [
    "Editing product stock creates a visible positive adjustment",
    "Cart blocks quantities above stock before the order can be submitted",
    "Synthetic order API independently rejects an over-stock cart",
    "Cash cart records the discounted order total, costs, expenses and stock deduction once",
    "Customer directory creates a customer through the synthetic preview API",
    "Credit order links one customer to two distinct products, applies the duo discount once, collects the initial payment, and preserves revenue/inventory consistency",
    "Financial ledger reconciles cash and credit orders, discounts, costs, expenses, receivables, split payment methods and every product stock movement",
    "Final settlement reconciles customer collections to the order total without changing revenue, profit or inventory",
    "Dashboard current inventory value, units, potential revenue and gross profit reconcile with product stock and fit the mobile viewport",
    "Expanded inventory charts remain legible and within mobile viewport bounds",
    "Credit payment history records the initial payment and two installments, rejects overpayment, and settles the balance",
    "Inventory ledger displays initial stock, adjustment, and cash/credit order deductions",
    "PDF button creates a rendered, non-empty PDF",
  ]) assert.ok(audit.includes(phrase), "Missing browser interaction: " + phrase);
  assert.ok(audit.includes('pdfPopup.pdf({format:"A4",printBackground:true})'));
  assert.ok(audit.includes('salesWrites.filter(item=>item.method==="POST"&&Boolean(item.authorization)).length>=5'));
  assert.ok(audit.includes('customerWrites.some(item=>item.method==="POST"&&Boolean(item.authorization))'));
});


test("Financial and inventory reconciliation audit stays isolated from production", async () => {
  assert.match(audit, /\/api\/admin\/sales\/summary\?period=all/u);
  assert.match(audit, /\/api\/admin\/sales\/credit-summary/u);
  assert.match(audit, /\/api\/admin\/stock-movements/u);
  assert.match(audit, /movementNet,product\.stock/u);
  const preview = await readFile(new URL("../scripts/performance-preview-server.mjs", import.meta.url), "utf8");
  assert.match(preview, /itemCount: items\.length/u);
  assert.match(preview, /Array\.isArray\(payload\.initialPayments\)/u);
  assert.match(preview, /initialPayments\.map\(payment => \(\{/u);
  assert.match(preview, /Array\.isArray\(payload\.payments\)/u);
  assert.match(preview, /order\.payments\.unshift\(\.\.\.rows\)/u);
  assert.match(audit, /persistedCreditOrder\.itemCount,2/u);
  assert.match(audit, /totalCost,500/u);
  assert.match(audit, /grossProfit,1400/u);
  assert.match(audit, /netProfit,1324\.5/u);
  assert.match(audit, /inventory-summary-cards/u);
  assert.match(audit, /financial-inventory-dashboard-mobile\.png/u);
  assert.match(audit, /const creditSaleDetails=page\.locator\("\.sales-entry-details"\)/u);
  assert.match(audit, /page\.locator\("#credit-new-order"\)\.click\(\)/u);
  assert.match(audit, /creditSaleDetails\.evaluate\(node=>node\.open\)/u);
  assert.match(audit, /restricted to isolated local preview/u);
});

test("Browser audit permits only authenticated operating expense installment writes", () => {
  assert.ok(audit.includes('const expensePaymentWrites=expenseWrites.filter(item=>/^\\/api\\/admin\\/operating-expenses\\/[^/]+\\/payments$/u.test(item.path));'));
  assert.ok(audit.includes('assert.ok(expensePaymentWrites.some(item=>item.method==="POST"&&Boolean(item.authorization))'));
});

test("Browser audit verifies the product editor uses document flow and keeps Save reachable", () => {
  assert.match(audit, /product-form-scroll/u);
  assert.match(audit, /product-form-actions/u);
  assert.ok(audit.includes("footerOutsideScroller:actions.parentElement===form&&scroller.parentElement===form"));
  assert.match(audit, /const activeFormAction=await page\.locator\("\[data-product-wizard-next\]"\)\.isVisible\(\)/u);
  assert.ok(audit.includes('fieldsUseDocumentFlow:scrollerStyle.overflowY==="visible"&&scrollerStyle.position!=="fixed"'));
  assert.match(audit, /Product editor keeps the active step action in normal document flow and reachable by page scrolling/u);
});

test("Browser audit exercises the dashboard disclosure and local product inventory controls", () => {
  for (const selector of ["#inventory-insights", "#stock-movement-details", "#product-search", "#product-stock-filter", "#product-status-filter", "#product-sort"]) {
    assert.ok(adminHtml.includes(selector.slice(1)), "Admin markup includes " + selector);
  }
  for (const phrase of [
    'productSearch.fill("jb qa")',
    'selectOption("published")',
    'selectOption("available")',
    'selectOption("low")',
    'selectOption("out")',
    'selectOption("name-asc")',
    "Product catalogue search, stock filters, publication filters and sorting work locally",
  ]) assert.ok(audit.includes(phrase), "Browser audit covers " + phrase);
});


test("Mobile functional navigation explicitly covers sixteen logical Admin routes", () => {
  assert.ok(audit.includes('assert.equal(touchTargets.length,16,"All sixteen logical Admin routes must be present")'));
  for (const route of ["home","catalog","organization","promotions","purchases","inventory","sales","orders","logistics","customers","credits","finance","reports","settings","security","creative"]) {
    assert.ok(audit.includes(route), "Mobile functional audit covers " + route);
  }
  assert.ok(audit.includes("All sixteen logical routes navigate and expose the active ARIA state"));
});


test("Synthetic preview exposes public-order payment history as an authenticated read-only route", async () => {
  const preview = await readFile(new URL("../scripts/performance-preview-server.mjs", import.meta.url), "utf8");
  const readOnlySection = preview.slice(
    preview.indexOf("function isSyntheticReadOnlyAdminRequest"),
    preview.indexOf("function apiResponse")
  );
  assert.match(readOnlySection, /request\.method !== "GET"/u);
  assert.match(readOnlySection, /public-orders[^\n]+payments/u);
  assert.match(preview, /publicOrderPaymentsMatch = pathname\.match/u);
  assert.match(preview, /summary:\s*\{[\s\S]*?totalDueMinor,[\s\S]*?paidMinor,[\s\S]*?balanceMinor:/u);
  assert.match(preview, /payments: structuredClone\(payments\)/u);
});


test("Public-order detail loads current delivery zones before mounting the quote form", () => {
  const settingsLoad = publicOrdersModule.indexOf("await deliverySettings.load({ force: true });");
  const detailRender = publicOrdersModule.indexOf("renderDetail(currentOrder, currentReservation, currentDelivery);");
  const formRender = publicOrdersModule.indexOf("renderDeliverySection(host, order, delivery)");
  assert.ok(settingsLoad >= 0 && detailRender > settingsLoad,
    "Persisted zones and carriers must be loaded before rendering order detail");
  assert.ok(formRender > 0, "The order detail must render the delivery quote form");
  assert.match(publicOrdersModule, /deliverySettings\.zones\.filter\(entry => entry\.active\)/u);
  assert.match(publicOrdersModule, /deliverySettings\.carriers\.filter\(entry => entry\.active\)/u);
  assert.match(deliverySettingsModule, /refreshQuoteSelectors,/u);
  assert.match(publicOrdersModule, /admin-delivery-settings\.js\?v=20261226-delivery-settings-v8/u);
});



test("Only the latest concurrent public-order detail load may replace the Admin detail panel", () => {
  assert.match(publicOrdersModule, /let orderLoadSequence = 0/u);
  assert.match(publicOrdersModule, /const sequence = \+\+orderLoadSequence/u);
  const staleGuard = publicOrdersModule.indexOf("if (sequence !== orderLoadSequence || currentOrderId !== orderId) return;");
  const publishOrder = publicOrdersModule.indexOf("currentOrder = loadedOrder;");
  const publishPayments = publicOrdersModule.indexOf("currentPayments = loadedPayments;");
  assert.ok(staleGuard >= 0 && publishOrder > staleGuard && publishPayments > staleGuard,
    "A stale order request must be discarded before mutating shared order state or rendering the quote form");
  assert.match(publicOrdersModule, /orderLoadSequence \+= 1;[\s\S]*?currentOrderId = null/u,
    "Clearing the selected order must invalidate any pending detail request");
});

test("Admin mobile inbox transition audit inspects the status API response before checking the refreshed badge", () => {
  assert.match(audit, /page\.waitForResponse\(response => \{/u);
  assert.match(audit, /Order status API rejected/u);
  assert.match(audit, /Order status API response did not persist/u);
  assert.match(audit, /Admin detail did not refresh/u);
});


test("Category activation audit reads the accessible switch state after each change", async () => {
  const catalogAudit = await readFile(new URL("../scripts/audit-admin-catalog-settings.mjs", import.meta.url), "utf8");
  assert.match(catalogAudit, /getAttribute\("aria-checked"\) === "false"/u);
  assert.match(catalogAudit, /getAttribute\("aria-checked"\) === "true"/u);
  assert.match(catalogAudit, /data-toggle-category/u);
});

test("Mobile product wizard audit targets the footer action outside the active step section", () => {
  assert.ok(audit.includes('await page.locator("[data-product-wizard-next]").waitFor({state:"visible"});'));
  assert.ok(audit.includes('await page.locator("[data-product-wizard-step=\\"1\\"] [data-product-wizard-next]").waitFor') === false);
  assert.match(adminHtml, /class="form-actions product-form-actions product-wizard-actions"[\s\S]*?data-product-wizard-next hidden/u);
});

test("Admin product wizard serializes occasion checkbox groups and does not attach legacy text chips to them", () => {
  assert.match(productWizard, /checkboxFields\.filter\(node=>node\.checked\)\.map\(node=>node\.value\)\.join\(", "\)/u);
  assert.match(productWizard, /input\.type!=="text"/u);
  assert.doesNotMatch(productWizard, /timesOfDay:\["Día","Noche","Oficina","Citas","Diario","Eventos"\]/u);
  assert.match(audit, /input\[name="attribute:timesOfDay"\]\[value="Diario"\]'/u);
  assert.match(audit, /input\[name="attribute:timesOfDay"\]\[value="Oficina \/ Trabajo"\]'/u);
  assert.ok(audit.includes("Ocasión: Diario, Oficina / Trabajo"));
});

test("Credit settlement audit verifies Pendientes and Pagados as separate portfolio views", () => {
  assert.ok(audit.includes('await page.locator(\'[data-credit-orders-filter="pending"]\').click();'));
  assert.ok(audit.includes('assert.equal(await page.locator(\'#credit-orders-table tr\').filter({hasText:"QA Credit Customer"}).count(),0'));
  assert.ok(audit.includes('await page.locator(\'[data-credit-orders-filter="settled"]\').click();'));
  assert.ok(audit.includes('The final installment must appear with zero balance in Pagados'));
  assert.ok(adminScript.includes("groupCreditOrdersByCustomer(creditOrders)"));
  assert.ok(adminScript.includes('filterCreditAccounts(accounts,"pending")'));
  assert.ok(adminScript.includes('filterCreditAccounts(accounts,"settled")'));
  assert.ok(adminScript.includes("credit-account-sale__heading"));
  assert.ok(adminScript.includes("data-credit-customer-profile"));
});


test("Admin functional audit opens Settings data and Security account subviews through their owning routes", () => {
  assert.match(audit, /await navigateModule\("settings"\);\s*await openOperationView\("settings","data"\)/u);
  assert.equal((audit.match(/await navigateModule\("security"\);\s*await openOperationView\("security","account"\)/gu) || []).length, 2);
  assert.doesNotMatch(audit, /openOperationView\("settings","account"\)/u);
  const settingsStart = adminHtml.indexOf('<section id="admin-panel-settings"');
  const securityStart = adminHtml.indexOf('<section id="admin-panel-security"');
  assert.ok(settingsStart >= 0 && securityStart > settingsStart, "Settings and Security must remain distinct physical panels");
  const settingsPanel = adminHtml.slice(settingsStart, securityStart);
  const securityPanel = adminHtml.slice(securityStart);
  assert.match(settingsPanel, /data-operation-view="data"/u);
  assert.match(securityPanel, /data-operation-view="account"/u);
});

  
test("Admin functional audit captures persistent per-button click evidence and reports uncovered controls honestly", () => {
  assert.match(audit, /__jb_qa_admin_button_click_trace_v1/u);
  assert.match(audit, /document\.addEventListener\("click"/u);
  assert.match(audit, /buttonAudit=await page\.evaluate/u);
  assert.match(audit, /staticButtonCount/u);
  assert.match(audit, /activeUnclickedCount/u);
  assert.match(audit, /RESULT_VERIFIED/u);
  assert.match(audit, /CLICKED_RESULT_PENDING/u);
  assert.match(audit, /DISABLED_BOUNDARY_VALIDATED/u);
  assert.match(audit, /PENDING_BUTTON_RESULT_ASSERTIONS/u);
  assert.match(audit, /__jb_qa_admin_button_inventory_v1/u);
  assert.match(audit, /new MutationObserver/u);
  assert.match(audit, /observedButtonCount/u);
  assert.match(audit, /finalDomButtonCount/u);
  assert.match(audit, /everVisibleEnabled&&entry.clickCount===0/u);
  assert.match(audit, /NEVER_VISIBLE_IN_AUDIT/u);
  assert.match(audit, /-button-matrix\.json/u);
  assert.match(audit, /result\.certification\.buttons=result\.buttonAudit\.status/u);
  assert.match(audit, /result\.buttonAudit\.status\)/u);
  assert.match(audit, /unmatchedClicks\.length===0/u);
});


test("Button audit identity remains stable when navigation initialization and state labels change", () => {
  assert.match(audit, /volatileDataAttributes=new Set\(\["data-admin-nav-initialized","data-active","data-next-active"\]\)/u);
  assert.match(audit, /const semanticIdentity=stableData\|\|candidateLabel/u);
  assert.match(audit, /candidate\.form\?\.id\|\|candidate\.closest\("form"\)\?\.id/u);
  assert.equal((audit.match(/const identityBase=candidate=>/gu)||[]).length,2,
    "Initial observation and final DOM inventory must use the same stable identity function.");
});


test("Admin button matrix requires result assertions and records only verified boundary-disabled controls", () => {
  assert.ok(audit.includes("buttonResultAssertions:[]"));
  assert.ok(audit.includes("const verifyButton=async"));
  assert.ok(audit.includes("result.buttonResultAssertions.push"));
  assert.ok(audit.includes("resultAssertionCount"));
  assert.ok(audit.includes("DISABLED_BOUNDARY_VALIDATED"));
  assert.ok(audit.includes("activeUnverifiedCount"));
  assert.ok(audit.includes("PENDING_BUTTON_RESULT_ASSERTIONS"));
  assert.ok(audit.includes("PASS_WITH_UNEXERCISED_ALTERNATIVES"));
  assert.ok(audit.includes("verificationMode:\"scenario\""));
  assert.ok(audit.includes("qaBank.accounts"));
  assert.ok(audit.includes("qaStaff.items"));
  assert.ok(audit.includes("qaBackups.items"));
  assert.ok(audit.includes("never reach Neon, R2"));
  assert.ok(creativeAudit.includes('result.buttonBoundaryAssertions.push({layerId:item.id,action:"raise"'));
  assert.ok(creativeAudit.includes('result.buttonBoundaryAssertions.push({layerId:item.id,action:"lower"'));
});

test("Routine JB Expert QA report artifacts exclude screenshot galleries to reduce storage use", async () => {
  const workflow = await readFile(new URL("../.github/workflows/jb-expert-qa.yml", import.meta.url), "utf8");
  const reportUpload = workflow.slice(workflow.indexOf("name: Publicar reportes compactos de QA"), workflow.indexOf("name: Publicar galería visual completa bajo demanda"));
  assert.ok(reportUpload.includes("path: .jb-expert-qa/reports/**/*.json"));
  for (const evidencePath of ["admin-*-evidence", "performance-evidence", "visual-evidence", "storefront-variant-evidence", "studio-compositions"]) {
    assert.equal(reportUpload.includes(evidencePath), false, "Routine QA artifact upload must omit " + evidencePath);
  }
});


test("Credit sale and credit payment flows use an account ID present in the synthetic bank fixture", () => {
  assert.ok(audit.includes('{id:"qa-bank-nio-a",bankName:"LAFISE"'));
  assert.ok(audit.includes('option[value="qa-bank-nio-a"]'));
  assert.ok(audit.includes('selectOption("qa-bank-nio-a")'));
  assert.equal(audit.includes("qa-bank-account-nio"), false);
});

test("Live storefront measurement requires a dedicated manual opt-in in addition to full QA", () => {
  assert.ok(qaWorkflow.includes('run_live_storefront:\n        description: "Autorizar explícitamente lecturas reales de la tienda pública (Neon/R2); solo con QA completo"\n        required: false\n        default: false\n        type: boolean'));
  assert.ok(qaWorkflow.includes("if: steps.qa_scope.outputs.run_live == 'true' && github.event_name == 'workflow_dispatch' && inputs.run_full_qa && inputs.run_live_storefront"));
});


test("Production stage API smoke test requires explicit manual authorization", () => {
  assert.ok(apiSmokeWorkflow.includes('run_live_api_smoke:\n        description: "Autorizar consultas reales a Neon y creación de desafíos temporales de Passkey en stage"\n        required: false\n        default: false\n        type: boolean'));
  assert.ok(apiSmokeWorkflow.includes("if: github.event_name == 'workflow_dispatch' && inputs.run_live_api_smoke"));
});


test("Mobile Admin button sweep isolates and verifies the legacy PWA install branch", () => {
  assert.ok(audit.includes('Object.defineProperty(Navigator.prototype,"install",{configurable:true,value:undefined})'));
  assert.ok(audit.includes('assert.equal(installPromptDispatch.defaultPrevented,true'));
  assert.ok(audit.includes('assert.equal(installPromptDispatch.nativeInstallAvailable,false'));
  assert.ok(audit.includes('assert.equal(installPromptDispatch.buttonHidden,false'));
  assert.ok(audit.includes('window.__jbMobilePwaPromptCalls'));
  assert.ok(audit.includes('assert.equal(await page.evaluate(()=>window.__jbMobilePwaPromptCalls||0),1'));
  assert.match(audit, /PWA install control handles the synthetic accepted legacy install prompt/u);
});
test("Contacts, catalog and storefront writes stay inside the synthetic local preview", async () => {
  const preview = await readFile(new URL("../scripts/performance-preview-server.mjs", import.meta.url), "utf8");
  assert.match(preview, /request\.method === "POST" && pathname === "\/api\/admin\/contacts"[\s\S]{0,180}?isSyntheticAdminRequest\(request\)/u);
  assert.match(preview, /request\.method === "PUT" && pathname === "\/api\/admin\/catalog-settings"[\s\S]{0,180}?isSyntheticAdminRequest\(request\)/u);
  assert.match(preview, /request\.method === "PUT" && pathname === "\/api\/admin\/storefront-settings"[\s\S]{0,180}?isSyntheticAdminRequest\(request\)/u);
  assert.match(preview, /Catalog configuration writes are synthetic and isolated to this preview process/u);
  assert.match(preview, /Storefront settings is also a synthetic, in-memory write; no Neon\/R2 access/u);
});

test("Customer edit action opens the correct form view and its cancel action resets the draft", () => {
  const start=adminScript.indexOf("function editCustomer(customer)");
  const end=adminScript.indexOf("async function setCustomerActive",start);
  const handler=adminScript.slice(start,end);
  assert.match(handler,/jb:admin-operation-open/u);
  assert.match(handler,/module:\s*"credits",\s*view:\s*"customer-form"/u);
  assert.match(audit,/locator\("\[data-edit-customer\]"\)/u);
  assert.match(audit,/locator\("#cancel-customer-edit"\)\.click\(\)/u);
  assert.match(audit,/Customer edit opens its form/u);
});

test("Mobile audit treats an operation menu as a destination state, not as an opener", () => {
  const start=audit.indexOf("const openOperationView=async");
  const end=audit.indexOf("const openProductDeleteAction",start);
  const helper=audit.slice(start,end);
  const menuGuard=helper.indexOf("if(isOperationMenu(view))return;");
  const openerLookup=helper.indexOf("const opener=panel.locator");
  assert.ok(menuGuard>=0,"The helper must recognize a requested menu state.");
  assert.ok(openerLookup>menuGuard,"The menu-state guard must run before searching for an operation-open control.");
  assert.match(audit,/openOperationView\("expenses","menu"\)/u);
  assert.match(audit,/openOperationView\("settings","menu"\)/u);
});

test("Payment reconciliation remains a child operation of the Finance panel", () => {
  const panelStart=adminHtml.indexOf('<section id="admin-panel-expenses"');
  const reconciliation=adminHtml.indexOf('data-operation-view="reconciliation"',panelStart);
  const nextPanel=adminHtml.indexOf('<section id="admin-panel-home"',panelStart);
  assert.ok(panelStart>=0&&reconciliation>panelStart&&nextPanel>reconciliation,
    "Finance reconciliation must be declared between the Finance panel opening and the next Admin panel.");
  const beforeReconciliation=adminHtml.slice(panelStart,reconciliation);
  const sectionDepth=[...beforeReconciliation.matchAll(/<section\b[^>]*>|<\/section>/gu)]
    .reduce((depth,match)=>match[0].startsWith("</")?depth-1:depth+1,0);
  assert.equal(sectionDepth,1,
    "Exactly the Finance panel must remain open before its reconciliation subview is declared.");
  assert.match(adminHtml.slice(reconciliation,nextPanel),/id="finance-reconciliation-title"/u);
});

test("Both Home inventory shortcuts are independently audited", () => {
  assert.ok(audit.includes("const inventoryOpeners=homePanel.locator"));
  assert.ok(audit.includes("await inventoryOpeners.count(),2"));
  assert.ok(audit.includes("inventoryOpeners.nth(index).click()"));
  assert.ok(audit.includes("Inventory shortcut "));
});

test("Home navigation, local QR/backup controls and security read-only refreshes are exercised", () => {
  for(const phrase of [
    "Home shortcut opens ",
    "Locations refresh and per-warehouse stock query render read-only synthetic fixtures",
    "Public catalog QR generates an SVG locally and its download button saves a valid SVG file",
    "Security staff refresh button reloads the synthetic staff directory",
    "Security audit refresh button reloads read-only synthetic events",
    "Passkey refresh button reloads the empty local credential list",
  ]) assert.ok(audit.includes(phrase),"Missing button interaction evidence: "+phrase);
  assert.match(audit,/waitForEvent\("filechooser"\)/u);
  assert.match(audit,/validJsonChooser\.setFiles/u);
  assert.match(audit,/validCsvChooser\.setFiles/u);
  assert.match(audit,/invalidJsonChooser\.setFiles/u);
  assert.match(audit,/\.admin-home-secondary/u);
});

test("Home quick-create and Admin auxiliary refresh controls have real browser assertions", () => {
  assert.match(productWizard,/admin-quick-new-product[\s\S]*?data-admin-nav="catalog"[\s\S]*?data-catalog-open="products"[\s\S]*?#new-product/u);
  assert.match(audit,/Home quick-create navigates into Catalog, opens the full-page product editor and restores Products on return/u);
  assert.match(audit,/Tapping the mobile navigation backdrop closes the drawer/u);
  assert.match(audit,/Public orders refresh button completes a read-only GET/u);
  assert.match(audit,/After-sales refresh button completes both synthetic read-only loads/u);
  assert.match(audit,/operating-expense-payment-close/u);
  assert.match(audit,/PDF design top close button dismisses the dialog/u);
  assert.match(audit,/PDF Vista previa opens a rendered catalog preview/u);
  assert.match(audit,/Locations refresh and per-warehouse stock query/u);
  assert.match(audit,/Public catalog QR generates an SVG locally/u);
});

test("Functional audit covers sixteen logical routes, full-page product editor, forms, PDF and exports", () => {
  for (const name of ["home","catalog","organization","promotions","purchases","inventory","sales","orders","logistics","customers","credits","finance","reports","settings","security","creative"]) assert.ok(audit.includes('"'+name+'"'));
  assert.match(audit, /44px minimum touch targets/);
  assert.match(audit, /\.admin-nav \[data-admin-nav\]/);
  assert.ok(audit.includes('.admin-nav [data-admin-nav="${section}"]'));
  assert.match(audit, /Product editor opens, closes, reopens and closes with Escape/i);
  assert.match(audit, /fieldsUseDocumentFlow/);
  assert.match(audit, /footerWithinEditor/);
  assert.ok(audit.includes("documentCanScroll:document.scrollingElement.scrollHeight>document.scrollingElement.clientHeight+24"));
  assert.match(audit, /editor.getAttribute\("role"\),"region"/);
  assert.match(audit, /editor.getAttribute\("data-catalog-view"\),"product-editor"/);
  assert.match(audit, /PDF preview opens accessible design dialog/);
  assert.match(audit, /JSON backup downloads a valid schema document/);
  assert.match(audit, /CSV export downloads the expected column header/);
  assert.match(audit, /JSON backup validation reads the file locally/);
  assert.match(audit, /CSV validation reads the file locally/);
  assert.match(audit, /Invalid backup is rejected locally/);
  assert.match(audit, /must not write to the API/);
  assert.match(audit, /Logout clears the synthetic session/);
  assert.match(audit, /Admin login keeps the user on the login screen and shows the API error for invalid credentials/u);
  assert.match(audit, /Synthetic preview authenticates through the visible Admin login form before opening the dashboard/u);
  assert.ok(audit.includes("Authenticated session survives reload and is revalidated through /api/auth/me"));
  assert.match(audit, /External requests were observed/);
  assert.match(audit, /Runtime errors \(including unexpected HTTP responses\):/);
  assert.match(audit, /expectedApiResponses\.some\(item=>item\.method==="POST"&&item\.path==="\/api\/admin\/products"&&item\.status===401\)/);
  assert.match(audit, /expectedApiResponses\.some\(item=>item\.method==="POST"&&item\.path==="\/api\/admin\/products"&&item\.status===422\)/);
  assert.match(audit, /expectedNetworkConsoleErrors/);
  assert.match(audit, /expectedBootstrapFailure/);
  assert.match(audit, /json\.metadata\.productCount,json\.catalog\.products\.length/);
  assert.match(audit, /QA Perfume Create Success/);
  assert.match(audit, /QA Perfume CRUD Edited/);
  assert.match(audit, /Product update failure preserves the editor/);
  assert.match(audit, /Canceling product deletion preserves the record/);
  assert.match(audit, /Successful DELETE followed by refresh failure/);
  assert.match(audit, /QA Body Mist Create Success/);
  assert.match(audit, /QA Simulated Refresh Failure/);
});


test("Synthetic Admin audit explicitly leaves real authentication and production sales persistence pending", () => {
  assert.match(audit, /authMode:"synthetic-local-fixture"/u);
  assert.match(audit, /realOwnerAuthentication:"PENDING"/u);
  assert.match(audit, /productionSalesPersistence:"PENDING"/u);
  assert.match(audit, /uiWithSyntheticFixtures:"PENDING"/u);
  assert.match(audit, /result\.certification\.uiWithSyntheticFixtures="PASS"/u);
  assert.match(audit, /Login password visibility works independently of the main Admin module/u);
});

test("Admin login is exercised through the real visible form without a pre-seeded browser session", () => {
  assert.ok(audit.includes("Wrong-Password-123!"));
  assert.ok(audit.includes('data-visibility-target="login-secret"'));
  assert.ok(audit.includes("Credenciales inválidas en laboratorio."));
  assert.ok(audit.includes("sessionStorage.getItem(\"jb_session_token\")"));
  assert.ok(audit.includes("Synthetic-Password-123!"));
  assert.equal(audit.includes('sessionStorage.setItem("jb_session_token", "synthetic-qa-session")'), false);
  assert.equal(audit.includes("Synthetic owner session must exist before Admin makes authenticated supplier/procurement reads"), false);
  assert.ok(audit.includes('page.locator(\'#login-form button[type="submit"]\').click()'));
});

test("Local preview runtime config does not inject a synthetic owner session", async () => {
  const preview = await readFile(new URL("../scripts/performance-preview-server.mjs", import.meta.url), "utf8");
  const configRoute=preview.slice(preview.indexOf('if (pathname === "/assets/runtime-config.js")'),preview.indexOf('if (pathname.startsWith("/api/"))'));
  assert.ok(configRoute.includes("window.PERFUMERIA_CONFIG"));
  assert.equal(configRoute.includes("sessionStorage.setItem('jb_session_token'"), false);
});

test("Admin setup and bootstrap recovery guard the returned owner session and restore the login screen after load failure", () => {
  assert.ok(adminScript.includes('api("/api/admin/bootstrap-data",{timeoutMs:15000})'));
  assert.ok(adminScript.includes('const setupResult=await api("/api/auth/setup",{method:"POST",timeoutMs:15000,body:JSON.stringify({'));
  assert.ok(adminScript.includes("setupResult?.owner"));
  assert.ok(adminScript.includes("readAdminSessionToken()"));
  assert.ok(adminScript.includes("showLogin();"));
  assert.ok(adminScript.includes("El acceso se creó correctamente, pero el panel no pudo cargar."));
});

test("Required forms are validated only while their containing UI is visible", () => {
  const categoryCheck=audit.indexOf("const categoryValid=");
  const categoryNav=audit.lastIndexOf('navigateModule("catalog")',categoryCheck);
  assert.ok(categoryNav>=0&&categoryNav<categoryCheck,"Category validation must occur after opening the catalog module");
  const contactCheck=audit.indexOf("const contactValid=");
  const contactExpand=audit.lastIndexOf("contactDetails.locator",contactCheck);
  assert.ok(contactExpand>=0&&contactExpand<contactCheck,"Contact validation must occur after expanding its settings details");
});

test("CSV export audit accounts for the UTF-8 BOM before checking the schema header", () => {
  assert.ok(audit.includes('csv.startsWith("\\uFEFF"+csvHeader)'));
  assert.ok(audit.includes('replace(/^\\uFEFF/u,"")'));
  assert.ok(adminScript.includes('"\\uFEFF"+content'));
  assert.ok(adminScript.includes("exportProductsCSV(data.products)"));
});

test("Admin username validation pattern is compatible with modern RegExp v mode", () => {
  const usernameInputs=[...adminHtml.matchAll(/<input\b[^>]*\bname="username"[^>]*>/gu)].map(match=>match[0]);
  const patterns=usernameInputs.map(input=>/pattern="([^"]+)"/u.exec(input)?.[1]).filter(Boolean);
  assert.equal(patterns.length,3,"Setup, login and staff creation must define the username pattern");
  for(const pattern of patterns)assert.doesNotThrow(()=>new RegExp(pattern,"v"));
});

test("Admin mobile functional audit parses as valid Node ESM", () => {
  execFileSync(process.execPath, ["--check", fileURLToPath(new URL("../scripts/audit-admin-mobile-functional.mjs", import.meta.url))], { stdio: "pipe" });
});

test("Admin product editor formats gross margin and restores focus without recursion", () => {
  assert.match(adminScript, /function formatGrossMargin\(salePrice,cost\)/);
  assert.match(adminScript, /\(sale-purchase\)\/sale/);
  assert.match(adminScript, /function restoreProductEditorFocus\(\)\s*\{\s*const target=editorReturnFocus;/);
  assert.doesNotMatch(adminScript, /function restoreProductEditorFocus\(\)\s*\{\s*restoreProductEditorFocus\(\);/);
});


test("Admin uses one shared, browser-safe transfer contract for backup exports and verification", () => {
  assert.match(adminScript, /loadCatalogTransferModule/);
  assert.match(adminScript, /exportCatalogJSON: serializeCatalog/);
  assert.match(adminScript, /exportProductsCSV\(data\.products\)/);
  assert.match(adminScript, /importCatalogJSON\(contents\)/);
  assert.match(adminScript, /importProductsCSV\(contents\)/);
  assert.match(adminScript, /Solo se verificó su contenido; no se restauró ni modificó ningún dato/);
  assert.match(adminHtml, /id="verify-catalog-backup"/);
  assert.match(adminHtml, /id="catalog-backup-file"/);
  assert.match(adminHtml, /accept="\.json,\.csv,application\/json,text\/csv"/);
});

test("Browser audit exercises cart orders, credit balances, stock ledger and generated PDF flows", () => {
  for (const phrase of [
    "Editing product stock creates a visible positive adjustment",
    "Cart blocks quantities above stock before the order can be submitted",
    "Synthetic order API independently rejects an over-stock cart",
    "Cash cart records the discounted order total, costs, expenses and stock deduction once",
    "Customer directory creates a customer through the synthetic preview API",
    "Credit order links one customer to two distinct products, applies the duo discount once, collects the initial payment, and preserves revenue/inventory consistency",
    "Financial ledger reconciles cash and credit orders, discounts, costs, expenses, receivables, split payment methods and every product stock movement",
    "Final settlement reconciles customer collections to the order total without changing revenue, profit or inventory",
    "Dashboard current inventory value, units, potential revenue and gross profit reconcile with product stock and fit the mobile viewport",
    "Expanded inventory charts remain legible and within mobile viewport bounds",
    "Credit payment history records the initial payment and two installments, rejects overpayment, and settles the balance",
    "Inventory ledger displays initial stock, adjustment, and cash/credit order deductions",
    "PDF button creates a rendered, non-empty PDF",
  ]) assert.ok(audit.includes(phrase), "Missing browser interaction: " + phrase);
  assert.ok(audit.includes('pdfPopup.pdf({format:"A4",printBackground:true})'));
  assert.ok(audit.includes('salesWrites.filter(item=>item.method==="POST"&&Boolean(item.authorization)).length>=5'));
  assert.ok(audit.includes('customerWrites.some(item=>item.method==="POST"&&Boolean(item.authorization))'));
});


test("Financial and inventory reconciliation audit stays isolated from production", async () => {
  assert.match(audit, /\/api\/admin\/sales\/summary\?period=all/u);
  assert.match(audit, /\/api\/admin\/sales\/credit-summary/u);
  assert.match(audit, /\/api\/admin\/stock-movements/u);
  assert.match(audit, /movementNet,product\.stock/u);
  const preview = await readFile(new URL("../scripts/performance-preview-server.mjs", import.meta.url), "utf8");
  assert.match(preview, /itemCount: items\.length/u);
  assert.match(preview, /Array\.isArray\(payload\.initialPayments\)/u);
  assert.match(preview, /initialPayments\.map\(payment => \(\{/u);
  assert.match(preview, /Array\.isArray\(payload\.payments\)/u);
  assert.match(preview, /order\.payments\.unshift\(\.\.\.rows\)/u);
  assert.match(audit, /persistedCreditOrder\.itemCount,2/u);
  assert.match(audit, /totalCost,500/u);
  assert.match(audit, /grossProfit,1400/u);
  assert.match(audit, /netProfit,1324\.5/u);
  assert.match(audit, /inventory-summary-cards/u);
  assert.match(audit, /financial-inventory-dashboard-mobile\.png/u);
  assert.match(audit, /const creditSaleDetails=page\.locator\("\.sales-entry-details"\)/u);
  assert.match(audit, /page\.locator\("#credit-new-order"\)\.click\(\)/u);
  assert.match(audit, /creditSaleDetails\.evaluate\(node=>node\.open\)/u);
  assert.match(audit, /restricted to isolated local preview/u);
});

test("Browser audit permits only authenticated operating expense installment writes", () => {
  assert.ok(audit.includes('const expensePaymentWrites=expenseWrites.filter(item=>/^\\/api\\/admin\\/operating-expenses\\/[^/]+\\/payments$/u.test(item.path));'));
  assert.ok(audit.includes('assert.ok(expensePaymentWrites.some(item=>item.method==="POST"&&Boolean(item.authorization))'));
});

test("Browser audit verifies the product editor uses document flow and keeps Save reachable", () => {
  assert.match(audit, /product-form-scroll/u);
  assert.match(audit, /product-form-actions/u);
  assert.ok(audit.includes("footerOutsideScroller:actions.parentElement===form&&scroller.parentElement===form"));
  assert.match(audit, /const activeFormAction=await page\.locator\("\[data-product-wizard-next\]"\)\.isVisible\(\)/u);
  assert.ok(audit.includes('fieldsUseDocumentFlow:scrollerStyle.overflowY==="visible"&&scrollerStyle.position!=="fixed"'));
  assert.match(audit, /Product editor keeps the active step action in normal document flow and reachable by page scrolling/u);
});

test("Browser audit exercises the dashboard disclosure and local product inventory controls", () => {
  for (const selector of ["#inventory-insights", "#stock-movement-details", "#product-search", "#product-stock-filter", "#product-status-filter", "#product-sort"]) {
    assert.ok(adminHtml.includes(selector.slice(1)), "Admin markup includes " + selector);
  }
  for (const phrase of [
    'productSearch.fill("jb qa")',
    'selectOption("published")',
    'selectOption("available")',
    'selectOption("low")',
    'selectOption("out")',
    'selectOption("name-asc")',
    "Product catalogue search, stock filters, publication filters and sorting work locally",
  ]) assert.ok(audit.includes(phrase), "Browser audit covers " + phrase);
});


test("Mobile functional navigation explicitly covers sixteen logical Admin routes", () => {
  assert.ok(audit.includes('assert.equal(touchTargets.length,16,"All sixteen logical Admin routes must be present")'));
  for (const route of ["home","catalog","organization","promotions","purchases","inventory","sales","orders","logistics","customers","credits","finance","reports","settings","security","creative"]) {
    assert.ok(audit.includes(route), "Mobile functional audit covers " + route);
  }
  assert.ok(audit.includes("All sixteen logical routes navigate and expose the active ARIA state"));
});


test("Synthetic preview exposes public-order payment history as an authenticated read-only route", async () => {
  const preview = await readFile(new URL("../scripts/performance-preview-server.mjs", import.meta.url), "utf8");
  const readOnlySection = preview.slice(
    preview.indexOf("function isSyntheticReadOnlyAdminRequest"),
    preview.indexOf("function apiResponse")
  );
  assert.match(readOnlySection, /request\.method !== "GET"/u);
  assert.match(readOnlySection, /public-orders[^\n]+payments/u);
  assert.match(preview, /publicOrderPaymentsMatch = pathname\.match/u);
  assert.match(preview, /summary:\s*\{[\s\S]*?totalDueMinor,[\s\S]*?paidMinor,[\s\S]*?balanceMinor:/u);
  assert.match(preview, /payments: structuredClone\(payments\)/u);
});


test("Public-order detail loads current delivery zones before mounting the quote form", () => {
  const settingsLoad = publicOrdersModule.indexOf("await deliverySettings.load({ force: true });");
  const detailRender = publicOrdersModule.indexOf("renderDetail(currentOrder, currentReservation, currentDelivery);");
  const formRender = publicOrdersModule.indexOf("renderDeliverySection(host, order, delivery)");
  assert.ok(settingsLoad >= 0 && detailRender > settingsLoad,
    "Persisted zones and carriers must be loaded before rendering order detail");
  assert.ok(formRender > 0, "The order detail must render the delivery quote form");
  assert.match(publicOrdersModule, /deliverySettings\.zones\.filter\(entry => entry\.active\)/u);
  assert.match(publicOrdersModule, /deliverySettings\.carriers\.filter\(entry => entry\.active\)/u);
  assert.match(deliverySettingsModule, /refreshQuoteSelectors,/u);
  assert.match(publicOrdersModule, /admin-delivery-settings\.js\?v=20261226-delivery-settings-v8/u);
});



test("Only the latest concurrent public-order detail load may replace the Admin detail panel", () => {
  assert.match(publicOrdersModule, /let orderLoadSequence = 0/u);
  assert.match(publicOrdersModule, /const sequence = \+\+orderLoadSequence/u);
  const staleGuard = publicOrdersModule.indexOf("if (sequence !== orderLoadSequence || currentOrderId !== orderId) return;");
  const publishOrder = publicOrdersModule.indexOf("currentOrder = loadedOrder;");
  const publishPayments = publicOrdersModule.indexOf("currentPayments = loadedPayments;");
  assert.ok(staleGuard >= 0 && publishOrder > staleGuard && publishPayments > staleGuard,
    "A stale order request must be discarded before mutating shared order state or rendering the quote form");
  assert.match(publicOrdersModule, /orderLoadSequence \+= 1;[\s\S]*?currentOrderId = null/u,
    "Clearing the selected order must invalidate any pending detail request");
});

test("Admin mobile inbox transition audit inspects the status API response before checking the refreshed badge", () => {
  assert.match(audit, /page\.waitForResponse\(response => \{/u);
  assert.match(audit, /Order status API rejected/u);
  assert.match(audit, /Order status API response did not persist/u);
  assert.match(audit, /Admin detail did not refresh/u);
});


test("Category activation audit reads the accessible switch state after each change", async () => {
  const catalogAudit = await readFile(new URL("../scripts/audit-admin-catalog-settings.mjs", import.meta.url), "utf8");
  assert.match(catalogAudit, /getAttribute\("aria-checked"\) === "false"/u);
  assert.match(catalogAudit, /getAttribute\("aria-checked"\) === "true"/u);
  assert.match(catalogAudit, /data-toggle-category/u);
});

test("Mobile product wizard audit targets the footer action outside the active step section", () => {
  assert.ok(audit.includes('await page.locator("[data-product-wizard-next]").waitFor({state:"visible"});'));
  assert.ok(audit.includes('await page.locator("[data-product-wizard-step=\\"1\\"] [data-product-wizard-next]").waitFor') === false);
  assert.match(adminHtml, /class="form-actions product-form-actions product-wizard-actions"[\s\S]*?data-product-wizard-next hidden/u);
});

test("Admin product wizard serializes occasion checkbox groups and does not attach legacy text chips to them", () => {
  assert.match(productWizard, /checkboxFields\.filter\(node=>node\.checked\)\.map\(node=>node\.value\)\.join\(", "\)/u);
  assert.match(productWizard, /input\.type!=="text"/u);
  assert.doesNotMatch(productWizard, /timesOfDay:\["Día","Noche","Oficina","Citas","Diario","Eventos"\]/u);
  assert.match(audit, /input\[name="attribute:timesOfDay"\]\[value="Diario"\]'/u);
  assert.match(audit, /input\[name="attribute:timesOfDay"\]\[value="Oficina \/ Trabajo"\]'/u);
  assert.ok(audit.includes("Ocasión: Diario, Oficina / Trabajo"));
});

test("Credit settlement audit verifies Pendientes and Pagados as separate portfolio views", () => {
  assert.ok(audit.includes('await page.locator(\'[data-credit-orders-filter="pending"]\').click();'));
  assert.ok(audit.includes('assert.equal(await page.locator(\'#credit-orders-table tr\').filter({hasText:"QA Credit Customer"}).count(),0'));
  assert.ok(audit.includes('await page.locator(\'[data-credit-orders-filter="settled"]\').click();'));
  assert.ok(audit.includes('The final installment must appear with zero balance in Pagados'));
  assert.ok(adminScript.includes("groupCreditOrdersByCustomer(creditOrders)"));
  assert.ok(adminScript.includes('filterCreditAccounts(accounts,"pending")'));
  assert.ok(adminScript.includes('filterCreditAccounts(accounts,"settled")'));
  assert.ok(adminScript.includes("credit-account-sale__heading"));
  assert.ok(adminScript.includes("data-credit-customer-profile"));
});


test("Admin functional audit opens Settings data and Security account subviews through their owning routes", () => {
  assert.match(audit, /await navigateModule\("settings"\);\s*await openOperationView\("settings","data"\)/u);
  assert.equal((audit.match(/await navigateModule\("security"\);\s*await openOperationView\("security","account"\)/gu) || []).length, 2);
  assert.doesNotMatch(audit, /openOperationView\("settings","account"\)/u);
  const settingsStart = adminHtml.indexOf('<section id="admin-panel-settings"');
  const securityStart = adminHtml.indexOf('<section id="admin-panel-security"');
  assert.ok(settingsStart >= 0 && securityStart > settingsStart, "Settings and Security must remain distinct physical panels");
  const settingsPanel = adminHtml.slice(settingsStart, securityStart);
  const securityPanel = adminHtml.slice(securityStart);
  assert.match(settingsPanel, /data-operation-view="data"/u);
  assert.match(securityPanel, /data-operation-view="account"/u);
});

  
test("Admin functional audit captures persistent per-button click evidence and reports uncovered controls honestly", () => {
  assert.match(audit, /__jb_qa_admin_button_click_trace_v1/u);
  assert.match(audit, /document\.addEventListener\("click"/u);
  assert.match(audit, /buttonAudit=await page\.evaluate/u);
  assert.match(audit, /staticButtonCount/u);
  assert.match(audit, /activeUnclickedCount/u);
  assert.match(audit, /RESULT_VERIFIED/u);
  assert.match(audit, /CLICKED_RESULT_PENDING/u);
  assert.match(audit, /DISABLED_BOUNDARY_VALIDATED/u);
  assert.match(audit, /PENDING_BUTTON_RESULT_ASSERTIONS/u);
  assert.match(audit, /__jb_qa_admin_button_inventory_v1/u);
  assert.match(audit, /new MutationObserver/u);
  assert.match(audit, /observedButtonCount/u);
  assert.match(audit, /finalDomButtonCount/u);
  assert.match(audit, /everVisibleEnabled&&entry.clickCount===0/u);
  assert.match(audit, /NEVER_VISIBLE_IN_AUDIT/u);
  assert.match(audit, /-button-matrix\.json/u);
  assert.match(audit, /result\.certification\.buttons=result\.buttonAudit\.status/u);
  assert.match(audit, /result\.buttonAudit\.status\)/u);
  assert.match(audit, /unmatchedClicks\.length===0/u);
});


test("Button audit identity remains stable when navigation initialization and state labels change", () => {
  assert.match(audit, /volatileDataAttributes=new Set\(\["data-admin-nav-initialized","data-active","data-next-active"\]\)/u);
  assert.match(audit, /const semanticIdentity=stableData\|\|candidateLabel/u);
  assert.match(audit, /candidate\.form\?\.id\|\|candidate\.closest\("form"\)\?\.id/u);
  assert.equal((audit.match(/const identityBase=candidate=>/gu)||[]).length,2,
    "Initial observation and final DOM inventory must use the same stable identity function.");
});


test("Admin button matrix requires result assertions and records only verified boundary-disabled controls", () => {
  assert.ok(audit.includes("buttonResultAssertions:[]"));
  assert.ok(audit.includes("const verifyButton=async"));
  assert.ok(audit.includes("result.buttonResultAssertions.push"));
  assert.ok(audit.includes("resultAssertionCount"));
  assert.ok(audit.includes("DISABLED_BOUNDARY_VALIDATED"));
  assert.ok(audit.includes("activeUnverifiedCount"));
  assert.ok(audit.includes("PENDING_BUTTON_RESULT_ASSERTIONS"));
  assert.ok(audit.includes("PASS_WITH_UNEXERCISED_ALTERNATIVES"));
  assert.ok(audit.includes("verificationMode:\"scenario\""));
  assert.ok(audit.includes("qaBank.accounts"));
  assert.ok(audit.includes("qaStaff.items"));
  assert.ok(audit.includes("qaBackups.items"));
  assert.ok(audit.includes("never reach Neon, R2"));
  assert.ok(creativeAudit.includes('result.buttonBoundaryAssertions.push({layerId:item.id,action:"raise"'));
  assert.ok(creativeAudit.includes('result.buttonBoundaryAssertions.push({layerId:item.id,action:"lower"'));
});

test("Routine JB Expert QA report artifacts exclude screenshot galleries to reduce storage use", async () => {
  const workflow = await readFile(new URL("../.github/workflows/jb-expert-qa.yml", import.meta.url), "utf8");
  const reportUpload = workflow.slice(workflow.indexOf("name: Publicar reportes compactos de QA"), workflow.indexOf("name: Publicar galería visual completa bajo demanda"));
  assert.ok(reportUpload.includes("path: .jb-expert-qa/reports/**/*.json"));
  for (const evidencePath of ["admin-*-evidence", "performance-evidence", "visual-evidence", "storefront-variant-evidence", "studio-compositions"]) {
    assert.equal(reportUpload.includes(evidencePath), false, "Routine QA artifact upload must omit " + evidencePath);
  }
});


test("Credit sale and credit payment flows use an account ID present in the synthetic bank fixture", () => {
  assert.ok(audit.includes('{id:"qa-bank-nio-a",bankName:"LAFISE"'));
  assert.ok(audit.includes('option[value="qa-bank-nio-a"]'));
  assert.ok(audit.includes('selectOption("qa-bank-nio-a")'));
  assert.equal(audit.includes("qa-bank-account-nio"), false);
});

test("Live storefront measurement requires a dedicated manual opt-in in addition to full QA", () => {
  assert.ok(qaWorkflow.includes('run_live_storefront:\n        description: "Autorizar explícitamente lecturas reales de la tienda pública (Neon/R2); solo con QA completo"\n        required: false\n        default: false\n        type: boolean'));
  assert.ok(qaWorkflow.includes("if: steps.qa_scope.outputs.run_live == 'true' && github.event_name == 'workflow_dispatch' && inputs.run_full_qa && inputs.run_live_storefront"));
});


test("Production stage API smoke test requires explicit manual authorization", () => {
  assert.ok(apiSmokeWorkflow.includes('run_live_api_smoke:\n        description: "Autorizar consultas reales a Neon y creación de desafíos temporales de Passkey en stage"\n        required: false\n        default: false\n        type: boolean'));
  assert.ok(apiSmokeWorkflow.includes("if: github.event_name == 'workflow_dispatch' && inputs.run_live_api_smoke"));
});


test("Mobile Admin button sweep isolates and verifies the legacy PWA install branch", () => {
  assert.ok(audit.includes('Object.defineProperty(Navigator.prototype,"install",{configurable:true,value:undefined})'));
  assert.ok(audit.includes('assert.equal(installPromptDispatch.defaultPrevented,true'));
  assert.ok(audit.includes('assert.equal(installPromptDispatch.nativeInstallAvailable,false'));
  assert.ok(audit.includes('assert.equal(installPromptDispatch.buttonHidden,false'));
  assert.ok(audit.includes('window.__jbMobilePwaPromptCalls'));
  assert.ok(audit.includes('assert.equal(await page.evaluate(()=>window.__jbMobilePwaPromptCalls||0),1'));
  assert.match(audit, /PWA install control handles the synthetic accepted legacy install prompt/u);
});


test("Admin mobile button audit verifies review, category, location and logistics controls with local fixtures", () => {
  for (const evidence of [
    "Customer review approval removes the reviewed item from the pending queue",
    "Customer review rejection removes the reviewed item from the pending queue",
    "Catalog category form creates and lists a new synthetic category",
    "Location branch form creates a branch and its primary warehouse in memory",
    "Location warehouse form creates a secondary warehouse for the selected branch",
    "Location transfer Add Item adds one product line to the unsaved transfer",
    "Location transfer form creates a reserved transfer in the in-memory fixture",
    "After-sales policy save publishes the tested policy to the synthetic public endpoint",
    "Delivery zone Edit action loads the selected zone into its editor",
    "Delivery zone toggle deactivates the selected zone",
    "Delivery carrier Edit action loads the selected operator into its editor",
    "Delivery carrier toggle deactivates the selected operator",
  ]) assert.ok(audit.includes(evidence), "Missing new local functional evidence: " + evidence);
  assert.ok(audit.includes('page.route("**/api/admin/reviews**"'));
  assert.ok(audit.includes('page.route("**/api/admin/locations/branches"'));
  assert.ok(audit.includes('page.route("**/api/admin/locations/warehouses"'));
  assert.ok(audit.includes('page.route("**/api/admin/locations/transfers"'));
  assert.ok(audit.includes('recordMock(request,path)'));
  assert.ok(audit.includes("document.querySelector('#delivery-zone-list [data-zone-id=\"qa-delivery-zone-1\"]')?.closest(\"article\")?.querySelector(\"small\")?.textContent?.startsWith(\"Inactiva ·\")"));
  assert.ok(audit.includes("document.querySelector('#delivery-zone-list [data-zone-id=\"qa-delivery-zone-1\"]')?.closest(\"article\")?.querySelector(\"small\")?.textContent?.startsWith(\"Activa ·\")"));
  assert.ok(audit.includes("document.querySelector('#delivery-carrier-list [data-carrier-id=\"qa-delivery-carrier-2\"]')?.closest(\"article\")?.querySelector(\"small\")?.textContent?.startsWith(\"Inactivo ·\")"));
  assert.ok(audit.includes("row?.querySelector(\"small\")?.textContent?.startsWith(\"Activo ·\") && /Desactivar/u.test(row.querySelector('[data-carrier-action=\"toggle\"]')?.textContent || \"\")"));
});

test("Admin mobile button audit verifies finance, contacts, curated collections and security-state controls", () => {
  for (const evidence of [
    "Currency settings save persists the new synthetic USD/NIO rate",
    "Contact Edit action loads the selected WhatsApp contact into the form",
    "Contact form updates the existing synthetic WhatsApp contact",
    "Contact Delete action removes only the selected synthetic contact after confirmation",
    "Curated collection Edit action loads its name and product selection",
    "Curated collection cancel action discards the unsaved edit",
    "Curated collection Delete action removes the collection without deleting its products",
    "Staff status toggle deactivates the synthetic collaborator",
    "Staff status toggle reactivates the synthetic collaborator",
    "Manual backup action marks the synthetic external copy as completed",
    "Manual backup verification records evidence without executing a restore",
    "Manual backup action records a failed synthetic copy",
    "Backup restore control cancels safely when the destructive confirmation is dismissed",
  ]) assert.ok(audit.includes(evidence), "Missing new local functional evidence: " + evidence);
  assert.ok(audit.includes('page.route("**/api/admin/staff**"'));
  assert.ok(audit.includes('page.route("**/api/admin/security/backups**"'));
  assert.ok(audit.includes('page.route("**/api/admin/reviews**"'));
  assert.ok(audit.includes('assert.equal(result.apiMutations.some(item=>item.path.endsWith("/restore")),false'));
  for (const route of [
    "staff\\/[^/]+\\/status",
    "security\\/backups\\/[^/]+\\/status",
    "reviews\\/[^/]+",
    "contacts\\/[^/]+",
    "delivery-zones\\/[^/]+",
    "delivery-carriers\\/[^/]+",
  ]) assert.ok(audit.includes(route), "The synthetic mutation allowlist is missing " + route);
  assert.ok(audit.includes('item.scope==="playwright-memory"'));
  assert.ok(audit.includes('item.authorization==="Bearer synthetic-qa-session"'));
});

test("Admin audit source stays ESM-valid after the expanded button verification sweep", () => {
  execFileSync(process.execPath, ["--check", fileURLToPath(new URL("../scripts/audit-admin-mobile-functional.mjs", import.meta.url))], { stdio: "pipe" });
});


test("Admin mobile sweep validates bundle, supplier and purchase create paths without external persistence", () => {
  for (const evidence of [
    "Catalog bundles card opens the bundle management view",
    "Bundle refresh loads synthetic products and the current bundle list",
    "Bundle form stores its component recipe and lists the new synthetic combo",
    "Catalog suppliers card opens supplier procurement",
    "Supplier menu opens the registration form",
    "Supplier save creates and reloads the synthetic supplier directory",
    "Supplier registration return button restores the supplier menu",
    "Supplier menu opens purchase registration",
    "Purchase Add Item adds the selected product and quantity to the purchase cart",
    "Purchase submit records the synthetic purchase and reports the saved result",
    "Purchase return button restores the supplier operations menu",
    "Purchase history menu shows the newly registered synthetic invoice",
  ]) assert.ok(audit.includes(evidence), "Missing procurement/bundle result assertion: " + evidence);
  for (const route of [
    'page.route("**/api/admin/commerce/products"',
    'page.route("**/api/admin/commerce/bundles**"',
    'page.route("**/api/admin/suppliers**"',
    'page.route("**/api/admin/purchases*"',
  ]) assert.ok(audit.includes(route), "Missing synthetic local route: " + route);
  for (const endpoint of [
    'item.path==="/api/admin/commerce/bundles"',
    'item.path==="/api/admin/suppliers"',
    'item.path==="/api/admin/purchases"',
  ]) assert.ok(audit.includes(endpoint), "Missing isolated write permission: " + endpoint);
  assert.ok(audit.includes("const qaCommerce="));
  assert.ok(audit.includes("const qaSuppliers="));
  assert.ok(audit.includes("const qaPurchases="));
  assert.ok(audit.includes('item.scope==="playwright-memory"'));
});

test("Admin button audit verifies only real ARIA expanded, pressed and checked transitions", () => {
  assert.match(audit, /"aria-checked","aria-current"/u);
  assert.match(audit, /ariaExpandedBefore:target\.getAttribute\("aria-expanded"\)/u);
  assert.match(audit, /ariaPressedBefore:target\.getAttribute\("aria-pressed"\)/u);
  assert.match(audit, /ariaCheckedBefore:target\.getAttribute\("aria-checked"\)/u);
  assert.match(audit, /row\.ariaExpandedAfter=current\?\.getAttribute\("aria-expanded"\)\?\?null/u);
  assert.match(audit, /row\.ariaPressedAfter=current\?\.getAttribute\("aria-pressed"\)\?\?null/u);
  assert.match(audit, /row\.ariaCheckedAfter=current\?\.getAttribute\("aria-checked"\)\?\?null/u);
  assert.match(audit, /last\.ariaPressedAfter=row\.ariaPressedAfter/u);
  assert.match(audit, /last\.ariaCheckedAfter=row\.ariaCheckedAfter/u);
  assert.match(audit, /const semanticToggleAssertions=clicks\.flatMap/u);
  assert.match(audit, /\["aria-expanded","ariaExpandedBefore","ariaExpandedAfter"\]/u);
  assert.match(audit, /\["aria-pressed","ariaPressedBefore","ariaPressedAfter"\]/u);
  assert.match(audit, /\["aria-checked","ariaCheckedBefore","ariaCheckedAfter"\]/u);
  assert.match(audit, /\["true","false"\]\.includes\(before\)&&\["true","false"\]\.includes\(after\)&&before!==after/u);
  assert.match(audit, /attribute\+" changed from "\+before\+" to "\+after/u);
});


test("Mobile procurement recreates its published product after destructive CRUD cleanup", () => {
  const cleanup = audit.indexOf("// Product rows are mutated only after the rest of the synthetic scenarios have run.");
  const fixture = audit.indexOf('const procurementProductName="QA Procurement Product";');
  assert.ok(cleanup >= 0 && fixture > cleanup, "The dedicated procurement fixture must be created after product deletion scenarios.");
  assert.match(audit, /await fillPerfume\(procurementProductName\)/u);
  assert.match(audit, /selectOption\("published"\)/u);
  assert.match(audit, /assert\.equal\(purchaseProduct,procurementProductId/u);
  assert.match(audit, /QA Procurement Product/u);
});


test("Admin button inventory batches DOM changes and assigns anonymous identities in one pass", () => {
  assert.match(audit, /const anonymousIndexes=new Map\(\)/u);
  assert.match(audit, /const scheduleInventorySnapshot=\(\)=>/u);
  assert.match(audit, /inventorySnapshotTimer=window\.setTimeout/u);
  assert.match(audit, /new MutationObserver\(\(\)=>scheduleInventorySnapshot\(\)\)/u);
  const inventory = audit.slice(audit.indexOf("const describeButton="), audit.indexOf("const inventoryKey="));
  assert.doesNotMatch(inventory, /const peers=\[\.\.\.document\.querySelectorAll\("button"\)\]/u);
  assert.equal((audit.match(/const identityBase=candidate=>/gu)||[]).length, 2);
});


test("Admin Push panel receives synthetic mobile button coverage without enabling a real subscription", () => {
  assert.ok(audit.includes('[data-admin-notifications-open]'));
  assert.ok(audit.includes('[data-admin-notifications-panel]'));
  assert.ok(audit.includes('[data-admin-notifications-refresh]'));
  assert.ok(audit.includes('[data-admin-notifications-close]'));
  assert.ok(performancePreview.includes('enabled: false, publicKey: null'));
  assert.ok(audit.includes('Admin Push notification trigger opens the synthetic notification center'));
  assert.ok(audit.includes('Admin Push refresh button reloads read-only synthetic notifications'));
  assert.ok(audit.includes('Admin Push close button hides the notification center'));
  assert.ok(audit.includes('/api/admin/push/subscriptions'));
  assert.ok(pushJs.includes('actions.classList.add("has-admin-push-notifications")'));
  assert.ok(pushCss.includes(".admin-body .admin-title .admin-actions.has-admin-push-notifications"));
  assert.match(pushCss, /z-index:\s*110/u);
  assert.match(pushJs, /adminTitle\?\.classList\.toggle\("admin-notifications-open", Boolean\(open\)\)/u);
  assert.match(mobilePwaCss, /\.admin-body \.admin-shell #dashboard>\.admin-title\.admin-notifications-open\s*\{\s*z-index:\s*105;/u);
  assert.ok(adminHtml.includes("20261227-admin-push-v2"));

});

test("final QA consolidation uses raw outcomes and mobile functional audit blocks certification", () => {
  assert.ok(qaWorkflow.includes("steps.audit_admin_mobile_functional.outcome || 'skipped'"));
  assert.equal(qaWorkflow.includes("steps.audit_admin_mobile_functional.conclusion"), false);
  const start = qaWorkflow.indexOf("- name: Auditoría funcional móvil Admin — navegación, formularios, exportaciones y sesión (PR)");
  const next = qaWorkflow.indexOf("\\n       - name:", start + 10);
  const block = qaWorkflow.slice(start, next < 0 ? qaWorkflow.length : next);
  assert.doesNotMatch(block, /continue-on-error:\\s*true/u);
});

test("Delivery toggle checks wait for the dedicated status indicator, not the action label", () => {
  for (const status of ["Inactiva ·", "Activa ·", "Inactivo ·", "Activo ·"]) {
    assert.ok(audit.includes(`?.querySelector("small")?.textContent?.startsWith("${status}")`), "Missing status-specific wait: " + status);
  }
});

test("Mobile currency audit requires a successful authenticated synthetic settings read", () => {
  assert.ok(audit.includes("Authenticated synthetic currency settings read must succeed in the local preview API."));
  assert.ok(audit.includes("settingsResult.payload.settings?.usdToNioRate"));
});

test("Mobile Admin audit consolidates button failures and waits for refreshed finance and normalized contact state", () => {
  assert.ok(audit.includes("buttonResultFailures:[]"));
  assert.ok(audit.includes("result.buttonResultFailures.push(failure)"));
  assert.ok(audit.includes("Consolidated mobile functional audit failures"));
  assert.ok(audit.includes('document.querySelector("#bank-transaction-history")?.textContent.includes("Transferencia QA")'));
  assert.ok(audit.includes('replace(/\\D/gu,""),"50588887771"'));
  assert.ok(audit.includes('row?.querySelector("small")?.textContent?.startsWith("Activo ·") && /Desactivar/u.test'));
});


test("Full project suite is enabled for every current stacked PR base", () => {
  const pullRequestBranches = projectTestsWorkflow.split("pull_request:")[1]?.split("permissions:")[0] || "";
  assert.ok(pullRequestBranches.includes('      - "consolidated/maison-jb-visual-qa-20261225"'));
  assert.ok(pullRequestBranches.includes('      - "feature/jb-automation-engine-phase1"'));
});


test("Full project suite validates the Automation Engine draft PR without duplicate push runs", () => {
  const pushBranches = projectTestsWorkflow.split("push:")[1]?.split("pull_request:")[0] || "";
  const pullRequestBranches = projectTestsWorkflow.split("pull_request:")[1]?.split("permissions:")[0] || "";
  for (const branch of [
    "consolidated/maison-jb-visual-qa-20261225",
    "feature/maison-jb-admin-push-notifications-phase1",
  ]) assert.ok(pushBranches.includes('      - "' + branch + '"'), "Missing push validation for " + branch);
  assert.equal(pushBranches.includes('"feature/jb-automation-engine-phase1"'), false);
  assert.ok(pullRequestBranches.includes('      - "feature/jb-automation-engine-phase1"'));
  assert.ok(projectTestsWorkflow.includes("github.event.pull_request.head.sha || github.sha"));
  assert.ok(projectTestsWorkflow.includes("github.event.pull_request.number || github.ref"));
});
