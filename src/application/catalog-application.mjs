import { normalizeStorefrontSettings, resolvePublicStorefrontSettings } from "../domain/storefront-settings.mjs";
import { normalizeCatalogSettings } from "../domain/catalog-settings.mjs";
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


    async listCustomers() {
      if (typeof repository.listCustomers !== "function") throw new Error("Customer directory is not available in this repository");
      return repository.listCustomers();
    },

    async saveCustomer(input) {
      if (!input || typeof input !== "object" || Array.isArray(input)) throw new TypeError("Customer input must be an object");
      if (typeof repository.listCustomers !== "function" || typeof repository.saveCustomer !== "function") {
        throw new Error("Customer persistence is not available in this repository");
      }
      const records = await repository.listCustomers();
      const id = String(input.id ?? "").trim();
      const existing = id ? records.find(customer => String(customer.id) === id) : null;
      if (id && !existing) throw new TypeError("El cliente que intentás editar ya no existe");
      const fullName = String(input.fullName ?? "").trim().replace(/\s+/gu, " ");
      if (fullName.length < 2 || fullName.length > 120) throw new TypeError("El nombre debe contener entre 2 y 120 caracteres");
      const rawPhone = String(input.phone ?? "").trim();
      const phoneDigits = rawPhone.replace(/\D/gu, "");
      if (rawPhone && (phoneDigits.length < 8 || phoneDigits.length > 15 || !/^\+?[0-9\s().-]+$/u.test(rawPhone))) {
        throw new TypeError("El teléfono debe contener entre 8 y 15 dígitos");
      }
      const phone = rawPhone ? (rawPhone.startsWith("+") ? "+" : "") + phoneDigits : "";
      const email = String(input.email ?? "").trim().toLowerCase();
      if (email.length > 160 || (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(email))) {
        throw new TypeError("El correo electrónico no es válido");
      }
      const notes = String(input.notes ?? "").trim();
      if (notes.length > 500) throw new TypeError("Las notas admiten hasta 500 caracteres");
      if (input.isActive !== undefined && typeof input.isActive !== "boolean") throw new TypeError("El estado del cliente debe ser verdadero o falso");
      const customer = {
        id: existing?.id ?? String(typeof idFactory === "function" ? idFactory() : globalThis.crypto.randomUUID()),
        fullName,
        phone,
        email,
        notes,
        isActive: input.isActive === undefined ? (existing?.isActive ?? true) : input.isActive,
      };
      return repository.saveCustomer(customer);
    },

    async setCustomerActive(customerId, isActive) {
      if (typeof isActive !== "boolean") throw new TypeError("El estado del cliente debe ser verdadero o falso");
      if (typeof repository.setCustomerActive !== "function" || typeof repository.listCustomers !== "function") {
        throw new Error("Customer status management is not available in this repository");
      }
      const customer = (await repository.listCustomers()).find(item => String(item.id) === String(customerId));
      if (!customer) return null;
      return repository.setCustomerActive(customerId, isActive);
    },

    async listSales() { return repository.listSales(); },
    async listStockMovements({ limit = 50 } = {}) {
      if (typeof repository.listStockMovements !== "function") {
        throw new Error("Stock movement history is not available in this repository");
      }
      return repository.listStockMovements({ limit });
    },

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
      if (!/^\d{4}-\d{2}-\d{2}$/u.test(soldAt) || new Date(soldAt + "T12:00:00Z").toISOString().slice(0, 10) !== soldAt) throw new TypeError("La fecha de venta no es válida");
      const notes = String(input.notes ?? "").trim();
      if (notes.length > 500) throw new TypeError("La nota admite hasta 500 caracteres");
      const saleCurrency = product.purchaseCostCurrencyCode ?? product.price?.currency;
      if (currency !== saleCurrency) {
        throw new TypeError("La venta y el costo de compra deben usar la misma moneda registrada en el producto");
      }
      const catalogPrice = product.prices?.[currency]
        ?? (product.price?.currency === currency ? product.price?.amount : undefined);
      const unitSalePrice = input.unitSalePrice === undefined || input.unitSalePrice === ""
        ? catalogPrice : input.unitSalePrice;
      const unitCost = product.purchaseCost;
      const availableStock = Number(product.stockQuantity ?? 0);
      const isOnOrder = product.attributes?.availability === "on_order";
      const stockDeducted = availableStock >= quantity;
      if (!stockDeducted && !isOnOrder) {
        throw new TypeError("Existencias insuficientes. Actualizá el stock o marcá el producto como bajo pedido");
      }
      const sale = {
        id: String(typeof idFactory === "function" ? idFactory() : globalThis.crypto.randomUUID()),
        productId, productName: product.name, quantity, currency,
        unitSaleMinor: amount(unitSalePrice, "Precio de venta"),
        unitCostMinor: amount(unitCost, "Costo de compra"),
        extraExpenseMinor: amount(input.extraExpense ?? 0, "Gasto adicional"),
        stockDeducted,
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
      const currentTime = typeof clock === "function" ? clock() : new Date();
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
          storefront: resolvePublicStorefrontSettings(settings.storefront, currentTime),
        };
      }

      const [products, categories, contacts, fieldDefinitions, settings] = await Promise.all([
        repository.listProducts(),
        repository.listCategories(),
        repository.listBusinessContacts(),
        repository.listFieldDefinitions(),
        repository.getCatalogSettings(),
      ]);
      return {
        ...buildPublicCatalog({
          products,
          categories,
          contacts,
          fieldDefinitions,
          filters,
          photosEnabled: settings.photosEnabled,
          locale,
          pageSize,
        }),
        storefront: resolvePublicStorefrontSettings(settings.storefront, currentTime),
      };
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

    async updateStorefrontSettings(input) {
      if (typeof repository.saveStorefrontSettings !== "function") {
        throw new Error("Storefront settings persistence is not available");
      }
      const settings = normalizeStorefrontSettings(input);
      return repository.saveStorefrontSettings(settings);
    },

    async updateCatalogSettings(input) {
      if (typeof repository.saveCatalogSettings !== "function") {
        throw new Error("Catalog settings persistence is not available");
      }
      const currencies = await repository.listEnabledCurrencies();
      const settings = normalizeCatalogSettings(input, { enabledCurrencies: currencies });
      return repository.saveCatalogSettings(settings);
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

