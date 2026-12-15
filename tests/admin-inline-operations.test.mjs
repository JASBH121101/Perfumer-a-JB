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
  const functionStart = admin.indexOf("async function openCreditPaymentDialog(orderId) {");
  const functionEnd = admin.indexOf("\n}", functionStart);
  const creditPaymentOpen = functionStart >= 0 && functionEnd > functionStart
    ? admin.slice(functionStart, functionEnd)
    : "";
  assert.ok(creditPaymentOpen.includes("const returnFocus=document.activeElement;"));
  assert.ok(creditPaymentOpen.includes('openAdminInlineOperation(dialog,{module:"credits",view:"credit-payment",opener:returnFocus})'));
  assert.ok(creditPaymentOpen.includes('if(dialog.hidden){'));
  assert.ok(creditPaymentOpen.includes('panel.dataset.activeOperation="credit-payment"'));
  assert.ok(admin.includes('document.addEventListener("click",event=>{'));
  assert.ok(admin.includes('closest("#credit-orders-table [data-credit-order-payment]")'));
});


test("credit abonos require a visible review before POST and the history close action exits the inline view",()=>{
  const start=admin.indexOf('$("#credit-payment-form")?.addEventListener("submit",async event=>{');
  const end=admin.indexOf(String.fromCharCode(10)+"const customerProfileMethods",start);
  const submitFlow=start>=0&&end>start?admin.slice(start,end):"";
  assert.ok(submitFlow.includes('confirmAdminRecordReview("Verificar abono de crédito",reviewRows)'));
  assert.ok(submitFlow.indexOf("confirmAdminRecordReview(")<submitFlow.indexOf('api("/api/admin/sales/orders/'));
  assert.ok(admin.includes('$("#credit-payment-close")?.addEventListener("click",()=>closeAdminInlineOperation($("#credit-payment-dialog")))'));
});

test("Inline admin operations have a direct DOM fallback when navigation listeners are unavailable",()=>{
  const openStart=admin.indexOf("function openAdminInlineOperation(");
  const closeStart=admin.indexOf("function closeAdminInlineOperation(",openStart);
  const escapeStart=admin.indexOf('document.addEventListener("keydown"',closeStart);
  const openFlow=openStart>=0&&closeStart>openStart?admin.slice(openStart,closeStart):"";
  const closeFlow=closeStart>=0&&escapeStart>closeStart?admin.slice(closeStart,escapeStart):"";
  assert.ok(openFlow.includes("const ownerPanel=dashboard.querySelector("));
  assert.ok(openFlow.includes("section.dataset.adminInlineReturnView=ownerPanel.dataset.activeOperation||\"menu\""));
  assert.ok(openFlow.includes("if(section.hidden&&ownerPanel)"));
  assert.ok(openFlow.includes("ownerPanel.dataset.activeOperation=targetView"));
  assert.ok(closeFlow.includes("if(!section.hidden)"));
  assert.ok(closeFlow.includes("const requestedReturn=section.dataset.adminInlineReturnView||\"menu\""));
  assert.ok(closeFlow.includes("views.forEach(item=>{item.hidden=item!==target;})"));
});
