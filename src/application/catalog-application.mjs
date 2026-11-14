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

export function getCatalogApplicationInfo() {
  return Object.freeze({
    applicationId: "PERFUMERIA-JB",
    architecture: "Catalog/Admin/Site engines over a shared repository",
    persistence: "Cloudflare D1 adapter is supplied separately",
    presentation: "Not included in this layer",
  });
}
