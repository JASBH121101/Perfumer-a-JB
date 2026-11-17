import test from "node:test";
import assert from "node:assert/strict";
import { createCatalogApplication } from "../src/application/catalog-application.mjs";

function createMemoryRepository() {
  const state = {
    products: [],
    categories: [{ id: "category-perfumes", name: "Perfumes", slug: "perfumes", isActive: true, sortOrder: 0 }],
    currencies: [{ code: "USD", name: "USD", enabled: true }, { code: "NIO", name: "NIO", enabled: true }],
    contacts: [{ id: "main", label: "WhatsApp", phone: "+505 8888-1111", isPrimary: true, showPublic: true }],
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
    async getCatalogSettings() { return { primaryCurrency: "USD", photosEnabled: true, businessName: "Perfumería JB" }; },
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
    attributes: { brand: "Casa Aroma" },
    prices: { USD: 59 },
  });
  assert.equal(draft.status, "draft");
  assert.equal((await application.getPublicCatalog()).total, 0);
  const published = await application.updateProduct(draft.id, {
    ...draft,
    status: "published",
    name: "Night Oud Intense",
  });
  assert.equal(published.name, "Night Oud Intense");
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
      inspiredBy: "Light Blue",
      inspiredBrand: "Dolce & Gabbana",
      olfactoryFamily: "Cítrica",
      privateScentCharacter: "Fresco, limpio",
    },
    prices: { USD: 25, NIO: 915 },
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


test("catalog application registers, summarizes and deletes temporary sales records", async () => {
  const repository = createMemoryRepository();
  const saved = [];
  repository.saveSaleRecord = async sale => { saved.push(structuredClone(sale)); return structuredClone(sale); };
  repository.listSaleRecords = async range => {
    assert.deepEqual(range, { from: "2026-11-01", to: "2026-12-01", limit: 50 });
    return saved.map(item => ({ id: item.id, productName: item.productName }));
  };
  repository.summarizeSaleRecords = async range => {
    assert.deepEqual(range, { from: "2026-11-01", to: "2026-12-01" });
    return [{ currencyCode: "USD", count: 1, revenue: 20, cost: 10, grossProfit: 10, extraExpenses: 1, netProfit: 9 }];
  };
  repository.deleteSaleRecord = async id => {
    const before = saved.length;
    const remaining = saved.filter(item => item.id !== id);
    saved.splice(0, saved.length, ...remaining);
    return saved.length < before;
  };
  const application = createCatalogApplication({
    repository,
    idFactory: () => "sale-app-1",
    clock: () => new Date("2026-11-17T13:00:00.000Z"),
  });
  const sale = await application.createSaleRecord({
    productId: "product-not-in-catalog", soldOn: "2026-11-17",
    quantity: 1, currencyCode: "USD", salePrice: 20, unitCost: 10, extraExpense: 1,
  }).catch(error => error);
  assert.match(sale.message, /existing catalog product/u);

  const product = await application.createProduct({
    name: "Citrus Woods", categoryId: "perfumes", catalogCategoryId: "category-perfumes",
    productType: "perfume", status: "draft",
    attributes: { brand: "Casa Aroma" }, prices: { USD: 20 },
  });
  const created = await application.createSaleRecord({
    productId: product.id, soldOn: "2026-11-17",
    quantity: 1, currencyCode: "USD", salePrice: 20, unitCost: 10, extraExpense: 1,
  });
  assert.equal(created.id, "sale-app-1");
  const dashboard = await application.getFinanceDashboard({ from: "2026-11-01", to: "2026-12-01" });
  assert.equal(dashboard.summary[0].netProfit, 9);
  assert.equal(dashboard.sales[0].productName, "Citrus Woods");
  assert.equal(await application.deleteSaleRecord(created.id), true);
});
