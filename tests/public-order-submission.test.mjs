import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  fingerprintPublicOrderSubmission,
  normalizePublicOrderSubmission,
} from "../src/domain/public-order-submission.mjs";

const valid = () => ({
  idempotencyKey: "jb-order-request-20261208-0001",
  currencyCode: "nio",
  items: [
    { productId: "product-amber", quantity: 2 },
    { productId: "product-yara", quantity: 1 },
  ],
  customer: {
    name: "Cliente de prueba",
    phone: "+505 (8777) 6666",
    email: "cliente@example.com",
    note: "Confirmar disponibilidad",
    consent: true,
  },
});

test("public order submission normalizes only identifiers, quantities and consented customer details", () => {
  const result = normalizePublicOrderSubmission(valid());
  assert.equal(result.currencyCode, "NIO");
  assert.equal(result.customer.phone, "50587776666");
  assert.equal(result.customer.name, "Cliente de prueba");
  assert.equal(result.customer.consent, true);
  assert.equal(result.sourceChannel, "whatsapp");
  assert.deepEqual(result.items, [
    { productId: "product-amber", quantity: 2 },
    { productId: "product-yara", quantity: 1 },
  ]);
  assert.equal("unitPriceMinor" in result.items[0], false);
  assert.equal("price" in result.items[0], false);
});

test("public order submission requires explicit privacy consent and valid customer contact", () => {
  assert.throws(() => normalizePublicOrderSubmission({
    ...valid(), customer: { ...valid().customer, consent: false },
  }), /consent is required/u);
  assert.throws(() => normalizePublicOrderSubmission({
    ...valid(), customer: { ...valid().customer, phone: "123" },
  }), /8 to 15 digits/u);
  assert.throws(() => normalizePublicOrderSubmission({
    ...valid(), customer: { ...valid().customer, email: "not-an-email" },
  }), /email is invalid/u);
});

test("public order submission rejects duplicate products, excessive quantities and unsafe keys", () => {
  assert.throws(() => normalizePublicOrderSubmission({
    ...valid(), idempotencyKey: "short",
  }), /Idempotency key/u);
  assert.throws(() => normalizePublicOrderSubmission({
    ...valid(), items: [{ productId: "p1", quantity: 1 }, { productId: "p1", quantity: 2 }],
  }), /only once/u);
  assert.throws(() => normalizePublicOrderSubmission({
    ...valid(), items: [{ productId: "p1", quantity: 21 }],
  }), /between 1 and 20/u);
});

test("public request fingerprint is stable and changes when customer or product intent changes", async () => {
  const first = normalizePublicOrderSubmission(valid());
  const second = normalizePublicOrderSubmission(valid());
  assert.equal(await fingerprintPublicOrderSubmission(first), await fingerprintPublicOrderSubmission(second));
  const changed = normalizePublicOrderSubmission({
    ...valid(), customer: { ...valid().customer, phone: "+505 8666 5555" },
  });
  assert.notEqual(await fingerprintPublicOrderSubmission(first), await fingerprintPublicOrderSubmission(changed));
});

test("Block 6 migration adds customer-consent, public-reference and product availability snapshots", () => {
  const migration = readFileSync(new URL("../migrations/0023_public_order_submission_details.sql", import.meta.url), "utf8");
  assert.match(migration, /ADD COLUMN IF NOT EXISTS public_reference TEXT/u);
  assert.match(migration, /request_fingerprint TEXT NOT NULL/u);
  assert.match(migration, /customer_privacy_consent_at TIMESTAMPTZ/u);
  assert.match(migration, /product_slug_snapshot TEXT/u);
  assert.match(migration, /availability_snapshot TEXT/u);
  assert.match(migration, /DO \$\$[\s\S]*pg_constraint[\s\S]*END \$\$/u);
  assert.match(migration, /idx_public_orders_fingerprint_created/u);
});
