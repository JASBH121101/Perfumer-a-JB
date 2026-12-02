import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const html = await readFile(new URL("../public/admin/index.html", import.meta.url), "utf8");
const css = await readFile(new URL("../public/assets/admin-mobile-pwa.css", import.meta.url), "utf8");
const responsiveAudit = await readFile(new URL("../scripts/audit-admin-responsive-modules.mjs", import.meta.url), "utf8");

test("Credit ledger retains all eight fields and the account count in Admin", () => {
  assert.match(html, /id="credits-order-history-title">Ventas a crédito/u);
  assert.match(html, /id="credit-orders-count"/u);
  assert.match(html, /id="credit-orders-table"/u);
  for (const field of ["Fecha", "Cliente", "Productos", "Total", "Cobrado", "Pendiente", "Vence", "Acciones"]) {
    assert.ok(html.includes("<th>"+field+"</th>"), "Credit ledger must retain "+field);
  }
});

test("Mobile credit ledger overrides the desktop min-width and renders card rows", () => {
  const block = css.slice(css.lastIndexOf("/* Bloque 3 — cartera móvil en tarjetas"));
  assert.ok(block.length > 0);
  assert.match(block, /@media\(max-width:650px\)/u);
  assert.match(block, /\.credits-order-history \.table-wrap\{overflow:visible;/u);
  assert.match(block, /\.credits-order-history table\{display:block;width:100%;min-width:0;/u);
  assert.match(block, /\.credits-order-history tbody\{display:grid;/u);
  assert.match(block, /\.credits-order-history tbody tr\{[\s\S]*?grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/u);
  assert.ok(block.includes(".admin-body .credits-order-history tbody td:nth-child(3),"));
  assert.ok(block.includes(".admin-body .credits-order-history tbody td:nth-child(8){grid-column:1/-1;}"));
  assert.match(block, /credit-payment-open\{[\s\S]*?min-height:42px/u);
});

test("JB Expert QA responsive audit measures internal credit-table overflow at mobile widths", () => {
  assert.match(responsiveAudit, /creditLedgerViewports/u);
  assert.match(responsiveAudit, /wrapperScrollWidth<=ledger\.wrapperWidth\+1/u);
  assert.match(responsiveAudit, /tableMinWidth,"0px"/u);
  assert.match(responsiveAudit, /bodyDisplay,"grid"/u);
});


test("Hybrid payment forms support several methods without overflowing mobile screens", () => {
  assert.match(html, /id="sale-initial-payment-rows"/u);
  assert.match(html, /id="add-sale-payment-line"/u);
  assert.match(html, /id="credit-payment-rows"/u);
  assert.match(html, /id="add-credit-payment-line"/u);
  assert.match(css, /\.sale-payment-rows\s*\{[^}]*grid-template-columns:repeat\(auto-fit/u);
  assert.match(css, /@media\(max-width:650px\)\{[\s\S]*?\.sale-payment-rows\{grid-template-columns:minmax\(0,1fr\)\}/u);
});


test("Legacy single-payment controls are replaced by visible split-payment rows", () => {
  assert.match(html, /id="sale-initial-payment-rows"/u);
  assert.doesNotMatch(html, /id="sale-payment-method"/u);
  assert.doesNotMatch(html, /id="credit-payment-amount"/u);
  assert.doesNotMatch(html, /id="credit-payment-method"/u);
  assert.match(admin, /initialPayments:collectSaleInitialPayments\(\)/u);
  assert.match(admin, /payments:collectCreditPaymentLines\(\)/u);
  assert.match(admin, /function updateSaleInitialPaymentSummary/u);
  assert.match(admin, /function updateCreditPaymentTotal/u);
});


test("Integration certification covers both initial split payments and later split installments", () => {
  assert.match(html, /id="sale-initial-payment-rows"/u);
  assert.match(html, /id="credit-payment-rows"/u);
  assert.match(admin, /initialPayments:collectSaleInitialPayments\(\)/u);
  assert.match(admin, /payments:collectCreditPaymentLines\(\)/u);
  assert.match(css, /\.sale-payment-row-fields\s+input/u);
  assert.match(css, /\.sale-payment-row-fields\s+select/u);
});
