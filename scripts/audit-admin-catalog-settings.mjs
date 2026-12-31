import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
const { chromium } = await import("playwright");

const args = process.argv.slice(2);
const readArg = (name, fallback) => {
  const value = args.find((arg) => arg.startsWith("--" + name + "="));
  return value ? value.slice(name.length + 3) : fallback;
};
const baseUrl = new URL(readArg("url", process.env.TARGET_URL || "http://127.0.0.1:8787/"));
if (!["127.0.0.1", "localhost"].includes(baseUrl.hostname)) {
  throw new Error("Catalog settings audit is restricted to the isolated local synthetic preview");
}
if (!baseUrl.pathname.endsWith("/")) baseUrl.pathname += "/";
const outputPath = resolve(readArg("output", ".jb-expert-qa/reports/admin-catalog-settings.json"));
const screenshotRoot = resolve(readArg("screenshots", ".jb-expert-qa/reports/admin-catalog-settings-evidence"));
const adminUrl = new URL("admin/", baseUrl).href;
const result = { schemaVersion: 1, target: baseUrl.origin, passed: false, checks: [], apiWrites: [], publicCatalogSnapshots: [], runtimeErrors: [], failures: [] };
const check = (name, details = {}) => result.checks.push({ name, passed: true, ...details });
const fillDateSegments = async (scope, selector, value) => {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/u.exec(String(value));
  assert.ok(match, "QA date must use DD/MM/YYYY: " + value);
  const field = scope.locator(selector);
  const id = await field.getAttribute("id");
  assert.ok(id, "Date field must retain its stable ID: " + selector);
  await scope.locator("#" + id + "-day").fill(match[1]);
  await scope.locator("#" + id + "-month").fill(match[2]);
  await scope.locator("#" + id + "-year").fill(match[3]);
};
const clickAdminNavigation = async (routeKey, page) => {
  const toggle = page.locator("#admin-menu-toggle");
  const target = page.locator("#admin-nav-" + routeKey);
  if (!(await target.isVisible()) && await toggle.getAttribute("aria-expanded") !== "true") {
    // The navigation module may initialize after the synthetic dashboard becomes visible.
    // Dispatch the real toggle handler, then wait for the drawer to expose its controls.
    await toggle.evaluate(element => element.click());
  }
  await target.waitFor({ state: "visible", timeout: 5000 });
  await target.click();
  // Logical routes can share a physical panel: e.g. purchases uses the Catalog panel.
  // Validate the selected route, not the panel owner stored in data-active-module.
  await page.waitForFunction(key => {
    const dashboard = document.querySelector("#dashboard");
    const selectedRoute = document.getElementById("admin-nav-" + key);
    return dashboard?.dataset.activeRoute === key &&
      selectedRoute?.getAttribute("aria-current") === "page";
  }, routeKey, { timeout: 5000 });
};
const openOperationView = async (module, view, page) => {
  await clickAdminNavigation(module, page);
  const panel = page.locator('[data-admin-panel="' + module + '"]');
  await panel.waitFor({ state: "visible" });
  const active = panel.locator('[data-operation-view]:not([hidden])');
  const activeView = await active.getAttribute("data-operation-view");
  if (activeView && activeView !== "menu") {
    await active.locator("[data-operation-back]").click();
  }
  await panel.locator('[data-operation-view="menu"] [data-operation-open="' + view + '"]').click();
  await panel.locator('[data-operation-view="' + view + '"]').waitFor({ state: "visible" });
};

await mkdir(screenshotRoot, { recursive: true });
const browser = await chromium.launch({ headless: true });
let context;
try {
  context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 1,
    serviceWorkers: "block",
    colorScheme: "light",
    reducedMotion: "reduce",
  });
  const page = await context.newPage();
  page.on("pageerror", error => result.runtimeErrors.push(error.message));
  page.on("request", request => {
    const url = new URL(request.url());
    if (url.origin !== baseUrl.origin) result.runtimeErrors.push("Unexpected external request: " + url.origin);
    if (url.pathname.startsWith("/api/admin/") && !["GET", "HEAD", "OPTIONS"].includes(request.method())) {
      result.apiWrites.push({ method: request.method(), path: url.pathname });
    }
  });

  await page.route("**/api/auth/login",async route=>{
  let body={};
  try{body=route.request().postDataJSON()||{};}catch{}
  if(body.username==="qa-owner"&&body.password==="Synthetic-Password-123!"){
    await route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({success:true,sessionToken:"synthetic-qa-session",user:{id:"qa-owner",username:"qa-owner",displayName:"Cuenta de prueba"}})});
  }else{
    await route.fulfill({status:401,contentType:"application/json",body:JSON.stringify({message:"Credenciales inválidas en laboratorio."})});
  }
});
  await page.goto(adminUrl, { waitUntil: "domcontentloaded", timeout: 30000 });
  await page.locator("#login-panel").waitFor({state:"visible",timeout:10000});
await page.locator('#login-form [name="username"]').fill("qa-owner");
await page.locator('#login-form [name="password"]').fill("Synthetic-Password-123!");
await page.locator('#login-form button[type="submit"]').click();
await page.waitForFunction(()=>Boolean(document.querySelector("#dashboard")&&!document.querySelector("#dashboard").hidden),null,{timeout:15000});
assert.equal(await page.evaluate(()=>sessionStorage.getItem("jb_session_token")),"synthetic-qa-session","Admin audit must persist its session through the visible login form.");
  check("Catalog settings audit authenticates through the visible Admin password form");

  const reset = await page.evaluate(async () => {
    const headers = { Authorization: "Bearer synthetic-qa-session" };
    const config = await fetch("/__qa/reset-catalog-config", { method: "POST", headers });
    const products = await fetch("/__qa/reset-products", { method: "POST", headers });
    return { config: config.status, products: products.status };
  });
  assert.deepEqual(reset, { config: 200, products: 200 });
  const crudEnableStatus = await page.evaluate(async () => {
    const token = sessionStorage.getItem("jb_session_token");
    if (!token) throw new Error("Synthetic QA session token is unavailable");
    const response = await fetch("/__qa/enable-catalog-admin-writes", {
      method: "POST",
      headers: { Authorization: "Bearer " + token },
    });
    return response.status;
  });
  assert.equal(crudEnableStatus, 200);
  check("Category/contact CRUD is explicitly enabled only for this isolated Block 4 audit");
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => {
    const dashboard = document.querySelector("#dashboard");
    return dashboard && !dashboard.hidden;
  }, null, { timeout: 15000 });
  check("Synthetic catalog fixtures reset before testing");

  await clickAdminNavigation("settings", page);
  await openOperationView("settings","currency", page);
  assert.equal(await page.locator("#accounting-base-currency").inputValue(), "NIO");
  assert.equal(await page.locator("#usd-to-nio-rate").inputValue(), "");
  check("Currency settings default to NIO and do not invent an exchange rate");
  await page.locator("#accounting-base-currency").selectOption("USD");
  await page.locator("#usd-to-nio-rate").fill("36.5");
  await page.locator("#save-currency-settings").click();
  await page.locator("#currency-settings-message").getByText("Configuración de monedas guardada.").waitFor({ timeout: 10000 });
  assert.equal(result.apiWrites.at(-1)?.method, "PUT");
  assert.equal(result.apiWrites.at(-1)?.path, "/api/admin/currency-settings");
  const currencyBootstrap = await page.evaluate(async () => {
    const response = await fetch("/api/admin/bootstrap-data", { headers: { Authorization: "Bearer synthetic-qa-session" } });
    return response.json();
  });
  assert.deepEqual(currencyBootstrap.currencySettings, { baseCurrency: "USD", usdToNioRate: 36.5 });
  check("Accounting currency and manual USD-to-NIO rate persist independently from catalog currency");
  await page.screenshot({ path: resolve(screenshotRoot, "currency-settings-mobile.png"), fullPage: true });

  await page.locator("#accounting-base-currency").selectOption("NIO");
  await page.locator("#usd-to-nio-rate").fill("36.5");
  await page.locator("#save-currency-settings").click();
  await page.getByText("Configuración de monedas guardada.").waitFor({ timeout: 10000 });
  const procurementSeed = await page.evaluate(async () => {
    const response = await fetch("/__qa/seed-procurement", { method: "POST", headers: { Authorization: "Bearer synthetic-qa-session" } });
    return { status: response.status, body: await response.json() };
  });
  assert.equal(procurementSeed.status, 200);
  assert.equal(procurementSeed.body.seeded, true);
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => {
    const dashboard = document.querySelector("#dashboard");
    return dashboard && !dashboard.hidden;
  }, null, { timeout: 15000 });
  // Purchases is the canonical route that loads procurement data; its UI remains hosted in the Catalog panel.
  await clickAdminNavigation("purchases", page);
  await page.locator("#catalog-suppliers-view").waitFor({ state: "visible" });
  await page.locator('[data-supplier-open="purchase"]').click();
  await page.locator("#purchase-form").waitFor({ state: "visible" });
  await page.locator('#purchase-supplier option[value="qa-supplier-usd"]').waitFor({ state: "attached", timeout: 10000 });
  await page.locator("#purchase-supplier").selectOption("qa-supplier-usd");
  assert.equal(await page.locator("#purchase-currency").inputValue(), "USD");
  assert.equal(await page.locator("#purchase-product option").count(), 2);
  await page.locator("#purchase-product").selectOption("qa-product-multicurrency");
  await page.locator("#purchase-quantity").fill("2");
  await page.locator("#purchase-unit-cost").fill("10");
  await page.locator("#purchase-add-item").click();
  assert.match(await page.locator("#purchase-fx-summary").innerText(), /1 \$ = C\$36\.50/u);
  assert.match(await page.locator("#purchase-base-total").innerText(), /730/u);
  await page.locator("#purchase-form").locator("#purchase-submit").click();
  const purchaseConfirmation = "Compra registrada. Se sumó el stock y se actualizó el costo de compra.";
  const purchaseMessage = page.locator("#purchase-message");
  // The message element is visible before the asynchronous POST and inventory
  // refresh complete. Wait for the form's own confirmation text, not visibility.
  await page.waitForFunction(expected => {
    const message = document.querySelector("#purchase-message");
    return Boolean(message && message.textContent.includes(expected));
  }, purchaseConfirmation, { timeout: 10000 });
  await purchaseMessage.waitFor({ state: "visible", timeout: 5000 });
  assert.ok((await purchaseMessage.innerText()).includes(purchaseConfirmation),
    "The purchase form must report its own successful save without matching the separate global toast.");
  const procurementResult = await page.evaluate(async () => {
    const headers = { Authorization: "Bearer synthetic-qa-session" };
    const purchases = await (await fetch("/api/admin/purchases?limit=100", { headers })).json();
    const inventory = await (await fetch("/api/admin/inventory/intelligence", { headers })).json();
    const movements = await (await fetch("/api/admin/stock-movements", { headers })).json();
    return { purchases: purchases.purchases, inventory: inventory.products, movements: movements.movements };
  });
  assert.equal(procurementResult.purchases.length, 1);
  assert.equal(procurementResult.purchases[0].currency, "USD");
  assert.equal(procurementResult.purchases[0].baseCurrency, "NIO");
  assert.equal(procurementResult.purchases[0].exchangeRate, 36.5);
  assert.equal(procurementResult.purchases[0].baseTotal, 730);
  assert.equal(procurementResult.inventory[0].stock, 4);
  assert.equal(procurementResult.inventory[0].currency, "NIO");
  assert.equal(procurementResult.inventory[0].currentUnitCost, 365);
  assert.equal(procurementResult.movements[0].type, "purchase");
  check("USD supplier invoice is preserved while C$ base inventory cost, stock and movement ledger are updated", {
    invoiceCurrency: procurementResult.purchases[0].currency,
    baseCurrency: procurementResult.purchases[0].baseCurrency,
    exchangeRate: procurementResult.purchases[0].exchangeRate,
    baseTotal: procurementResult.purchases[0].baseTotal,
    stockAfter: procurementResult.inventory[0].stock,
    unitCostBase: procurementResult.inventory[0].currentUnitCost,
  });
  await page.screenshot({ path: resolve(screenshotRoot, "purchase-multicurrency-mobile.png"), fullPage: true });

  await page.locator("#purchase-supplier").selectOption("qa-supplier-usd");
  await page.locator("#purchase-product").selectOption("qa-product-multicurrency");
  await page.locator("#purchase-quantity").fill("3");
  await page.locator("#purchase-unit-cost").fill("10");
  await page.locator("#purchase-add-item").click();
  await page.locator("#purchase-status").selectOption("reserved");
  await page.locator("#purchase-initial-payment").fill("5");
  await page.locator("#purchase-form").locator("#purchase-submit").click();
  const reservationConfirmation = "Apartado registrado. El abono quedó guardado y el inventario no se modificó.";
  const reservationMessage = page.locator("#purchase-message");
  await page.waitForFunction(expected => {
    const message = document.querySelector("#purchase-message");
    return Boolean(message && message.textContent.includes(expected));
  }, reservationConfirmation, { timeout: 10000 });
  await reservationMessage.waitFor({ state: "visible", timeout: 5000 });
  assert.ok((await reservationMessage.innerText()).includes(reservationConfirmation),
    "The reservation form must report its own successful save, not match the duplicate global toast.");
  const reservationState = await page.evaluate(async () => {
    const headers = { Authorization: "Bearer synthetic-qa-session" };
    const purchases = await (await fetch("/api/admin/purchases?limit=100", { headers })).json();
    const inventory = await (await fetch("/api/admin/inventory/intelligence", { headers })).json();
    const movements = await (await fetch("/api/admin/stock-movements", { headers })).json();
    return { purchases: purchases.purchases, inventory: inventory.products, movements: movements.movements };
  });
  assert.equal(reservationState.purchases.length, 2);
  const reservation = reservationState.purchases[0];
  assert.equal(reservation.status, "reserved");
  assert.equal(reservation.paid, 5);
  assert.equal(reservation.balance, reservation.total - 5);
  assert.equal(reservation.receivedAt, null);
  assert.equal(reservationState.inventory[0].stock, 4);
  assert.equal(reservationState.movements.length, 1);
  check("Supplier reservation records deposit and balance without increasing stock or creating a movement", {
    reservationStatus: reservation.status,
    paid: reservation.paid,
    balance: reservation.balance,
    stockBeforeReceipt: reservationState.inventory[0].stock,
    movementsBeforeReceipt: reservationState.movements.length,
  });

  await page.locator("#supplier-purchase-view [data-supplier-back]").click();
  await page.locator("#supplier-module-menu").waitFor({ state: "visible" });
  await page.locator('#supplier-module-menu [data-supplier-open="history"]').click();
  await page.locator("#supplier-history-view").waitFor({ state: "visible" });
  await page.locator('[data-purchase-receive="' + reservation.id + '"]').click();
  await page.locator("#purchase-receive-dialog").waitFor({ state: "visible" });
  const receiptDateParts = String(reservation.purchasedAt || "").split("-");
  assert.equal(receiptDateParts.length, 3, "Reservation must retain its purchase date before receipt");
  const receiptDateInput = receiptDateParts[2] + "/" + receiptDateParts[1] + "/" + receiptDateParts[0];
  await fillDateSegments(page, "#purchase-receive-date", receiptDateInput);
  await page.locator("#purchase-receive-submit").click();
  const receiptConfirmation = "Recepción registrada. El stock y el costo de inventario se actualizaron una sola vez.";
  const receiptMessage = page.locator("#purchase-history-message");
  await page.waitForFunction(expected => {
    const message = document.querySelector("#purchase-history-message");
    return Boolean(message && message.textContent.includes(expected));
  }, receiptConfirmation, { timeout: 10000 });
  await receiptMessage.waitFor({ state: "visible", timeout: 5000 });
  assert.ok((await receiptMessage.innerText()).includes(receiptConfirmation),
    "The purchase-history view must confirm receipt without matching the duplicate global toast.");
  const receivedState = await page.evaluate(async () => {
    const headers = { Authorization: "Bearer synthetic-qa-session" };
    const purchases = await (await fetch("/api/admin/purchases?limit=100", { headers })).json();
    const inventory = await (await fetch("/api/admin/inventory/intelligence", { headers })).json();
    const movements = await (await fetch("/api/admin/stock-movements", { headers })).json();
    return { purchases: purchases.purchases, inventory: inventory.products, movements: movements.movements };
  });
  const receivedPurchase = receivedState.purchases.find(item => item.id === reservation.id);
  assert.equal(receivedPurchase.status, "received");
  assert.equal(receivedPurchase.receivedAt, reservation.purchasedAt);
  assert.equal(receivedState.inventory[0].stock, 7);
  assert.equal(receivedState.movements.length, 2);
  assert.equal(receivedState.movements[0].type, "purchase");
  check("Receiving a reserved supplier purchase adds stock and records a single purchase movement", {
    status: receivedPurchase.status,
    receivedAt: receivedPurchase.receivedAt,
    stockAfterReceipt: receivedState.inventory[0].stock,
    movementCount: receivedState.movements.length,
  });

  const duplicateReceipt = await page.evaluate(async purchaseId => {
    const response = await fetch("/api/admin/purchases/" + encodeURIComponent(purchaseId) + "/receive", {
      method: "POST",
      headers: { Authorization: "Bearer synthetic-qa-session", "Content-Type": "application/json" },
      body: JSON.stringify({ receivedAt: "2026-12-03" }),
    });
    return { status: response.status, body: await response.json() };
  }, reservation.id);
  assert.equal(duplicateReceipt.status, 409);
  const afterDuplicateReceipt = await page.evaluate(async () => {
    const headers = { Authorization: "Bearer synthetic-qa-session" };
    const inventory = await (await fetch("/api/admin/inventory/intelligence", { headers })).json();
    const movements = await (await fetch("/api/admin/stock-movements", { headers })).json();
    return { stock: inventory.products[0].stock, movementCount: movements.movements.length };
  });
  assert.equal(afterDuplicateReceipt.stock, 7);
  assert.equal(afterDuplicateReceipt.movementCount, 2);
  check("Duplicate receipt request returns HTTP 409 without changing stock or movement count", {
    duplicateStatus: duplicateReceipt.status,
    stockAfterRetry: afterDuplicateReceipt.stock,
    movementsAfterRetry: afterDuplicateReceipt.movementCount,
  });

  const supplierPaymentRetry = await page.evaluate(async purchaseId => {
    const headers = { Authorization: "Bearer synthetic-qa-session", "Content-Type": "application/json" };
    const firstResponse = await fetch("/api/admin/purchases/" + encodeURIComponent(purchaseId) + "/payments", {
      method: "POST", headers,
      body: JSON.stringify({ amount: 10, paymentKind: "installment", paidAt: "2026-12-03", paymentMethod: "cash" }),
    });
    const first = { status: firstResponse.status, body: await firstResponse.json() };
    const staleResponse = await fetch("/api/admin/purchases/" + encodeURIComponent(purchaseId) + "/payments", {
      method: "POST", headers,
      body: JSON.stringify({ amount: 20, paymentKind: "installment", paidAt: "2026-12-03", paymentMethod: "cash" }),
    });
    const stale = { status: staleResponse.status, body: await staleResponse.json() };
    const purchases = await (await fetch("/api/admin/purchases?limit=100", { headers })).json();
    const payments = await (await fetch("/api/admin/purchases/" + encodeURIComponent(purchaseId) + "/payments", {
      headers: { Authorization: "Bearer synthetic-qa-session" },
    })).json();
    const current = purchases.purchases.find(item => item.id === purchaseId);
    return { firstStatus: first.status, staleStatus: stale.status, paid: current.paid, balance: current.balance, paymentCount: payments.payments.length };
  }, reservation.id);
  assert.equal(supplierPaymentRetry.firstStatus, 201);
  assert.equal(supplierPaymentRetry.staleStatus, 409);
  assert.equal(supplierPaymentRetry.paid, 15);
  assert.equal(supplierPaymentRetry.balance, 15);
  assert.equal(supplierPaymentRetry.paymentCount, 2);
  check("Stale supplier payment returns HTTP 409 without a second balance deduction or payment record", supplierPaymentRetry);

  await page.reload({ waitUntil: "domcontentloaded", timeout: 30000 });
  await page.waitForFunction(() => {
    const dashboard = document.querySelector("#dashboard");
    return dashboard && !dashboard.hidden;
  }, null, { timeout: 15000 });
  await clickAdminNavigation("catalog", page);
  await page.locator('[data-catalog-open="suppliers"]').click();
  await page.locator("#supplier-module-menu").waitFor({ state: "visible" });
  await page.locator('[data-supplier-open="pending"]').click();
  await page.locator("#supplier-history-view").waitFor({ state: "visible" });
  assert.equal(await page.locator("#supplier-history-heading").innerText(), "Cuentas pendientes de proveedores");
  const pendingBeforePayment = await page.evaluate(async () => {
    const response = await fetch("/api/admin/purchases?pendingOnly=true&limit=200", {
      headers: { Authorization: "Bearer synthetic-qa-session" },
    });
    return response.json();
  });
  assert.equal(pendingBeforePayment.purchases.length, 2);
  assert.ok(pendingBeforePayment.purchases.every(item => Number(item.balance) > 0));
  await page.waitForFunction(() => document.querySelectorAll("#purchase-history-table tr").length === 2, null, { timeout: 10000 });
  assert.equal(await page.locator("#purchase-history-table tr").count(), 2);
  check("Supplier pending view lists only purchases with an outstanding balance", {
    pendingPurchases: pendingBeforePayment.purchases.map(item => ({ id: item.id, balance: item.balance, currency: item.currency })),
  });

  await page.locator('[data-purchase-payment="' + reservation.id + '"]').click();
  await page.locator("#purchase-payment-dialog").waitFor({ state: "visible" });
  assert.equal(await page.locator("#purchase-payment-amount").getAttribute("max"), "15");
  await page.locator("#purchase-payment-amount").fill("15");
  await fillDateSegments(page, "#purchase-payment-date", "04/12/2026");
  await page.locator("#purchase-payment-dialog #purchase-payment-method").selectOption("transfer");
  await page.waitForFunction(() => Boolean(document.querySelector("#purchase-payment-bank-account option[value=\"qa-bank-account-usd\"]")));
  await page.locator("#purchase-payment-bank-account").selectOption("qa-bank-account-usd");
  const paymentFormState = await page.locator("#purchase-payment-form").evaluate(form => ({
    valid: form.checkValidity(),
    invalidFields: [...form.elements]
      .filter(field => field.willValidate && !field.checkValidity())
      .map(field => ({ id: field.id, name: field.name, value: field.value, message: field.validationMessage })),
    bankAccountId: form.querySelector("#purchase-payment-bank-account")?.value || null,
  }));
  assert.equal(paymentFormState.valid, true, "Supplier transfer form must be valid: " + JSON.stringify(paymentFormState));
  assert.equal(paymentFormState.bankAccountId, "qa-bank-account-usd", "Supplier transfer must retain the selected USD bank account");
  const paymentResponsePromise = page.waitForResponse(response => {
    const url = new URL(response.url());
    return url.pathname === "/api/admin/purchases/" + encodeURIComponent(reservation.id) + "/payments" &&
      response.request().method() === "POST";
  }, { timeout: 15000 }).catch(() => null);
  await page.locator('#purchase-payment-form button[type="submit"]').click();
  const paymentResponse = await paymentResponsePromise;
  if (paymentResponse) {
    const paymentResponseBody = await paymentResponse.json().catch(() => ({}));
    assert.equal(paymentResponse.status(), 201,
      "Supplier transfer API response failed: HTTP " + paymentResponse.status() + " " +
      JSON.stringify(paymentResponseBody) + " · UI: " + await page.locator("#purchase-payment-message").innerText());
  } else {
    const uiMessage = await page.locator("#purchase-payment-message").innerText().catch(() => "");
    throw new Error("Supplier transfer form did not send its payment request. UI: " + uiMessage +
      " · Form: " + JSON.stringify(paymentFormState));
  }
  await page.locator("#purchase-payment-dialog").waitFor({ state: "hidden", timeout: 10000 });
  await page.waitForFunction(async purchaseId => {
    const response = await fetch("/api/admin/purchases?pendingOnly=true&limit=200", {
      headers: { Authorization: "Bearer synthetic-qa-session" },
    });
    const payload = await response.json();
    return payload.purchases.length === 1 && payload.purchases.every(item => item.id !== purchaseId);
  }, reservation.id, { timeout: 10000 });
  const pendingAfterPayment = await page.evaluate(async () => {
    const response = await fetch("/api/admin/purchases?pendingOnly=true&limit=200", {
      headers: { Authorization: "Bearer synthetic-qa-session" },
    });
    return response.json();
  });
  assert.equal(pendingAfterPayment.purchases.length, 1);
  assert.equal(pendingAfterPayment.purchases[0].balance, 20);
  const bankAfterSupplierTransfer = await page.evaluate(async () => {
    const response = await fetch("/api/admin/bank-accounts", {
      headers: { Authorization: "Bearer synthetic-qa-session" },
    });
    return response.json();
  });
  const qaUsdAccount = bankAfterSupplierTransfer.accounts.find(item => item.id === "qa-bank-account-usd");
  assert.equal(qaUsdAccount.balance, 985);
  assert.equal(qaUsdAccount.balanceMinor, 98500);
  const supplierLedgerEntry = bankAfterSupplierTransfer.transactions.find(item =>
    item.transactionType === "supplier_payment" && item.sourceId === reservation.id + "-payment-3");
  assert.ok(supplierLedgerEntry, "Supplier transfer must create one linked bank outflow");
  assert.equal(supplierLedgerEntry.bankAccountId, "qa-bank-account-usd");
  assert.equal(supplierLedgerEntry.amount, 15);
  assert.equal(supplierLedgerEntry.direction, "outflow");
  check("Supplier transfer links the USD bank account and records exactly one ledger outflow", {
    bankBalanceAfter: qaUsdAccount.balance,
    movementCount: qaUsdAccount.movementCount,
    ledgerEntry: supplierLedgerEntry,
  });
  check("A supplier payment removes the fully settled purchase from pending accounts", {
    remainingBalance: pendingAfterPayment.purchases[0].balance,
    remainingCurrency: pendingAfterPayment.purchases[0].currency,
  });

  await page.locator("#supplier-history-view [data-supplier-back]").click();
  await page.locator('[data-supplier-open="history"]').click();
  await page.locator("#supplier-history-view").waitFor({ state: "visible" });
  await page.locator('[data-purchase-payment="' + reservation.id + '"]').click();
  await page.locator("#purchase-payment-dialog").waitFor({ state: "visible" });
  const settledPaymentHistory = await page.locator("#purchase-payment-history").innerText();
  assert.match(settledPaymentHistory, /transfer/i);
  assert.match(settledPaymentHistory, /15/);
  check("Settled supplier purchases retain their complete dated payment history");
  await page.locator("#purchase-payment-close").click();
  await page.locator("#purchase-payment-dialog").waitFor({ state: "hidden" });

  await openOperationView("settings","storefront", page);
  await page.locator("#catalog-settings-form").waitFor({ state: "visible" });
  assert.equal(await page.locator("#catalog-primary-currency").inputValue(), "NIO");
  assert.equal(await page.locator("#catalog-photos-enabled").isChecked(), true);
  check("Catalog settings load the synthetic NIO/photo-visible defaults");

  await page.locator("#catalog-primary-currency").selectOption("USD");
  await page.locator("#catalog-photos-enabled").uncheck();
  await page.locator("#save-catalog-settings").click();
  await page.waitForFunction(() => document.querySelector("#catalog-settings-message")?.textContent?.trim() === "Configuración del catálogo guardada.", null, { timeout: 10000 });
  const hiddenPhotoCatalog = await page.evaluate(async () => {
    const response = await fetch("/api/catalog");
    return response.json();
  });
  assert.equal(hiddenPhotoCatalog.photosEnabled, false);
  assert.ok(hiddenPhotoCatalog.products.length > 0);
  assert.ok(hiddenPhotoCatalog.products.every(product => product.images.length === 0));
  result.publicCatalogSnapshots.push({ photosEnabled: hiddenPhotoCatalog.photosEnabled, products: hiddenPhotoCatalog.products.length });
  check("Disabling public photos persists and suppresses catalog image URLs");
  await page.screenshot({ path: resolve(screenshotRoot, "catalog-settings-photos-hidden.png"), fullPage: true });

  await page.locator("#catalog-photos-enabled").check();
  await page.locator("#save-catalog-settings").click();
  await page.locator("#catalog-settings-message").waitFor({ state: "visible", timeout: 5000 });
  await page.waitForFunction(() =>
    document.querySelector("#catalog-settings-message")?.textContent?.trim() ===
      "Configuración del catálogo guardada.",
  null, { timeout: 10000 });
  const visiblePhotoCatalog = await page.evaluate(async () => {
    const response = await fetch("/api/catalog");
    return response.json();
  });
  assert.equal(visiblePhotoCatalog.photosEnabled, true);
  assert.ok(visiblePhotoCatalog.products.every(product => product.images.length > 0));
  const bootstrap = await page.evaluate(async () => {
    const response = await fetch("/api/admin/bootstrap-data", {
      headers: { Authorization: "Bearer synthetic-qa-session" },
    });
    return response.json();
  });
  assert.equal(bootstrap.settings.primaryCurrency, "USD");
  assert.equal(bootstrap.settings.photosEnabled, true);
  check("Enabling photos restores public image URLs and the reference currency persists");
  await page.screenshot({ path: resolve(screenshotRoot, "catalog-settings-photos-visible.png"), fullPage: true });

  // Category management lives in Organization, separate from the product catalogue.
  await clickAdminNavigation("organization", page);
  await page.locator('[data-admin-panel="organization"]').waitFor({ state: "visible" });
  await page.locator("#category-form").waitFor({ state: "visible" });
  assert.equal(
    await page.locator("#category-form").evaluate(form => form.closest("[data-admin-panel]")?.dataset.adminPanel),
    "organization",
    "Category management must remain in the Organization module.",
  );
  await page.locator("#category-name").fill("QA Colección temporal");
  await page.locator("#category-department").selectOption("fashion");
  await page.locator('#category-form button[type="submit"]').click();
  await page.getByRole("region", { name: "Estado de operaciones" }).getByText("Categoría principal creada.", { exact: true }).waitFor({ state: "visible", timeout: 10000 });
  const categoryRow = page.locator("#category-list li").filter({ has: page.locator('strong:text-is("QA Colección temporal")') });
  await categoryRow.waitFor({ state: "visible" });
  await categoryRow.locator("small.muted").filter({ hasText: "FASHION" }).waitFor({ timeout: 10000 });
  const categoryToggle = categoryRow.locator("[data-toggle-category]");
  const categoryId = await categoryToggle.getAttribute("data-toggle-category");
  assert.ok(categoryId);
  check("Admin creates a category assigned to its commercial department through the isolated API");

  const departmentSelect = categoryRow.locator("[data-category-department]");
  await departmentSelect.selectOption("lifestyle");
  await categoryRow.locator("small.muted").filter({ hasText: "LIFESTYLE" }).waitFor({ timeout: 10000 });
  check("Admin reassigns an existing category department without changing its product template");

  await categoryToggle.click();
  await page.waitForFunction(id => {
    const toggle = document.querySelector(`[data-toggle-category="${CSS.escape(id)}"]`);
    return toggle?.getAttribute("aria-checked") === "false";
  }, categoryId, { timeout: 10000 });
  // Verify the inactive category is absent from the product editor in its own module.
  await clickAdminNavigation("catalog", page);
  await page.locator('[data-catalog-open="products"]').click();
  await page.locator("#catalog-products-view").waitFor({ state: "visible" });
  await page.locator("#new-product").click();
  const productCategoryOptions = await page.locator("#template-category option").allTextContents();
  assert.ok(!productCategoryOptions.some(option => option.includes("QA Colección temporal")));
  await page.locator("#cancel-editor").click();
  check("Inactive categories disappear from the new-product category selector");

  await clickAdminNavigation("organization", page);
  await page.locator('[data-admin-panel="organization"]').waitFor({ state: "visible" });
  const bodyMistRow = page.locator("#category-list li").filter({ has: page.locator('strong:text-is("Body mist")') });
  const bodyMistToggle = bodyMistRow.locator("[data-toggle-category]");
  const bodyMistCategoryId = await bodyMistToggle.getAttribute("data-toggle-category");
  assert.ok(bodyMistCategoryId);
  await bodyMistToggle.click();
  await page.waitForFunction(id => {
    const toggle = document.querySelector(`[data-toggle-category="${CSS.escape(id)}"]`);
    return toggle?.getAttribute("aria-checked") === "false";
  }, bodyMistCategoryId, { timeout: 10000 });
  let publicCatalog = await page.evaluate(async () => (await (await fetch("/api/catalog")).json()));
  assert.ok(publicCatalog.categories.every(category => category.id !== "qa-category-body-mist"));
  assert.ok(publicCatalog.products.every(product => product.catalogCategoryId !== "qa-category-body-mist"));
  await bodyMistToggle.click();
  await page.waitForFunction(id => {
    const toggle = document.querySelector(`[data-toggle-category="${CSS.escape(id)}"]`);
    return toggle?.getAttribute("aria-checked") === "true";
  }, bodyMistCategoryId, { timeout: 10000 });
  publicCatalog = await page.evaluate(async () => (await (await fetch("/api/catalog")).json()));
  assert.ok(publicCatalog.categories.some(category => category.id === "qa-category-body-mist"));
  check("Category activation state controls what is exposed by the public catalog");

  await clickAdminNavigation("settings", page);
  await openOperationView("settings","contacts", page);
  const contactsDisclosure = page.locator("summary.admin-settings-summary").filter({ hasText: "WhatsApp y contactos" });
  await contactsDisclosure.click();
  await page.locator("#contact-form").waitFor({ state: "visible" });

  const saveContact = async ({ label, phone, isPrimary = false, showPublic = true }) => {
    await page.locator("#contact-label").fill(label);
    await page.locator("#contact-phone").fill(phone);
    await page.locator("#contact-primary").setChecked(isPrimary);
    await page.locator("#contact-public").setChecked(showPublic);
    const responsePromise = page.waitForResponse(response =>
      new URL(response.url()).pathname === "/api/admin/contacts" &&
      response.request().method() === "POST",
    { timeout: 10000 });
    await page.locator("#save-contact").click();
    const response = await responsePromise;
    assert.equal(response.status(), 201, "A new synthetic WhatsApp contact must be created");
    await page.waitForFunction(() => {
      const form = document.querySelector("#contact-form");
      return document.querySelector("#contact-message")?.textContent?.trim() ===
        "Contacto guardado. La tienda mostrará los contactos habilitados." &&
        form?.dataset.adminFeedbackPending !== "true";
    }, null, { timeout: 10000 });
  };

  await saveContact({ label: "Ventas QA", phone: "+505 88881111", isPrimary: true, showPublic: true });
  let contactCatalog = await page.evaluate(async () => (await (await fetch("/api/catalog")).json()));
  assert.equal(contactCatalog.contacts.length, 1);
  assert.equal(contactCatalog.contacts[0].label, "Ventas QA");
  check("Primary public WhatsApp contact is saved and projected to the public catalog");

  await saveContact({ label: "Atención QA", phone: "+505 77772222", isPrimary: false, showPublic: false });
  contactCatalog = await page.evaluate(async () => (await (await fetch("/api/catalog")).json()));
  assert.equal(contactCatalog.contacts.length, 1);
  assert.equal(contactCatalog.contacts[0].label, "Ventas QA");

  const privateRow = page.locator("#contact-list li").filter({ hasText: "Atención QA" });
  const privateId = await privateRow.locator("[data-edit-contact]").getAttribute("data-edit-contact");
  assert.ok(privateId);
  await privateRow.locator("[data-edit-contact]").click();
  await page.locator("#contact-label").fill("Atención QA visible");
  await page.locator("#contact-public").check();
  await page.locator("#contact-primary").check();
  const editResponsePromise = page.waitForResponse(response =>
    new URL(response.url()).pathname === "/api/admin/contacts/" + privateId &&
    response.request().method() === "PUT",
  { timeout: 10000 });
  await page.locator("#save-contact").click();
  const editResponse = await editResponsePromise;
  assert.equal(editResponse.status(), 200, "Editing a WhatsApp contact must succeed");
  await page.waitForFunction(() => {
    const form = document.querySelector("#contact-form");
    return document.querySelector("#contact-message")?.textContent?.trim() ===
      "Contacto guardado. La tienda mostrará los contactos habilitados." &&
      form?.dataset.adminFeedbackPending !== "true";
  }, null, { timeout: 10000 });
  contactCatalog = await page.evaluate(async () => (await (await fetch("/api/catalog")).json()));
  assert.equal(contactCatalog.contacts.length, 2);
  assert.equal(contactCatalog.contacts.find(item => item.label === "Atención QA visible")?.isPrimary, true);
  assert.equal(contactCatalog.contacts.find(item => item.label === "Ventas QA")?.isPrimary, false);
  check("Editing a contact updates public visibility and transfers primary status");

  await saveContact({ label: "Contacto QA 3", phone: "+505 77773333" });
  await saveContact({ label: "Contacto QA 4", phone: "+505 77774444" });
  await saveContact({ label: "Contacto QA 5", phone: "+505 77775555" });
  await page.locator("#contact-label").fill("Contacto QA 6");
  await page.locator("#contact-phone").fill("+505 77776666");
  await page.locator("#contact-primary").uncheck();
  await page.locator("#contact-public").check();
  const rejectedContactPromise = page.waitForResponse(response =>
    new URL(response.url()).pathname === "/api/admin/contacts" &&
    response.request().method() === "POST",
  { timeout: 10000 });
  await page.locator("#save-contact").click();
  const rejectedContactResponse = await rejectedContactPromise;
  assert.equal(rejectedContactResponse.status(), 400, "The sixth WhatsApp contact must be rejected by the API");
  const rejectedContactBody = await rejectedContactResponse.json();
  const contactLimitMessage = "A maximum of 5 WhatsApp contacts is allowed";
  assert.equal(rejectedContactBody.message, contactLimitMessage);
  await page.waitForFunction(expected => {
    const form = document.querySelector("#contact-form");
    const inlineMessage = document.querySelector("#contact-message");
    const errorToast = [...document.querySelectorAll("#admin-feedback-root .admin-feedback-toast[data-state='error']")]
      .some(toast => toast.textContent.includes(expected));
    return inlineMessage?.textContent?.trim() === expected &&
      errorToast && form?.dataset.adminFeedbackPending !== "true";
  }, contactLimitMessage, { timeout: 10000 });
  assert.equal(await page.locator("#contact-list li").count(), 5, "The rejected sixth contact must not be added");
  check("WhatsApp management enforces the five-contact limit");

  const deleteRow = page.locator("#contact-list li").filter({ hasText: "Contacto QA 5" });
  const deleteContactId = await deleteRow.locator("[data-delete-contact]").getAttribute("data-delete-contact");
  assert.ok(deleteContactId, "The fifth synthetic contact must expose its delete action");
  page.once("dialog", dialog => dialog.accept());
  const deleteResponsePromise = page.waitForResponse(response =>
    new URL(response.url()).pathname === "/api/admin/contacts/" + deleteContactId &&
    response.request().method() === "DELETE",
  { timeout: 10000 });
  await deleteRow.locator("[data-delete-contact]").click();
  const deleteResponse = await deleteResponsePromise;
  assert.equal(deleteResponse.status(), 200, "Deleting the fifth synthetic contact must succeed");
  await page.waitForFunction(() => {
    const inlineMessage = document.querySelector("#contact-message");
    const successToast = [...document.querySelectorAll("#admin-feedback-root .admin-feedback-toast[data-state='success']")]
      .some(toast => toast.textContent.includes("Contacto eliminado."));
    return inlineMessage?.textContent?.trim() === "Contacto eliminado." && successToast;
  }, null, { timeout: 10000 });
  const contactsAfterDelete = await page.evaluate(async () => (await (await fetch("/api/catalog")).json()).contacts);
  assert.ok(!contactsAfterDelete.some(contact => contact.label === "Contacto QA 5"));
  check("Deleting a contact removes it from the public catalog");

  assert.equal(result.runtimeErrors.length, 0, "Unexpected browser errors: " + result.runtimeErrors.join(" | "));
  result.passed = true;
  await page.screenshot({ path: resolve(screenshotRoot, "catalog-settings-final-mobile.png"), fullPage: true });
  await context.close();
  context = null;
} catch (error) {
  result.failures.push(error instanceof Error ? error.stack || error.message : String(error));
  throw error;
} finally {
  if (context) {
    try {
      const page = context.pages()[0];
      if (page) {
        await page.evaluate(async () => {
          const headers = { Authorization: "Bearer synthetic-qa-session" };
          await fetch("/__qa/reset-catalog-config", { method: "POST", headers });
          await fetch("/__qa/reset-products", { method: "POST", headers });
        });
      }
      await context.close();
    } catch {}
  }
  await browser.close();
  await mkdir(dirname(outputPath), { recursive: true });
  await writeFile(outputPath, JSON.stringify(result, null, 2) + "\n", "utf8");
  console.log(JSON.stringify({
    passed: result.passed,
    checksPassed: result.checks.filter(item => item.passed).length,
    checksFailed: result.checks.filter(item => !item.passed).length,
    apiWrites: result.apiWrites,
    runtimeErrors: result.runtimeErrors,
    failures: result.failures,
  }));
  console.log("Admin catalog settings report saved to " + outputPath);
}