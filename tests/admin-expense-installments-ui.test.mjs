import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const html = await readFile(new URL("../public/admin/index.html", import.meta.url), "utf8");
const admin = await readFile(new URL("../public/assets/admin-v2.js", import.meta.url), "utf8");
const operationNavigation = await readFile(new URL("../public/assets/admin-operations-navigation.js", import.meta.url), "utf8");
const serviceWorker = await readFile(new URL("../public/admin/sw.js", import.meta.url), "utf8");

test("initial expense payment date and additional payment date use unique DOM IDs", () => {
  const countId = id => (html.match(new RegExp('id="' + id + '"', "gu")) || []).length;
  assert.equal(countId("operating-expense-payment-date"), 1);
  assert.equal(countId("operating-expense-initial-payment-date"), 1);
  assert.match(html, /id="operating-expense-initial-payment-date" name="initialPaymentDate"/u);
  assert.match(html, /id="operating-expense-payment-date" name="paidAt"/u);
  assert.ok(admin.includes('setDayFirstDateInputValue($("#operating-expense-initial-payment-date"),currentLocalDate())'));
  assert.ok(admin.includes('const initialPaymentDate=$("#operating-expense-initial-payment-date")'));
  assert.ok(admin.includes('readDayFirstDateInputValue($("#operating-expense-payment-date"))'));
});

test("PWA shell refreshes the expense and saved-photo review modules", () => {
  assert.match(serviceWorker, /perfumeria-jb-admin-shell-v120/u);
  assert.ok(serviceWorker.includes('"/assets/product-image-background-removal.js"'));
  assert.ok(serviceWorker.includes('await cache.delete("/assets/admin-v2.js")'));
  assert.match(html, /admin-v2\.js\?[^"]*forms=20261218-unified-v1/u);
});


test("expense installment panel belongs to Expenses and is mounted into that module",()=>{
  const panel=html.match(/<section id="operating-expense-payment-dialog"[^>]*>/u)?.[0]||"";
  assert.match(panel,/data-admin-inline-module="expenses"/u);
  assert.match(panel,/data-operation-view="expense-payment"/u);
  assert.match(operationNavigation,/dashboard\.querySelectorAll\("\[data-admin-inline-module\]"\)[\s\S]*?owner\.append\(section\)/u);
});
