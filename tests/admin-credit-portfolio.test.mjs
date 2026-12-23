import test from "node:test";
import assert from "node:assert/strict";
import { filterCreditAccounts, groupCreditOrdersByCustomer } from "../public/assets/credit-portfolio.mjs";

test("credit sales for the same customer and currency consolidate while preserving every invoice", () => {
  const accounts = groupCreditOrdersByCustomer([
    { id: "sale-1", customerId: "customer-1", customerName: "Will Pintor", currency: "NIO", soldAt: "2026-12-07", productName: "Good Girl Clásico × 1", total: 750, paid: 700, balance: 50, waived: 50 },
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
