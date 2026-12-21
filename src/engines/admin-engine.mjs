import {
  getNexoraPerfumeryTemplate,
  validateNexoraPerfumeryProduct,
} from "./nexora/index.mjs";
import {
  inferCatalogDepartmentId,
  normalizeCatalogDepartmentId,
} from "../domain/catalog-departments.mjs";
import { normalizeMaisonJbCommercialLineId } from "../domain/maison-jb-commercial-lines.mjs";
import {
  createProductTemplateRegistry,
  GENERAL_PRODUCT_TEMPLATE_DEFINITION,
  validateProductTemplateAttributes,
} from "../domain/product-template-registry.mjs";

const PRODUCT_STATUSES = new Set(["draft", "published", "inactive"]);
const SYSTEM_PRODUCT_FIELDS = Object.freeze([
  {
    key: "availabilityMode",
    label: "Control de disponibilidad",
    type: "select",
    options: ["automatic", "manual"],
    required: false,
    showPublic: false,
    searchable: false,
    width: "half",
  },
  {
    key: "availability",
    label: "Disponibilidad manual",
    type: "select",
    options: ["available", "on_order", "out_of_stock"],
    required: false,
    showPublic: false,
    searchable: false,
    width: "half",
  },
]);
const FIELD_TYPES = new Set(["text", "textarea", "number", "select", "multiselect", "boolean", "date"]);
const CURRENCY_CODE = /^[A-Z]{3}$/u;
const isObject = value => value !== null && typeof value === "object" && !Array.isArray(value);
const asText = (value, field) => {
  if (typeof value !== "string" || !value.trim()) throw new TypeError(field + " must be a non-empty string");
  return value.trim();
};
const active = item => item?.isActive !== false && item?.is_active !== false && item?.active !== false;
const valueOf = (object, ...keys) => {
  for (const key of keys) if (object?.[key] !== undefined) return object[key];
  return undefined;
};

export function nexoraSlugify(value) {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/gu, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/gu, "-")
    .replace(/^-+|-+$/gu, "") || "producto";
}

function resolveProductTemplateRegistry(productTemplates = []) {
  const perfumeryTemplates = getNexoraPerfumeryTemplate().categories.map(category => ({
    ...category,
    version: Number.isSafeInteger(category.version) ? category.version : 1,
  }));
  const extensionTemplates = productTemplates.filter(template => template?.isSystem !== true && template?.is_system !== true);
  return createProductTemplateRegistry([
    ...perfumeryTemplates,
    GENERAL_PRODUCT_TEMPLATE_DEFINITION,
    ...extensionTemplates,
  ]);
}

function templateDefinitions(categoryId, registry) {
  const template = registry.get(categoryId);
  if (!template) throw new TypeError("Unsupported product template: " + categoryId);
  return template.groups.flatMap(group => group.fields.map(field => ({
    ...field,
    categoryId,
    required: Boolean(field.required),
  })));
}

function normalizeCustomDefinition(definition) {
  const key = valueOf(definition, "key", "fieldKey", "field_key");
  const type = valueOf(definition, "type", "fieldType", "field_type") || "text";
  if (typeof key !== "string" || !key.trim()) throw new TypeError("Custom field definition requires a key");
  if (!FIELD_TYPES.has(type)) throw new TypeError("Unsupported custom field type: " + type);
  const options = Array.isArray(definition.options) ? definition.options : [];
  return {
    key,
    type,
    required: Boolean(valueOf(definition, "required", "isRequired", "is_required")),
    options,
    showPublic: valueOf(definition, "showPublic", "isPublic", "is_public") !== false,
    searchable: Boolean(valueOf(definition, "searchable", "isSearchable", "is_searchable")),
    unit: valueOf(definition, "unit", "unitCode", "unit_code") || null,
    categoryId: valueOf(definition, "categoryId", "category_id") ?? null,
  };
}

function allDefinitions(categoryId, customDefinitions = [], registry) {
  const result = [
    ...templateDefinitions(categoryId, registry),
    ...SYSTEM_PRODUCT_FIELDS.map(field => ({ ...field, categoryId })),
  ];
  const keys = new Set(result.map(field => field.key));
  for (const raw of customDefinitions) {
    const field = normalizeCustomDefinition(raw);
    if (field.categoryId !== null && String(field.categoryId) !== String(categoryId)) continue;
    if (keys.has(field.key)) throw new TypeError("Duplicate field definition key: " + field.key);
    keys.add(field.key);
    result.push(field);
  }
  return result;
}

function enabledCurrencyCodes(currencies) {
  return currencies
    .filter(item => typeof item === "string" || (item && item.enabled !== false && item.isEnabled !== false && item.is_enabled !== false))
    .map(item => typeof item === "string" ? item : item.code)
    .filter(code => typeof code === "string" && CURRENCY_CODE.test(code));
}

function normalizePrices(input, currencies, primaryCurrency) {
  const raw = isObject(input.prices) ? input.prices : {};
  if (Object.keys(raw).length === 0 && isObject(input.price)) {
    raw[input.price.currency] = input.price.amount;
  }
  const allowed = new Set(currencies);
  const prices = {};
  for (const [currency, rawAmount] of Object.entries(raw)) {
    if (!allowed.has(currency)) throw new TypeError("Price currency is not enabled: " + currency);
    if (rawAmount === null || rawAmount === "") continue;
    const amount = Number(rawAmount);
    if (!Number.isFinite(amount) || amount < 0 || amount > 999999999999.99) {
      throw new TypeError("Price for " + currency + " must be a non-negative finite amount");
    }
    prices[currency] = amount;
  }
  if (Object.keys(prices).length === 0) throw new TypeError("At least one price in an enabled currency is required");
  const selectedCurrency = prices[primaryCurrency] !== undefined ? primaryCurrency : Object.keys(prices)[0];
  return {
    prices,
    price: { amount: prices[selectedCurrency], currency: selectedCurrency },
  };
}

function validateAttributeValue(field, value, attributes = {}) {
  const conditionMet = !field.requiredWhen || attributes[field.requiredWhen.field] === field.requiredWhen.value;
  if (value === undefined || value === null || value === "") {
    if (field.required || (conditionMet && Boolean(field.requiredWhen))) {
      throw new TypeError("product.attributes." + field.key + " is required");
    }
    return;
  }
  switch (field.type) {
    case "text":
      if (typeof value !== "string" || value.length > 255) throw new TypeError(field.key + " must be text with at most 255 characters");
      break;
    case "textarea":
      if (typeof value !== "string" || value.length > 5000) throw new TypeError(field.key + " must be text with at most 5000 characters");
      break;
    case "number":
      if (typeof value !== "number" || !Number.isFinite(value) || value < -999999999 || value > 999999999) {
        throw new TypeError(field.key + " must be a finite number within the supported range");
      }
      if (field.minimum !== undefined && (field.exclusiveMinimum ? value <= field.minimum : value < field.minimum)) {
        throw new TypeError(field.key + " is below its allowed minimum");
      }
      if (field.maximum !== undefined && value > field.maximum) throw new TypeError(field.key + " is above its allowed maximum");
      break;
    case "select":
      if (typeof value !== "string" || (field.options?.length && !field.options.includes(value))) {
        throw new TypeError(field.key + " is not an allowed option");
      }
      break;
    case "multiselect":
      if (!Array.isArray(value) || value.some(item => typeof item !== "string" || (field.options?.length && !field.options.includes(item))) ||
          new Set(value).size !== value.length) {
        throw new TypeError(field.key + " must be an array of unique allowed options");
      }
      if (value.length > 0 && field.minSelections !== undefined && value.length < field.minSelections) {
        throw new TypeError(field.key + " must contain at least " + field.minSelections + " selections");
      }
      if (field.maxSelections !== undefined && value.length > field.maxSelections) {
        throw new TypeError(field.key + " must contain at most " + field.maxSelections + " selections");
      }
      break;
    case "boolean":
      if (typeof value !== "boolean") throw new TypeError(field.key + " must be boolean");
      break;
    case "date":
      if (typeof value !== "string" || Number.isNaN(Date.parse(value))) throw new TypeError(field.key + " must be a valid date");
      break;
    default:
      throw new TypeError("Unsupported field type: " + field.type);
  }
}

function uniqueSlug(name, products, ignoreId) {
  const base = nexoraSlugify(name);
  const occupied = new Set(products
    .filter(product => String(product.id) !== String(ignoreId ?? ""))
    .map(product => product.slug)
    .filter(Boolean));
  let slug = base;
  let suffix = 2;
  while (occupied.has(slug)) slug = base + "-" + suffix++;
  return slug;
}

function makeId(idFactory, prefix, slug, date) {
  if (typeof idFactory === "function") return String(idFactory());
  if (globalThis.crypto && typeof globalThis.crypto.randomUUID === "function") return globalThis.crypto.randomUUID();
  return prefix + "-" + date.getTime().toString(36) + "-" + slug;
}

/**
 * Produces the admin form contract. Persistence, authentication and file storage
 * remain responsibilities of the host application.
 */
export function getAdminProductFormDefinition({
  categoryId = "perfumes",
  catalogCategories = [],
  currencies = [],
  fieldDefinitions = [],
  currentCatalogCategoryId = null,
  currentTemplateCategoryId = null,
  photosEnabled = true,
  productTemplates = [],
  allowZeroPurchaseCost = false,
} = {}) {
  const templateRegistry = resolveProductTemplateRegistry(productTemplates);
  const selectedTemplate = templateRegistry.get(categoryId);
  if (!selectedTemplate) throw new TypeError("Unsupported product template: " + categoryId);
  const fields = allDefinitions(categoryId, fieldDefinitions, templateRegistry);
  const availableCurrencies = enabledCurrencyCodes(currencies);
  const categories = catalogCategories
    .filter(item => active(item) || String(item.id) === String(currentCatalogCategoryId))
    .map(item => ({ id: String(item.id), name: String(item.name), active: active(item) }));
  const templateCategories = catalogCategories.flatMap(catalogCategory => {
    const isActive = active(catalogCategory);
    const selected = String(catalogCategory.id) === String(currentCatalogCategoryId || "")
      || String(catalogCategory.slug || "") === String(currentTemplateCategoryId || "");
    if (!isActive && !selected) return [];
    const slug = String(catalogCategory.slug || "").toLocaleLowerCase("es");
    const name = String(catalogCategory.name || "").toLocaleLowerCase("es");
    const normalized = (slug + " " + name).normalize("NFD").replace(/[\u0300-\u036f]/gu, "");
    const explicitTemplateId = String(catalogCategory.templateId ?? catalogCategory.template_id ?? "");
    const inferredTemplateId = ["perfumes", "body-mist", "sets", "decants"].includes(slug) ? slug
      : /body[\s-]?mist|bruma corporal|body[\s-]?spray/u.test(normalized) ? "body-mist"
      : /\bsets?\b|estuches?/u.test(normalized) ? "sets"
      : /decants?|muestras? fraccionadas?/u.test(normalized) ? "decants"
      : /perfumes?|fragrance|fragancia/u.test(normalized) ? "perfumes"
      : GENERAL_PRODUCT_TEMPLATE_DEFINITION.id;
    const templateId = templateRegistry.has(explicitTemplateId) ? explicitTemplateId
      : templateRegistry.has(inferredTemplateId) ? inferredTemplateId : GENERAL_PRODUCT_TEMPLATE_DEFINITION.id;
    const template = templateRegistry.get(templateId);
    return [{ ...template, id: templateId, templateId, name: String(catalogCategory.name || template.name),
      catalogCategoryId: String(catalogCategory.id), active: isActive }];
  });
  return Object.freeze({
    categoryId,
    productTypes: [...selectedTemplate.productTypes],
    templateCategories,
    fields: fields.map(field => ({ ...field, options: [...(field.options || [])] })),
    categories,
    currencies: availableCurrencies,
    requiresAtLeastOnePrice: true,
    photosEnabled: Boolean(photosEnabled),
    acceptedImageTypes: photosEnabled ? ["image/jpeg", "image/png", "image/webp"] : [],
    maxImageBytes: photosEnabled ? 5 * 1024 * 1024 : 0,
  });
}

/**
 * Validates and normalizes the admin product form using NEXORA's template rules
 * plus the Admin engine's draft/publish, category and multi-currency contract.
 */
export function prepareAdminProduct(input, {
  products = [],
  catalogCategories = [],
  currencies = [],
  fieldDefinitions = [],
  primaryCurrency = null,
  photosEnabled = true,
  existingProduct = null,
  clock = () => new Date(),
  idFactory,
  productTemplates = [],
  allowZeroPurchaseCost = false,
} = {}) {
  const templateRegistry = resolveProductTemplateRegistry(productTemplates);
  if (!isObject(input)) throw new TypeError("Product input must be an object");
  const name = asText(input.name, "name");
  if (name.length > 120) throw new TypeError("name must contain at most 120 characters");
  const description = input.description == null ? "" : String(input.description);
  if (description.length > 5000) throw new TypeError("description must contain at most 5000 characters");
  const categoryId = asText(input.categoryId, "categoryId");
  const category = templateRegistry.get(categoryId);
  if (!category) throw new TypeError("Unsupported product template: " + categoryId);
  const catalogCategoryId = input.catalogCategoryId == null || input.catalogCategoryId === ""
    ? null : String(input.catalogCategoryId);
  if (catalogCategories.length > 0) {
    const catalogCategory = catalogCategories.find(item =>
      String(item.id) === catalogCategoryId && (active(item) || String(existingProduct?.catalogCategoryId) === catalogCategoryId));
    if (!catalogCategory) throw new TypeError("catalogCategoryId must reference an active catalog category");
    const assignedTemplateId = catalogCategory.templateId ?? catalogCategory.template_id;
    if (assignedTemplateId && String(assignedTemplateId) !== categoryId) {
      throw new TypeError("catalogCategoryId is assigned to a different product template");
    }
  }

  const status = input.status ?? "draft";
  if (!PRODUCT_STATUSES.has(status)) throw new TypeError("status must be draft, published or inactive");
  const commercialLineInput = input.commercialLineId !== undefined
    ? input.commercialLineId
    : existingProduct?.commercialLineId ?? null;
  const commercialLineId = categoryId === "perfumes"
    ? normalizeMaisonJbCommercialLineId(commercialLineInput)
    : null;
  if (input.isFeatured !== undefined && typeof input.isFeatured !== "boolean") {
    throw new TypeError("isFeatured must be boolean");
  }

  const attributes = isObject(input.attributes) ? { ...input.attributes } :
    isObject(input.fields) ? { ...input.fields } : {};
  if (categoryId === "perfumes" && attributes.classification !== "Inspiración") {
    delete attributes.inspiredBy;
    delete attributes.inspiredBrand;
  } else if (categoryId === "perfumes") {
    attributes.inspiredBy = asText(attributes.inspiredBy, "product.attributes.inspiredBy");
    attributes.inspiredBrand = asText(attributes.inspiredBrand, "product.attributes.inspiredBrand");
  }
  if (categoryId === "perfumes" && !["Original", "Inspiración"].includes(attributes.classification)) {
    delete attributes.commercialFamily;
  }
  if (categoryId === "perfumes" && ["Original", "Inspiración"].includes(attributes.classification)) {
    const familyInput = attributes.commercialFamily ?? existingProduct?.attributes?.commercialFamily;
    if (familyInput == null || familyInput === "") {
      const preservesLegacyClassification = Boolean(existingProduct &&
        !existingProduct.attributes?.commercialFamily &&
        existingProduct.attributes?.classification === attributes.classification);
      if (!preservesLegacyClassification) {
        throw new TypeError("commercialFamily is required for new Original and Inspiración perfumes");
      }
      delete attributes.commercialFamily;
    } else {
      const family = asText(familyInput, "product.attributes.commercialFamily");
    if (!["Árabe", "Diseñador", "Nicho"].includes(family)) {
      throw new TypeError("commercialFamily must be Árabe, Diseñador or Nicho");
    }
      attributes.commercialFamily = family;
    }
  }
  if (categoryId === "perfumes" && attributes.olfactoryNotes) {
    if (!attributes.topNotes && !attributes.heartNotes && !attributes.baseNotes) {
      attributes.topNotes = attributes.olfactoryNotes;
    }
    delete attributes.olfactoryNotes;
  }
  const rawAvailability = String(attributes.availability ?? existingProduct?.attributes?.availability ?? "")
    .normalize("NFD").replace(/[\u0300-\u036f]/gu, "").toLowerCase().trim().replace(/[\s-]+/gu, "_");
  const normalizedAvailability = ["on_order", "bajo_pedido", "por_encargo", "pedido"].includes(rawAvailability)
    ? "on_order"
    : ["out_of_stock", "agotado", "sin_stock", "unavailable"].includes(rawAvailability)
      ? "out_of_stock"
      : ["available", "disponible", "in_stock", "en_stock"].includes(rawAvailability)
        ? "available" : "";
  if (normalizedAvailability) attributes.availability = normalizedAvailability;
  const legacyAvailability = String(attributes.availability ?? existingProduct?.attributes?.availability ?? "")
    .normalize("NFD").replace(/[\u0300-\u036f]/gu, "").toLowerCase().trim().replace(/[\s-]+/gu, "_");
  attributes.availabilityMode = String(
    attributes.availabilityMode ??
    existingProduct?.attributes?.availabilityMode ??
    (["on_order", "bajo_pedido", "por_encargo", "pedido", "out_of_stock", "agotado", "sin_stock"].includes(legacyAvailability)
      ? "manual" : "automatic")
  ).trim().toLowerCase();
  if (!["automatic", "manual"].includes(attributes.availabilityMode)) {
    throw new TypeError("availabilityMode must be automatic or manual");
  }
  if (!attributes.availability) attributes.availability = "available";

  const definitions = allDefinitions(categoryId, fieldDefinitions, templateRegistry);
  const allowedKeys = new Set(definitions.map(field => field.key));
  for (const key of Object.keys(attributes)) {
    if (!allowedKeys.has(key)) throw new TypeError("Unknown product field: " + key);
  }
  for (const field of definitions) validateAttributeValue(field, attributes[field.key], attributes);

  const productType = asText(input.productType, "productType").toLowerCase();
  if (!category.productTypes.includes(productType)) {
    throw new TypeError("productType is incompatible with template " + categoryId);
  }
  const isPerfumeryTemplate = ["perfumes", "body-mist", "sets", "decants"].includes(categoryId);
  let engineProduct;
  if (isPerfumeryTemplate) {
    engineProduct = validateNexoraPerfumeryProduct({
      id: String(input.id ?? existingProduct?.id ?? "pending-product"),
      name,
      categoryId,
      productType,
      status,
      attributes,
      price: input.price,
      images: [],
      tags: Array.isArray(input.tags) ? input.tags : [],
    }, { products });
  } else {
    const templateFieldKeys = new Set(category.groups.flatMap(group => group.fields.map(field => field.key)));
    const additionalFields = definitions.filter(field => !templateFieldKeys.has(field.key));
    validateProductTemplateAttributes(attributes, category, { additionalFields });
    engineProduct = {
      id: String(input.id ?? existingProduct?.id ?? "pending-product"),
      name,
      categoryId,
      productType,
      status,
      attributes: structuredClone(attributes),
      images: [],
      tags: Array.isArray(input.tags) ? [...input.tags] : [],
    };
  }

  const currencyCodes = enabledCurrencyCodes(currencies);
  if (currencyCodes.length === 0) throw new TypeError("Enable at least one currency before registering products");
  const priceData = normalizePrices(input, currencyCodes, primaryCurrency);
  const purchaseCostCurrencyCode = String(
    input.purchaseCostCurrencyCode ?? existingProduct?.purchaseCostCurrencyCode ?? priceData.price.currency
  ).toUpperCase();
  if (!currencyCodes.includes(purchaseCostCurrencyCode)) {
    throw new TypeError("Purchase cost currency must be enabled");
  }
  if (purchaseCostCurrencyCode !== priceData.price.currency) {
    throw new TypeError("Purchase cost and catalog sale price must use the same currency");
  }
  const currencyDefinition = currencies.find(item =>
    (typeof item === "string" ? item : item?.code) === purchaseCostCurrencyCode
  );
  const minorUnit = Number.isInteger(currencyDefinition?.minorUnit) ? currencyDefinition.minorUnit : 2;
  const precision = 10 ** minorUnit;
  const purchaseCost = Number(input.purchaseCost ?? existingProduct?.purchaseCost ?? (allowZeroPurchaseCost ? 0 : Number.NaN));
  if (!Number.isFinite(purchaseCost) || purchaseCost < 0 || (purchaseCost === 0 && !allowZeroPurchaseCost) || purchaseCost > 999999999) {
    throw new TypeError("Purchase cost must be a positive finite amount");
  }
  if (Math.abs(Math.round(purchaseCost * precision) / precision - purchaseCost) > 1e-8) {
    throw new TypeError("Purchase cost has too many decimal places for " + purchaseCostCurrencyCode);
  }
  const stockQuantity = Number(input.stockQuantity ?? existingProduct?.stockQuantity ?? 0);
  if (!Number.isSafeInteger(stockQuantity) || stockQuantity < 0 || stockQuantity > 1000000) {
    throw new TypeError("Stock quantity must be an integer between 0 and 1000000");
  }
  if (attributes.availabilityMode === "automatic") {
    attributes.availability = stockQuantity > 0 ? "available" : "on_order";
  } else {
    if (!["available", "on_order", "out_of_stock"].includes(attributes.availability)) {
      throw new TypeError("Seleccioná una disponibilidad manual válida");
    }
    if (attributes.availability === "available" && stockQuantity === 0) {
      // An explicit manual "Disponible" must never override an empty shelf.
      // Keep manual mode, but normalize the effective status to "on_order".
      attributes.availability = "on_order";
    }
  }
  if (input.stockMovementReason != null && typeof input.stockMovementReason !== "string") {
    throw new TypeError("Stock movement reason must be text");
  }
  const stockMovementReason = String(input.stockMovementReason ?? "").trim();
  if (stockMovementReason.length > 180) {
    throw new TypeError("Stock movement reason must contain at most 180 characters");
  }

  const rawImages = Array.isArray(input.images) ? input.images : [];
  if (rawImages.length > 6) throw new TypeError("A product may have at most 6 images");
  if (!photosEnabled && rawImages.length > 0) throw new TypeError("Product images are disabled for this catalog");
  const images = rawImages.map(image => {
    const path = typeof image === "string" ? image : image?.path;
    if (typeof path !== "string" || !path.trim()) throw new TypeError("Each product image requires a non-empty path");
    return typeof image === "string" ? { path: path.trim() } : { ...image, path: path.trim() };
  });

  const nowValue = clock();
  const now = nowValue instanceof Date ? nowValue : new Date(nowValue);
  if (Number.isNaN(now.getTime())) throw new TypeError("clock must return a valid date");
  const id = String(input.id ?? existingProduct?.id ?? makeId(idFactory, "product", nexoraSlugify(name), now));
  const slug = uniqueSlug(name, products, id);
  const timestamps = {
    createdAt: existingProduct?.createdAt ?? input.createdAt ?? now.toISOString(),
    updatedAt: now.toISOString(),
  };

  return {
    ...engineProduct,
    id,
    slug,
    catalogCategoryId,
    commercialLineId,
    description,
    status,
    isFeatured: Boolean(input.isFeatured),
    sortOrder: Number.isInteger(input.sortOrder) && input.sortOrder >= 0
      ? input.sortOrder : (existingProduct?.sortOrder ?? products.length),
    attributes,
    images,
    tags: [...engineProduct.tags],
    price: priceData.price,
    prices: priceData.prices,
    purchaseCost,
    purchaseCostCurrencyCode,
    stockQuantity,
    stockMovementReason,
    ...timestamps,
  };
}

function assertRepository(repository, requiredMethods) {
  if (!repository || typeof repository !== "object") throw new TypeError("A catalog repository adapter is required");
  for (const method of requiredMethods) {
    if (typeof repository[method] !== "function") throw new TypeError("Repository adapter must implement " + method + "()");
  }
}

async function loadAdminContext(repository) {
  assertRepository(repository, ["listProducts", "listCategories", "listEnabledCurrencies", "saveProduct"]);
  const [products, catalogCategories, currencies, fieldDefinitions, settings, productTemplates] = await Promise.all([
    repository.listProducts(),
    repository.listCategories(),
    repository.listEnabledCurrencies(),
    typeof repository.listFieldDefinitions === "function" ? repository.listFieldDefinitions() : [],
    typeof repository.getCatalogSettings === "function" ? repository.getCatalogSettings() : {},
    typeof repository.listProductTemplates === "function" ? repository.listProductTemplates() : [],
  ]);
  return {
    products: Array.isArray(products) ? products : [],
    catalogCategories: Array.isArray(catalogCategories) ? catalogCategories : [],
    currencies: Array.isArray(currencies) ? currencies : [],
    fieldDefinitions: Array.isArray(fieldDefinitions) ? fieldDefinitions : [],
    productTemplates: Array.isArray(productTemplates) ? productTemplates : [],
    primaryCurrency: settings?.primaryCurrency ?? null,
    photosEnabled: settings?.photosEnabled !== false,
  };
}

export async function createAdminProduct({ repository, input, clock, idFactory, allowZeroPurchaseCost = false } = {}) {
  const context = await loadAdminContext(repository);
  const product = prepareAdminProduct(input, { ...context, clock, idFactory, allowZeroPurchaseCost });
  return repository.saveProduct(product);
}

export async function updateAdminProduct({ repository, productId, input, clock, preserveFinancials = false } = {}) {
  assertRepository(repository, ["getProduct", "saveProduct"]);
  const existingProduct = await repository.getProduct(productId);
  if (!existingProduct) throw new TypeError("Product not found: " + productId);
  const context = await loadAdminContext(repository);
  const incomingAttributes = input.attributes || input.fields || {};
  const mergedAttributes = { ...(existingProduct.attributes || {}), ...incomingAttributes };
  if (Object.keys(incomingAttributes).some(key => ["topNotes", "heartNotes", "baseNotes"].includes(key))) {
    delete mergedAttributes.olfactoryNotes;
  }
  const mergedInput = {
    ...existingProduct,
    ...input,
    ...(preserveFinancials ? {
      purchaseCost: existingProduct.purchaseCost,
      purchaseCostCurrencyCode: existingProduct.purchaseCostCurrencyCode,
    } : {}),
    attributes: mergedAttributes,
    prices: input.prices ?? existingProduct.prices,
    images: input.images ?? existingProduct.images,
  };
  const product = prepareAdminProduct(mergedInput, {
    ...context, existingProduct, clock, allowZeroPurchaseCost: preserveFinancials,
  });
  return repository.saveProduct(product);
}

export async function deleteAdminProduct({ repository, productId } = {}) {
  assertRepository(repository, ["getProduct", "deleteProduct"]);
  const existingProduct = await repository.getProduct(productId);
  if (!existingProduct) return false;
  return Boolean(await repository.deleteProduct(productId));
}

function normalizeAdminCategoryParentId(value, { categories = [], categoryId = "" } = {}) {
  const parentCategoryId = value == null || String(value).trim() === ""
    ? null
    : String(value).trim();
  if (parentCategoryId === null) return null;
  if (parentCategoryId === String(categoryId)) {
    throw new TypeError("Una categoría no puede ser su propia categoría principal");
  }
  const parent = categories.find(category => String(category.id) === parentCategoryId);
  if (!parent) throw new TypeError("La categoría principal seleccionada no existe");
  if (parent.parentCategoryId != null && String(parent.parentCategoryId).trim() !== "") {
    throw new TypeError("Solo se permite un nivel de subcategorías");
  }
  const hasChildren = categories.some(category =>
    String(category.parentCategoryId ?? "") === String(categoryId));
  if (hasChildren) {
    throw new TypeError("Una categoría con subcategorías no puede convertirse en subcategoría");
  }
  return parentCategoryId;
}

export function prepareAdminCategory(input, { categories = [], existingCategory = null, idFactory } = {}) {
  if (!isObject(input)) throw new TypeError("Category input must be an object");
  const name = asText(input.name, "name");
  if (name.length > 80) throw new TypeError("Category name must contain at most 80 characters");
  const duplicate = categories.some(category =>
    String(category.id) !== String(existingCategory?.id ?? "") &&
    String(category.name).trim().toLocaleLowerCase("es") === name.toLocaleLowerCase("es"));
  if (duplicate) throw new TypeError("Category name already exists");
  const slugBase = nexoraSlugify(name);
  const occupied = new Set(categories
    .filter(category => String(category.id) !== String(existingCategory?.id ?? ""))
    .map(category => category.slug));
  let slug = slugBase;
  let suffix = 2;
  while (occupied.has(slug)) slug = slugBase + "-" + suffix++;
  const id = String(existingCategory?.id ?? input.id ?? makeId(idFactory, "category", slug, new Date()));
  const normalizedName = (slug + " " + name).normalize("NFD").replace(/[\u0300-\u036f]/gu, "").toLowerCase();
  const inferredTemplateId = /body[\s-]?mist|bruma corporal|body[\s-]?spray/u.test(normalizedName) ? "body-mist"
    : /\bsets?\b|estuches?/u.test(normalizedName) ? "sets"
    : /decants?|muestras? fraccionadas?/u.test(normalizedName) ? "decants"
    : /perfumes?|fragrance|fragancia/u.test(normalizedName) ? "perfumes"
    : GENERAL_PRODUCT_TEMPLATE_DEFINITION.id;
  const templateId = String(input.templateId ?? existingCategory?.templateId ?? inferredTemplateId).trim();
  if (!/^[a-z][a-z0-9-]{1,79}$/u.test(templateId)) throw new TypeError("templateId has an invalid format");
  const departmentId = inferCatalogDepartmentId({
    departmentId: input.departmentId !== undefined ? input.departmentId : existingCategory?.departmentId,
    templateId,
  });
  normalizeCatalogDepartmentId(departmentId);
  const parentCategoryId = normalizeAdminCategoryParentId(
    input.parentCategoryId !== undefined ? input.parentCategoryId : existingCategory?.parentCategoryId,
    { categories, categoryId: id },
  );
  return {
    id,
    name,
    slug,
    templateId,
    departmentId,
    parentCategoryId,
    isActive: input.isActive === undefined ? (existingCategory?.isActive ?? true) : Boolean(input.isActive),
    sortOrder: Number.isInteger(input.sortOrder) && input.sortOrder >= 0
      ? input.sortOrder : (existingCategory?.sortOrder ?? categories.length),
  };
}

export async function createAdminCategory({ repository, input, idFactory } = {}) {
  assertRepository(repository, ["listCategories", "saveCategory"]);
  const [categories, productTemplates] = await Promise.all([
    repository.listCategories(),
    typeof repository.listProductTemplates === "function" ? repository.listProductTemplates() : Promise.resolve([]),
  ]);
  const category = prepareAdminCategory(input, { categories, idFactory });
  const registry = resolveProductTemplateRegistry(productTemplates);
  if (!registry.has(category.templateId)) throw new TypeError("templateId must reference a registered product template");
  const storedTemplate = productTemplates.find(template => String(template?.id) === category.templateId);
  if (storedTemplate?.isActive === false || storedTemplate?.is_active === false) {
    throw new TypeError("New categories must use an active product template");
  }
  return repository.saveCategory(category);
}

export async function updateAdminCategoryStatus({ repository, categoryId, isActive } = {}) {
  assertRepository(repository, ["getCategory", "saveCategory"]);
  if (typeof isActive !== "boolean") throw new TypeError("isActive must be boolean");
  const category = await repository.getCategory(categoryId);
  if (!category) throw new TypeError("Category not found: " + categoryId);
  return repository.saveCategory({ ...category, isActive });
}

export async function updateAdminCategoryDepartment({ repository, categoryId, departmentId } = {}) {
  assertRepository(repository, ["getCategory", "saveCategory"]);
  const category = await repository.getCategory(categoryId);
  if (!category) throw new TypeError("Category not found: " + categoryId);
  const normalizedDepartmentId = normalizeCatalogDepartmentId(departmentId);
  return repository.saveCategory({ ...category, departmentId: normalizedDepartmentId });
}

export async function updateAdminCategoryParent({ repository, categoryId, parentCategoryId } = {}) {
  assertRepository(repository, ["getCategory", "listCategories", "saveCategory"]);
  const category = await repository.getCategory(categoryId);
  if (!category) throw new TypeError("Category not found: " + categoryId);
  const categories = await repository.listCategories();
  const normalizedParentId = normalizeAdminCategoryParentId(parentCategoryId, {
    categories,
    categoryId: category.id,
  });
  return repository.saveCategory({ ...category, parentCategoryId: normalizedParentId });
}

export function getAdminEngineInfo() {
  return Object.freeze({
    engineId: "NEXORA-ADMIN-PERFUMERIA",
    engineVersion: "1.0.0-adapted",
    runtime: "JavaScript ESM",
    persistence: "host repository adapter",
    authorization: "host application responsibility",
    operations: ["product-create", "product-update", "product-delete", "category-create", "category-status"],
    sourceBranch: "NEXORA-Core",
    sourceCommit: "d5f4cf9f66255fd268c84478552d22655fc64ebd",
  });
}
