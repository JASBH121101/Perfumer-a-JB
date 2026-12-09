import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildCatalogOrderMessage } from "../public/assets/catalog-commercial.mjs";

const orderRepository = readFileSync(new URL("../src/platform/postgres-public-order-repository.mjs", import.meta.url), "utf8");
const worker = readFileSync(new URL("../src/worker/index.mjs", import.meta.url), "utf8");
const promotionRepository = readFileSync(new URL("../src/platform/postgres-customer-engagement-repository.mjs", import.meta.url), "utf8");
const migration = readFileSync(new URL("../migrations/0033_public_order_promotions.sql", import.meta.url), "utf8");
const admin = readFileSync(new URL("../public/admin/index.html", import.meta.url), "utf8");
const adminScript = readFileSync(new URL("../public/assets/admin-promotions.js", import.meta.url), "utf8");
const checkout = readFileSync(new URL("../public/assets/catalog-commercial-ui.mjs", import.meta.url), "utf8");
const reviewScript = readFileSync(new URL("../public/assets/admin-customer-reviews.js", import.meta.url), "utf8");
const customerAccountUi = readFileSync(new URL("../public/assets/customer-account-ui.mjs", import.meta.url), "utf8");

test("public checkout locks a promotion row, rechecks limits and persists discounted order plus redemption atomically", () => {
  const lock = orderRepository.indexOf("SELECT id FROM promotions WHERE id=? FOR UPDATE");
  const update = orderRepository.indexOf("UPDATE promotions SET usage_count=usage_count+1");
  const order = orderRepository.indexOf("INSERT INTO public_orders");
  const redemption = orderRepository.indexOf("INSERT INTO promotion_redemptions");
  assert.ok(lock >= 0 && update > lock && order > update && redemption > order);
  assert.match(orderRepository, /totalMinor = aggregate\.subtotalMinor - discountMinor/u);
  assert.match(orderRepository, /PromotionUsageConflictError/u);
  assert.match(orderRepository, /discountMinor: Number\(row\.discount_minor \?\? 0\)/u);
  assert.match(migration, /total_minor = subtotal_minor - discount_minor/u);
});

test("Admin exposes authenticated promotion management for percentage and fixed coupons", () => {
  assert.match(admin, /data-operation-open="promotions"/u);
  assert.match(admin, /id="promotion-form"/u);
  assert.match(adminScript, /\/api\/admin\/promotions/u);
  assert.match(adminScript, /discountPercent/u);
  assert.match(adminScript, /discountAmount/u);
  assert.match(worker, /pathname === "\/api\/admin\/promotions"/u);
  assert.match(worker, /promotionMatch && request\.method === "PATCH"/u);
  assert.ok(worker.includes("pathname.match(/^[/]api[/]admin[/]promotions[/]([^/]+)$/u)"));
});

test("checkout sends the coupon and confirmed savings are included in customer messaging", () => {
  assert.match(checkout, /promotionCode: String\(formData\.get\("promotionCode"\)/u);
  assert.match(checkout, /promotionSummary/u);
  assert.match(checkout, /order\.discountMinor/u);
  const message = buildCatalogOrderMessage(
    [{ name: "Santal 33", quantity: 1, price: "C$850", availability: "available" }],
    { orderReference: "JB-12345678", promotionSummary: "JB20 aplicado. Ahorro C$170. Total C$680." },
  );
  assert.match(message, /Promoción: JB20 aplicado\. Ahorro C\$170\. Total C\$680\./u);
});


test("Admin review moderation endpoint path uses a valid URL-prefix regular expression", () => {
  assert.ok(reviewScript.includes('String(path).replace(/^[/]api[/]/u, ""), apiRoot);'));
});


test("customer account order history presents confirmed promotion savings", () => {
  assert.match(customerAccountUi, /order\.discountMinor/u);
  assert.match(customerAccountUi, /order\.promotionCode/u);
  assert.match(customerAccountUi, /Ahorro:/u);
});
