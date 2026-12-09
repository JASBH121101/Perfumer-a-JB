import test from "node:test";
import assert from "node:assert/strict";
import {
  calculatePromotionDiscount,
  normalizeCustomerAccount,
  normalizeFavorite,
  normalizePromotion,
  normalizeReviewSubmission,
  transitionReviewModeration,
} from "../src/domain/customer-engagement.mjs";

test("customer accounts normalize email and enforce password length without exposing extra fields", () => {
  const account = normalizeCustomerAccount({ id: "account-1", customerId: "customer-1", email: " PERSON@EXAMPLE.COM ", password: ["secure", "pass", "2026"].join("-") });
  assert.equal(account.email, "person@example.com");
  assert.equal(account.customerId, "customer-1");
  assert.throws(() => normalizeCustomerAccount({ id: "a", customerId: "c", email: "bad", password: "short" }), TypeError);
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


test("percentage promotion enforces active window, minimum subtotal and caps discount to eligible products", () => {
  const promotion = normalizePromotion({
    code: "LIMITED20", discountType: "percentage", discountBasisPoints: 2000,
    minimumSubtotalMinor: 5000, startsAt: "2026-12-01T00:00:00.000Z",
    endsAt: "2026-12-31T00:00:00.000Z", isActive: true,
  }, { idFactory: () => "promo-window", now: "2026-12-09T12:00:00.000Z" });
  assert.equal(calculatePromotionDiscount(promotion, {
    subtotalMinor: 4000, currencyCode: "NIO", now: "2026-12-09T12:00:00.000Z",
  }).reason, "minimum_subtotal");
  assert.equal(calculatePromotionDiscount(promotion, {
    subtotalMinor: 10000, eligibleSubtotalMinor: 2500, currencyCode: "NIO", now: "2026-12-09T12:00:00.000Z",
  }).discountMinor, 500);
  assert.equal(calculatePromotionDiscount(promotion, {
    subtotalMinor: 10000, currencyCode: "NIO", now: "2027-01-01T00:00:00.000Z",
  }).reason, "expired");
});

