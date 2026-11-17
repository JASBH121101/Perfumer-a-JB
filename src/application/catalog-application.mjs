import { buildFragranceAdvice } from "../advisor/fragrance/advisor.mjs";
import {
  createAdminCategory,
  createAdminProduct,
  deleteAdminProduct,
  updateAdminCategoryStatus,
  updateAdminProduct,
} from "../engines/admin-engine.mjs";
import {
  buildPublicCatalog,
  getPublicProductDetail,
} from "../engines/site-engine.mjs";

function assertRepository(repository) {
  const required = [
    "listProducts", "listCategories", "listEnabledCurrencies",
    "listFieldDefinitions", "getCatalogSettings", "listBusinessContacts",
  ];
  if (!repository) throw new TypeError("Catalog repository is required");
  for (const method of required) {
    if (typeof repository[method] !== "function") {
      throw new TypeError("Catalog repository must implement " + method + "()");
    }
  }
}

export function createCatalogApplication({ repository, clock, idFactory } = {}) {
  assertRepository(repository);

  return Object.freeze({
    async listAdminProducts() {
      return repository.listProducts();
    },

    async createProduct(input) {
      return createAdminProduct({ repository, input, clock, idFactory });
    },

    async updateProduct(productId, input) {
      return updateAdminProduct({ repository, productId, input, clock });
    },

    async deleteProduct(productId) {
      return deleteAdminProduct({ repository, productId });
    },

    async listSales() { return repository.listSales(); },

    async getSalesSummary({ from = null } = {}) { return repository.getSalesSummary({ from }); },

    async createSale(input) {
      if (!input || typeof input !== "object" || Array.isArray(input)) throw new TypeError("Sale input must be an object");
      const productId = String(input.productId ?? "").trim();
      const product = (await repository.listProducts()).find(item => String(item.id) === productId);
      if (!product) throw new TypeError("Seleccioná un producto válido del inventario");
      const quantity = Number(input.quantity);
      if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > 100000) throw new TypeError("La cantidad debe ser un entero mayor que cero");
      const currency = String(input.currency ?? "").toUpperCase();
      const currencies = await repository.listEnabledCurrencies();
      const currencyDefinition = currencies.find(item => item.code === currency);
      if (!currencyDefinition) throw new TypeError("Seleccioná una moneda habilitada");
      const precision = 10 ** (Number.isInteger(currencyDefinition.minorUnit) ? currencyDefinition.minorUnit : 2);
      const amount = (value, field) => {
        const n = Number(value);
        if (value === undefined || value === null || value === "" || !Number.isFinite(n) || n < 0 || n > 999999999 || Math.abs(Math.round(n * precision) / precision - n) > 1e-8) throw new TypeError(field + " no es válido para " + currency);
        return Math.round(n * precision);
      };
      const soldAt = String(input.soldAt ?? "").trim();
      if (!/^\\d{4}-\\d{2}-\\d{2}$/u.test(soldAt) || new Date(soldAt + "T12:00:00Z").toISOString().slice(0, 10) !== soldAt) throw new TypeError("La fecha de venta no es válida");
      const notes = String(input.notes ?? "").trim();
      if (notes.length > 500) throw new TypeError("La nota admite hasta 500 caracteres");
      const sale = {
        id: String(typeof idFactory === "function" ? idFactory() : globalThis.crypto.randomUUID()),
        productId, productName: product.name, quantity, currency,
        unitSaleMinor: amount(input.unitSalePrice, "Precio de venta"),
        unitCostMinor: amount(input.unitCost, "Costo unitario"),
        extraExpenseMinor: amount(input.extraExpense ?? 0, "Gasto adicional"),
        soldAt, notes,
      };
      return repository.saveSale(sale);
    },

    async deleteSale(saleId) { return repository.deleteSale(saleId); },

    async listCategories() {
      return repository.listCategories();
    },

    async createCategory(input) {
      return createAdminCategory({ repository, input, idFactory });
    },

    async setCategoryActive(categoryId, isActive) {
      return updateAdminCategoryStatus({ repository, categoryId, isActive });
    },

    async getPublicCatalog({ filters = {}, locale = "es", pageSize = 12 } = {}) {
      const [products, categories, contacts, fieldDefinitions, settings] = await Promise.all([
        repository.listProducts(),
        repository.listCategories(),
        repository.listBusinessContacts(),
        repository.listFieldDefinitions(),
        repository.getCatalogSettings(),
      ]);
      return buildPublicCatalog({
        products,
        categories,
        contacts,
        fieldDefinitions,
        filters,
        photosEnabled: settings.photosEnabled,
        locale,
        pageSize,
      });
    },

    async getPublicProduct(slug, { locale = "es" } = {}) {
      const [products, categories, contacts, fieldDefinitions, settings] = await Promise.all([
        repository.listProducts(),
        repository.listCategories(),
        repository.listBusinessContacts(),
        repository.listFieldDefinitions(),
        repository.getCatalogSettings(),
      ]);
      return getPublicProductDetail({
        products,
        categories,
        contacts,
        fieldDefinitions,
        slug,
        photosEnabled: settings.photosEnabled,
        locale,
      });
    },

    async saveBusinessContact(input) {
      if (!input || typeof input !== "object" || Array.isArray(input)) throw new TypeError("Contact input must be an object");
      const contacts = await repository.listBusinessContacts();
      const existing = input.id ? contacts.find(item => String(item.id) === String(input.id)) : null;
      if (input.id && !existing) throw new TypeError("Business contact not found");
      if (!existing && contacts.length >= 5) throw new TypeError("A maximum of 5 WhatsApp contacts is allowed");
      const label = String(input.label ?? "").trim();
      const phone = String(input.phone ?? "").replace(/\D/gu, "");
      if (!label || label.length > 60) throw new TypeError("Contact label must contain 1 to 60 characters");
      if (phone.length < 8 || phone.length > 15) throw new TypeError("WhatsApp phone must contain 8 to 15 digits including country code");
      if (input.isPrimary !== undefined && typeof input.isPrimary !== "boolean") throw new TypeError("isPrimary must be boolean");
      if (input.showPublic !== undefined && typeof input.showPublic !== "boolean") throw new TypeError("showPublic must be boolean");
      const contact = {
        id: existing?.id ?? String(typeof idFactory === "function" ? idFactory() : globalThis.crypto.randomUUID()),
        label,
        phone,
        isPrimary: input.isPrimary === true,
        showPublic: input.showPublic !== false,
        sortOrder: Number.isInteger(input.sortOrder) && input.sortOrder >= 0 ? input.sortOrder : contacts.length,
      };
      return repository.saveBusinessContact(contact);
    },

    async deleteBusinessContact(contactId) {
      const existing = (await repository.listBusinessContacts()).find(item => String(item.id) === String(contactId));
      if (!existing) return false;
      return repository.deleteBusinessContact(contactId);
    },

    async adviseFragrance(request) {
      const [products, categories, fieldDefinitions, settings] = await Promise.all([
        repository.listProducts(),
        repository.listCategories(),
        repository.listFieldDefinitions(),
        repository.getCatalogSettings(),
      ]);
      const publicProducts = products.flatMap(product => {
        const slug = typeof product.slug === "string" && product.slug.trim()
          ? product.slug : String(product.id);
        const projected = getPublicProductDetail({
          products: [product],
          categories,
          fieldDefinitions,
          slug,
          photosEnabled: settings?.photosEnabled !== false,
          locale: settings?.locale ?? "es",
        });
        if (!projected) return [];
        return [{
          ...projected,
          categoryId: product.categoryId,
          catalogCategoryId: projected.categoryId,
        }];
      });
      return buildFragranceAdvice({
        products: publicProducts,
        categories,
        message: request?.message,
        primaryCurrency: settings?.primaryCurrency ?? "USD",
      });
    },

    async getAdminBootstrapData() {
      const [products, categories, currencies, fieldDefinitions, settings, contacts] = await Promise.all([
        repository.listProducts(),
        repository.listCategories(),
        repository.listEnabledCurrencies(),
        repository.listFieldDefinitions(),
        repository.getCatalogSettings(),
        repository.listBusinessContacts(),
      ]);
      return { products, categories, currencies, fieldDefinitions, settings, contacts };
    },
  });
}

