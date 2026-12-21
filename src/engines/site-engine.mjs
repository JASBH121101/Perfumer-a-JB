import { buildCatalogCollectionIndex, projectCatalogPublication } from "../../public/assets/catalog-publication.js";
import { CATALOG_DEPARTMENTS } from "../domain/catalog-departments.mjs";
import { getMaisonJbCommercialLine } from "../domain/maison-jb-commercial-lines.mjs";
import {
  getNexoraPerfumeryTemplate,
  projectNexoraPublicProduct,
} from "./nexora/index.mjs";
import {
  GENERAL_PRODUCT_TEMPLATE_DEFINITION,
  normalizeProductTemplateDefinition,
  projectProductTemplateAttributes,
} from "../domain/product-template-registry.mjs";

const ACTIVE_STATUSES = new Set(["active", "published"]);
const MAX_PUBLIC_ORDER_QUANTITY = 20;
const isObject = value => value !== null && typeof value === "object" && !Array.isArray(value);
const isActiveCategory = category => category?.isActive !== false && category?.is_active !== false && category?.active !== false;

function normalizeText(value) {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/gu, "")
    .toLocaleLowerCase("es")
    .trim();
}

function slugify(value) {
  return normalizeText(value).replace(/[^a-z0-9]+/gu, "-").replace(/^-+|-+$/gu, "");
}

function publicProductType(product) {
  const type = String(product?.productType ?? "").trim();
  if (!type) return null;
  const normalized = normalizeText(type).replace(/[\s-]+/gu, "_");
  const perfumeTypes = new Set([
    "perfume", "fragrance", "traditional_attar", "concentrated_perfume_oil",
    "attar_labelled_perfume_oil", "attar_oil", "travel_spray", "manufacturer_sample",
  ]);
  if (perfumeTypes.has(normalized)) return { id: "perfumes", label: "Perfumes / Fragancias" };
  if (["body_mist", "body_spray"].includes(normalized)) return { id: "body-mist", label: "Body mist" };
  if (["perfume_set", "set"].includes(normalized)) return { id: "sets", label: "Sets" };
  if (normalized === "decant") return { id: "decants", label: "Decants" };
  return null;
}

function publicCommercialClassification(product) {
  const classification = normalizeText(product?.attributes?.classification ?? "");
  if (classification === "inspiracion") return { id: "classification:inspiracion", label: "Inspiraciones" };
  if (classification === "original") return { id: "classification:original", label: "Originales" };
  return null;
}
function publicCommercialFamily(product) {
  const label = String(product?.attributes?.commercialFamily ?? "").trim();
  const id = slugify(label);
  return id ? { id: "family:" + id, label } : null;
}

function productTemplateIdForPublicProduct(product, sourceProductsById, categories) {
  const categoryId = String(product?.categoryId ?? "");
  const category = categories.find(item => String(item.id) === categoryId);
  if (category?.templateId || category?.template_id) return String(category.templateId ?? category.template_id);
  const source = sourceProductsById.get(String(product?.id));
  return String(source?.categoryId ?? source?.templateCategoryId ?? "");
}

function productTypeLabel(templateId, productTemplates = []) {
  const fixed = {
    perfumes: "Fragancias / Perfumes",
    "body-mist": "Body mist",
    sets: "Sets",
    decants: "Decants",
    "general-products": "Productos generales",
  };
  if (fixed[templateId]) return fixed[templateId];
  const template = productTemplates.find(item => String(item?.id) === String(templateId));
  return String(template?.name ?? templateId).trim();
}

function publicCommercialSegment(product) {
  const attributes = product?.attributes || {};
  const classification = String(attributes.classification ?? "").trim();
  const commercialFamily = String(attributes.commercialFamily ?? "").trim();
  const normalizedClassification = normalizeText(classification);
  const productTags = Array.isArray(product?.tags) ? product.tags : [];
  const isLimitedEdition = productTags.some(tag => {
    const normalizedTag = normalizeText(tag).replace(/[^a-z0-9]+/gu, " ").trim();
    return normalizedTag === "edicion limitada" || normalizedTag === "limited edition";
  });

  if (isLimitedEdition) {
    return { id: "tag:edicion-limitada", label: "Edición Limitada" };
  }
  if (normalizedClassification === "generico") {
    return { id: "classification:generico", label: "Genéricos" };
  }
  if (commercialFamily) {
    const familyLabel = commercialFamily === "Árabe" ? "Árabes"
      : commercialFamily === "Diseñador" ? "Diseñadores" : commercialFamily;
    return { id: "family:" + slugify(commercialFamily), label: familyLabel };
  }
  if (normalizedClassification === "inspiracion") {
    return { id: "classification:inspiracion", label: "Inspiraciones" };
  }
  if (!classification) return null;

  const label = normalizedClassification === "original" ? "Originales"
    : normalizedClassification === "generico" ? "Genéricos"
    : classification;
  return { id: "classification:" + slugify(classification), label };
}

function categoryDefinition(categoryId, locale, productTemplates = []) {
  const fragranceTemplate = getNexoraPerfumeryTemplate(locale).categories.find(item => item.id === categoryId);
  if (fragranceTemplate) return fragranceTemplate;
  if (categoryId === GENERAL_PRODUCT_TEMPLATE_DEFINITION.id) {
    return normalizeProductTemplateDefinition(GENERAL_PRODUCT_TEMPLATE_DEFINITION);
  }
  const template = productTemplates.find(item => String(item?.id) === String(categoryId) && item?.isActive !== false);
  if (!template) return null;
  return normalizeProductTemplateDefinition(template);
}

function findCatalogCategory(product, categories) {
  if (product.catalogCategoryId != null) {
    return categories.find(category =>
      String(category.id) === String(product.catalogCategoryId) && isActiveCategory(category)) ?? null;
  }
  return null;
}

function publicAttributes(product, fieldDefinitions, templateProduct, templateDefinition) {
  const attributes = { ...(templateProduct.attributes || {}) };
  const templateKeys = new Set((templateDefinition?.groups || []).flatMap(group => group.fields.map(field => field.key)));
  const customDefinitions = fieldDefinitions
    .filter(definition => {
      const key = definition.key ?? definition.fieldKey ?? definition.field_key;
      const categoryId = definition.categoryId ?? definition.category_id;
      const isPublic = definition.showPublic ?? definition.isPublic ?? definition.is_public;
      return typeof key === "string" &&
        (categoryId == null || String(categoryId) === String(product.categoryId)) &&
        isPublic !== false &&
        !templateKeys.has(key) &&
        !Object.prototype.hasOwnProperty.call(attributes, key);
    });
  for (const definition of customDefinitions) {
    const key = definition.key ?? definition.fieldKey ?? definition.field_key;
    if (Object.prototype.hasOwnProperty.call(product.attributes || {}, key)) attributes[key] = product.attributes[key];
  }
  return attributes;
}

function searchableKeys(categoryId, fieldDefinitions, locale, productTemplates = []) {
  const category = categoryDefinition(categoryId, locale, productTemplates);
  const templateKeys = new Set(category
    ? category.groups.flatMap(group => group.fields).map(field => field.key)
    : []);
  const base = category
    ? category.groups.flatMap(group => group.fields)
      .filter(field => field.showPublic && field.searchable)
      .map(field => field.key)
    : [];
  for (const definition of fieldDefinitions) {
    const key = definition.key ?? definition.fieldKey ?? definition.field_key;
    const categoryKey = definition.categoryId ?? definition.category_id;
    const searchable = definition.searchable ?? definition.isSearchable ?? definition.is_searchable;
    const isPublic = definition.showPublic ?? definition.isPublic ?? definition.is_public;
    if (typeof key === "string" && !templateKeys.has(key) && searchable === true && isPublic !== false &&
      (categoryKey == null || String(categoryKey) === String(categoryId))) base.push(key);
  }
  return [...new Set(base)];
}

function priceList(product) {
  const raw = product.prices;
  if (Array.isArray(raw)) {
    return raw.filter(item => item && typeof item.currency === "string" && Number.isFinite(Number(item.amount)))
      .map(item => ({ currency: item.currency, amount: Number(item.amount) }));
  }
  if (isObject(raw)) {
    return Object.entries(raw)
      .filter(([currency, amount]) => /^[A-Z]{3}$/u.test(currency) && amount !== null && amount !== "" && Number.isFinite(Number(amount)))
      .map(([currency, amount]) => ({ currency, amount: Number(amount) }));
  }
  if (product.price && typeof product.price.currency === "string" && Number.isFinite(Number(product.price.amount))) {
    return [{ currency: product.price.currency, amount: Number(product.price.amount) }];
  }
  return [];
}

function publicProduct(product, {
  categories = [],
  fieldDefinitions = [],
  photosEnabled = true,
  locale = "es",
  productTemplates = [],
} = {}) {
  if (!product || !ACTIVE_STATUSES.has(product.status ?? "active")) return null;
  const legacyTemplateIds = new Set(["perfumes", "body-mist", "sets", "decants"]);
  const template = categoryDefinition(product.categoryId, locale, productTemplates);
  if (!template || !Array.isArray(template.productTypes) || !template.productTypes.includes(product.productType)) return null;
  let templateProduct;
  if (legacyTemplateIds.has(String(product.categoryId))) {
    templateProduct = projectNexoraPublicProduct(product, locale);
  } else {
    templateProduct = {
      id: product.id,
      name: product.name,
      categoryId: product.categoryId,
      productType: product.productType,
      description: product.description ?? "",
      ...(product.price ? { price: structuredClone(product.price) } : {}),
      attributes: projectProductTemplateAttributes(product.attributes || {}, template),
      images: structuredClone(product.images ?? []),
      tags: [...(product.tags ?? [])],
      status: product.status ?? "published",
    };
  }
  if (!templateProduct) return null;
  const catalogCategory = findCatalogCategory(product, categories);
  if (product.catalogCategoryId != null && !catalogCategory) return null;
  const parentCategory = catalogCategory?.parentCategoryId == null
    ? null
    : categories.find(category => String(category.id) === String(catalogCategory.parentCategoryId)) ?? null;
  const templateCategory = template;
  const images = photosEnabled ? (templateProduct.images || []) : [];
  const commercialLine = getMaisonJbCommercialLine(product.commercialLineId ?? product.commercial_line_id);
  const publicProduct = {
    id: product.id,
    slug: product.slug || slugify(product.name),
    name: templateProduct.name,
    description: templateProduct.description,
    categoryId: product.catalogCategoryId ?? product.categoryId,
    categoryName: catalogCategory
      ? (parentCategory ? parentCategory.name + " · " + catalogCategory.name : catalogCategory.name)
      : (templateCategory?.name ?? ""),
    categorySlug: catalogCategory?.slug ?? slugify(catalogCategory?.name ?? templateCategory?.name ?? ""),
    commercialLine: commercialLine
      ? { id: commercialLine.id, name: commercialLine.name, subtitle: commercialLine.subtitle, description: commercialLine.description }
      : null,
    productType: templateProduct.productType,
    price: templateProduct.price ?? null,
    prices: priceList(product),
    attributes: publicAttributes(product, fieldDefinitions, templateProduct, template),
    images,
    tags: templateProduct.tags,
    isFeatured: Boolean(product.isFeatured ?? product.is_featured),
    sortOrder: Number.isInteger(product.sortOrder ?? product.sort_order) ? (product.sortOrder ?? product.sort_order) : 0,
    status: "published",
  };
  const publication = projectCatalogPublication(
    {
      ...publicProduct,
      // Availability is a private system field: use it to calculate the
      // public badge without adding it to the customer-facing attributes.
      attributes: {
        ...publicProduct.attributes,
        availability: product.attributes?.availability ?? product.availability,
          availabilityMode: product.attributes?.availabilityMode,
      },
      stockQuantity: product.stockQuantity ?? product.stock_quantity,
    },
    { category: catalogCategory ?? templateCategory },
  );
  const stockQuantity = Number(product.stockQuantity ?? product.stock_quantity ?? 0);
  // Publicly disclose sellable stock only for products marked available.
  // Bajo pedido remains independent of physical inventory and keeps its
  // separate order cap. Never expose purchase cost or the raw DB field.
  const availableQuantity = publication.availability === "available" && Number.isSafeInteger(stockQuantity)
    ? Math.max(0, stockQuantity)
    : null;
  const maxOrderQuantity = publication.availability === "on_order"
    ? MAX_PUBLIC_ORDER_QUANTITY
    : publication.availability === "available" && Number.isSafeInteger(stockQuantity)
      ? Math.max(0, Math.min(MAX_PUBLIC_ORDER_QUANTITY, stockQuantity))
      : 0;
  return {
    ...publicProduct,
    ...publication,
    ...(availableQuantity !== null ? { availableQuantity } : {}),
    maxOrderQuantity,
  };
}

function visibleContacts(contacts = []) {
  return contacts
    .filter(contact => contact && (contact.showPublic ?? contact.show_public) !== false)
    .map(contact => {
      const phone = String(contact.phone ?? "").replace(/\D/gu, "");
      if (phone.length < 8 || phone.length > 15) return null;
      return {
        id: contact.id ?? null,
        phone,
        isPrimary: Boolean(contact.isPrimary ?? contact.is_primary),
        label: contact.label ?? (contact.isPrimary || contact.is_primary ? "Contacto principal" : "WhatsApp"),
      };
    })
    .filter(Boolean)
    .sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary));
}

export function buildWhatsAppUrl(phone, message = "") {
  const digits = String(phone ?? "").replace(/\D/gu, "");
  if (digits.length < 8 || digits.length > 15) return null;
  return "https://wa.me/" + digits + (message ? "?text=" + encodeURIComponent(String(message)) : "");
}

/**
 * Builds the public Site Engine view from the host catalogue.
 * Only active/published products and approved public attributes are returned.
 */
export function buildPublicCatalog({
  products = [],
  categories = [],
  contacts = [],
  fieldDefinitions = [],
  filters = {},
  photosEnabled = true,
  locale = "es",
  pageSize = 12,
  productTemplates = [],
} = {}) {
  if (!Array.isArray(products) || !Array.isArray(categories) || !Array.isArray(contacts)) {
    throw new TypeError("products, categories and contacts must be arrays");
  }
  const query = String(filters.q ?? filters.search ?? "").trim();
  if (query.length > 100) throw new TypeError("Search query must contain at most 100 characters");
  const categoryFilter = String(filters.category ?? "").trim();
  const segmentFilter = String(filters.segment ?? "").trim();
  const productTypeFilter = String(filters.productType ?? filters.product_type ?? "").trim();
  const classificationFilter = String(filters.classification ?? filters.clasificacion ?? "").trim();
  const familyFilter = String(filters.family ?? filters.familia ?? "").trim();
  const availabilityFilter = String(filters.availability ?? "").trim();
  if (segmentFilter.length > 100) throw new TypeError("Segment filter must contain at most 100 characters");
  if (productTypeFilter.length > 100) throw new TypeError("Product type filter must contain at most 100 characters");
  if (classificationFilter.length > 100) throw new TypeError("Classification filter must contain at most 100 characters");
  if (familyFilter.length > 100) throw new TypeError("Family filter must contain at most 100 characters");
  if (availabilityFilter && !["available", "on_order", "out_of_stock"].includes(availabilityFilter)) {
    throw new TypeError("Availability filter must be available, on_order or out_of_stock");
  }
  const pageSizeValue = Math.max(1, Math.min(48, Number.isInteger(pageSize) ? pageSize : 12));
  const requestedPage = Number.isInteger(Number(filters.page)) && Number(filters.page) > 0 ? Number(filters.page) : 1;
  const normalizedQuery = normalizeText(query);

  const segmentByProductId = new Map(products.map(product => [
    String(product?.id ?? ""),
    publicCommercialSegment(product),
  ]));
  const projected = products
    .map(product => publicProduct(product, { categories, fieldDefinitions, photosEnabled, locale, productTemplates }))
    .filter(Boolean);
  const categoryIdsWithProducts = new Set(projected.map(product => String(product.categoryId)));
  for (const category of categories) {
    const parentId = category.parentCategoryId ?? category.parent_category_id ?? null;
    if (parentId != null && categoryIdsWithProducts.has(String(category.id))) categoryIdsWithProducts.add(String(parentId));
  }
  const availableCategories = categories
    .filter(isActiveCategory)
    .filter(category => categoryIdsWithProducts.has(String(category.id)))
    .map(category => {
      const parentCategoryId = category.parentCategoryId ?? category.parent_category_id ?? null;
      const parent = parentCategoryId == null
        ? null
        : categories.find(item => String(item.id) === String(parentCategoryId));
      return {
        id: String(category.id),
        name: String(category.name ?? ""),
        slug: category.slug || slugify(category.name),
        departmentId: category.departmentId ?? category.department_id ?? parent?.departmentId ?? parent?.department_id ?? null,
        parentCategoryId: parentCategoryId == null ? null : String(parentCategoryId),
        parentCategoryName: parent?.name ?? null,
        templateId: category.templateId ?? category.template_id ?? null,
        sortOrder: Number.isInteger(category.sortOrder ?? category.sort_order) ? (category.sortOrder ?? category.sort_order) : 0,
      };
    })
    .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name, "es"));
  const activeDepartmentIds = new Set(availableCategories.map(category => category.departmentId).filter(Boolean));
  const availableDepartments = CATALOG_DEPARTMENTS.filter(department => activeDepartmentIds.has(department.id));

  const categoryLookup = availableCategories.find(category =>
    category.slug === categoryFilter || category.id === categoryFilter);
  const categoryProducts = categoryFilter
    ? (categoryLookup ? projected.filter(product => {
      const productCategoryId = String(product.categoryId);
      return productCategoryId === categoryLookup.id
        || String(categories.find(item => String(item.id) === productCategoryId)?.parentCategoryId ?? "") === categoryLookup.id;
    }) : [])
    : projected;

  const sourceProductsById = new Map(products.map(product => [String(product.id), product]));
  const templateIdFor = product => productTemplateIdForPublicProduct(product, sourceProductsById, categories);
  const segmentCounts = new Map();
  for (const product of categoryProducts) {
    const segment = segmentByProductId.get(String(product.id));
    if (!segment) continue;
    const existing = segmentCounts.get(segment.id);
    if (existing) existing.count += 1;
    else segmentCounts.set(segment.id, { ...segment, count: 1 });
  }
  const availableSegments = [...segmentCounts.values()]
    .sort((a, b) => a.label.localeCompare(b.label, "es", { sensitivity: "base" }));
  const segmentLookup = availableSegments.find(segment => segment.id === segmentFilter);
  const selectedSegment = segmentLookup?.id ?? "";

  const productTypeCounts = new Map();
  for (const product of categoryProducts) {
    const id = templateIdFor(product);
    if (id) productTypeCounts.set(id, (productTypeCounts.get(id) ?? 0) + 1);
  }
  const typeOrder = ["perfumes", "body-mist", "sets", "decants"];
  const availableProductTypes = [...productTypeCounts.entries()]
    .map(([id, count]) => ({ id, label: productTypeLabel(id, productTemplates), count }))
    .sort((a, b) => {
      const ai = typeOrder.indexOf(a.id);
      const bi = typeOrder.indexOf(b.id);
      if (ai >= 0 || bi >= 0) {
        if (ai < 0) return 1;
        if (bi < 0) return -1;
        if (ai !== bi) return ai - bi;
      }
      return a.label.localeCompare(b.label, "es");
    });
  const selectedProductType = availableProductTypes.some(item => item.id === productTypeFilter)
    ? productTypeFilter : "";

  const classificationCounts = new Map();
  const familyCounts = new Map();
  for (const product of categoryProducts) {
    const classification = publicCommercialClassification(product);
    if (classification) { const current = classificationCounts.get(classification.id); if (current) current.count += 1; else classificationCounts.set(classification.id, { ...classification, count: 1 }); }
    const family = publicCommercialFamily(product);
    if (family) { const current = familyCounts.get(family.id); if (current) current.count += 1; else familyCounts.set(family.id, { ...family, count: 1 }); }
  }
  const classificationOrder = ["classification:inspiracion", "classification:original"];
  const classifications = [...classificationCounts.values()].sort((a, b) => classificationOrder.indexOf(a.id) - classificationOrder.indexOf(b.id));
  const selectedClassification = classifications.some(item => item.id === classificationFilter) ? classificationFilter : "";
  const families = [...familyCounts.values()].sort((a, b) => a.label.localeCompare(b.label, "es", { sensitivity: "base" }));
  const selectedFamily = families.length > 1 && families.some(item => item.id === familyFilter) ? familyFilter : "";
  const searchable = categoryProducts.filter(product => {
    if (selectedSegment && segmentByProductId.get(String(product.id))?.id !== selectedSegment) return false;
    if (selectedProductType && templateIdFor(product) !== selectedProductType) return false;
    if (selectedClassification && publicCommercialClassification(product)?.id !== selectedClassification) return false;
    if (selectedFamily && publicCommercialFamily(product)?.id !== selectedFamily) return false;
    if (availabilityFilter && product.availability !== availabilityFilter) return false;
    if (!normalizedQuery) return true;
    const sourceProduct = products.find(item => String(item.id) === String(product.id));
    const keys = searchableKeys(sourceProduct?.categoryId, fieldDefinitions, locale, productTemplates);
    const values = [product.name, product.description, ...keys.map(key => product.attributes[key])];
    return values.some(value => {
      if (Array.isArray(value)) return value.some(item => normalizeText(item).includes(normalizedQuery));
      return typeof value === "string" && normalizeText(value).includes(normalizedQuery);
    });
  });

  searchable.sort((a, b) =>
    Number(b.isFeatured) - Number(a.isFeatured) ||
    a.sortOrder - b.sortOrder ||
    a.name.localeCompare(b.name, "es"));

  const total = searchable.length;
  const pages = Math.max(1, Math.ceil(total / pageSizeValue));
  const page = Math.min(requestedPage, pages);
  const start = (page - 1) * pageSizeValue;

  return {
    products: searchable.slice(start, start + pageSizeValue),
    total,
    page,
    pageSize: pageSizeValue,
    pages,
    categories: availableCategories,
    departments: availableDepartments,
    segments: availableSegments,
    productTypes: availableProductTypes,
    classifications,
    selectedClassification,
    families,
    selectedFamily,
    collections: buildCatalogCollectionIndex({ categories: availableCategories, segments: availableSegments, products: projected }),
    search: query,
    selectedCategory: categoryLookup?.slug ?? "",
    selectedSegment,
    selectedProductType,
    contacts: visibleContacts(contacts),
    photosEnabled: Boolean(photosEnabled),
  };
}

export function getPublicProductDetail({
  products = [],
  categories = [],
  contacts = [],
  fieldDefinitions = [],
  slug,
  photosEnabled = true,
  locale = "es",
  productTemplates = [],
} = {}) {
  if (typeof slug !== "string" || !slug.trim()) return null;
  const product = products.find(item =>
    item && (item.slug === slug || String(item.id) === slug) &&
    ACTIVE_STATUSES.has(item.status ?? "active"));
  if (!product) return null;
  const projected = publicProduct(product, { categories, fieldDefinitions, photosEnabled, locale, productTemplates });
  if (!projected) return null;
  return {
    ...projected,
    contacts: visibleContacts(contacts).map(contact => ({
      ...contact,
      url: buildWhatsAppUrl(contact.phone, "Hola, me interesa " + projected.name + ". ¿Me pueden brindar más información?"),
    })),
  };
}

export function getSiteEngineInfo() {
  return Object.freeze({
    engineId: "NEXORA-SITE-PERFUMERIA",
    engineVersion: "1.0.0-adapted",
    runtime: "JavaScript ESM",
    paginationDefault: 12,
    publicationStatuses: ["active", "published"],
    publicFields: "template allowlist plus explicitly public custom field definitions",
    sourceBranch: "NEXORA-Core",
    sourceCommit: "d5f4cf9f66255fd268c84478552d22655fc64ebd",
  });
}

export function getPublicSearchableKeys(categoryId, fieldDefinitions = [], locale = "es", productTemplates = []) {
  return searchableKeys(categoryId, fieldDefinitions, locale, productTemplates);
}
