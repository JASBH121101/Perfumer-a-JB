import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const html = await readFile(new URL("../public/admin/index.html", import.meta.url), "utf8");
const admin = await readFile(new URL("../public/assets/admin-v2.js", import.meta.url), "utf8");
const css = await readFile(new URL("../public/assets/admin-mobile-pwa.css", import.meta.url), "utf8");
const promotions = await readFile(new URL("../public/assets/admin-promotions.js", import.meta.url), "utf8");

test("Sales capture multiple initial payment methods and preview the amount received", () => {
  assert.match(html, /id="sale-initial-payment-rows"/u);
  assert.match(html, /id="add-sale-payment-line"/u);
  assert.match(html, /id="sale-initial-payment-total"/u);
  assert.match(admin, /initialPayments:collectSaleInitialPayments\(\)/u);
  assert.match(admin, /Una venta admite hasta 5 formas de pago/u);
  assert.match(admin, /El total está cubierto/u);
});

test("Sales currency is chosen explicitly and inventory cost converts independently", () => {
  assert.ok(admin.includes('const currency=String($("#sale-currency").value||"").toUpperCase();'));
  assert.ok(admin.includes('if(!currency){'));
  assert.ok(admin.includes('const costCurrency=String(p.purchaseCostCurrencyCode||p.price?.currency||currency).toUpperCase();'));
  assert.ok(admin.includes('convertPaymentAmount(Number(p.purchaseCost),costCurrency,currency)'));
  assert.ok(admin.includes("data-sale-payment-currency"));
});

test("Sale cart requires the chosen invoice currency and rejects implicit selection", () => {
  assert.ok(admin.includes('const currency=String($("#sale-currency").value||"").toUpperCase();'));
  assert.ok(admin.includes('if(!currency){message("#sale-message","Seleccioná la moneda de la venta antes de añadir productos."'));
  assert.ok(admin.includes('const currency=saleCart[0]?.currency||$("#sale-currency")?.value||"";'));
  assert.ok(admin.includes('const costCurrency=String(p.purchaseCostCurrencyCode||p.price?.currency||currency).toUpperCase();'));
});

test("Credit installment capture splits one abono across several methods and previews its remaining balance", () => {
  assert.match(html, /id="credit-payment-rows"/u);
  assert.match(html, /id="add-credit-payment-line"/u);
  assert.match(html, /id="credit-payment-total-note"/u);
  assert.match(admin, /payments:collectCreditPaymentLines\(\)/u);
  assert.match(admin, /Un abono admite hasta 5 formas de pago/u);
  assert.match(admin, /Saldo después de este abono/u);
});

test("Split payment controls adapt to mobile without horizontal layout requirements", () => {
  assert.match(css, /\.sale-payment-rows\s*\{[^}]*grid-template-columns:repeat\(auto-fit/u);
  assert.match(css, /@media\(max-width:650px\)\{[\s\S]*?\.sale-payment-rows\{grid-template-columns:minmax\(0,1fr\)\}/u);
});


test("Adding products never invents an initial payment; received amounts stay blank until entered", () => {
  assert.match(admin, /container\.innerHTML = salePaymentLineMarkup\(1, \{ autoAmount: false \}\)/u);
  assert.match(admin, /if \(refreshAutoAmount && autoRow\)/u);
  assert.match(admin, /const isCredit = \$\("#sale-payment-type"\)\?\.value === "credit"/u);
  assert.match(admin, /initialPayments:collectSaleInitialPayments\(\)/u);
});

test("Sale registration rejects overpayment and incomplete cash collection before submit", () => {
  assert.match(admin, /const overpaid = received > total \+ 0\.005/u);
  assert.match(admin, /!overpaid/u);
  assert.match(admin, /Math\.abs\(balance\) < 0\.005/u);
});


test("Currency selectors for received sale and credit payments start with an explicit choice", () => {
  assert.match(admin, /function paymentCurrencyOptions\(selected = ""\)/u);
  assert.ok(admin.includes('return \'<option value="">Elegir opción</option>\' + enabledTenderCurrencies()'));
  assert.ok(admin.includes('const defaultCurrency = currency || "";'));
  assert.ok(html.includes('id="bank-account-currency" required><option value="">Elegir opción</option>'));
});


test("All new transaction, product, supplier and promotion currency selectors start at Elegir opción", () => {
  assert.ok(admin.includes('const saleCurrencyOptions=[new Option("Elegir opción",""),...data.currencies.map(currency=>new Option(getCurrencySymbol(currency.code),String(currency.code)))]'));
  assert.ok(admin.includes('target.replaceChildren(...saleCurrencyOptions.map(option=>option.cloneNode(true)))'));
  assert.ok(!admin.includes('$("#sale-currency").innerHTML=saleCurrencyOptions'));
  assert.ok(!admin.includes('$("#sale-historical-currency").innerHTML=saleCurrencyOptions'));
  assert.ok(admin.includes('select.innerHTML=\'<option value="">Elegir opción</option>\'+supplierOptions'));
  assert.ok(admin.includes('purchaseCurrency.innerHTML=\'<option value="">Elegir opción</option>\'+purchaseOptions'));
  assert.ok(admin.includes(': savedPrice?.[0] || "";'));
  assert.ok(admin.includes('note.textContent = "Seleccioná la moneda de la venta."'));
  assert.ok(promotions.includes('new Option("Elegir opción","")'));
  assert.ok(promotions.includes('$("#promotion-currency").required = fixed;'));
  assert.ok(html.includes('id="bank-account-currency" required><option value="">Elegir opción</option>'));
});

test("Sales history distinguishes cash received from the accounting-currency equivalent", () => {
  assert.ok(admin.includes('\"Al crédito · Cobrado: \"+formatMoney(s.paid,s.currency)+\" · Pendiente: \"+formatMoney(s.balance,s.currency)'));
  assert.ok(admin.includes('\"Equivalente contable: \"+formatMoney(s.baseTotal,s.baseCurrency)'));
});
