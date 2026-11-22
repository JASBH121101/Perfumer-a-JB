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
  }, { enabledCurrencies: currencies }), {
    primaryCurrency: "NIO",
    photosEnabled: false,
  });
  assert.throws(() => normalizeCatalogSettings({
    primaryCurrency: "EUR",
  }, { enabledCurrencies: currencies }), /debe estar habilitada/u);
  assert.throws(() => normalizeCatalogSettings({
    primaryCurrency: "NI",
  }, { enabledCurrencies: currencies }), /moneda principal válida/u);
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
