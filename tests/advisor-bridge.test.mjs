import test from "node:test";
import assert from "node:assert/strict";
import {
  toAdvisorCandidate, requestFragranceAdvice, getAdvisorBridgeInfo,
} from "../src/engines/advisor-bridge.mjs";

const candidates = [
  {
    id: "p-1", name: "Citrus One", productType: "perfume",
    price: { amount: 50, currency: "USD" },
    attributes: { scentFamilies: ["citrus"], topNotes: ["bergamot"] },
    status: "active",
  },
  {
    id: "p-2", name: "Woody Two", productType: "perfume",
    price: { amount: 1800, currency: "NIO" },
    attributes: { scentFamilies: ["woody"] },
    status: "active",
  },
];

test("maps catalog records without changing native prices or inventing attributes", () => {
  const usd = toAdvisorCandidate(candidates[0]);
  const nio = toAdvisorCandidate(candidates[1]);
  assert.equal(usd.attributes.priceUSD, 50);
  assert.equal(nio.attributes.priceNIO, 1800);
  assert.equal(usd.attributes.longevityHours, undefined);
  assert.equal(usd.attributes.scentFamilies[0], "citrus");
});

test("calls the supplied AdvisorCore with fragrance-domain candidates", () => {
  let received;
  const advisor = { advise(request) { received = request; return { engineId: "JBAE" }; } };
  const result = requestFragranceAdvice({
    advisor, products: candidates,
    customerMessage: "Busco algo cítrico para el día",
  });
  assert.equal(result.engineId, "JBAE");
  assert.equal(received.domain, "fragrance");
  assert.equal(received.products.length, 2);
  assert.equal(received.customerMessage, "Busco algo cítrico para el día");
});

test("excludes inactive records and refuses to fabricate candidate counts", () => {
  const advisor = { advise() { throw new Error("must not run"); } };
  assert.throws(() => requestFragranceAdvice({
    advisor, products: [{ ...candidates[0], status: "inactive" }, candidates[1]],
  }), /2 to 4 active/u);
});

test("excludes drafts and perfume sets from individual fragrance recommendations", () => {
  let received;
  const advisor = { advise(request) { received = request; return { engineId: "JBAE" }; } };
  const catalog = [
    ...candidates,
    { id: "set-1", name: "Gift Set", productType: "perfume_set", status: "published" },
    { id: "draft-1", name: "Draft perfume", productType: "perfume", status: "draft" },
  ];
  requestFragranceAdvice({ advisor, products: catalog });
  assert.deepEqual(received.products.map(item => item.id), ["p-1", "p-2"]);
});

test("rejects unsupported product types and missing engine instances", () => {
  assert.throws(() => toAdvisorCandidate({
    id: "x", name: "Unknown", productType: "unknown", attributes: {},
  }), /Unsupported Advisor fragrance productType/u);
  assert.throws(() => requestFragranceAdvice({ products: candidates }), /Advisor Engine instance/u);
});

test("documents that the bridge never converts currencies", () => {
  const info = getAdvisorBridgeInfo();
  assert.equal(info.engineId, "JBAE");
  assert.equal(info.currencyConversion, false);
  assert.deepEqual(info.currencies, ["USD", "NIO"]);
});