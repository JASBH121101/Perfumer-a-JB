import test from "node:test";
import assert from "node:assert/strict";
import {
  calculatePromotionDiscount,
  normalizeCustomerAccount,
  normalizeCustomerUsername,
  normalizeCustomerAddress,
  normalizeFavorite,
  normalizePromotion,
  normalizeReviewSubmission,
  transitionReviewModeration,
} from "../src/domain/customer-engagement.mjs";

test("customer accounts normalize email and enforce password length without exposing extra fields", () => {
  const account = normalizeCustomerAccount({ id: "account-1", customerId: "customer-1", username: " Steven.JB ", email: " PERSON@EXAMPLE.COM ", password: ["secure", "pass", "2026"].join("-") });
  assert.equal(account.username, "steven.jb");
  assert.equal(account.email, "person@example.com");
  assert.equal(account.customerId, "customer-1");
  assert.throws(() => normalizeCustomerAccount({ id: "a", customerId: "c", username: "valid_user", email: "bad", password: "short" }), TypeError);
});

test("customer usernames normalize case and enforce an unambiguous length and character set", () => {
  assert.equal(normalizeCustomerUsername("  Steven_01 "), "steven_01");
  for (const invalid of ["ab", "contains space", "ñandú", "has/slash", "_starts-with-symbol", "x".repeat(33)]) {
    assert.throws(() => normalizeCustomerUsername(invalid), TypeError);
  }
});

test("reviews require a verified delivered purchase and enter pending moderation", () => {
  assert.throws(() => normalizeReviewSubmission({ customerId: "c", productId: "p", orderId: "o", rating: 5, body: "Muy buena fragancia" }), /comprados y entregados/u);
  const review = normalizeReviewSubmission({ customerId: "c", productId: "p", orderId: "o", rating: 5, body: "Muy buena fragancia" }, { verifiedPurchase: true });
  assert.equal(review.status, "pending");
  assert.equal(review.rating, 5);
  assert.throws(() => normalizeReviewSubmission({ customerId: "c", productId: "p", orderId: "o", rating: 6, body: "Muy buena fragancia" }, { verifiedPurchase: true }), TypeError);
});

test("review moderation only allows pending to approved/rejected transitions", () => {
  const pending = { id: "r1", status: "pending" };
  const approved = transitionReviewModeration(pending, { status: "approved", actorId: "admin-1", note: "Verificada" }, { now: "2026-12-09T02:00:00Z" });
  assert.equal(approved.status, "approved");
  assert.equal(approved.moderatedBy, "admin-1");
  assert.throws(() => transitionReviewModeration(approved, { status: "rejected", actorId: "admin-1" }), /pendientes/u);
});

test("favorites require stable customer and product identifiers", () => {
  assert.deepEqual(normalizeFavorite({ customerId: "c-1", productId: "p-1" }), { customerId: "c-1", productId: "p-1" });
  assert.throws(() => normalizeFavorite({ customerId: "", productId: "p-1" }), TypeError);
});

test("promotions normalize codes, validate windows, and calculate bounded discounts", () => {
  const promo = normalizePromotion({ code: " invierno 20 ", discountType: "percentage", discountBasisPoints: 2000, isActive: true }, { idFactory: () => "promo-1", now: "2026-12-09T02:00:00Z" });
  assert.equal(promo.code, "INVIERNO20");
  const result = calculatePromotionDiscount(promo, { subtotalMinor: 10000, eligibleSubtotalMinor: 8000, currencyCode: "NIO", now: "2026-12-09T02:00:00Z" });
  assert.deepEqual(result, { eligible: true, discountMinor: 1600, code: "INVIERNO20", reason: null });
  const limited = calculatePromotionDiscount({ ...promo, usageLimit: 1 }, { subtotalMinor: 10000, currencyCode: "NIO", usageCount: 1 });
  assert.equal(limited.reason, "usage_limit");
});

test("fixed promotions enforce currency and never exceed the eligible subtotal", () => {
  const promo = normalizePromotion({ code: "SALE500", discountType: "fixed", discountAmountMinor: 5000, currencyCode: "NIO", isActive: true }, { idFactory: () => "promo-2" });
  assert.equal(calculatePromotionDiscount(promo, { subtotalMinor: 3000, currencyCode: "NIO" }).discountMinor, 3000);
  assert.equal(calculatePromotionDiscount(promo, { subtotalMinor: 3000, currencyCode: "USD" }).reason, "currency_mismatch");
});


test("saved addresses normalize repeated whitespace in optional location details", () => {
  const address = normalizeCustomerAddress({
    label: " Casa   principal ",
    department: " Managua ",
    municipality: " Managua ",
    neighborhood: " Los   Robles ",
    residential: " Residencial   Las Flores ",
    addressLine: " Avenida   Central 123 ",
    references: " Frente   al parque ",
    isDefault: true,
  });
  assert.equal(address.label, "Casa principal");
  assert.equal(address.neighborhood, "Los Robles");
  assert.equal(address.residential, "Residencial Las Flores");
  assert.equal(address.references, "Frente al parque");
  assert.equal(address.addressLine, "Avenida Central 123");
  assert.equal(address.isDefault, true);
});

test("saved address keeps optional fields bounded and rejects invalid identifiers", () => {
  assert.throws(() => normalizeCustomerAddress({
    label: "Casa", department: "Managua", municipality: "Managua",
    addressLine: "Calle 1", neighborhood: "x".repeat(101)
  }), /hasta 100 caracteres/u);
  assert.throws(() => normalizeCustomerAddress({
    id: "../unsafe", label: "Casa", department: "Managua", municipality: "Managua",
    addressLine: "Calle 1"
  }), /identificador/u);
});
