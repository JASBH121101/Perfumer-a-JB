import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_STOREFRONT_SETTINGS,
  normalizeStorefrontSettings,
  resolvePublicStorefrontSettings,
} from "../src/domain/storefront-settings.mjs";

test("storefront defaults to the ordinary JB catalogue with no active campaign", () => {
  assert.deepEqual(normalizeStorefrontSettings(), { ...DEFAULT_STOREFRONT_SETTINGS });
  assert.deepEqual(resolvePublicStorefrontSettings({}, new Date("2026-11-20T12:00:00.000Z")), {
    template: "luxury",
    curatedCollections: [],
    heroCarousel: { enabled: false, productIds: [], mode: "manual", intervalSeconds: 4 },
    campaign: { id: "none", name: "", active: false },
  });
});

test("only supported public templates and seasonal campaigns are accepted", () => {
  assert.equal(normalizeStorefrontSettings({ template: "luxury" }).template, "luxury");
  assert.equal(normalizeStorefrontSettings({ campaignId: "christmas" }).campaignId, "christmas");
  assert.throws(() => normalizeStorefrontSettings({ template: "unknown" }), /plantilla/u);
  assert.throws(() => normalizeStorefrontSettings({ campaignId: "unknown" }), /campaña/u);
});

test("custom campaigns require a bounded non-empty name", () => {
  assert.throws(() => normalizeStorefrontSettings({ campaignId: "custom" }), /nombre/u);
  assert.equal(normalizeStorefrontSettings({
    campaignId: "custom", customCampaignName: "Aniversario JB",
  }).customCampaignName, "Aniversario JB");
  assert.throws(() => normalizeStorefrontSettings({
    campaignId: "custom", customCampaignName: "x".repeat(61),
  }), /60 caracteres/u);
});

test("campaign schedule validates timestamps and requires end after start", () => {
  assert.throws(() => normalizeStorefrontSettings({ startsAt: "not-a-date" }), /fecha/u);
  assert.throws(() => normalizeStorefrontSettings({
    campaignId: "christmas",
    startsAt: "2026-12-25T10:00:00.000Z",
    endsAt: "2026-12-24T10:00:00.000Z",
  }), /posterior/u);
});

test("campaigns activate at the start instant and revert at the end instant", () => {
  const settings = {
    template: "editorial",
    campaignId: "christmas",
    campaignEnabled: true,
    startsAt: "2026-12-01T00:00:00.000Z",
    endsAt: "2026-12-26T00:00:00.000Z",
  };
  const before = resolvePublicStorefrontSettings(settings, new Date("2026-11-30T23:59:59.999Z"));
  const active = resolvePublicStorefrontSettings(settings, new Date("2026-12-01T00:00:00.000Z"));
  const after = resolvePublicStorefrontSettings(settings, new Date("2026-12-26T00:00:00.000Z"));
  assert.equal(before.campaign.active, false);
  assert.equal(before.campaign.id, "none");
  assert.equal(active.campaign.active, true);
  assert.equal(active.campaign.name, "Navidad");
  assert.equal(active.template, "editorial");
  assert.equal(after.campaign.active, false);
});

test("disabled campaigns never affect the public catalogue", () => {
  const result = resolvePublicStorefrontSettings({
    campaignId: "halloween",
    campaignEnabled: false,
  }, new Date("2026-10-31T18:00:00.000Z"));
  assert.deepEqual(result.campaign, { id: "none", name: "", active: false });
});

test("custom campaign names are returned as plain data for safe text rendering", () => {
  const result = resolvePublicStorefrontSettings({
    campaignId: "custom",
    customCampaignName: "<script>alert(1)</script>",
    campaignEnabled: true,
  }, new Date("2026-11-20T12:00:00.000Z"));
  assert.equal(result.campaign.name, "<script>alert(1)</script>");
});


test("curated collections normalize cross-department product references without exposing IDs publicly", () => {
  const settings = normalizeStorefrontSettings({
    curatedCollections: [{
      id: "weekend-edit",
      name: "  Favoritos   del fin de semana ",
      productIds: ["product-beauty", "product-fashion", "product-beauty"],
    }],
  });
  assert.deepEqual(settings.curatedCollections, [{
    id: "weekend-edit",
    name: "Favoritos del fin de semana",
    productIds: ["product-beauty", "product-fashion"],
  }]);
  const publicSettings = resolvePublicStorefrontSettings(settings, new Date("2026-12-10T12:00:00.000Z"));
  assert.deepEqual(publicSettings.curatedCollections, [{
    id: "curated:weekend-edit",
    name: "Favoritos del fin de semana",
    kind: "curated",
  }]);
  assert.equal("productIds" in publicSettings.curatedCollections[0], false);
});

test("curated collections reject unsafe IDs, duplicate collection IDs and invalid product lists", () => {
  assert.throws(() => normalizeStorefrontSettings({
    curatedCollections: [{ id: "bad id", name: "Favoritos", productIds: ["product-1"] }],
  }), /identificador/u);
  assert.throws(() => normalizeStorefrontSettings({
    curatedCollections: [
      { id: "favoritos", name: "Favoritos", productIds: ["product-1"] },
      { id: "favoritos", name: "Otros", productIds: ["product-2"] },
    ],
  }), /duplicados/u);
  assert.throws(() => normalizeStorefrontSettings({
    curatedCollections: [{ id: "favoritos", name: "Favoritos", productIds: [] }],
  }), /entre 1 y 48/u);
  assert.throws(() => normalizeStorefrontSettings({
    curatedCollections: [{ id: "favoritos", name: "x", productIds: ["product-1"] }],
  }), /entre 2 y 50/u);
  assert.throws(() => normalizeStorefrontSettings({
    curatedCollections: Array.from({ length: 13 }, (_, index) => ({
      id: "coleccion-" + index, name: "Colección " + index, productIds: ["product-1"],
    })),
  }), /hasta 12/u);
});


test("hero carousel preserves selected products and exposes only its enabled public state", () => {
  const settings = normalizeStorefrontSettings({ heroCarouselEnabled: true, heroProductIds: ["perfume-1", "perfume-2"] });
  assert.equal(settings.heroCarouselEnabled, true);
  assert.deepEqual(settings.heroProductIds, ["perfume-1", "perfume-2"]);
  assert.deepEqual(resolvePublicStorefrontSettings(settings).heroCarousel, {
    enabled: true, productIds: ["perfume-1", "perfume-2"], mode: "manual", intervalSeconds: 4,
  });
  const disabled = normalizeStorefrontSettings({ heroCarouselEnabled: false, heroProductIds: ["perfume-1"] });
  assert.deepEqual(resolvePublicStorefrontSettings(disabled).heroCarousel, {
    enabled: false, productIds: ["perfume-1"], mode: "manual", intervalSeconds: 4,
  });
});


test("an enabled hero with no selected products stays disabled publicly and falls back to static content", () => {
  const result = resolvePublicStorefrontSettings({
    heroCarouselEnabled: true,
    heroProductIds: [],
  });
  assert.deepEqual(result.heroCarousel, { enabled: false, productIds: [], mode: "manual", intervalSeconds: 4 });
});

test("hero carousel validates its toggle, maximum size, unique safe product IDs", () => {
  assert.throws(() => normalizeStorefrontSettings({ heroCarouselEnabled: "yes" }), /verdadero o falso/u);
  assert.throws(() => normalizeStorefrontSettings({ heroProductIds: "perfume-1" }), /lista/u);
  assert.throws(() => normalizeStorefrontSettings({ heroProductIds: Array.from({ length: 9 }, (_, i) => "perfume-" + i) }), /hasta 8/u);
  assert.throws(() => normalizeStorefrontSettings({ heroProductIds: ["perfume-1", "perfume-1"] }), /duplicados/u);
  assert.throws(() => normalizeStorefrontSettings({ heroProductIds: ["bad id"] }), /no es válido/u);
  assert.throws(() => normalizeStorefrontSettings({ heroCarouselMode: "random" }), /modo del carrusel/u);
  assert.throws(() => normalizeStorefrontSettings({ heroCarouselIntervalSeconds: 3 }), /entre 4 y 60/u);
  assert.equal(normalizeStorefrontSettings({ heroCarouselIntervalSeconds: 4 }).heroCarouselIntervalSeconds, 4);
  assert.throws(() => normalizeStorefrontSettings({ heroCarouselIntervalSeconds: 61 }), /entre 4 y 60/u);
});
test("hero carousel supports owner-selected manual, automatic and intelligent modes", () => {
  for (const mode of ["manual", "automatic", "intelligent"]) {
    const normalized = normalizeStorefrontSettings({
      heroCarouselEnabled: true,
      heroProductIds: ["perfume-1", "perfume-2"],
      heroCarouselMode: mode,
      heroCarouselIntervalSeconds: 12,
    });
    const resolved = resolvePublicStorefrontSettings(normalized);
    assert.equal(resolved.heroCarousel.mode, mode);
    assert.equal(resolved.heroCarousel.intervalSeconds, 12);
    assert.deepEqual(resolved.heroCarousel.productIds, ["perfume-1", "perfume-2"]);
  }
});
