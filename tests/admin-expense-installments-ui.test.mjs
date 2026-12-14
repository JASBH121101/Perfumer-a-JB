import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const html = await readFile(new URL("../public/admin/index.html", import.meta.url), "utf8");
const admin = await readFile(new URL("../public/assets/admin-v2.js", import.meta.url), "utf8");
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
  assert.match(serviceWorker, /perfumeria-jb-admin-shell-v98/u);
  assert.ok(serviceWorker.includes('"/assets/product-image-background-removal.js"'));
  assert.ok(serviceWorker.includes('await cache.delete("/assets/admin-v2.js")'));
  assert.match(html, /admin-v2\.js\?v=20261214-phase3-commercial-lines-v1&product-photo-roles=20261214-v1&saved-photo-review=20261213-v5/u);
});


test("expense installment dialog is mounted beside the dashboard navigation, not inside the credits panel",()=>{
  const dialogIndex=html.indexOf('<dialog id="operating-expense-payment-dialog"');
  const navEnd=html.indexOf("</nav>",html.indexOf('<nav id="admin-nav"'));
  const creditsPanel=html.indexOf('<section id="admin-panel-credits"');
  assert.ok(dialogIndex>navEnd);
  assert.ok(dialogIndex<creditsPanel);
});
