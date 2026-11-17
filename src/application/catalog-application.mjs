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
  getPublicSearchableKeys,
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
      if (typeof repository.getPublicCatalogPage === "function") {
        const [categories, contacts, fieldDefinitions, settings] = await Promise.all([
          repository.listCategories(),
          repository.listBusinessContacts(),
          repository.listFieldDefinitions(),
          repository.getCatalogSettings(),
        ]);
        const templateCategories = ["perfumes", "body-mist", "sets", "decants"];
        const searchableKeysByCategory = Object.fromEntries(templateCategories.map(categoryId => [
          categoryId,
          getPublicSearchableKeys(categoryId, fieldDefinitions, locale),
        ]));
        const page = await repository.getPublicCatalogPage({
          filters,
          locale,
          pageSize,
          searchableKeysByCategory,
        });
        const categoryIdSet = new Set(page.categoryIds || []);
        const availableCategories = categories
          .filter(category => category.isActive !== false && categoryIdSet.has(String(category.id)))
          .map(category => ({
            id: String(category.id),
            name: String(category.name ?? ""),
            slug: category.slug || String(category.name ?? "").normalize("NFD").replace(/[\u0300-\u036f]/gu, "").toLowerCase().replace(/[^a-z0-9]+/gu, "-").replace(/^-+|-+$/gu, ""),
            sortOrder: Number.isInteger(category.sortOrder) ? category.sortOrder : 0,
          }))
          .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name, "es"));
        const categoryFilter = String(filters.category ?? "").trim();
        const categoryLookup = availableCategories.find(category =>
          category.slug === categoryFilter || category.id === categoryFilter);
        const projectedProducts = page.products.map(product => getPublicProductDetail({
          products: [product],
          categories,
          fieldDefinitions,
          slug: product.slug || String(product.id),
          photosEnabled: settings.photosEnabled,
          locale,
        })).filter(Boolean).map(({ contacts: _contacts, ...product }) => product);
        const contactProjection = buildPublicCatalog({
          products: [],
          categories: [],
          contacts,
          fieldDefinitions,
          photosEnabled: settings.photosEnabled,
          locale,
          pageSize: 1,
        });
        return {
          products: projectedProducts,
          total: page.total,
          page: page.page,
          pageSize: page.pageSize,
          pages: page.pages,
          categories: availableCategories,
          segments: page.segments,
          search: String(filters.q ?? filters.search ?? "").trim(),
          selectedCategory: categoryLookup?.slug ?? "",
          selectedSegment: page.selectedSegment ?? "",
          contacts: contactProjection.contacts,
          photosEnabled: Boolean(settings.photosEnabled),
        };
      }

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
      if (typeof repository.getPublicProductBySlug === "function") {
        const [product, categories, contacts, fieldDefinitions, settings] = await Promise.all([
          repository.getPublicProductBySlug(slug),
          repository.listCategories(),
          repository.listBusinessContacts(),
          repository.listFieldDefinitions(),
          repository.getCatalogSettings(),
        ]);
        return getPublicProductDetail({
          products: product ? [product] : [],
          categories,
          contacts,
          fieldDefinitions,
          slug,
          photosEnabled: settings.photosEnabled,
          locale,
        });
      }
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
      const productsPromise = typeof repository.listPublicAdvisorProducts === "function"
        ? repository.listPublicAdvisorProducts()
        : repository.listProducts();
      const [products, categories, fieldDefinitions, settings] = await Promise.all([
        productsPromise,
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

