import {
  getNexoraPerfumeryTemplate,
  getNexoraPerfumerySourceDefinition,
} from "./perfumery-template.mjs";

const ACTIVE = new Set(["active", "published"]);
const ALLOWED = new Set(["active", "published", "draft", "inactive", "archived"]);
const CURRENCY = /^[A-Z]{3}$/u;
const isRecord = value => value !== null && typeof value === "object" && !Array.isArray(value) &&
  (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null);
const text = (value, key) => {
  if (typeof value !== "string" || !value.trim()) throw new TypeError(key + " must be a non-empty string");
  return value.trim();
};
const fieldsOf = category => category.groups.flatMap(group => group.fields);

function validateAttributes(attributes, category) {
  const definitions = new Map(fieldsOf(category).map(field => [field.key, field]));
  for (const definition of definitions.values()) {
    const value = attributes[definition.key];
    const condition = definition.requiredWhen;
    const conditionMet = !condition || attributes[condition.field] === condition.value;
    if ((definition.required || (conditionMet && Boolean(condition))) && (value === undefined || value === null || value === "")) {
      throw new TypeError("product.attributes." + definition.key + " is required");
    }
    if (value === undefined || value === null || value === "") continue;
    if (definition.type === "text" || definition.type === "textarea") {
      if (typeof value !== "string") throw new TypeError("product.attributes." + definition.key + " must be text");
    } else if (definition.type === "number") {
      if (!Number.isFinite(value)) throw new TypeError("product.attributes." + definition.key + " must be a finite number");
      if (definition.minimum !== undefined &&
        (definition.exclusiveMinimum ? value <= definition.minimum : value < definition.minimum)) {
        throw new TypeError("product.attributes." + definition.key + " is below its allowed minimum");
      }
    } else if (definition.type === "select" &&
      (typeof value !== "string" || !definition.options.includes(value))) {
      throw new TypeError("product.attributes." + definition.key + " is not an allowed option");
    } else if (definition.type === "multiselect") {
      if (!Array.isArray(value) || value.some(item => typeof item !== "string" || !definition.options.includes(item)) ||
          new Set(value).size !== value.length) {
        throw new TypeError("product.attributes." + definition.key + " must be an array of unique allowed options");
      }
      if (value.length > 0 && definition.minSelections !== undefined && value.length < definition.minSelections) {
        throw new TypeError("product.attributes." + definition.key + " must contain at least " + definition.minSelections + " selections");
      }
      if (definition.maxSelections !== undefined && value.length > definition.maxSelections) {
        throw new TypeError("product.attributes." + definition.key + " must contain at most " + definition.maxSelections + " selections");
      }
    }
  }
  return definitions;
}

/** Validates the NEXORA dynamic perfume catalogue contract and JB decant relation. */
export function validateNexoraPerfumeryProduct(product, { products = [] } = {}) {
  if (!isRecord(product)) throw new TypeError("product must be an object");
  const id = text(product.id, "product.id");
  const name = text(product.name, "product.name");
  const categoryId = text(product.categoryId, "product.categoryId");
  const productType = text(product.productType, "product.productType").toLowerCase();
  const category = getNexoraPerfumeryTemplate().categories.find(item => item.id === categoryId);
  if (!category) throw new TypeError("product.categoryId is not part of the NEXORA perfumery template");
  if (!category.productTypes.includes(productType)) throw new TypeError("product.productType is incompatible with category " + categoryId);
  if (product.status !== undefined && !ALLOWED.has(product.status)) throw new TypeError("product.status is not supported");

  const attributes = product.attributes === undefined ? {} : product.attributes;
  if (!isRecord(attributes)) throw new TypeError("product.attributes must be an object");
  validateAttributes(attributes, category);
  if (categoryId === "perfumes" && !["Original", "Inspiración"].includes(attributes.classification)) {
    delete attributes.commercialFamily;
  }
  if (categoryId === "perfumes" && ["Original", "Inspiración"].includes(attributes.classification) &&
      !["Árabe", "Diseñador", "Nicho"].includes(attributes.commercialFamily)) {
    throw new TypeError("commercialFamily is required and must be Árabe, Diseñador or Nicho");
  }
  if (categoryId === "perfumes" && attributes.classification === "Inspiración") {
    attributes.inspiredBy = text(attributes.inspiredBy, "product.attributes.inspiredBy");
    attributes.inspiredBrand = text(attributes.inspiredBrand, "product.attributes.inspiredBrand");
  }
  if (product.price !== undefined && product.price !== null &&
    (!isRecord(product.price) || !Number.isFinite(product.price.amount) || product.price.amount < 0 ||
      typeof product.price.currency !== "string" || !CURRENCY.test(product.price.currency))) {
    throw new TypeError("product.price must contain a non-negative amount and an uppercase 3-letter currency code");
  }
  const images = product.images ?? [];
  if (!Array.isArray(images) || images.some(item => !isRecord(item) || typeof item.path !== "string" || !item.path.trim())) {
    throw new TypeError("product.images must contain objects with a non-empty path");
  }
  const tags = product.tags ?? [];
  if (!Array.isArray(tags) || tags.some(item => typeof item !== "string" || !item.trim())) {
    throw new TypeError("product.tags must be an array of non-empty strings");
  }
  if (productType === "decant") {
    const parentId = text(attributes.parentFragranceId, "product.attributes.parentFragranceId");
    const parent = products.find(item => item?.id === parentId);
    if (!parent) throw new TypeError("product.attributes.parentFragranceId does not reference an existing catalog perfume");
    const parentCategory = getNexoraPerfumeryTemplate().categories.find(item => item.id === parent.categoryId);
    if (parentCategory?.id !== "perfumes" || !parentCategory.productTypes.includes(parent.productType)) {
      throw new TypeError("product.attributes.parentFragranceId must reference a perfume, not another product type");
    }
    if (!ACTIVE.has(parent.status ?? "active")) {
      throw new TypeError("product.attributes.parentFragranceId must reference an active or published perfume");
    }
  }
  return {
    ...structuredClone(product), id, name, categoryId, productType,
    attributes: structuredClone(attributes), images: structuredClone(images), tags: [...tags],
    status: product.status ?? "active",
  };
}

/** Returns only template-approved public attributes; draft and inactive products stay private. */
export function projectNexoraPublicProduct(product, locale = "es") {
  const category = getNexoraPerfumeryTemplate(locale).categories.find(item => item.id === product?.categoryId);
  if (!category || !ACTIVE.has(product?.status ?? "active")) return null;
  const publicKeys = new Set(fieldsOf(category).filter(item => item.showPublic).map(item => item.key));
  const attributes = isRecord(product.attributes) ? product.attributes : {};
  const projectedAttributes = Object.fromEntries(Object.entries(attributes).filter(([key]) => publicKeys.has(key)));
  if (category.id === "perfumes" && projectedAttributes.classification !== "Inspiración") {
    delete projectedAttributes.inspiredBy;
    delete projectedAttributes.inspiredBrand;
  }
  if (category.id === "perfumes" && !["Original", "Inspiración"].includes(projectedAttributes.classification)) {
    delete projectedAttributes.commercialFamily;
  }
  return {
    id: product.id, name: product.name, categoryId: product.categoryId, productType: product.productType,
    description: product.description ?? "",
    ...(product.price ? { price: structuredClone(product.price) } : {}),
    attributes: projectedAttributes,
    images: structuredClone(product.images ?? []), tags: [...(product.tags ?? [])],
    status: product.status ?? "active",
  };
}

/** Searches only active/published products through public, searchable template fields. */
export function searchNexoraPerfumeryCatalog(products, filters = {}) {
  if (!Array.isArray(products)) throw new TypeError("products must be an array");
  const template = getNexoraPerfumeryTemplate("es");
  const query = String(filters.query ?? "").trim().toLocaleLowerCase("es");
  return products.filter(product => {
    if (!product || !ACTIVE.has(product.status ?? "active")) return false;
    if (filters.categoryId && product.categoryId !== filters.categoryId) return false;
    if (filters.productType && product.productType !== filters.productType) return false;
    const category = template.categories.find(item => item.id === product.categoryId);
    if (!category) return false;
    const attributes = isRecord(product.attributes) ? product.attributes : {};
    for (const key of ["brand", "concentration", "audience", "olfactoryFamily"]) {
      if (filters[key] && attributes[key] !== filters[key]) return false;
    }
    if (!query) return true;
    const searchable = fieldsOf(category).filter(item => item.searchable && item.showPublic).map(item => item.key);
    return [product.name, product.description, ...searchable.map(key => attributes[key])]
      .some(value => typeof value === "string" && value.toLocaleLowerCase("es").includes(query));
  }).map(product => structuredClone(product));
}

export function getNexoraPerfumeryEngineInfo() {
  return Object.freeze({
    engineId: "NEXORA-PERFUMERY-CATALOG",
    engineVersion: "1.0.0-adapted",
    templateVersion: 7,
    runtime: "Node.js ESM",
    storage: "host-provided; no browser localStorage dependency",
    currencyConversion: false,
    publicProjection: "allowlist",
    source: Object.freeze(getNexoraPerfumerySourceDefinition()),
  });
}
