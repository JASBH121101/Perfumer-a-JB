import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_STOREFRONT_BRAND,
  normalizeStorefrontBrand,
  applyStorefrontBrand,
} from "../public/assets/storefront-brand.mjs";

test("brand defaults support a category-neutral JB storefront", () => {
  const brand = normalizeStorefrontBrand();
  assert.equal(brand.name, "");
  assert.equal(brand.shortName, "JB");
  assert.equal(brand.tagline, "Calidad, elegancia y selección.");
  assert.equal(brand.catalogTitle, "Catálogo");
  assert.equal(brand.logoPath, "./assets/logo-jb-mark.svg");
});

test("brand values are normalized and bounded", () => {
  const brand = normalizeStorefrontBrand({
    name: "  Tienda JB  ",
    shortName: "JB",
    tagline: " Calidad para cada ocasión ",
    catalogTitle: "Catálogo de productos",
  });
  assert.equal(brand.name, "Tienda JB");
  assert.equal(brand.tagline, "Calidad para cada ocasión");
  assert.equal(brand.catalogTitle, "Catálogo de productos");
  assert.throws(() => normalizeStorefrontBrand({ name: "x".repeat(61) }), /identidad/u);
  assert.throws(() => normalizeStorefrontBrand(null), /objeto/u);
});

test("unsafe logo paths fall back to the local JB emblem", () => {
  assert.equal(normalizeStorefrontBrand({ logoPath: "javascript:alert(1)" }).logoPath, DEFAULT_STOREFRONT_BRAND.logoPath);
  assert.equal(normalizeStorefrontBrand({ logoPath: "//evil.example/logo.svg" }).logoPath, DEFAULT_STOREFRONT_BRAND.logoPath);
});

test("brand can be normalized without a browser document", () => {
  const brand = applyStorefrontBrand({ name: "Tienda JB" }, null);
  assert.equal(brand.name, "Tienda JB");
  assert.equal(brand.shortName, "JB");
});

test("empty commercial name never forces the old perfumery identity", () => {
  const brand = normalizeStorefrontBrand({ name: "" });
  assert.equal(brand.name, "");
  assert.equal(brand.shortName, "JB");
});
