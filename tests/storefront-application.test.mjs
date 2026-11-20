import test from "node:test";
import assert from "node:assert/strict";
import { createCatalogApplication } from "../src/application/catalog-application.mjs";

function createRepository() {
  const state = { storefront: null };
  return {
    state,
    async listProducts() { return []; },
    async listCategories() { return []; },
    async listEnabledCurrencies() { return []; },
    async listFieldDefinitions() { return []; },
    async listBusinessContacts() { return []; },
    async getCatalogSettings() {
      return { primaryCurrency: "USD", photosEnabled: true, storefront: state.storefront || undefined };
    },
    async saveStorefrontSettings(settings) {
      state.storefront = structuredClone(settings);
      return structuredClone(settings);
    },
    async getPublicCatalogPage() {
      return {
        products: [], total: 0, page: 1, pageSize: 12, pages: 0,
        categoryIds: [], segments: [], selectedSegment: "",
      };
    },
  };
}

test("Admin storefront settings persist and are returned as the effective public design", async () => {
  const repository = createRepository();
  const application = createCatalogApplication({
    repository,
    clock: () => new Date("2026-12-10T12:00:00.000Z"),
  });
  const saved = await application.updateStorefrontSettings({
    template: "luxury",
    campaignId: "christmas",
    campaignEnabled: true,
    startsAt: "2026-12-01T00:00:00.000Z",
    endsAt: "2026-12-26T00:00:00.000Z",
  });
  assert.equal(repository.state.storefront.template, "luxury");
  assert.equal(saved.campaignId, "christmas");

  const catalog = await application.getPublicCatalog();
  assert.equal(catalog.storefront.template, "luxury");
  assert.deepEqual(catalog.storefront.campaign, {
    id: "christmas", name: "Navidad", active: true,
  });
});

test("expired campaigns are retained in settings but hidden from public output", async () => {
  const repository = createRepository();
  repository.state.storefront = {
    template: "editorial",
    campaignId: "halloween",
    customCampaignName: "",
    campaignEnabled: true,
    startsAt: "2026-10-01T00:00:00.000Z",
    endsAt: "2026-11-01T00:00:00.000Z",
  };
  const application = createCatalogApplication({
    repository,
    clock: () => new Date("2026-11-20T12:00:00.000Z"),
  });
  const catalog = await application.getPublicCatalog();
  assert.equal(catalog.storefront.template, "editorial");
  assert.deepEqual(catalog.storefront.campaign, {
    id: "none", name: "", active: false,
  });
  assert.equal(repository.state.storefront.campaignId, "halloween");
});
