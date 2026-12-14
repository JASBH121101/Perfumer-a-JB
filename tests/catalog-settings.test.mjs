import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_CATALOG_SETTINGS,
  normalizeCatalogSettings,
} from "../src/domain/catalog-settings.mjs";

const currencies = [
  { code: "USD", enabled: true },
  { code: "NIO", enabled: true },
];

test("catalog settings preserve the existing USD and photo-visible defaults", () => {
  assert.deepEqual(normalizeCatalogSettings({}, { enabledCurrencies: currencies }), {
    ...DEFAULT_CATALOG_SETTINGS,
  });
});

test("catalog settings accept only enabled three-letter currency codes", () => {
  assert.deepEqual(normalizeCatalogSettings({
    primaryCurrency: "nio",
    photosEnabled: false,
    stockLowThreshold: 12,
    catalogFacetVisibility: "auto",
  }, { enabledCurrencies: currencies }), {
    primaryCurrency: "NIO",
    photosEnabled: false,
    stockLowThreshold: 12,
    catalogFacetVisibility: "auto",
    fragrancePriceRanges: {
      arabes: { base: null, minimum: null, maximum: null },
      designers: { base: null, minimum: null, maximum: null },
      niche: { base: null, minimum: null, maximum: null },
    },
  });
  assert.throws(() => normalizeCatalogSettings({
    primaryCurrency: "EUR",
  }, { enabledCurrencies: currencies }), /debe estar habilitada/u);
  assert.throws(() => normalizeCatalogSettings({
    primaryCurrency: "NI",
  }, { enabledCurrencies: currencies }), /moneda principal válida/u);
});

test("stock alert threshold accepts bounded positive whole numbers only", () => {
  assert.equal(normalizeCatalogSettings({ stockLowThreshold: "8" }, { enabledCurrencies: currencies }).stockLowThreshold, 8);
  for (const stockLowThreshold of [0, -1, 1.5, 100001, "invalid"]) {
    assert.throws(() => normalizeCatalogSettings({ stockLowThreshold }, { enabledCurrencies: currencies }), /umbral de stock bajo/u);
  }
});

test("catalog photo visibility accepts only a boolean", () => {
  assert.throws(() => normalizeCatalogSettings({
    photosEnabled: "false",
  }, { enabledCurrencies: currencies }), /fotografías/u);
});

test("catalog settings reject malformed payloads and non-array currency lists", () => {
  assert.throws(() => normalizeCatalogSettings(null, { enabledCurrencies: currencies }), /objeto/u);
  assert.throws(() => normalizeCatalogSettings({}, { enabledCurrencies: "USD" }), /lista/u);
});


test("family price ranges accept positive amounts and enforce base/min/max ordering", () => {
  const result = normalizeCatalogSettings({
    primaryCurrency: "NIO",
    fragrancePriceRanges: {
      arabes: { base: 800, minimum: 700, maximum: 900 },
      designers: { base: 1200, minimum: 1000, maximum: 1500 },
      niche: { base: 1800, minimum: 1600, maximum: 2200 },
    },
  }, { enabledCurrencies: currencies });
  assert.equal(result.fragrancePriceRanges.arabes.base, 800);
  assert.equal(result.fragrancePriceRanges.niche.maximum, 2200);
  assert.throws(() => normalizeCatalogSettings({
    primaryCurrency: "NIO",
    fragrancePriceRanges: { arabes: { base: 600, minimum: 700, maximum: 900 } },
  }, { enabledCurrencies: currencies }), /precio base no puede ser inferior al mínimo/u);
  assert.throws(() => normalizeCatalogSettings({
    primaryCurrency: "NIO",
    fragrancePriceRanges: { arabes: { base: 800, minimum: 900, maximum: 700 } },
  }, { enabledCurrencies: currencies }), /mínimo no puede superar al máximo/u);
  assert.throws(() => normalizeCatalogSettings({
    primaryCurrency: "NIO",
    fragrancePriceRanges: { niche: { base: -1, minimum: null, maximum: null } },
  }, { enabledCurrencies: currencies }), /importe positivo/u);
});
