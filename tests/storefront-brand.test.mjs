import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  DEFAULT_STOREFRONT_BRAND,
  normalizeStorefrontBrand,
  applyStorefrontBrand,
} from "../public/assets/storefront-brand.mjs";

test("brand defaults position MAISON JB as a fragrance house", () => {
  const brand = normalizeStorefrontBrand();
  assert.equal(brand.name, "MAISON JB");
  assert.equal(brand.shortName, "MAISON JB");
  assert.equal(brand.tagline, "Tu estilo, tu esencia.");
  assert.equal(brand.catalogTitle, "Catálogo");
  assert.equal(brand.description, "Perfumería MAISON JB: fragancias que dejan huella. Esencias para cada ocasión. Consultá disponibilidad y recibí atención personalizada.");
  assert.equal(brand.aboutDescription, "Una selección de fragancias para acompañarte en cada momento, con atención cercana y asesoría personalizada.");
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
  assert.equal(normalizeStorefrontBrand({ name: "x".repeat(61) }).name.length, 60);
  assert.throws(() => normalizeStorefrontBrand(null), /objeto/u);
});

test("unsafe logo paths fall back to the local JB emblem", () => {
  assert.equal(normalizeStorefrontBrand({ logoPath: "javascript:alert(1)" }).logoPath, DEFAULT_STOREFRONT_BRAND.logoPath);
  assert.equal(normalizeStorefrontBrand({ logoPath: "//evil.example/logo.svg" }).logoPath, DEFAULT_STOREFRONT_BRAND.logoPath);
});

test("brand can be normalized without a browser document", () => {
  const brand = applyStorefrontBrand({ name: "Tienda JB" }, null);
  assert.equal(brand.name, "Tienda JB");
  assert.equal(brand.shortName, "MAISON JB");
});

test("empty commercial name falls back to the approved MAISON JB identity", () => {
  const brand = normalizeStorefrontBrand({ name: "" });
  assert.equal(brand.name, "MAISON JB");
  assert.equal(brand.shortName, "MAISON JB");
});


test("source and public storefront brand defaults stay synchronized", () => {
  const source = readFileSync(new URL("../src/domain/storefront-brand.mjs", import.meta.url), "utf8");
  const published = readFileSync(new URL("../public/assets/storefront-brand.mjs", import.meta.url), "utf8");
  assert.equal(source, published);
});
