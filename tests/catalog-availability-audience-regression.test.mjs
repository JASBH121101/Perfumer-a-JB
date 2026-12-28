import test from "node:test";
import assert from "node:assert/strict";
import { buildPublicCatalog } from "../src/engines/site-engine.mjs";
import { initializeProductDetailPage, normalizeProductAudience, formatProductAudienceLabel } from "../public/assets/product-detail-page.mjs";

const categories = [{ id: "cat-perfumes", name: "Perfumes", slug: "perfumes", isActive: true }];

test("audience labels normalize only supported target groups", () => {
  assert.equal(normalizeProductAudience("Mujer"), "Mujer");
  assert.equal(normalizeProductAudience("Dama"), "Mujer");
  assert.equal(normalizeProductAudience("femenino"), "Mujer");
  assert.equal(normalizeProductAudience("HOMBRE"), "Hombre");
  assert.equal(normalizeProductAudience("Caballero"), "Hombre");
  assert.equal(normalizeProductAudience("masculino"), "Hombre");
  assert.equal(formatProductAudienceLabel("Mujer"), "Dama");
  assert.equal(formatProductAudienceLabel("Dama"), "Dama");
  assert.equal(formatProductAudienceLabel("Hombre"), "Caballero");
  assert.equal(formatProductAudienceLabel("Caballero"), "Caballero");
  assert.equal(formatProductAudienceLabel("Unisex"), "Unisex");
  assert.equal(normalizeProductAudience("Unisex"), "Unisex");
  assert.equal(normalizeProductAudience(""), "");
  assert.equal(normalizeProductAudience("sin clasificar"), "");
});

test("related product cards show the saved audience and prioritize matching audiences", async () => {
  const product = {
    id: "source", slug: "source", name: "Fragancia principal",
    categoryId: "perfumes", catalogCategoryId: "cat-perfumes", categoryName: "Perfumes",
    status: "published", productType: "perfume", attributes: { audience: "Hombre", olfactoryFamily: "Amaderada" },
    images: [], tags: [],
  };
  const related = {
    id: "related", slug: "related", name: "Fragancia sugerida",
    categoryId: "perfumes", catalogCategoryId: "cat-perfumes", categoryName: "Perfumes",
    status: "published", productType: "perfume", attributes: { audience: "Caballero", olfactoryFamily: "Amaderada" },
    images: [], tags: [],
  };
  const other = {
    id: "other", slug: "other", name: "Fragancia para mujer",
    categoryId: "perfumes", catalogCategoryId: "cat-perfumes", categoryName: "Perfumes",
    status: "published", productType: "perfume", attributes: { audience: "Dama", olfactoryFamily: "Amaderada" },
    images: [], tags: [],
  };
  const detail = {
    innerHTML: "",
    querySelectorAll() { return []; },
  };
  const page = initializeProductDetailPage({
    $: selector => selector === "#product-detail" ? detail : null,
    request: async () => ({ product }),
    escapeHtml: value => String(value ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;"),
    priceText: () => "C$750.00",
    publicImageUrl: () => null,
    getInspirationLabel: () => "",
    getCatalogCategoryLabel: value => value,
    getAvailabilityPresentation: () => ({ key: "on-order", label: "Bajo pedido" }),
    buildProductInquiryMessage: () => "Consulta",
    attributeLabels: { audience: "Público" },
    safeWhatsAppContactUrl: () => null,
    getCatalogProducts: () => [product, other, related],
    onAddToOrder() {},
    shareProduct: async () => {},
    frameProductImages() { frameCalls += 1; },
    onOpenProduct() {},
  });
  await page.render("source");
  assert.match(detail.innerHTML, /class="related-product-audience" data-audience="hombre">Caballero<\/span>/u);
  assert.match(detail.innerHTML, /<dt>Público<\/dt><dd>Caballero<\/dd>/u);
  assert.match(detail.innerHTML, /Fragancia sugerida/u);
  assert.ok(detail.innerHTML.indexOf('data-related-product="related"') < detail.innerHTML.indexOf('data-related-product="other"'), "matching audience must rank ahead of a different audience");
  assert.match(detail.innerHTML, /C\$750\.00/u);
});

test("public catalog keeps audience public and resolves on-order status from normalized DTOs", () => {
  const result = buildPublicCatalog({
    categories,
    products: [{
      id: "p-1", slug: "p-1", name: "Perfume Unisex", categoryId: "perfumes",
      catalogCategoryId: "cat-perfumes", productType: "perfume", status: "published",
      attributes: { audience: "Unisex" }, availability: "on_order", stockQuantity: 0,
      images: [], tags: [], prices: { NIO: 750 },
    }],
  });
  assert.equal(result.products[0].attributes.audience, "Unisex");
  assert.equal(result.products[0].availability, "on_order");
});

test("product detail exposes a keyboard-accessible fullscreen photo trigger", async () => {
  const product = {
    id: "photo-detail", slug: "photo-detail", name: "Fragancia principal",
    categoryId: "perfumes", catalogCategoryId: "cat-perfumes", categoryName: "Perfumes",
    status: "published", productType: "perfume", attributes: { audience: "Unisex" },
    images: [{ path: "https://images.example.test/fragancia.webp" }], tags: [],
  };
  const detail = { innerHTML: "", querySelectorAll() { return []; } };
  let frameCalls = 0;
  const page = initializeProductDetailPage({
    $: selector => selector === "#product-detail" ? detail : null,
    request: async () => ({ product }),
    escapeHtml: value => String(value ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;"),
    priceText: () => "C$750.00",
    publicImageUrl: value => typeof value === "string" ? value : value?.path ?? null,
    getInspirationLabel: () => "",
    getCatalogCategoryLabel: value => value,
    getAvailabilityPresentation: () => ({ key: "available", label: "Disponible" }),
    buildProductInquiryMessage: () => "Consulta",
    attributeLabels: {},
    safeWhatsAppContactUrl: () => null,
    getCatalogProducts: () => [product],
    onAddToOrder() {},
    shareProduct: async () => {},
    frameProductImages() {},
    onOpenProduct() {},
  });

  await page.render("photo-detail");
  assert.match(detail.innerHTML, /<button id="product-main-image-open" class="detail-gallery-main detail-image-frame" type="button" data-image-preview="https:\/\/images\.example\.test\/fragancia\.webp"/u);
  assert.match(detail.innerHTML, /aria-label="Ampliar fotografía de Fragancia principal · foto 1"/u);
  assert.match(detail.innerHTML, /<img id="product-main-image" src=/u);
  assert.doesNotMatch(detail.innerHTML, /id="product-main-image"[^>]*data-product-image-frame/u);
  assert.equal(frameCalls, 0, "The detail image must bypass automatic subject zoom.");
});
