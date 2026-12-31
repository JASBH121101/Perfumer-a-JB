import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const html = await readFile(new URL("../public/admin/index.html", import.meta.url), "utf8");
const admin = await readFile(new URL("../public/assets/admin-v2.js", import.meta.url), "utf8");
const css = await readFile(new URL("../public/assets/admin-mobile-pwa.css", import.meta.url), "utf8");

test("Sales capture multiple initial payment methods and preview the amount received", () => {
  assert.match(html, /id="sale-initial-payment-rows"/u);
  assert.match(html, /id="add-sale-payment-line"/u);
  assert.match(html, /id="sale-initial-payment-total"/u);
  assert.match(admin, /initialPayments:collectSaleInitialPayments\(\)/u);
  assert.match(admin, /Una venta admite hasta 5 formas de pago/u);
  assert.match(admin, /El total está cubierto/u);
});

test("Sale invoice currency follows catalog pricing while inventory cost converts independently", () => {
  assert.match(admin, /preferredCurrency=String\(p\.price\?\.currency\|\|data\.settings\?\.primaryCurrency\|\|Object\.keys\(p\.prices\|\|\{\}\)\[0\]\|\|"NIO"\)/u);
  assert.match(admin, /keepSelectedCurrency&&data\.currencies\.some/u);
  assert.match(admin, /const costCurrency=String\(p\.purchaseCostCurrencyCode\|\|p\.price\?\.currency\|\|currency\)/u);
  assert.match(admin, /convertPaymentAmount\(Number\(p\.purchaseCost\),costCurrency,currency\)/u);
  assert.match(admin, /data-sale-payment-currency/u);
});

test("Sale cart uses the selected invoice currency rather than the inventory purchase currency", () => {
  assert.match(admin, /const currency=String\(\$\("#sale-currency"\)\.value\|\|data\.settings\?\.primaryCurrency\|\|"NIO"\)\.toUpperCase\(\)/u);
  assert.match(admin, /preferredCurrency=String\(p\.price\?\.currency\|\|data\.settings\?\.primaryCurrency/u);
  assert.match(admin, /const costCurrency=String\(p\.purchaseCostCurrencyCode\|\|p\.price\?\.currency\|\|currency\)/u);
  assert.match(admin, /convertPaymentAmount\(Number\(p\.purchaseCost\),costCurrency,currency\)/u);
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
  assert.match(admin, /return '<option value="">Elegir opción<\\/option>' \+ enabledTenderCurrencies\(\)/u);
  assert.match(admin, /const defaultCurrency = currency \|\| ""/u);
  assert.match(html, /id="bank-account-currency" required><option value="">Elegir opción<\\/option>/u);
});
