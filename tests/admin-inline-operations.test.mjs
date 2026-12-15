import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("../public/admin/index.html", import.meta.url), "utf8");
const admin = readFileSync(new URL("../public/assets/admin-v2.js", import.meta.url), "utf8");
const operations = readFileSync(new URL("../public/assets/admin-operations-navigation.js", import.meta.url), "utf8");
const catalogNavigation = readFileSync(new URL("../public/assets/admin-catalog-navigation.js", import.meta.url), "utf8");

const operationsByModule = [
  ["operating-expense-payment-dialog", "expense-payment"],
  ["credit-payment-dialog", "credit-payment"],
  ["customer-profile-dialog", "customer-profile"],
  ["pdf-design-dialog", "design-options"],
];
const supplierOperations = [
  ["supplier-profile-dialog", "supplier-profile"],
  ["purchase-receive-dialog", "purchase-receive"],
  ["purchase-payment-dialog", "purchase-payment"],
];

test("Admin operational flows use integrated sections instead of native dialogs", () => {
  assert.doesNotMatch(html, /<dialog\b/u);
  for (const [id, view] of operationsByModule) {
    assert.match(html, new RegExp('<section id="' + id + '"[^>]*data-operation-view="' + view + '"', "u"));
  }
  for (const [id, view] of supplierOperations) {
    assert.match(html, new RegExp('<section id="' + id + '"[^>]*data-supplier-view="' + view + '"', "u"));
  }
  assert.match(html, /id="admin-record-review-dialog"[^>]*data-operation-view="record-review"/u);
});

test("Admin inline navigation restores the origin view and focus", () => {
  assert.match(admin, /function openAdminInlineOperation\(/u);
  assert.match(admin, /function closeAdminInlineOperation\(/u);
  assert.doesNotMatch(admin, /\.showModal\(/u);
  assert.doesNotMatch(admin, /dialog\.close\(/u);
  assert.match(operations, /jb:admin-inline-operation-open/u);
  assert.match(operations, /jb:admin-inline-operation-close/u);
  assert.match(operations, /ownerModule !== nextModule/u);
  assert.match(operations, /section\.__adminInlineEscape\(\)/u);
  assert.match(catalogNavigation, /jb:admin-supplier-inline-open/u);
  assert.match(catalogNavigation, /jb:admin-supplier-inline-close/u);
  assert.match(admin, /event\.key!=="Escape"/u);
  const mobileAudit = readFileSync(new URL("../scripts/audit-admin-mobile-functional.mjs", import.meta.url), "utf8");
  assert.match(mobileAudit, /\[data-operation-back\].*\[data-admin-inline-close\]/u);
  assert.match(admin, /active\.__adminInlineEscape\(\)/u);
  assert.match(admin, /const onEscape=\(\)=>settle\(false\)/u);
});
 
test("Credit payment inline view captures its opener before entering the payment panel", () => {
  const creditPaymentOpen = admin.match(/async function openCreditPaymentDialog\\(orderId\\) \\{([\\s\\S]*?)\\n\\}/u)?.[1] || "";
  assert.match(creditPaymentOpen, /const returnFocus=document\\.activeElement;/u);
  assert.match(creditPaymentOpen, /openAdminInlineOperation\\(dialog,\\{opener:returnFocus\\}\\)/u);
});
