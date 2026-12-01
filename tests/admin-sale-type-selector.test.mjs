import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("../public/admin/index.html", import.meta.url), "utf8");
const js = readFileSync(new URL("../public/assets/admin-v2.js", import.meta.url), "utf8");

test("sale registration offers consumer general, registered customer and credit", () => {
  assert.match(html, /id="sale-customer-type"/);
  assert.match(html, /value="consumer_general"/);
  assert.match(html, /value="registered_customer"/);
  assert.match(html, /value="credit"/);
});

test("sale type controls client fields and cash/credit behavior", () => {
  assert.match(js, /const saleType=\$\("#sale-customer-type"\)\?\.value\|\|"consumer_general"/);
  assert.match(js, /customerFields\.hidden=saleType==="consumer_general"/);
  assert.match(js, /customer\.required=credit\|\|registered/);
  assert.match(js, /paymentType\.value=credit\?"credit":"cash"/);
});

test("consumer-general sales omit customer while client and credit payloads retain selected customer", () => {
  assert.match(js, /customerId:\$\("#sale-customer-type"\)\.value==="consumer_general"\?null:\(\$\("#sale-customer"\)\.value\|\|null\)/);
  assert.match(js, /customerType\.value = "credit"/);
});

test("credit flow remains customer-linked and initial payment/due date fields remain wired", () => {
  assert.match(html, /id="sale-initial-payment"/);
  assert.match(html, /id="sale-due-date"/);
  assert.match(js, /due\.required=credit\&\&total-Number/);
});
