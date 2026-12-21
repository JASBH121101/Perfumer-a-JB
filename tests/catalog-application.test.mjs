import test from "node:test";
import assert from "node:assert/strict";
import { createCatalogApplication } from "../src/application/catalog-application.mjs";
import { GENERAL_PRODUCT_TEMPLATE_DEFINITION } from "../src/domain/product-template-registry.mjs";

function createMemoryRepository() {
  const state = {
    products: [],
    categories: [{ id: "category-perfumes", name: "Perfumes", slug: "perfumes", parentCategoryId: null, isActive: true, sortOrder: 0 }],
    currencies: [{ code: "USD", name: "USD", enabled: true }, { code: "NIO", name: "NIO", enabled: true }],
    contacts: [{ id: "main", label: "WhatsApp", phone: "+505 8888-1111", isPrimary: true, showPublic: true }],
    storefront: {},
  };
  return {
    state,
    async listProducts() { return state.products.map(item => structuredClone(item)); },
    async getProduct(id) { return state.products.find(item => item.id === id) ?? null; },
    async saveProduct(product) {
      const index = state.products.findIndex(item => item.id === product.id);
      if (index < 0) state.products.push(structuredClone(product));
      else state.products[index] = structuredClone(product);
      return structuredClone(product);
    },
    async deleteProduct(id) {
      const before = state.products.length;
      state.products = state.products.filter(item => item.id !== id);
      return state.products.length !== before;
    },
    async listCategories() { return structuredClone(state.categories); },
    async saveCategory(category) {
      const index = state.categories.findIndex(item => item.id === category.id);
      if (index < 0) state.categories.push(structuredClone(category));
      else state.categories[index] = structuredClone(category);
      return structuredClone(category);
    },
    async getCategory(id) { return state.categories.find(item => item.id === id) ?? null; },
    async listEnabledCurrencies() { return structuredClone(state.currencies); },
    async listFieldDefinitions() { return []; },
    async getCatalogSettings() { return { primaryCurrency: "USD", photosEnabled: true, businessName: "Perfumería JB", storefront: structuredClone(state.storefront) }; },
    async saveStorefrontSettings(settings) { state.storefront = structuredClone(settings); return structuredClone(settings); },
    async listBusinessContacts() { return structuredClone(state.contacts); },
    async saveBusinessContact(contact) {
      if (contact.isPrimary) state.contacts = state.contacts.map(item => ({ ...item, isPrimary:false }));
      const index = state.contacts.findIndex(item => item.id === contact.id);
      if (index < 0) state.contacts.push(structuredClone(contact));
      else state.contacts[index] = structuredClone(contact);
      return structuredClone(contact);
    },
    async deleteBusinessContact(id) {
      const previous = state.contacts.length;
      state.contacts = state.contacts.filter(item => item.id !== id);
      return state.contacts.length !== previous;
    },
    async saveBusinessContact(contact) {
      if (contact.isPrimary) state.contacts = state.contacts.map(item => ({ ...item, isPrimary:false }));
      const index = state.contacts.findIndex(item => item.id === contact.id);
      if (index < 0) state.contacts.push(structuredClone(contact));
      else state.contacts[index] = structuredClone(contact);
      return structuredClone(contact);
    },
    async deleteBusinessContact(id) {
      const previous = state.contacts.length;
      state.contacts = state.contacts.filter(item => item.id !== id);
      return state.contacts.length !== previous;
    },
  };
}

test("Admin can reassign an existing category department without altering its template", async () => {
  const repository = createMemoryRepository();
  repository.state.categories[0].templateId = "perfumes";
  const application = createCatalogApplication({ repository });
  const updated = await application.setCategoryDepartment("category-perfumes", "beauty");
  assert.equal(updated.departmentId, "beauty");
  assert.equal(updated.templateId, "perfumes");
  const cleared = await application.setCategoryDepartment("category-perfumes", null);
  assert.equal(cleared.departmentId, null);
  assert.equal(cleared.templateId, "perfumes");
});

test("Admin assigns and clears a category parent without changing the technical template or department", async () => {
  const repository = createMemoryRepository();
  repository.state.categories.push({
    id: "category-women", name: "Mujer", slug: "mujer",
    templateId: "perfumes", departmentId: "beauty", parentCategoryId: null,
    isActive: true, sortOrder: 1,
  });
  const application = createCatalogApplication({ repository });
  const linked = await application.setCategoryParent("category-women", "category-perfumes");
  assert.equal(linked.parentCategoryId, "category-perfumes");
  assert.equal(linked.templateId, "perfumes");
  assert.equal(linked.departmentId, "beauty");
  const unlinked = await application.setCategoryParent("category-women", null);
  assert.equal(unlinked.parentCategoryId, null);
  assert.equal(unlinked.templateId, "perfumes");
});

test("paginated public catalog preserves departments from real category repository records", async () => {
  const repository = createMemoryRepository();
  repository.state.categories = [
    { id: "category-perfumes", name: "Perfumes", slug: "perfumes", departmentId: "beauty", parentCategoryId: null, isActive: true, sortOrder: 0 },
    { id: "category-women", name: "Mujer", slug: "mujer", departmentId: "fashion", parentCategoryId: "category-perfumes", isActive: true, sortOrder: 1 },
  ];
  repository.getPublicCatalogPage = async () => ({
    products: [], categoryIds: ["category-women"], segments: [],
    total: 0, page: 1, pageSize: 12, pages: 1, selectedSegment: "",
  });
  const application = createCatalogApplication({ repository });
  const catalog = await application.getPublicCatalog();
  assert.deepEqual(catalog.categories.map(item => item.id), ["category-perfumes", "category-women"]);
  assert.equal(catalog.categories[1].parentCategoryId, "category-perfumes");
  assert.equal(catalog.categories[1].parentCategoryName, "Perfumes");
  assert.deepEqual(catalog.departments.map(item => item.id), ["beauty", "fashion"]);
  assert.equal(catalog.departments[0].label, "BEAUTY");
});

test("Admin creates a product and Site publishes the same persisted record", async () => {
  const repository = createMemoryRepository();
  const application = createCatalogApplication({
    repository,
    idFactory: () => "product-001",
    clock: () => new Date("2026-11-14T22:00:00.000Z"),
  });
  const created = await application.createProduct({
    name: "Citrus Woods",
    categoryId: "perfumes",
    catalogCategoryId: "category-perfumes",
    productType: "perfume",
    description: "Fragancia cítrica",
    status: "published",
    isFeatured: true,
    attributes: { brand: "Casa Aroma", concentration: "EDP", volumeMl: 100 },
    prices: { USD: 45, NIO: 1650 },
    purchaseCost: 10,
    purchaseCostCurrencyCode: "USD",
    stockQuantity: 5,
    images: [{ path: "media/citrus.webp" }],
    tags: ["nuevo"],
  });
  assert.equal(created.id, "product-001");
  assert.equal((await application.listAdminProducts()).length, 1);

  const catalog = await application.getPublicCatalog({ filters: { q: "casa aroma" } });
  assert.equal(catalog.total, 1);
  assert.equal(catalog.products[0].id, "product-001");
  assert.equal(catalog.products[0].prices.length, 2);
  assert.equal(catalog.products[0].categoryName, "Perfumes");
  assert.equal(catalog.contacts[0].phone, "50588881111");

  const detail = await application.getPublicProduct("citrus-woods");
  assert.equal(detail.name, "Citrus Woods");
  assert.equal(detail.contacts[0].url.startsWith("https://wa.me/50588881111"), true);
});

test("Admin updates and deletes records visible to Site without leaking drafts", async () => {
  const repository = createMemoryRepository();
  const application = createCatalogApplication({ repository, idFactory: () => "product-002" });
  const draft = await application.createProduct({
    name: "Night Oud",
    categoryId: "perfumes",
    catalogCategoryId: "category-perfumes",
    productType: "perfume",
    status: "draft",
    attributes: { brand: "Casa Aroma", concentration: "EDP" },
    prices: { USD: 59 },
    purchaseCost: 15,
    purchaseCostCurrencyCode: "USD",
    stockQuantity: 2,
    images: [{ path: "media/night-oud.webp", alt: "Night Oud" }],
    tags: ["qa", "noche"],
  });
  assert.equal(draft.status, "draft");
  assert.equal((await application.getPublicCatalog()).total, 0);
  const published = await application.updateProduct(draft.id, {
    status: "published",
    name: "Night Oud Intense",
  });
  assert.equal(published.name, "Night Oud Intense");
  assert.equal(published.attributes.brand, "Casa Aroma");
  assert.equal(published.attributes.concentration, "EDP");
  assert.deepEqual(published.prices, { USD: 59 });
  assert.equal(published.purchaseCost, 15);
  assert.equal(published.purchaseCostCurrencyCode, "USD");
  assert.equal(published.stockQuantity, 2);
  assert.deepEqual(published.images, [{ path: "media/night-oud.webp", alt: "Night Oud" }]);
  assert.deepEqual(published.tags, ["qa", "noche"]);
  assert.equal((await application.getPublicCatalog()).total, 1);
  assert.equal(await application.deleteProduct(draft.id), true);
  assert.equal((await application.getPublicCatalog()).total, 0);
});

test("application requires the complete repository contract", () => {
  assert.throws(() => createCatalogApplication({ repository: {} }), /must implement listProducts/u);
});


test("catalog application validates and manages up to five WhatsApp contacts", async () => {
  const repository = createMemoryRepository();
  let generated = 0;
  const application = createCatalogApplication({repository,idFactory:()=> "contact-new-"+(++generated)});
  const added = await application.saveBusinessContact({
    label:"Ventas",phone:"+505 7777-1234",isPrimary:true,showPublic:true,
  });
  assert.equal(added.id,"contact-new-1");
  assert.equal(added.phone,"50577771234");
  assert.equal(added.isPrimary,true);
  assert.equal(repository.state.contacts.find(item=>item.id==="main").isPrimary,false);

  await assert.rejects(() => application.saveBusinessContact({
    label:"Invalid",phone:"123",showPublic:true,
  }),/8 to 15 digits/u);

  for(let index=2;index<=4;index++){
    await application.saveBusinessContact({
      label:"Contacto "+index,phone:"5058888000"+index,
      isPrimary:false,showPublic:false,
    });
  }
  await assert.rejects(() => application.saveBusinessContact({
    label:"Extra",phone:"50588880006",
  }),/maximum of 5/u);

  assert.equal(await application.deleteBusinessContact("contact-new-1"),true);
  assert.equal(repository.state.contacts.some(item=>item.id==="contact-new-1"),false);
});


test("fragrance advice reads only publicly projected catalog fields and applies real product classification", async () => {
  const repository = createMemoryRepository();
  repository.listFieldDefinitions = async () => [{
    key: "privateScentCharacter",
    type: "text",
    categoryId: "perfumes",
    showPublic: false,
    searchable: false,
  }];
  let serial = 0;
  const application = createCatalogApplication({ repository, idFactory: () => "advisor-product-" + (++serial) });
  await application.createProduct({
    name: "Cítrico de Inspiración",
    categoryId: "perfumes",
    catalogCategoryId: "category-perfumes",
    productType: "perfume",
    status: "published",
    attributes: {
      classification: "Inspiración",
      commercialFamily: "Diseñador",
      inspiredBy: "Light Blue",
      inspiredBrand: "Dolce & Gabbana",
      olfactoryFamily: "Cítrica",
      privateScentCharacter: "Fresco, limpio",
    },
    prices: { USD: 25, NIO: 915 },
    purchaseCost: 8,
    purchaseCostCurrencyCode: "USD",
    stockQuantity: 4,
  });
  await application.createProduct({
    name: "Cítrico Original",
    categoryId: "perfumes",
    catalogCategoryId: "category-perfumes",
    productType: "perfume",
    status: "published",
    attributes: {
      classification: "Original",
      commercialFamily: "Árabe",
      olfactoryFamily: "Cítrica",
    },
    prices: { USD: 20, NIO: 732 },
    purchaseCost: 7,
    purchaseCostCurrencyCode: "USD",
    stockQuantity: 3,
  });
  const inspiration = await application.adviseFragrance({
    message: "Busco una fragancia cítrica de inspiración hasta US$30",
  });
  assert.equal(inspiration.decision, "matched");
  assert.equal(inspiration.candidates.length, 1);
  assert.equal(inspiration.candidates[0].name, "Cítrico de Inspiración");
  assert.equal(inspiration.candidates[0].classification, "Inspiración");

  const fresh = await application.adviseFragrance({ message: "Busco algo fresco" });
  assert.notEqual(fresh.decision, "matched");
  assert.notEqual(fresh.candidates.find(item => item.name === "Cítrico de Inspiración")?.eligibility, "eligible");
  assert.equal(fresh.candidates.find(item => item.name === "Cítrico de Inspiración")?.privateScentCharacter, undefined);
});

test("Admin inventory updates are reflected by fresh public catalogue and detail reads", async () => {
  const repository = createMemoryRepository();
  const application = createCatalogApplication({ repository, idFactory: () => "product-stock-sync" });
  const product = await application.createProduct({
    name: "Stock Sync",
    categoryId: "perfumes",
    catalogCategoryId: "category-perfumes",
    productType: "perfume",
    status: "published",
    attributes: { brand: "JB", concentration: "EDP" },
    prices: { USD: 25 },
    purchaseCost: 8,
    purchaseCostCurrencyCode: "USD",
    stockQuantity: 4,
  });

  let catalog = await application.getPublicCatalog();
  assert.equal(catalog.products[0].maxOrderQuantity, 4);

  await application.updateProduct(product.id, { stockQuantity: 1 });
  catalog = await application.getPublicCatalog();
  assert.equal(catalog.products[0].maxOrderQuantity, 1);
  assert.equal(catalog.products[0].availability, "available");

  const detail = await application.getPublicProduct(product.slug);
  assert.equal(detail.maxOrderQuantity, 1);
  assert.equal("stockQuantity" in detail, false);

  await application.updateProduct(product.id, { stockQuantity: 0 });
  catalog = await application.getPublicCatalog();
  assert.equal(catalog.products[0].availability, "on_order");
  assert.equal(catalog.products[0].maxOrderQuantity, 20);

  await application.updateProduct(product.id, {
    attributes: { availabilityMode: "manual", availability: "out_of_stock" },
  });
  catalog = await application.getPublicCatalog();
  assert.equal(catalog.products[0].availability, "out_of_stock");
  assert.equal(catalog.products[0].maxOrderQuantity, 0);
});


test("catalog application serves generic products and includes template definitions in Admin bootstrap", async () => {
  const repository = createMemoryRepository();
  repository.state.categories.push({
    id: "category-clothing",
    name: "Ropa",
    slug: "ropa",
    templateId: "general-products",
    isActive: true,
    sortOrder: 1,
  });
  repository.state.products.push({
    id: "shirt-001",
    sku: "JB-ROP-001",
    name: "Camiseta JB",
    slug: "camiseta-jb",
    categoryId: "general-products",
    catalogCategoryId: "category-clothing",
    productType: "clothing",
    description: "Camiseta de algodón",
    status: "published",
    attributes: { brand: "JB", model: "Classic", size: "M", condition: "Nuevo", internalCode: "PRIVATE" },
    images: [{ path: "media/camiseta.webp" }],
    tags: ["ropa"],
    prices: { USD: 29 },
    price: { amount: 29, currency: "USD" },
    stockQuantity: 3,
    purchaseCost: 12,
    purchaseCostCurrencyCode: "USD",
  });
  repository.listProductTemplates = async () => [structuredClone(GENERAL_PRODUCT_TEMPLATE_DEFINITION)];

  const application = createCatalogApplication({ repository });
  const catalog = await application.getPublicCatalog({ filters: { q: "Camiseta" } });
  assert.equal(catalog.total, 1);
  assert.equal(catalog.products[0].categoryName, "Ropa");
  assert.equal(catalog.products[0].attributes.brand, "JB");
  assert.equal(catalog.products[0].attributes.size, "M");
  assert.equal(catalog.products[0].attributes.internalCode, undefined);

  const detail = await application.getPublicProduct("camiseta-jb");
  assert.equal(detail.productType, "clothing");
  assert.equal(detail.attributes.internalCode, undefined);

  const bootstrap = await application.getAdminBootstrapData();
  assert.equal(bootstrap.productTemplates[0].id, "general-products");
});


test("curated collections can span departments and public filters combine their allowlisted product IDs", async () => {
  const repository = createMemoryRepository();
  repository.state.categories[0].departmentId = "beauty";
  repository.state.categories.push({
    id: "category-fashion", name: "Moda", slug: "moda",
    departmentId: "fashion", isActive: true, sortOrder: 1,
  });
  repository.state.products.push(
    { id: "product-beauty", name: "Aroma", status: "published", catalogCategoryId: "category-perfumes" },
    { id: "product-fashion", name: "Bolso", status: "published", catalogCategoryId: "category-fashion" },
  );
  let capturedFilters;
  repository.getPublicCatalogPage = async ({ filters }) => {
    capturedFilters = filters;
    return {
      products: [], categoryIds: ["category-perfumes", "category-fashion"], segments: [],
      total: 0, page: 1, pageSize: 12, pages: 1, selectedSegment: "",
    };
  };
  const application = createCatalogApplication({ repository });
  await application.updateStorefrontSettings({
    curatedCollections: [{
      id: "weekend-edit",
      name: "Weekend Edit",
      productIds: ["product-beauty", "product-fashion"],
    }],
  });
  const catalog = await application.getPublicCatalog({
    filters: { department: "beauty", collection: "curated:weekend-edit" },
  });
  assert.deepEqual(capturedFilters.departmentCategoryIds, ["category-perfumes"]);
  assert.deepEqual(capturedFilters.productIds, ["product-beauty", "product-fashion"]);
  assert.ok(catalog.collections.some(item => item.id === "curated:weekend-edit"));
  assert.equal(catalog.collections.find(item => item.id === "curated:weekend-edit").productIds, undefined);
  await assert.rejects(() => application.updateStorefrontSettings({
    curatedCollections: [{ id: "bad-ref", name: "Bad ref", productIds: ["missing-product"] }],
  }), /ya no existe/u);
});
