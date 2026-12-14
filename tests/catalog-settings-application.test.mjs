import test from "node:test";
import assert from "node:assert/strict";
import { createCatalogApplication } from "../src/application/catalog-application.mjs";

function createRepository() {
  const state = { settings: { primaryCurrency: "USD", photosEnabled: true, stockLowThreshold: 3 } };
  return {
    state,
    async listProducts() { return []; },
    async listCategories() { return []; },
    async listEnabledCurrencies() {
      return [
        { code: "USD", name: "Dólar estadounidense", minorUnit: 2, enabled: true },
        { code: "NIO", name: "Córdoba nicaragüense", minorUnit: 2, enabled: true },
      ];
    },
    async listFieldDefinitions() { return []; },
    async listBusinessContacts() { return []; },
    async getCatalogSettings() { return structuredClone(state.settings); },
    async saveCatalogSettings(settings) {
      state.settings = structuredClone(settings);
      return structuredClone(settings);
    },
  };
}

test("Admin updates the primary reference currency and public photo visibility", async () => {
  const repository = createRepository();
  const application = createCatalogApplication({ repository });
  const saved = await application.updateCatalogSettings({
    primaryCurrency: "NIO",
    photosEnabled: false,
    stockLowThreshold: 9,
  });
  assert.deepEqual(saved, { primaryCurrency: "NIO", photosEnabled: false, stockLowThreshold: 9, catalogFacetVisibility: "auto", fragrancePriceRanges: { arabes: { base: null, minimum: null, maximum: null }, designers: { base: null, minimum: null, maximum: null }, niche: { base: null, minimum: null, maximum: null } } });
  assert.deepEqual(repository.state.settings, saved);
});

test("Admin cannot select a disabled or unsupported catalog currency", async () => {
  const repository = createRepository();
  const application = createCatalogApplication({ repository });
  await assert.rejects(
    application.updateCatalogSettings({ primaryCurrency: "EUR", photosEnabled: true }),
    /debe estar habilitada/u,
  );
});

test("Admin catalog settings reject non-boolean photo visibility", async () => {
  const repository = createRepository();
  const application = createCatalogApplication({ repository });
  await assert.rejects(
    application.updateCatalogSettings({ primaryCurrency: "USD", photosEnabled: "false" }),
    /fotografías/u,
  );
});
