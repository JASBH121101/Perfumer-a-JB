import test from "node:test";
import assert from "node:assert/strict";
import {
  formatCatalogPrice,
  getCatalogCategoryLabel,
  getCurrencySymbol,
  getConcentrationLabel,
  getInspirationLabel,
  parseProductTags,
  isInspirationClassification,
  getProductTypeHelp,
  getProductTypeLabel,
  getTemplateCategories,
  getTemplateIdForCatalogCategory,
  getActiveTemplateTypeOptions,
  getVisibleCatalogCategories,
} from "../public/assets/catalog-options.js";

const categories = [
  { id: "c-perfumes", name: "Perfumes", slug: "perfumes", isActive: true },
  { id: "c-body", name: "Body mist", slug: "body-mist", isActive: true },
  { id: "c-sets", name: "Sets", slug: "sets", isActive: false },
  { id: "c-decants", name: "Decants", slug: "decants", isActive: false },
];

test("inactive categories disappear from new-product template and commercial selectors", () => {
  assert.deepEqual(getTemplateCategories(categories).map(item => item.id), ["perfumes", "body-mist"]);
  assert.deepEqual(getVisibleCatalogCategories(categories).map(item => item.id), ["c-perfumes", "c-body"]);
});

test("an existing product keeps its inactive category visible while it is edited", () => {
  const templates = getTemplateCategories(categories, "sets");
  assert.deepEqual(templates.map(item => item.id), ["perfumes", "body-mist", "sets"]);
  assert.equal(templates.at(-1).active, false);
  const commercial = getVisibleCatalogCategories(categories, "c-decants");
  assert.equal(commercial.at(-1).id, "c-decants");
  assert.equal(commercial.at(-1).active, false);
});

test("subcategory selector labels preserve the parent and child names", () => {
  const hierarchy = [
    { id: "root", name: "Fragancias", slug: "fragancias", isActive: true },
    { id: "child", name: "Mujer", slug: "mujer", parentCategoryId: "root", isActive: true },
  ];
  const options = getTemplateCategories(hierarchy);
  assert.equal(options.find(item => item.catalogCategoryId === "root").name, "Fragancias");
  assert.equal(options.find(item => item.catalogCategoryId === "child").name, "Fragancias / Mujer");
  assert.equal(options.find(item => item.catalogCategoryId === "child").parentCategoryId, "root");
});

test("product type options are presented in Spanish with a useful explanation", () => {
  assert.equal(getProductTypeLabel("traditional_attar"), "Attar tradicional");
  assert.equal(getProductTypeLabel("body_mist"), "Body mist");
  assert.equal(getProductTypeLabel("perfume_set"), "Set");
  assert.equal(getProductTypeLabel("decant"), "Decant");
  assert.match(getProductTypeHelp("travel_spray"), /envase, no la concentración/u);
});

test("currency amounts use local display symbols without exposing storage codes", () => {
  assert.equal(getCurrencySymbol("NIO"), "C$");
  assert.equal(getCurrencySymbol("USD"), "$");
  assert.equal(formatCatalogPrice(750, "NIO"), "C$ 750.00");
  assert.equal(formatCatalogPrice(45, "USD"), "$ 45.00");
  assert.equal(formatCatalogPrice(1234.5, "NIO"), "C$ 1,234.50");
  assert.equal(formatCatalogPrice(45, "EUR"), "EUR 45.00");
});

test("public category labels translate built-in English names", () => {
  assert.equal(getCatalogCategoryLabel("Body mist"), "Body mist");
  assert.equal(getCatalogCategoryLabel("Sets"), "Sets");
  assert.equal(getCatalogCategoryLabel("Decants"), "Decants");
  assert.equal(getCatalogCategoryLabel("Bruma corporal"), "Body mist");
  assert.equal(getCatalogCategoryLabel("Estuches"), "Sets");
  assert.equal(getCatalogCategoryLabel("Muestras fraccionadas"), "Decants");
  assert.equal(getCatalogCategoryLabel("Perfume/Fragancia"), "Fragancia");
  assert.equal(getCatalogCategoryLabel("Perfume / Fragancia"), "Fragancia");
  assert.equal(getCatalogCategoryLabel("Fragancia perfume"), "Fragancia");
  assert.equal(getCatalogCategoryLabel("Perfumes / Fragancias"), "Fragancia");
  assert.equal(getCatalogCategoryLabel("Fragancias / Perfumes"), "Fragancia");
  assert.equal(getCatalogCategoryLabel("Colección de temporada"), "Colección de temporada");
});

test("concentration options spell out their abbreviations and approximate range", () => {
  assert.equal(getConcentrationLabel("Parfum"), "Parfum");
  assert.equal(getConcentrationLabel("Extrait"), "Extrait de Parfum");
  assert.equal(getConcentrationLabel("EDP"), "Eau de Parfum (EDP)");
  assert.equal(getConcentrationLabel("EDT"), "Eau de Toilette (EDT)");
  assert.equal(getConcentrationLabel("EDC"), "Eau de Cologne (EDC)");
  assert.equal(getConcentrationLabel("Eau Fraîche"), "Eau Fraîche / Splash");
  assert.equal(getConcentrationLabel("Aceite perfumado"), "Aceite perfumado");
  for (const key of ["Parfum", "Extrait", "EDP", "EDT", "EDC", "Eau Fraîche", "Aceite perfumado"]) {
    assert.doesNotMatch(getConcentrationLabel(key), /%|aprox|según fabricante/u);
  }
});

test("public inspiration label is formatted with the reference perfume and original brand", () => {
  assert.equal(isInspirationClassification("Inspiración"), true);
  assert.equal(isInspirationClassification("Original"), false);
  assert.equal(getInspirationLabel({
    classification: "Inspiración", inspiredBy: "Sauvage", inspiredBrand: "Dior",
  }), "Inspirado en Sauvage de Dior");
  assert.equal(getInspirationLabel({
    classification: "Inspiración", inspiredBy: "Sauvage",
  }), "Inspirado en Sauvage");
  assert.equal(getInspirationLabel({
    classification: "Original", inspiredBy: "Sauvage", inspiredBrand: "Dior",
  }), "");
  assert.equal(getInspirationLabel({ classification: "Inspiración", inspiredBy: " " }), "");
});

test("product tags accept one item per line and keep comma-separated legacy input", () => {
  assert.deepEqual(parseProductTags("nuevo\ndestacado\nregalo"), ["nuevo", "destacado", "regalo"]);
  assert.deepEqual(parseProductTags("nuevo, destacado, regalo"), ["nuevo", "destacado", "regalo"]);
  assert.deepEqual(parseProductTags("Nuevo\nnuevo\n  Oferta  \n"), ["Nuevo", "Oferta"]);
});

test("product tags are entered one per line and duplicate tags are removed", () => {
  assert.deepEqual(
    parseProductTags("nuevo\ndestacado\nmás vendido\nnuevo"),
    ["nuevo", "destacado", "más vendido"],
  );
});

test("new active catalog categories appear in Tipo and map to the right product template", () => {
  const currentCategories = [
    { id: "cat-perfumes", name: "Perfumes", slug: "perfumes", isActive: false },
    { id: "cat-body", name: "Body mist", slug: "body-mist", isActive: true },
    { id: "cat-sets", name: "Sets", slug: "sets", isActive: false },
    { id: "cat-decants", name: "Decants", slug: "decants", isActive: false },
    { id: "cat-perfume-fragancia", name: "Perfume/Fragancia", slug: "perfume-fragancia", isActive: true },
  ];
  const options = getTemplateCategories(currentCategories);
  assert.deepEqual(options.map(item => item.catalogCategoryId), ["cat-body", "cat-perfume-fragancia"]);
  const custom = options.find(item => item.catalogCategoryId === "cat-perfume-fragancia");
  assert.equal(custom.name, "Fragancia");
  assert.equal(custom.templateId, "perfumes");
  assert.equal(custom.active, true);
});

test("custom inactive categories are only retained when editing their existing product", () => {
  const currentCategories = [
    { id: "cat-custom", name: "Perfume/Fragancia", slug: "perfume-fragancia", isActive: false },
    { id: "cat-body", name: "Body mist", slug: "body-mist", isActive: true },
  ];
  assert.deepEqual(getTemplateCategories(currentCategories).map(item => item.catalogCategoryId), ["cat-body"]);
  const edit = getTemplateCategories(currentCategories, "cat-custom");
  assert.deepEqual(edit.map(item => item.catalogCategoryId), ["cat-custom", "cat-body"]);
  assert.equal(edit[0].templateId, "perfumes");
  assert.equal(edit[0].active, false);
});

test("PDF type filters expose only active template categories and deduplicate matching templates", () => {
  const activeTypes = getActiveTemplateTypeOptions([
    ...categories,
    { id: "c-perfume-custom", name: "Perfume/Fragancia", slug: "perfume-fragancia", isActive: true },
  ]);
  assert.deepEqual(activeTypes.map(item => item.id), ["perfumes", "body-mist"]);
  assert.deepEqual(activeTypes.map(item => item.name), ["Perfumes", "Body mist"]);
  assert.ok(!activeTypes.some(item => item.id === "sets" || item.id === "decants"));
});


test("catalog categories can bind to registered templates and unknown categories use the general template", () => {
  const templates = [{
    id: "clothing",
    name: "Ropa",
    productTypes: ["clothing"],
    groups: [{ id: "apparel", name: "Prenda", fields: [
      { key: "size", label: "Talla", type: "select", options: ["S", "M", "L"], required: true },
    ] }],
  }];
  const clothing = {
    id: "cat-clothing", name: "Ropa", slug: "ropa", templateId: "clothing", isActive: true,
  };
  const generic = { id: "cat-electronics", name: "Electrónica", slug: "electronica", isActive: true };
  assert.equal(getTemplateIdForCatalogCategory(clothing, templates), "clothing");
  assert.equal(getTemplateIdForCatalogCategory(generic, templates), "general-products");
  const options = getTemplateCategories([clothing, generic], null, templates);
  assert.deepEqual(options.map(item => item.templateId), ["clothing", "general-products"]);
  assert.deepEqual(getActiveTemplateTypeOptions([clothing, generic], templates).map(item => item.id),
    ["general-products", "clothing"]);
});
