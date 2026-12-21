import test from "node:test";
import assert from "node:assert/strict";
import { AROMATIC_PROFILE_OPTIONS } from "../public/assets/aromatic-profiles.mjs";
import {
  createAdminProduct,
  createAdminCategory,
  deleteAdminProduct,
  getAdminProductFormDefinition,
  prepareAdminCategory,
  prepareAdminProduct,
  updateAdminCategoryStatus,
  updateAdminCategoryDepartment,
  updateAdminCategoryParent,
  updateAdminProduct,
} from "../src/engines/admin-engine.mjs";

const categories = [
  { id: "cat-perfumes", name: "Perfumes", slug: "perfumes", isActive: true },
  { id: "cat-hidden", name: "Archivados", slug: "archivados", isActive: false },
  { id: "cat-sets", name: "Sets", slug: "sets", isActive: false },
  { id: "cat-decants", name: "Decants", slug: "decants", isActive: false },
  { id: "cat-perfume-fragancia", name: "Perfume/Fragancia", slug: "perfume-fragancia", isActive: true },
];
const currencies = [{ code: "USD", enabled: true }, { code: "NIO", enabled: true }, { code: "EUR", enabled: false }];
const perfume = {
  id: "p-1",
  name: "Citrus Woods",
  categoryId: "perfumes",
  catalogCategoryId: "cat-perfumes",
  productType: "perfume",
  status: "published",
  description: "Fragancia fresca",
  attributes: { brand: "Casa Aroma", concentration: "EDP", volumeMl: 100 },
  prices: { USD: 45, NIO: 1650 },
  purchaseCost: 10,
  purchaseCostCurrencyCode: "USD",
  stockQuantity: 5,
  images: [{ path: "media/citrus-woods.webp" }],
};

test("admin form exposes active categories, enabled currencies and photo policy", () => {
  const form = getAdminProductFormDefinition({
    categoryId: "perfumes", catalogCategories: categories, currencies,
    photosEnabled: false,
  });
  assert.deepEqual(form.categories.map(item => item.id), ["cat-perfumes", "cat-perfume-fragancia"]);
  assert.deepEqual(form.templateCategories.map(item => item.catalogCategoryId), ["cat-perfumes", "cat-perfume-fragancia"]);
  assert.deepEqual(form.currencies, ["USD", "NIO"]);
  const editForm = getAdminProductFormDefinition({
    categoryId: "sets", currentCatalogCategoryId: "cat-sets", currentTemplateCategoryId: "sets",
    catalogCategories: categories, currencies, photosEnabled: false,
  });
  assert.deepEqual(editForm.templateCategories.map(item => item.catalogCategoryId), ["cat-perfumes", "cat-sets", "cat-perfume-fragancia"]);
  const inactiveSets = editForm.templateCategories.find(item => item.catalogCategoryId === "cat-sets");
  assert.equal(inactiveSets.active, false);
  assert.equal(inactiveSets.templateId, "sets");
  assert.equal(form.photosEnabled, false);
  assert.deepEqual(form.acceptedImageTypes, []);
});

test("perfume template declares estimated longevity and persists only allowed values", () => {
  const context = { catalogCategories: categories, currencies };
  const form = getAdminProductFormDefinition({
    categoryId: "perfumes", catalogCategories: categories, currencies,
  });
  const duration = form.fields.find(field => field.key === "longevity");
  assert.ok(duration, "The product form contract must expose estimated longevity");
  assert.equal(duration.type, "select");
  assert.deepEqual(duration.options, ["4–6 horas", "6–8 horas", "8–10 horas", "10+ horas", "Por confirmar"]);

  const prepared = prepareAdminProduct({
    ...perfume,
    attributes: { ...perfume.attributes, longevity: "6–8 horas" },
  }, context);
  assert.equal(prepared.attributes.longevity, "6–8 horas");

  assert.throws(() => prepareAdminProduct({
    ...perfume,
    attributes: { ...perfume.attributes, longevity: "un valor no permitido" },
  }, context), /longevity is not an allowed option/u);
});


test("Admin form and save contract accept multiple product occasions", () => {
  const context = { catalogCategories: categories, currencies };
  const form = getAdminProductFormDefinition({ categoryId: "perfumes", catalogCategories: categories, currencies });
  const occasions = form.fields.find(field => field.key === "timesOfDay");
  assert.ok(occasions, "Admin product form must expose occasions");
  assert.equal(occasions.type, "multiselect");
  assert.deepEqual(occasions.options, ["Diario", "Oficina / Trabajo", "Salida nocturna", "Fiesta / Eventos", "Cita romántica", "Formal / Ocasión especial", "Casual / Fin de semana", "Gimnasio / Actividad deportiva"]);
  assert.equal(occasions.maxSelections, 8);

  const selected = ["Diario", "Oficina / Trabajo", "Salida nocturna"];
  const saved = prepareAdminProduct({
    ...perfume,
    attributes: { ...perfume.attributes, timesOfDay: selected },
  }, context);
  assert.deepEqual(saved.attributes.timesOfDay, selected);

  assert.throws(() => prepareAdminProduct({
    ...perfume,
    attributes: { ...perfume.attributes, timesOfDay: "Diario" },
  }, context), /array of unique allowed options/u);
  assert.throws(() => prepareAdminProduct({
    ...perfume,
    attributes: { ...perfume.attributes, timesOfDay: ["Diario", "Ocasión inventada"] },
  }, context), /array of unique allowed options/u);
});

test("admin product preparation validates template, category, status and multi-currency prices", () => {
  const prepared = prepareAdminProduct({ ...perfume, purchaseCostCurrencyCode: "NIO" }, {
    products: [], catalogCategories: categories, currencies, primaryCurrency: "NIO",
    clock: () => new Date("2026-11-14T22:00:00.000Z"),
  });
  assert.equal(prepared.price.currency, "NIO");
  assert.equal(prepared.price.amount, 1650);
  assert.deepEqual(prepared.prices, { USD: 45, NIO: 1650 });
  assert.equal(prepared.purchaseCost, 10);
  assert.equal(prepared.purchaseCostCurrencyCode, "NIO");
  assert.equal(prepared.stockQuantity, 5);
  assert.equal(prepared.slug, "citrus-woods");
  assert.equal(prepared.status, "published");
  const unpublished = prepareAdminProduct({ ...perfume, status: "inactive" }, {
    products: [], catalogCategories: categories, currencies, primaryCurrency: "USD",
  });
  assert.equal(unpublished.status, "inactive");
});


test("Admin validates aromatic profile tags and preserves legacy perfumes without profiles", () => {
  const context = { catalogCategories: categories, currencies };
  const form = getAdminProductFormDefinition({ categoryId: "perfumes", catalogCategories: categories, currencies });
  const profileField = form.fields.find(field => field.key === "aromaticProfiles");
  assert.equal(profileField?.type, "multiselect");
  assert.deepEqual(profileField?.options, AROMATIC_PROFILE_OPTIONS);
  assert.equal(profileField?.minSelections, 2);
  assert.equal(profileField?.maxSelections, 4);
  const legacy = prepareAdminProduct({ ...perfume, attributes: { ...perfume.attributes } }, context);
  assert.equal(legacy.attributes.aromaticProfiles, undefined);

  const valid = prepareAdminProduct({
    ...perfume,
    attributes: { ...perfume.attributes, aromaticProfiles: ["Dulce", "Avainillado", "Ambarado"] },
  }, context);
  assert.deepEqual(valid.attributes.aromaticProfiles, ["Dulce", "Avainillado", "Ambarado"]);

  for (const profile of AROMATIC_PROFILE_OPTIONS) {
    const companion = profile === AROMATIC_PROFILE_OPTIONS[0]
      ? AROMATIC_PROFILE_OPTIONS[1]
      : AROMATIC_PROFILE_OPTIONS[0];
    const selected = [profile, companion];
    const prepared = prepareAdminProduct({
      ...perfume,
      attributes: { ...perfume.attributes, aromaticProfiles: selected },
    }, context);
    assert.deepEqual(prepared.attributes.aromaticProfiles, selected, "Admin rejected canonical profile: " + profile);
  }

  assert.throws(() => prepareAdminProduct({
    ...perfume,
    attributes: { ...perfume.attributes, aromaticProfiles: ["Cítrico"] },
  }, context), /at least 2 selections/u);
  assert.throws(() => prepareAdminProduct({
    ...perfume,
    attributes: { ...perfume.attributes, aromaticProfiles: ["Cítrico", "Dulce", "Amaderado", "Aromático", "Fresco"] },
  }, context), /at most 4 selections/u);
  assert.throws(() => prepareAdminProduct({
    ...perfume,
    attributes: { ...perfume.attributes, aromaticProfiles: ["Cítrico", "Cítrico"] },
  }, context), /unique allowed options/u);
  assert.throws(() => prepareAdminProduct({
    ...perfume,
    attributes: { ...perfume.attributes, aromaticProfiles: ["Cítrico", "Aquatic"] },
  }, context), /unique allowed options/u);
});

test("admin availability defaults to automatic and supports explicit manual overrides", () => {
  const automaticEmpty = prepareAdminProduct({ ...perfume, stockQuantity: 0 }, {
    catalogCategories: categories, currencies,
  });
  assert.equal(automaticEmpty.attributes.availabilityMode, "automatic");
  assert.equal(automaticEmpty.attributes.availability, "on_order");

  const automaticRestocked = prepareAdminProduct({
    ...perfume,
    stockQuantity: 7,
    attributes: { ...perfume.attributes, availabilityMode: "automatic", availability: "on_order" },
  }, { catalogCategories: categories, currencies });
  assert.equal(automaticRestocked.attributes.availability, "available");

  const manualOrder = prepareAdminProduct({
    ...perfume,
    stockQuantity: 0,
    attributes: { ...perfume.attributes, availabilityMode: "manual", availability: "on_order" },
  }, { catalogCategories: categories, currencies });
  assert.equal(manualOrder.attributes.availabilityMode, "manual");
  assert.equal(manualOrder.attributes.availability, "on_order");

  const manualSoldOut = prepareAdminProduct({
    ...perfume,
    stockQuantity: 6,
    attributes: { ...perfume.attributes, availabilityMode: "manual", availability: "out_of_stock" },
  }, { catalogCategories: categories, currencies });
  assert.equal(manualSoldOut.attributes.availability, "out_of_stock");

  const emptyManualAvailable = prepareAdminProduct({
    ...perfume,
    stockQuantity: 0,
    attributes: { ...perfume.attributes, availabilityMode: "manual", availability: "available" },
  }, { catalogCategories: categories, currencies });
  assert.equal(emptyManualAvailable.attributes.availabilityMode, "manual");
  assert.equal(emptyManualAvailable.attributes.availability, "on_order");
});

test("admin can unpublish a published product without converting it to a draft", async () => {
  const original = prepareAdminProduct({ ...perfume, status: "published" }, {
    catalogCategories: categories, currencies,
  });
  const state = { product: structuredClone(original) };
  const repository = {
    getProduct: async id => id === state.product.id ? structuredClone(state.product) : null,
    listProducts: async () => [structuredClone(state.product)],
    listCategories: async () => categories,
    listEnabledCurrencies: async () => currencies,
    getCatalogSettings: async () => ({ primaryCurrency: "USD", photosEnabled: true }),
    saveProduct: async product => { state.product = structuredClone(product); return structuredClone(product); },
  };
  const saved = await updateAdminProduct({
    repository,
    productId: original.id,
    input: { status: "inactive" },
    clock: () => new Date("2026-12-05T12:00:00.000Z"),
  });
  assert.equal(saved.status, "inactive");
  assert.equal(state.product.status, "inactive");
});

test("admin rejects inactive categories, disabled currencies and invalid template options", () => {
  assert.throws(() => prepareAdminProduct({ ...perfume, catalogCategoryId: "cat-hidden" }, {
    catalogCategories: categories, currencies,
  }), /active catalog category/u);
  assert.throws(() => prepareAdminProduct({ ...perfume, images: Array.from({ length: 7 }, (_, index) => ({ path: "media/" + index + ".webp" })) }, {
    catalogCategories: categories, currencies,
  }), /at most 6 images/u);
  assert.throws(() => prepareAdminProduct({ ...perfume, prices: { EUR: 4 } }, {
    catalogCategories: categories, currencies,
  }), /not enabled/u);
  assert.throws(() => prepareAdminProduct({
    ...perfume, attributes: { ...perfume.attributes, concentration: "Very strong" },
  }, { catalogCategories: categories, currencies }), /allowed option/u);
});

test("admin accepts defined custom fields and rejects unknown fields", () => {
  const customDefinitions = [{
    key: "batchCode", type: "text", categoryId: "perfumes", is_required: true, is_public: false,
  }];
  const prepared = prepareAdminProduct({
    ...perfume, attributes: { ...perfume.attributes, batchCode: "B-2026-01" },
  }, { catalogCategories: categories, currencies, fieldDefinitions: customDefinitions });
  assert.equal(prepared.attributes.batchCode, "B-2026-01");
  assert.throws(() => prepareAdminProduct({
    ...perfume, attributes: { ...perfume.attributes, privateFlag: "secret" },
  }, { catalogCategories: categories, currencies }), /Unknown product field/u);
});

test("inactive catalog categories cannot be used for new products", () => {
  const set = {
    id: "set-1", name: "Gift Set", categoryId: "sets", catalogCategoryId: "cat-sets",
    productType: "perfume_set", status: "draft",
    attributes: { brand: "Casa Aroma", contents: "Perfume + miniatura", pieceCount: 2, audience: "Unisex" },
    prices: { USD: 45 },
    purchaseCost: 10,
    purchaseCostCurrencyCode: "USD",
    stockQuantity: 2,
  };
  assert.throws(() => prepareAdminProduct(set, { catalogCategories: categories, currencies }), /active catalog category/u);
  const existing = prepareAdminProduct(set, { catalogCategories: categories, currencies, existingProduct: set });
  assert.equal(existing.categoryId, "sets");
});

test("decants require a linked active perfume and positive volume", () => {
  const decant = {
    id: "d-1", name: "Citrus 5 ml", categoryId: "decants", catalogCategoryId: "cat-perfumes",
    productType: "decant", status: "draft",
    attributes: { parentFragranceId: "p-1", volumeMl: 5 },
    prices: { USD: 8 },
    purchaseCost: 4,
    purchaseCostCurrencyCode: "USD",
    stockQuantity: 0,
  };
  const activeDecantCategories = categories.map(item => item.slug === "decants" ? { ...item, isActive: true } : item);
  assert.equal(prepareAdminProduct(decant, {
    products: [perfume], catalogCategories: activeDecantCategories, currencies,
  }).attributes.volumeMl, 5);
  assert.throws(() => prepareAdminProduct({ ...decant, attributes: { parentFragranceId: "missing", volumeMl: 5 } }, {
    products: [perfume], catalogCategories: activeDecantCategories, currencies,
  }), /existing catalog perfume/u);
  assert.throws(() => prepareAdminProduct({ ...decant, attributes: { parentFragranceId: "p-1", volumeMl: 0 } }, {
    products: [perfume], catalogCategories: activeDecantCategories, currencies,
  }), /allowed minimum/u);
});

test("category departments are independent from product templates", () => {
  const beauty = prepareAdminCategory({ name: "Cosméticos", templateId: "general-products", departmentId: "BEAUTY" }, { categories, idFactory: () => "cat-beauty" });
  assert.equal(beauty.departmentId, "beauty");
  assert.equal(beauty.templateId, "general-products");

  const fashion = prepareAdminCategory({ name: "Ropa", templateId: "general-products", departmentId: "fashion" }, { categories, idFactory: () => "cat-fashion" });
  assert.equal(fashion.departmentId, "fashion");
  assert.equal(fashion.templateId, "general-products");

  const lifestyle = prepareAdminCategory({ name: "Accesorios personales", templateId: "general-products", departmentId: "lifestyle" }, { categories, idFactory: () => "cat-lifestyle" });
  assert.equal(lifestyle.departmentId, "lifestyle");
  assert.equal(prepareAdminCategory({ name: "Sets de fragancias", templateId: "sets" }, { categories }).departmentId, "beauty");
  assert.equal(prepareAdminCategory({ name: "Otros", templateId: "general-products" }, { categories }).departmentId, null);
  assert.equal(prepareAdminCategory({ name: "Sin clasificar", templateId: "general-products", departmentId: null }, { categories }).departmentId, null);
  assert.throws(() => prepareAdminCategory({ name: "Misceláneo", departmentId: "collections" }, { categories }), /Unsupported catalog department/u);
});

test("categories receive unique slugs and duplicate names are rejected", () => {
  const first = prepareAdminCategory({ name: "Perfumes Árabes" }, { categories });
  assert.equal(first.slug, "perfumes-arabes");
  assert.throws(() => prepareAdminCategory({ name: "perfumes" }, { categories }), /already exists/u);
  assert.equal(prepareAdminCategory({ name: "Perfumes", id: "cat-perfumes" }, {
    categories, existingCategory: categories[0],
  }).id, "cat-perfumes");
});

test("existing categories can be reassigned without changing their product template", async () => {
  const state = { ...categories[0], templateId: "perfumes", departmentId: "beauty" };
  const repository = {
    getCategory: async id => id === state.id ? { ...state } : null,
    saveCategory: async category => { Object.assign(state, category); return { ...state }; },
  };
  const updated = await updateAdminCategoryDepartment({
    repository, categoryId: state.id, departmentId: "fashion",
  });
  assert.equal(updated.departmentId, "fashion");
  assert.equal(updated.templateId, "perfumes");
  const cleared = await updateAdminCategoryDepartment({
    repository, categoryId: state.id, departmentId: null,
  });
  assert.equal(cleared.departmentId, null);
  assert.equal(cleared.templateId, "perfumes");
  await assert.rejects(
    () => updateAdminCategoryDepartment({ repository, categoryId: state.id, departmentId: "collections" }),
    /Unsupported catalog department/u,
  );
  await assert.rejects(
    () => updateAdminCategoryDepartment({ repository, categoryId: "missing", departmentId: "beauty" }),
    /Category not found/u,
  );
});

test("repository adapter supports create, update, category status and delete", async () => {
  const state = { products: [], categories: [...categories], currencies: [...currencies] };
  const repository = {
    listProducts: async () => state.products,
    listCategories: async () => state.categories,
    listEnabledCurrencies: async () => state.currencies,
    getCatalogSettings: async () => ({ primaryCurrency: "USD", photosEnabled: true }),
    saveProduct: async product => {
      const index = state.products.findIndex(item => item.id === product.id);
      if (index < 0) state.products.push(product); else state.products[index] = product;
      return product;
    },
    getProduct: async id => state.products.find(item => item.id === id) ?? null,
    deleteProduct: async id => {
      const before = state.products.length;
      state.products = state.products.filter(item => item.id !== id);
      return state.products.length !== before;
    },
    saveCategory: async category => {
      const index = state.categories.findIndex(item => item.id === category.id);
      if (index < 0) state.categories.push(category); else state.categories[index] = category;
      return category;
    },
    getCategory: async id => state.categories.find(item => item.id === id) ?? null,
  };
  const created = await createAdminProduct({
    repository,
    input: { ...perfume, id: "new-1" },
    clock: () => new Date("2026-11-14T22:00:00.000Z"),
  });
  assert.equal(created.id, "new-1");
  const updated = await updateAdminProduct({
    repository, productId: "new-1",
    input: { ...created, name: "Citrus Woods Intense" },
    clock: () => new Date("2026-11-14T22:05:00.000Z"),
  });
  assert.equal(updated.slug, "citrus-woods-intense");
  const hidden = await updateAdminCategoryStatus({ repository, categoryId: "cat-perfumes", isActive: false });
  assert.equal(hidden.isActive, false);
  assert.equal(await deleteAdminProduct({ repository, productId: "new-1" }), true);
  assert.equal(await deleteAdminProduct({ repository, productId: "missing" }), false);
  assert.equal(state.products.length, 0);
});

test("admin delete only reports success when the repository confirms the row was removed", async () => {
  const repository = {
    getProduct: async () => ({ ...perfume, id: "race-product" }),
    deleteProduct: async () => false,
  };
  assert.equal(await deleteAdminProduct({ repository, productId: "race-product" }), false);
});

test("create category uses host repository and preserves category contract", async () => {
  const state = [...categories];
  const repository = {
    listCategories: async () => state,
    saveCategory: async category => { state.push(category); return category; },
  };
  const created = await createAdminCategory({ repository, input: { name: "Aromas" }, idFactory: () => "cat-aromas" });
  assert.equal(created.id, "cat-aromas");
  assert.equal(created.slug, "aromas");
  assert.equal(created.departmentId, null);
});

test("admin requires reference perfume and original brand only for inspiration classification", () => {
  const inspired = {
    ...perfume,
    attributes: {
      ...perfume.attributes,
      classification: "Inspiración",
      commercialFamily: "Árabe",
      inspiredBy: "Sauvage",
      inspiredBrand: "Dior",
    },
  };
  const prepared = prepareAdminProduct(inspired, { catalogCategories: categories, currencies });
  assert.equal(prepared.attributes.inspiredBy, "Sauvage");
  assert.equal(prepared.attributes.inspiredBrand, "Dior");
  assert.throws(() => prepareAdminProduct({
    ...inspired, attributes: { ...inspired.attributes, inspiredBy: "" },
  }, { catalogCategories: categories, currencies }), /inspiredBy must be a non-empty string/u);
  assert.throws(() => prepareAdminProduct({
    ...inspired, attributes: { ...inspired.attributes, inspiredBrand: "" },
  }, { catalogCategories: categories, currencies }), /inspiredBrand must be a non-empty string/u);
});

test("admin removes stale inspiration metadata when a product is changed to Original or Genérico", () => {
  const stale = {
    ...perfume,
    attributes: {
      ...perfume.attributes,
      classification: "Original",
      commercialFamily: "Diseñador",
      inspiredBy: "Sauvage",
      inspiredBrand: "Dior",
    },
  };
  const prepared = prepareAdminProduct(stale, { catalogCategories: categories, currencies });
  assert.equal(prepared.attributes.inspiredBy, undefined);
  assert.equal(prepared.attributes.inspiredBrand, undefined);
});

test("admin migrates legacy olfactoryNotes into topNotes without losing the text", () => {
  const prepared = prepareAdminProduct({
    ...perfume,
    attributes: { ...perfume.attributes, olfactoryNotes: "Bergamota y maderas" },
  }, { catalogCategories: categories, currencies });
  assert.equal(prepared.attributes.topNotes, "Bergamota y maderas");
  assert.equal(prepared.attributes.olfactoryNotes, undefined);
});

test("editing a legacy product can intentionally clear its migrated top notes", async () => {
  const legacy = {
    ...perfume,
    attributes: { ...perfume.attributes, olfactoryNotes: "Bergamota y maderas" },
  };
  const repository = {
    getProduct: async () => legacy,
    listProducts: async () => [legacy],
    listCategories: async () => categories,
    listEnabledCurrencies: async () => currencies,
    getCatalogSettings: async () => ({ primaryCurrency: "USD", photosEnabled: true }),
    saveProduct: async product => product,
  };
  const updated = await updateAdminProduct({
    repository,
    productId: legacy.id,
    input: { attributes: { topNotes: "" } },
  });
  assert.equal(updated.attributes.topNotes, "");
  assert.equal(updated.attributes.olfactoryNotes, undefined);
});

test("admin preserves commercial family for inspirations and removes it for generics", () => {
  const original = {
    ...perfume,
    attributes: { ...perfume.attributes, classification: "Original", commercialFamily: "Árabe" },
  };
  const inspired = prepareAdminProduct({
    ...original,
    attributes: { ...original.attributes, classification: "Inspiración", inspiredBy: "Sauvage", inspiredBrand: "Dior" },
  }, { catalogCategories: categories, currencies });
  assert.equal(inspired.attributes.commercialFamily, "Árabe");
  const generic = prepareAdminProduct({
    ...original,
    attributes: { ...original.attributes, classification: "Genérico" },
  }, { catalogCategories: categories, currencies });
  assert.equal(generic.attributes.commercialFamily, undefined);
});

test("legacy inspirations without a family remain editable without automatic classification", () => {
  const legacy = {
    ...perfume,
    attributes: { ...perfume.attributes, classification: "Inspiración", commercialFamily: undefined, inspiredBy: "Sauvage", inspiredBrand: "Dior" },
  };
  const prepared = prepareAdminProduct({
    ...legacy,
    attributes: { ...legacy.attributes, topNotes: "Bergamota" },
  }, { catalogCategories: categories, currencies, existingProduct: legacy });
  assert.equal(prepared.attributes.commercialFamily, undefined);
  assert.equal(prepared.attributes.topNotes, "Bergamota");
  assert.throws(() => prepareAdminProduct({
    ...legacy,
    attributes: { ...legacy.attributes, classification: "Original" },
  }, { catalogCategories: categories, currencies, existingProduct: legacy }), /commercialFamily is required/u);
});

test("admin requires commercial family when an original perfume is saved", () => {
  const original = {
    ...perfume,
    attributes: { ...perfume.attributes, classification: "Original" },
  };
  assert.throws(() => prepareAdminProduct(original, {
    catalogCategories: categories, currencies,
  }), /commercialFamily is required/u);
  const valid = prepareAdminProduct({
    ...original,
    attributes: { ...original.attributes, commercialFamily: "Nicho" },
  }, { catalogCategories: categories, currencies });
  assert.equal(valid.attributes.commercialFamily, "Nicho");
  const inspiredWithoutFamily = {
    ...original,
    attributes: { ...original.attributes, classification: "Inspiración", inspiredBy: "Sauvage", inspiredBrand: "Dior" },
  };
  assert.throws(() => prepareAdminProduct(inspiredWithoutFamily, {
    catalogCategories: categories, currencies,
  }), /commercialFamily is required/u);
  const validInspired = prepareAdminProduct({
    ...inspiredWithoutFamily,
    attributes: { ...inspiredWithoutFamily.attributes, commercialFamily: "Árabe" },
  }, { catalogCategories: categories, currencies });
  assert.equal(validInspired.attributes.commercialFamily, "Árabe");
});

test("custom active category can save a perfume using the existing perfume template", () => {
  const prepared = prepareAdminProduct({
    ...perfume,
    catalogCategoryId: "cat-perfume-fragancia",
  }, { catalogCategories: categories, currencies });
  assert.equal(prepared.categoryId, "perfumes");
  assert.equal(prepared.catalogCategoryId, "cat-perfume-fragancia");
});

test("admin form contract includes custom active categories in the Tipo options", () => {
  const form = getAdminProductFormDefinition({
    categoryId: "perfumes", catalogCategories: categories, currencies,
  });
  const custom = form.templateCategories.find(item => item.catalogCategoryId === "cat-perfume-fragancia");
  assert.equal(custom.name, "Perfume/Fragancia");
  assert.equal(custom.templateId, "perfumes");
  assert.equal(custom.active, true);
});


test("admin exposes optional fragrance behavior fields for the advisor without requiring them", () => {
  const form = getAdminProductFormDefinition({
    categoryId: "perfumes", catalogCategories: categories, currencies,
  });
  const fields = new Map(form.fields.map(field => [field.key, field]));
  for (const key of ["characterTraits", "intensityLevel", "projectionLevel", "sillageLevel", "timesOfDay", "climateTags"]) {
    assert.ok(fields.has(key), "missing " + key);
    assert.equal(fields.get(key).required, false);
    assert.equal(fields.get(key).showPublic, true);
  }
  const prepared = prepareAdminProduct({
    ...perfume,
    attributes: { ...perfume.attributes, intensityLevel: "Suave", projectionLevel: "Cercana", sillageLevel: "Baja" },
  }, { catalogCategories: categories, currencies });
  assert.equal(prepared.attributes.intensityLevel, "Suave");
});

test("availability is a shared built-in product field with strict supported values", () => {
  const form = getAdminProductFormDefinition({
    categoryId: "perfumes", catalogCategories: categories, currencies,
  });
  const field = form.fields.find(item => item.key === "availability");
  assert.ok(field, "availability must be part of the Admin product form contract");
  assert.equal(field.type, "select");
  assert.deepEqual(field.options, ["available", "on_order", "out_of_stock"]);
  assert.equal(field.showPublic, false);

  for (const availability of ["available", "on_order"]) {
    const prepared = prepareAdminProduct({
      ...perfume,
      attributes: { ...perfume.attributes, availability },
    }, { catalogCategories: categories, currencies });
    assert.equal(prepared.attributes.availability, availability);
  }

  assert.throws(() => prepareAdminProduct({
    ...perfume,
    attributes: { ...perfume.attributes, availability: "preorder" },
  }, { catalogCategories: categories, currencies }), /not an allowed option/u);
});

test("availability is persisted and preserved or changed correctly when editing a product", async () => {
  const original = prepareAdminProduct({
    ...perfume,
    attributes: { ...perfume.attributes, availability: "on_order" },
  }, { catalogCategories: categories, currencies });
  const state = { product: structuredClone(original) };
  const repository = {
    getProduct: async id => id === state.product.id ? structuredClone(state.product) : null,
    listProducts: async () => [structuredClone(state.product)],
    listCategories: async () => categories,
    listEnabledCurrencies: async () => currencies,
    getCatalogSettings: async () => ({ primaryCurrency: "USD", photosEnabled: true }),
    saveProduct: async product => { state.product = structuredClone(product); return structuredClone(product); },
  };

  const preserved = await updateAdminProduct({
    repository,
    productId: original.id,
    input: { name: "Citrus Woods Updated" },
    clock: () => new Date("2026-11-27T16:00:00.000Z"),
  });
  assert.equal(preserved.attributes.availability, "on_order");

  const changed = await updateAdminProduct({
    repository,
    productId: original.id,
    input: { attributes: { availability: "available" } },
    clock: () => new Date("2026-11-27T16:05:00.000Z"),
  });
  assert.equal(changed.attributes.availability, "available");
  assert.equal(state.product.attributes.availability, "available");
});



test("general product template supports clothing and preserves catalog category binding", () => {
  const clothingCategory = {
    id: "cat-clothing", name: "Ropa", slug: "ropa", templateId: "general-products", isActive: true,
  };
  const form = getAdminProductFormDefinition({
    categoryId: "general-products",
    catalogCategories: [clothingCategory],
    currencies,
  });
  assert.ok(form.productTypes.includes("clothing"));
  assert.ok(form.fields.some(field => field.key === "size" && field.searchable));
  assert.ok(form.fields.some(field => field.key === "condition" && field.options.includes("Nuevo")));

  const product = prepareAdminProduct({
    id: "shirt-001",
    name: "Camiseta JB",
    categoryId: "general-products",
    catalogCategoryId: "cat-clothing",
    productType: "clothing",
    status: "published",
    attributes: { brand: "JB", size: "M", condition: "Nuevo", color: "Negro", weight: 0.25 },
    prices: { USD: 29 },
    purchaseCost: 12,
    purchaseCostCurrencyCode: "USD",
    stockQuantity: 4,
  }, {
    catalogCategories: [clothingCategory],
    currencies,
    primaryCurrency: "USD",
  });
  assert.equal(product.categoryId, "general-products");
  assert.equal(product.productType, "clothing");
  assert.equal(product.catalogCategoryId, "cat-clothing");
  assert.equal(product.attributes.size, "M");
  assert.equal(product.attributes.availability, "available");
});

test("category creation validates registered template IDs and keeps explicit mappings", async () => {
  const template = {
    id: "clothing",
    name: "Ropa",
    version: 1,
    productTypes: ["clothing"],
    groups: [{ id: "apparel", name: "Prenda", fields: [
      { key: "size", label: "Talla", type: "select", options: ["S", "M", "L"], required: true },
    ] }],
  };
  const saved = [];
  const repository = {
    listCategories: async () => [],
    listProductTemplates: async () => [template],
    saveCategory: async category => { saved.push(category); return category; },
  };
  const category = await createAdminCategory({
    repository,
    input: { name: "Ropa", templateId: "clothing" },
    idFactory: () => "cat-clothing",
  });
  assert.equal(category.templateId, "clothing");
  assert.equal(category.departmentId, null);
  assert.equal(saved[0].templateId, "clothing");
  await assert.rejects(
    () => createAdminCategory({ repository, input: { name: "Electrónica", templateId: "missing-template" } }),
    /registered product template/u,
  );
});

test("category hierarchy accepts one direct parent and rejects missing, nested, self and parent-with-child assignments", () => {
  const root = { id: "cat-root", name: "Fragancias", slug: "fragancias", parentCategoryId: null, isActive: true };
  const rootTwo = { id: "cat-root-two", name: "Cuidado", slug: "cuidado", parentCategoryId: null, isActive: true };
  const child = prepareAdminCategory({
    id: "cat-child", name: "Fragancias femeninas", templateId: "general-products",
    parentCategoryId: "cat-root",
  }, { categories: [root, rootTwo] });
  assert.equal(child.parentCategoryId, "cat-root");

  assert.throws(() => prepareAdminCategory({
    id: "cat-unknown", name: "Desconocida", parentCategoryId: "missing",
  }, { categories: [root] }), /categoría principal seleccionada no existe/u);
  assert.throws(() => prepareAdminCategory({
    id: "cat-root", name: "Fragancias", parentCategoryId: "cat-root",
  }, { categories: [root], existingCategory: root }), /propia categoría principal/u);

  const nested = { ...child, id: "cat-nested", parentCategoryId: "cat-root" };
  assert.throws(() => prepareAdminCategory({
    id: "cat-grandchild", name: "Sub-subcategoría", parentCategoryId: "cat-nested",
  }, { categories: [root, nested] }), /un nivel de subcategorías/u);
  assert.throws(() => prepareAdminCategory({
    ...root, parentCategoryId: "cat-root-two",
  }, { categories: [root, rootTwo, child], existingCategory: root }), /tiene subcategorías no puede convertirse/u);
});

test("Admin category parent update persists a root assignment or clears it without changing template data", async () => {
  const state = [
    { id: "root", name: "Fragancias", slug: "fragancias", templateId: "perfumes", departmentId: "beauty", parentCategoryId: null, isActive: true, sortOrder: 0 },
    { id: "child", name: "Mujer", slug: "mujer", templateId: "perfumes", departmentId: "beauty", parentCategoryId: null, isActive: true, sortOrder: 1 },
  ];
  const repository = {
    getCategory: async id => state.find(item => item.id === id) ?? null,
    listCategories: async () => structuredClone(state),
    saveCategory: async category => {
      const index = state.findIndex(item => item.id === category.id);
      state[index] = structuredClone(category);
      return structuredClone(category);
    },
  };
  const child = await updateAdminCategoryParent({ repository, categoryId: "child", parentCategoryId: "root" });
  assert.equal(child.parentCategoryId, "root");
  assert.equal(child.templateId, "perfumes");
  const rootCategory = await updateAdminCategoryParent({ repository, categoryId: "child", parentCategoryId: null });
  assert.equal(rootCategory.parentCategoryId, null);
  assert.equal(rootCategory.departmentId, "beauty");
});

test("custom registered templates can validate custom product attributes without perfume assumptions", () => {
  const template = {
    id: "clothing",
    name: "Ropa",
    version: 1,
    productTypes: ["clothing"],
    groups: [{ id: "apparel", name: "Prenda", fields: [
      { key: "size", label: "Talla", type: "select", options: ["S", "M", "L"], required: true },
      { key: "fabric", label: "Tela", type: "text", searchable: true },
      { key: "internalSupplierCode", label: "Código interno", type: "text", showPublic: false },
    ] }],
  };
  const product = prepareAdminProduct({
    id: "shirt-002",
    name: "Polo",
    categoryId: "clothing",
    catalogCategoryId: "cat-clothing",
    productType: "clothing",
    status: "published",
    attributes: { size: "L", fabric: "Algodón", internalSupplierCode: "SUP-002" },
    prices: { USD: 35 },
    purchaseCost: 18,
    purchaseCostCurrencyCode: "USD",
    stockQuantity: 2,
  }, {
    catalogCategories: [{ id: "cat-clothing", name: "Ropa", slug: "ropa", templateId: "clothing", isActive: true }],
    currencies,
    primaryCurrency: "USD",
    productTemplates: [template],
  });
  assert.equal(product.attributes.size, "L");
  assert.equal(product.attributes.fabric, "Algodón");
});


test("product creation rejects a catalog category bound to a different template", () => {
  assert.throws(() => prepareAdminProduct({
    ...perfume,
    categoryId: "general-products",
    catalogCategoryId: "cat-clothing",
    productType: "clothing",
    attributes: { brand: "JB", size: "M", condition: "Nuevo" },
  }, {
    catalogCategories: [{
      id: "cat-clothing", name: "Ropa", slug: "ropa", templateId: "clothing", isActive: true,
    }],
    productTemplates: [{
      id: "clothing",
      name: "Ropa",
      productTypes: ["clothing"],
      groups: [{ id: "apparel", name: "Prenda", fields: [
        { key: "size", label: "Talla", type: "select", options: ["S", "M", "L"], required: true },
      ] }],
    }],
    currencies,
    primaryCurrency: "USD",
  }), /assigned to a different product template/u);
});
