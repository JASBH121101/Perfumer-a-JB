import test from "node:test";
import assert from "node:assert/strict";
import { GENERAL_PRODUCT_TEMPLATE_DEFINITION } from "../src/domain/product-template-registry.mjs";
import {
  buildPublicCatalog,
  buildWhatsAppUrl,
  getPublicProductDetail,
  getPublicSearchableKeys,
} from "../src/engines/site-engine.mjs";

const categories = [
  { id: "cat-frag", name: "Fragancias", slug: "fragancias", departmentId: "beauty", templateId: "perfumes", isActive: true, sortOrder: 1 },
  { id: "cat-hidden", name: "Oculta", slug: "oculta", isActive: false, sortOrder: 2 },
];
const products = [
  {
    id: "p-1", slug: "citrus-woods", name: "Citrus Woods", categoryId: "perfumes",
    catalogCategoryId: "cat-frag", productType: "perfume", status: "published", isFeatured: true,
    description: "Fragancia cítrica para el día",
    attributes: { brand: "Casa Aroma", concentration: "EDP", volumeMl: 100, internalCost: 20 },
    prices: { USD: 45, NIO: 1650 }, images: [{ path: "media/citrus.webp" }], tags: ["nuevo"],
  },
  {
    id: "p-2", slug: "woody-night", name: "Woody Night", categoryId: "perfumes",
    catalogCategoryId: "cat-frag", productType: "perfume", status: "published",
    description: "Notas amaderadas", attributes: { brand: "Casa Aroma", concentration: "Parfum", internalCost: 30 },
    price: { amount: 55, currency: "USD" }, images: [{ path: "media/woody.webp" }], tags: [],
  },
  {
    id: "p-3", slug: "draft-secret", name: "Secret Draft", categoryId: "perfumes",
    catalogCategoryId: "cat-frag", productType: "perfume", status: "draft",
    description: "No debe publicarse", attributes: { brand: "Private" }, images: [], tags: [],
  },
  {
    id: "p-4", slug: "hidden-category", name: "Hidden Category", categoryId: "perfumes",
    catalogCategoryId: "cat-hidden", productType: "perfume", status: "published",
    attributes: { brand: "Private" }, images: [], tags: [],
  },
  {
    id: "p-5", slug: "unpublished-product", name: "Unpublished Product", categoryId: "perfumes",
    catalogCategoryId: "cat-frag", productType: "perfume", status: "inactive",
    attributes: { brand: "Private", audience: "Mujer" }, images: [], tags: [],
  },
];
const contacts = [
  { id: "main", phone: "+505 8888-1111", isPrimary: true, showPublic: true },
  { id: "hidden", phone: "50522223333", showPublic: false },
  { id: "invalid", phone: "123", showPublic: true },
];

test("public catalog exposes only published items and active categories", () => {
  const result = buildPublicCatalog({ products, categories, contacts });
  assert.deepEqual(result.products.map(item => item.id), ["p-1", "p-2"]);
  assert.deepEqual(result.categories.map(item => item.id), ["cat-frag"]);
  assert.equal(result.categories[0].departmentId, "beauty");
  assert.deepEqual(result.departments.map(item => item.id), ["beauty"]);
  assert.equal(result.departments[0].label, "BEAUTY");
  assert.equal(result.total, 2);
  assert.equal(result.contacts.length, 1);
  assert.equal(result.contacts[0].phone, "50588881111");
});

test("public projection preserves target audience and explicit availability from normalized DTOs", () => {
  const source = {
    ...products[0],
    attributes: { brand: "Casa Aroma", audience: "Unisex" },
    availability: "on_order",
    stockQuantity: 0,
  };
  const result = buildPublicCatalog({ products: [source], categories });
  assert.equal(result.products[0].attributes.audience, "Unisex");
  assert.equal(result.products[0].availability, "on_order");
});

test("public availability honors manual overrides and automatic restocking without exposing control fields", () => {
  const manual = {
    ...products[0],
    stockQuantity: 6,
    attributes: { ...products[0].attributes, availabilityMode: "manual", availability: "out_of_stock" },
  };
  const manualCatalog = buildPublicCatalog({ products: [manual], categories });
  assert.equal(manualCatalog.products[0].availability, "out_of_stock");
  assert.equal(manualCatalog.products[0].maxOrderQuantity, 0);
  assert.equal(manualCatalog.products[0].attributes.availabilityMode, undefined);

  const automatic = {
    ...products[0],
    stockQuantity: 6,
    attributes: { ...products[0].attributes, availabilityMode: "automatic", availability: "on_order" },
  };
  const automaticCatalog = buildPublicCatalog({ products: [automatic], categories });
  assert.equal(automaticCatalog.products[0].availability, "available");
  assert.equal(automaticCatalog.products[0].maxOrderQuantity, 6);
  assert.equal(automaticCatalog.products[0].attributes.availabilityMode, undefined);
});

test("public projection never exposes private attributes and supports photo opt-out", () => {
  const result = buildPublicCatalog({ products, categories, photosEnabled: false });
  const item = result.products[0];
  assert.equal(item.attributes.brand, "Casa Aroma");
  assert.equal(item.attributes.internalCost, undefined);
  assert.deepEqual(item.images, []);
});

test("site filters by category and searchable public attributes, then paginates", () => {
  const result = buildPublicCatalog({
    products, categories,
    filters: { category: "fragancias", q: "casa aroma", page: 1 },
    pageSize: 1,
  });
  assert.equal(result.total, 2);
  assert.equal(result.page, 1);
  assert.equal(result.pages, 2);
  assert.equal(result.products.length, 1);
  assert.equal(result.products[0].id, "p-1");
});

test("site supports public custom searchable fields without exposing private fields", () => {
  const productsWithCustom = [{
    ...products[0],
    attributes: { ...products[0].attributes, seasonalCode: "verano-26", internalFlag: "secret" },
  }];
  const fieldDefinitions = [
    { key: "seasonalCode", categoryId: "perfumes", is_public: true, is_searchable: true },
    { key: "internalFlag", categoryId: "perfumes", is_public: false, is_searchable: true },
  ];
  const result = buildPublicCatalog({
    products: productsWithCustom, categories, fieldDefinitions, filters: { q: "verano-26" },
  });
  assert.equal(result.total, 1);
  assert.equal(result.products[0].attributes.seasonalCode, "verano-26");
  assert.equal(result.products[0].attributes.internalFlag, undefined);
});

test("product detail is available by slug only for published product", () => {
  const detail = getPublicProductDetail({ products, categories, contacts, slug: "citrus-woods" });
  assert.equal(detail.name, "Citrus Woods");
  assert.equal(detail.prices.length, 2);
  assert.equal(detail.contacts[0].url, "https://wa.me/50588881111?text=Hola%2C%20me%20interesa%20Citrus%20Woods.%20%C2%BFMe%20pueden%20brindar%20m%C3%A1s%20informaci%C3%B3n%3F");
  assert.equal(getPublicProductDetail({ products, categories, slug: "draft-secret" }), null);
  assert.equal(getPublicProductDetail({ products, categories, slug: "missing" }), null);
});

test("WhatsApp URLs reject invalid phone numbers and encode the message", () => {
  assert.equal(buildWhatsAppUrl("123", "hello"), null);
  assert.equal(buildWhatsAppUrl("+505 8888-1111", "Hola tienda"), "https://wa.me/50588881111?text=Hola%20tienda");
});

test("search length is bounded and page values are normalized", () => {
  assert.throws(() => buildPublicCatalog({
    products, categories, filters: { q: "x".repeat(101) },
  }), /at most 100/u);
  const result = buildPublicCatalog({ products, categories, filters: { page: 99 } });
  assert.equal(result.page, 1);
});

test("public catalog and product detail expose reference data for inspired perfumes only", () => {
  const inspired = {
    ...products[0],
    id: "p-inspired",
    slug: "sauvage-inspired",
    name: "Blue Intense",
    attributes: {
      classification: "Inspiración",
      brand: "Perfumería JB",
      inspiredBy: "Sauvage",
      inspiredBrand: "Dior",
      concentration: "EDP",
      olfactoryFamily: "Amaderada aromática",
      topNotes: "Bergamota",
      heartNotes: "Lavanda",
      baseNotes: "Maderas y ámbar",
    },
  };
  const catalog = buildPublicCatalog({ products: [inspired], categories });
  assert.equal(catalog.products[0].attributes.inspiredBy, "Sauvage");
  assert.equal(catalog.products[0].attributes.inspiredBrand, "Dior");
  assert.equal(catalog.products[0].attributes.olfactoryFamily, "Amaderada aromática");
  assert.equal(catalog.products[0].attributes.topNotes, "Bergamota");
  assert.equal(catalog.products[0].attributes.heartNotes, "Lavanda");
  assert.equal(catalog.products[0].attributes.baseNotes, "Maderas y ámbar");
  const detail = getPublicProductDetail({ products: [inspired], categories, slug: "sauvage-inspired" });
  assert.equal(detail.attributes.inspiredBy, "Sauvage");
  assert.equal(detail.attributes.inspiredBrand, "Dior");

  const original = {
    ...inspired,
    attributes: { ...inspired.attributes, classification: "Original", commercialFamily: "Árabe" },
  };
  const originalCatalog = buildPublicCatalog({ products: [original], categories });
  assert.equal(originalCatalog.products[0].attributes.inspiredBy, undefined);
  assert.equal(originalCatalog.products[0].attributes.inspiredBrand, undefined);
  assert.equal(originalCatalog.products[0].attributes.commercialFamily, "Árabe");
});


test("public type facets are derived from published product classification and commercial family", () => {
  const inspired = {
    ...products[0],
    id: "facet-inspired",
    attributes: { ...products[0].attributes, classification: "Inspiración" },
  };
  const designer = {
    ...products[1],
    id: "facet-designer",
    attributes: { ...products[1].attributes, classification: "Original", commercialFamily: "Diseñador" },
  };
  const niche = {
    ...products[1],
    id: "facet-niche",
    attributes: { ...products[1].attributes, classification: "Original", commercialFamily: "Nicho" },
  };
  const hiddenDraft = {
    ...products[2],
    id: "facet-draft",
    attributes: { ...products[2].attributes, classification: "Original", commercialFamily: "Árabe" },
  };
  const hiddenCategory = {
    ...products[3],
    id: "facet-hidden-category",
    attributes: { ...products[3].attributes, classification: "Original", commercialFamily: "Árabe" },
  };

  const initial = buildPublicCatalog({ products: [inspired], categories });
  assert.deepEqual(initial.segments, [
    { id: "classification:inspiracion", label: "Inspiraciones", count: 1 },
  ]);
  assert.deepEqual(initial.families, []);
  assert.equal(initial.selectedFamily, "");

  const expandedProducts = [inspired, designer, niche, hiddenDraft, hiddenCategory];
  const expanded = buildPublicCatalog({
    products: expandedProducts,
    categories,
    filters: { q: "citrus" },
  });
  assert.deepEqual(expanded.segments, [
    { id: "family:disenador", label: "Diseñador", count: 1 },
    { id: "classification:inspiracion", label: "Inspiraciones", count: 1 },
    { id: "family:nicho", label: "Nicho", count: 1 },
  ]);
  assert.deepEqual(expanded.families, [
    { id: "family:disenador", label: "Diseñador", count: 1 },
    { id: "family:nicho", label: "Nicho", count: 1 },
  ]);
  assert.equal(expanded.total, 1);
  assert.equal(expanded.products[0].id, "facet-inspired");
});

test("public type facet filters combine with category and text search and ignore stale options", () => {
  const inspired = {
    ...products[0],
    id: "facet-inspired",
    attributes: { ...products[0].attributes, classification: "Inspiración" },
  };
  const designer = {
    ...products[1],
    id: "facet-designer",
    attributes: { ...products[1].attributes, classification: "Original", commercialFamily: "Diseñador" },
  };
  const records = [inspired, designer];

  const selected = buildPublicCatalog({
    products: records,
    categories,
    filters: { category: "fragancias", segment: "family:disenador", q: "woody" },
  });
  assert.equal(selected.total, 1);
  assert.equal(selected.products[0].id, "facet-designer");
  assert.equal(selected.selectedSegment, "family:disenador");

  const stale = buildPublicCatalog({
    products: [inspired],
    categories,
    filters: { segment: "family:disenador" },
  });
  assert.equal(stale.selectedSegment, "");
  assert.equal(stale.total, 1);
  assert.deepEqual(stale.segments.map(item => item.id), ["classification:inspiracion"]);
});


test("public product type, classification and family facets remain independent and inventory-driven", () => {
  const inspired = {
    ...products[0],
    id: "facet-inspired-only",
    attributes: { ...products[0].attributes, classification: "Inspiración" },
  };
  const onlyInspiration = buildPublicCatalog({ products: [inspired], categories });
  assert.deepEqual(onlyInspiration.productTypes, [
    { id: "perfumes", label: "Fragancias / Perfumes", count: 1 },
  ]);
  assert.deepEqual(onlyInspiration.classifications, [
    { id: "classification:inspiracion", label: "Inspiraciones", count: 1 },
  ]);
  assert.equal(onlyInspiration.selectedClassification, "");
  assert.equal(onlyInspiration.classifications.some(item => item.id === "classification:original"), false);

  const original = {
    ...products[1],
    id: "facet-original",
    attributes: { ...products[1].attributes, classification: "Original" },
  };
  const both = buildPublicCatalog({ products: [inspired, original], categories });
  assert.deepEqual(both.classifications.map(item => item.id), [
    "classification:inspiracion",
    "classification:original",
  ]);

  const selected = buildPublicCatalog({
    products: [inspired, original],
    categories,
    filters: { productType: "perfumes", classification: "classification:original" },
  });
  assert.equal(selected.total, 1);
  assert.equal(selected.products[0].id, "facet-original");
  assert.equal(selected.selectedProductType, "perfumes");
  assert.equal(selected.selectedClassification, "classification:original");

  const stale = buildPublicCatalog({
    products: [inspired],
    categories,
    filters: { classification: "classification:original" },
  });
  assert.equal(stale.selectedClassification, "");
  assert.equal(stale.total, 1);
});

test("published family filters combine independently with product type and commercial classification", () => {
  const inspiredArabic = {
    ...products[0],
    id: "facet-inspirited-arabic",
    attributes: {
      ...products[0].attributes,
      classification: "Inspiración",
      commercialFamily: "Árabe",
    },
  };
  const inspiredDesigner = {
    ...products[1],
    id: "facet-inspired-designer",
    attributes: {
      ...products[1].attributes,
      classification: "Inspiración",
      commercialFamily: "Diseñador",
    },
  };
  const originalArabic = {
    ...products[2],
    id: "facet-original-arabic",
    attributes: {
      ...products[2].attributes,
      classification: "Original",
      commercialFamily: "Árabe",
    },
  };
  const catalog = buildPublicCatalog({
    products: [inspiredArabic, inspiredDesigner, originalArabic],
    categories,
    filters: {
      productType: "perfumes",
      classification: "classification:inspiracion",
      family: "family:arabe",
    },
  });
  assert.deepEqual(catalog.families, [
    { id: "family:arabe", label: "Árabe", count: 2 },
    { id: "family:disenador", label: "Diseñador", count: 1 },
  ]);
  assert.equal(catalog.selectedFamily, "family:arabe");
  assert.equal(catalog.selectedClassification, "classification:inspiracion");
  assert.equal(catalog.selectedProductType, "perfumes");
  assert.equal(catalog.total, 1);
  assert.equal(catalog.products[0].id, "facet-inspirited-arabic");
});

test("public site engine projects general products from their registered field allowlist", () => {
  const clothingCategory = {
    id: "cat-clothing", name: "Ropa", slug: "ropa", isActive: true, sortOrder: 0,
    templateId: "general-products",
  };
  const clothing = {
    id: "shirt-001",
    slug: "camiseta-jb",
    name: "Camiseta JB",
    categoryId: "general-products",
    catalogCategoryId: "cat-clothing",
    productType: "clothing",
    status: "published",
    description: "Camiseta de algodón",
    attributes: {
      brand: "JB",
      model: "Classic",
      size: "M",
      condition: "Nuevo",
      color: "Negro",
      internalSupplierCode: "PRIVATE-001",
    },
    price: { amount: 29, currency: "USD" },
    prices: { USD: 29 },
    stockQuantity: 3,
    images: [{ path: "media/camiseta.webp" }],
    tags: ["ropa"],
  };
  const result = buildPublicCatalog({
    products: [clothing],
    categories: [clothingCategory],
    productTemplates: [GENERAL_PRODUCT_TEMPLATE_DEFINITION],
    filters: { q: "camiseta" },
  });
  assert.equal(result.total, 1);
  assert.equal(result.products[0].categoryName, "Ropa");
  assert.equal(result.products[0].productType, "clothing");
  assert.equal(result.products[0].attributes.brand, "JB");
  assert.equal(result.products[0].attributes.size, "M");
  assert.equal(result.products[0].attributes.internalSupplierCode, undefined);

  const detail = getPublicProductDetail({
    products: [clothing],
    categories: [clothingCategory],
    productTemplates: [GENERAL_PRODUCT_TEMPLATE_DEFINITION],
    slug: "camiseta-jb",
  });
  assert.equal(detail.name, "Camiseta JB");
  assert.equal(detail.attributes.internalSupplierCode, undefined);
});


test("template-private fields cannot be exposed or searched through duplicate custom field definitions", () => {
  const template = {
    id: "apparel",
    name: "Ropa",
    version: 1,
    productTypes: ["clothing"],
    groups: [{ id: "apparel-details", name: "Prenda", fields: [
      { key: "brand", label: "Marca", type: "text", searchable: true },
      { key: "internalSupplierCode", label: "Código de proveedor", type: "text", showPublic: false, searchable: true },
    ] }],
  };
  const fieldDefinitions = [{
    key: "internalSupplierCode",
    categoryId: "apparel",
    type: "text",
    showPublic: true,
    searchable: true,
  }];
  const product = {
    id: "shirt-private",
    slug: "shirt-private",
    name: "Polo",
    categoryId: "apparel",
    catalogCategoryId: "cat-apparel",
    productType: "clothing",
    status: "published",
    attributes: { brand: "JB", internalSupplierCode: "SUP-SECRET" },
    images: [],
    tags: [],
    stockQuantity: 1,
  };
  const catalogCategory = {
    id: "cat-apparel", name: "Ropa", slug: "ropa", templateId: "apparel", isActive: true,
  };
  const result = buildPublicCatalog({
    products: [product],
    categories: [catalogCategory],
    fieldDefinitions,
    productTemplates: [template],
  });
  assert.equal(result.products.length, 1);
  assert.equal(result.products[0].attributes.internalSupplierCode, undefined);
  assert.equal(getPublicSearchableKeys("apparel", fieldDefinitions, "es", [template]).includes("internalSupplierCode"), false);
  const privateSearch = buildPublicCatalog({
    products: [product],
    categories: [catalogCategory],
    fieldDefinitions,
    productTemplates: [template],
    filters: { q: "SUP-SECRET" },
  });
  assert.equal(privateSearch.total, 0);
});
