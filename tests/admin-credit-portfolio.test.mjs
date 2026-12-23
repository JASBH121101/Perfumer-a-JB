import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { filterCreditAccounts, groupCreditOrdersByCustomer } from "../public/assets/credit-portfolio.mjs";

test("credit sales for the same customer and currency consolidate while preserving every invoice", () => {
  const accounts = groupCreditOrdersByCustomer([
    { id: "sale-1", customerId: "customer-1", customerName: "Will Pintor", currency: "NIO", soldAt: "2026-12-07", productName: "Good Girl Clásico × 1", total: 750, paid: 700, balance: 0, waived: 50 },
    { id: "sale-2", customerId: "customer-1", customerName: "Will Pintor", currency: "NIO", soldAt: "2026-12-18", productName: "Black Opium × 1", total: 800, paid: 0, balance: 800, waived: 0 },
  ]);
  assert.equal(accounts.length, 1);
  assert.equal(accounts[0].customerName, "Will Pintor");
  assert.equal(accounts[0].orderCount, 2);
  assert.equal(accounts[0].purchases, 1550);
  assert.equal(accounts[0].collected, 700);
  assert.equal(accounts[0].waived, 50);
  assert.equal(accounts[0].outstanding, 800);
  assert.deepEqual(accounts[0].orders.map(order => order.id), ["sale-2", "sale-1"]);
  assert.equal(filterCreditAccounts(accounts, "pending").length, 1);
  assert.equal(filterCreditAccounts(accounts, "settled").length, 0);
});

test("different currencies and different customer IDs never merge", () => {
  const accounts = groupCreditOrdersByCustomer([
    { id: "nio-1", customerId: "same-name-a", customerName: "Carlos", currency: "NIO", balance: 100, total: 100 },
    { id: "usd-1", customerId: "same-name-a", customerName: "Carlos", currency: "USD", balance: 5, total: 5 },
    { id: "other-1", customerId: "same-name-b", customerName: "Carlos", currency: "NIO", balance: 50, total: 50 },
  ]);
  assert.equal(accounts.length, 3);
});

test("sales without a stable customer ID remain separate accounts", () => {
  const accounts = groupCreditOrdersByCustomer([
    { id: "anonymous-1", customerName: "Cliente", currency: "NIO", balance: 20 },
    { id: "anonymous-2", customerName: "Cliente", currency: "NIO", balance: 30 },
  ]);
  assert.equal(accounts.length, 2);
});

test("fully paid or waived client accounts appear only in Pagados", () => {
  const accounts = groupCreditOrdersByCustomer([
    { id: "sale-1", customerId: "customer-1", customerName: "Will Pintor", currency: "NIO", total: 750, paid: 700, balance: 0, waived: 50 },
  ]);
  assert.equal(filterCreditAccounts(accounts, "pending").length, 0);
  assert.equal(filterCreditAccounts(accounts, "settled").length, 1);
});


test("Admin renders one account per customer while preserving each sale and perfume detail", () => {
  const html = readFileSync(new URL("../public/admin/index.html", import.meta.url), "utf8");
  const script = readFileSync(new URL("../public/assets/admin-v2.js", import.meta.url), "utf8");
  const css = readFileSync(new URL("../public/assets/admin-credit-status.css", import.meta.url), "utf8");
  assert.match(html, /id="credits-order-history-title">Cartera por cliente/u);
  assert.match(script, /groupCreditOrdersByCustomer\(creditOrders\)/u);
  assert.match(script, /data-credit-order-payment=/u);
  assert.match(script, /credit-account-sale__heading/u);
  assert.match(script, /formatMoney\(account\.purchases,account\.currency\)/u);
  assert.match(script, /formatMoney\(account\.collected,account\.currency\)/u);
  assert.match(script, /formatMoney\(account\.waived,account\.currency\)/u);
  assert.match(script, /formatMoney\(account\.outstanding,account\.currency\)/u);
  assert.doesNotMatch(script, /visibleOrders\.map\(order=>/u, "The obsolete per-sale table renderer must not remain active.");
  assert.match(css, /\.credit-account-sale/u);
});

test("Credit waiver workflow is visible, validated and kept separate from collected payments", () => {
  const html = readFileSync(new URL("../public/admin/index.html", import.meta.url), "utf8");
  const script = readFileSync(new URL("../public/assets/admin-v2.js", import.meta.url), "utf8");
  const application = readFileSync(new URL("../src/application/catalog-application.mjs", import.meta.url), "utf8");
  const operations = readFileSync(new URL("../src/platform/postgres-sales-operations.mjs", import.meta.url), "utf8");
  const worker = readFileSync(new URL("../src/worker/index.mjs", import.meta.url), "utf8");
  assert.match(html, /id="credit-condonation-form"/u);
  assert.match(html, /id="credit-condonation-reason"/u);
  assert.match(script, /\/adjustments/u);
  assert.match(script, /Condonación; no se registra como dinero recibido/u);
  assert.match(application, /async registerCreditAdjustment\(orderId, input\)/u);
  assert.match(operations, /waived_minor = waived_minor \+ \?/u);
  assert.match(operations, /INSERT INTO sales_order_adjustments/u);
  assert.doesNotMatch(operations.slice(operations.indexOf("export async function saveCreditAdjustment"), operations.indexOf("export async function listSaleOrderAdjustments")), /paid_minor\s*=\s*paid_minor\s*\+/u);
  assert.match(worker, /creditAdjustmentsMatch/u);
  assert.match(worker, /registerCreditAdjustment/u);

});

test("Mobile inventory toolbar is readable in the Admin PWA stylesheet", () => {
  const css = readFileSync(new URL("../public/assets/admin-mobile-pwa.css", import.meta.url), "utf8");
  assert.match(css, /@media\(max-width:650px\)[\s\S]*?\.product-list-toolbar\{display:grid/u);
  assert.match(css, /\.product-list-toolbar \.product-search-field\{grid-column:1\/-1;/u);
  assert.match(css, /overflow-wrap:normal;/u);
  assert.match(css, /hyphens:none;/u);
});

test("Admin PWA precaches the versioned credit portfolio module by its request pathname", () => {
  const sw = readFileSync(new URL("../public/admin/sw.js", import.meta.url), "utf8");
  assert.match(sw, /STATIC_ASSETS[\s\S]*?"\/assets\/credit-portfolio\.mjs"/u);
  assert.doesNotMatch(sw, /"\/assets\/credit-portfolio\.mjs\?v=/u);
});

test("Local QA preview supports credit waiver reads and authenticated writes", () => {
  const preview = readFileSync(new URL("../scripts/performance-preview-server.mjs", import.meta.url), "utf8");
  assert.match(preview, /const adjustmentHistoryMatch = pathname\.match/u);
  assert.match(preview, /const creditAdjustmentMatch = pathname\.match/u);
  assert.match(preview, /order\.waived = Math\.round/u);
  assert.match(preview, /order\.balance = Math\.max\(0, Math\.round/u);
  assert.match(preview, /adjustments: \[\]/u);
});
