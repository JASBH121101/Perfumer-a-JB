const FIELD_TYPES = new Set(["text", "textarea", "number", "select", "multiselect", "boolean", "date"]);
const ID_PATTERN = /^[a-z][a-z0-9-]{1,79}$/u;
const KEY_PATTERN = /^[A-Za-z][A-Za-z0-9_]{0,63}$/u;
const isRecord = value => value !== null && typeof value === "object" && !Array.isArray(value) &&
  (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null);
const cleanText = (value, label, max = 120) => {
  if (typeof value !== "string" || !value.trim() || value.trim().length > max) {
    throw new TypeError(label + " must be a non-empty string of at most " + max + " characters");
  }
  return value.trim();
};

function normalizeField(field, seenKeys) {
  if (!isRecord(field)) throw new TypeError("Template field must be an object");
  const key = cleanText(field.key, "field.key", 64);
  if (!KEY_PATTERN.test(key)) throw new TypeError("field.key has an invalid format: " + key);
  if (seenKeys.has(key)) throw new TypeError("Duplicate template field key: " + key);
  seenKeys.add(key);
  const type = String(field.type ?? "text");
  if (!FIELD_TYPES.has(type)) throw new TypeError("Unsupported template field type: " + type);
  const label = typeof field.label === "string" ? cleanText(field.label, "field.label", 120) : key;
  const options = Array.isArray(field.options) ? field.options.map((option, index) =>
    cleanText(option, "field.options[" + index + "]", 120)) : [];
  if ((type === "select" || type === "multiselect") && options.length === 0) {
    throw new TypeError("Template field " + key + " requires at least one option");
  }
  if (new Set(options).size !== options.length) throw new TypeError("Template field " + key + " contains duplicate options");
  const minimum = field.minimum;
  const maximum = field.maximum;
  const minSelections = field.minSelections;
  const maxSelections = field.maxSelections;
  if (minimum !== undefined && !Number.isFinite(minimum)) throw new TypeError("Template field " + key + " has an invalid minimum");
  if (maximum !== undefined && !Number.isFinite(maximum)) throw new TypeError("Template field " + key + " has an invalid maximum");
  if (minimum !== undefined && maximum !== undefined && minimum > maximum) {
    throw new TypeError("Template field " + key + " has a minimum greater than its maximum");
  }
  if ((minSelections !== undefined || maxSelections !== undefined) && type !== "multiselect") {
    throw new TypeError("Template field " + key + " selection limits require multiselect");
  }
  if (minSelections !== undefined && (!Number.isSafeInteger(minSelections) || minSelections < 1 || minSelections > options.length)) {
    throw new TypeError("Template field " + key + " has an invalid minimum selection count");
  }
  if (maxSelections !== undefined && (!Number.isSafeInteger(maxSelections) || maxSelections < 1 || maxSelections > options.length)) {
    throw new TypeError("Template field " + key + " has an invalid maximum selection count");
  }
  if (minSelections !== undefined && maxSelections !== undefined && minSelections > maxSelections) {
    throw new TypeError("Template field " + key + " has a minimum selection count greater than its maximum");
  }
  let requiredWhen;
  if (field.requiredWhen !== undefined && field.requiredWhen !== null) {
    if (!isRecord(field.requiredWhen) || typeof field.requiredWhen.field !== "string" || !KEY_PATTERN.test(field.requiredWhen.field) ||
        !["string", "number", "boolean"].includes(typeof field.requiredWhen.value)) {
      throw new TypeError("Template field " + key + " has an invalid requiredWhen condition");
    }
    requiredWhen = { field: field.requiredWhen.field, value: field.requiredWhen.value };
  }
  return {
    key, label, type,
    required: field.required === true,
    showPublic: field.showPublic !== false,
    searchable: field.searchable === true,
    options,
    ...(minimum !== undefined ? { minimum } : {}),
    ...(maximum !== undefined ? { maximum } : {}),
    ...(minSelections !== undefined ? { minSelections } : {}),
    ...(maxSelections !== undefined ? { maxSelections } : {}),
    ...(field.exclusiveMinimum === true ? { exclusiveMinimum: true } : {}),
    ...(field.unitCode ? { unitCode: cleanText(field.unitCode, "field.unitCode", 24) } : {}),
    ...(requiredWhen ? { requiredWhen } : {}),
    ...(field.width === "full" ? { width: "full" } : { width: "half" }),
  };
}

/**
 * Normalizes a persisted product-template schema. The template ID is the value
 * stored in products.template_category_id; catalog categories may point to it.
 */
export function normalizeProductTemplateDefinition(input) {
  if (!isRecord(input)) throw new TypeError("Product template must be an object");
  const id = cleanText(input.id, "template.id", 80);
  if (!ID_PATTERN.test(id)) throw new TypeError("template.id has an invalid format");
  const name = cleanText(input.name, "template.name", 120);
  const version = input.version === undefined ? 1 : input.version;
  if (!Number.isSafeInteger(version) || version < 1 || version > 100000) {
    throw new TypeError("template.version must be a positive integer");
  }
  if (!Array.isArray(input.productTypes) || input.productTypes.length === 0) {
    throw new TypeError("template.productTypes must contain at least one product type");
  }
  const productTypes = input.productTypes.map((value, index) => {
    const type = cleanText(value, "template.productTypes[" + index + "]", 64);
    if (!/^[a-z][a-z0-9_-]{0,63}$/u.test(type)) throw new TypeError("Product type has an invalid format: " + type);
    return type;
  });
  if (new Set(productTypes).size !== productTypes.length) throw new TypeError("Template contains duplicate product types");
  if (!Array.isArray(input.groups) || input.groups.length === 0) {
    throw new TypeError("template.groups must contain at least one field group");
  }
  const groupIds = new Set();
  const fieldKeys = new Set();
  const groups = input.groups.map((group, index) => {
    if (!isRecord(group)) throw new TypeError("Template group must be an object");
    const groupId = cleanText(group.id, "groups[" + index + "].id", 80);
    if (!ID_PATTERN.test(groupId) || groupIds.has(groupId)) throw new TypeError("Template group ID is invalid or duplicated: " + groupId);
    groupIds.add(groupId);
    if (!Array.isArray(group.fields)) throw new TypeError("Template group " + groupId + " must contain a fields array");
    return {
      id: groupId,
      name: cleanText(group.name, "groups[" + index + "].name", 120),
      fields: group.fields.map(field => normalizeField(field, fieldKeys)),
    };
  });
  if (![...fieldKeys].length) throw new TypeError("Product template must define at least one field");
  for (const group of groups) {
    for (const field of group.fields) {
      if (field.requiredWhen && !fieldKeys.has(field.requiredWhen.field)) {
        throw new TypeError("Template field " + field.key + " requires an unknown condition field");
      }
    }
  }
  return { id, name, version, productTypes, groups };
}

export function createProductTemplateRegistry(definitions = []) {
  if (!Array.isArray(definitions)) throw new TypeError("Product templates must be an array");
  const byId = new Map();
  for (const input of definitions) {
    const template = normalizeProductTemplateDefinition(input);
    if (byId.has(template.id)) throw new TypeError("Duplicate product template: " + template.id);
    byId.set(template.id, template);
  }
  return Object.freeze({
    has(id) { return byId.has(String(id ?? "")); },
    get(id) {
      const template = byId.get(String(id ?? ""));
      return template ? structuredClone(template) : null;
    },
    list() { return [...byId.values()].map(template => structuredClone(template)); },
  });
}

function validateFieldValue(field, value, attributes) {
  const conditionMet = !field.requiredWhen || attributes[field.requiredWhen.field] === field.requiredWhen.value;
  if ((field.required || conditionMet && Boolean(field.requiredWhen)) &&
      (value === undefined || value === null || value === "")) {
    throw new TypeError("product.attributes." + field.key + " is required");
  }
  if (value === undefined || value === null || value === "") return;
  switch (field.type) {
    case "text":
      if (typeof value !== "string" || value.length > 255) throw new TypeError(field.key + " must be text with at most 255 characters");
      break;
    case "textarea":
      if (typeof value !== "string" || value.length > 5000) throw new TypeError(field.key + " must be text with at most 5000 characters");
      break;
    case "number":
      if (typeof value !== "number" || !Number.isFinite(value)) throw new TypeError(field.key + " must be a finite number");
      if (field.minimum !== undefined && (field.exclusiveMinimum ? value <= field.minimum : value < field.minimum)) {
        throw new TypeError(field.key + " is below its allowed minimum");
      }
      if (field.maximum !== undefined && value > field.maximum) throw new TypeError(field.key + " is above its allowed maximum");
      break;
    case "select":
      if (typeof value !== "string" || !field.options.includes(value)) throw new TypeError(field.key + " is not an allowed option");
      break;
    case "multiselect":
      if (!Array.isArray(value) || value.some(item => typeof item !== "string" || !field.options.includes(item)) ||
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
    case "date": {
      if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/u.test(value)) {
        throw new TypeError(field.key + " must be a valid ISO date");
      }
      const parsed = new Date(value + "T00:00:00.000Z");
      if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) {
        throw new TypeError(field.key + " must be a valid ISO date");
      }
      break;
    }
    default:
      throw new TypeError("Unsupported field type: " + field.type);
  }
}

/** Validates known template fields plus explicitly registered extension fields. */
export function validateProductTemplateAttributes(attributes, template, { additionalFields = [] } = {}) {
  if (!isRecord(attributes)) throw new TypeError("product.attributes must be an object");
  const normalized = normalizeProductTemplateDefinition(template);
  if (!Array.isArray(additionalFields)) throw new TypeError("additionalFields must be an array");
  const seenKeys = new Set(normalized.groups.flatMap(group => group.fields.map(field => field.key)));
  const extensions = additionalFields.map(field => normalizeField(field, seenKeys));
  const fields = [...normalized.groups.flatMap(group => group.fields), ...extensions];
  const definitions = new Map(fields.map(field => [field.key, field]));
  for (const key of Object.keys(attributes)) {
    if (!definitions.has(key)) throw new TypeError("Unknown product template field: " + key);
  }
  for (const field of definitions.values()) validateFieldValue(field, attributes[field.key], attributes);
  return structuredClone(attributes);
}

/** Applies the template's public-field allowlist; internal values never leak. */
export function projectProductTemplateAttributes(attributes, template) {
  if (!isRecord(attributes)) return {};
  const normalized = normalizeProductTemplateDefinition(template);
  const publicKeys = new Set(normalized.groups.flatMap(group => group.fields)
    .filter(field => field.showPublic).map(field => field.key));
  return Object.fromEntries(Object.entries(attributes)
    .filter(([key]) => publicKeys.has(key))
    .map(([key, value]) => [key, structuredClone(value)]));
}

export const GENERAL_PRODUCT_TEMPLATE_DEFINITION = Object.freeze({
  id: "general-products",
  name: "Producto general",
  version: 1,
  productTypes: ["physical_product", "clothing", "cosmetic", "accessory", "electronics", "home_goods", "footwear"],
  groups: [{
    id: "general-details",
    name: "Detalles del producto",
    fields: [
      { key: "brand", label: "Marca", type: "text", searchable: true },
      { key: "model", label: "Modelo", type: "text", searchable: true },
      { key: "condition", label: "Condición", type: "select", options: ["Nuevo", "Usado", "Reacondicionado"], searchable: true },
      { key: "color", label: "Color", type: "text", searchable: true },
      { key: "size", label: "Talla / tamaño", type: "text", searchable: true },
      { key: "material", label: "Material", type: "text", searchable: true },
      { key: "dimensions", label: "Dimensiones", type: "text" },
      { key: "weight", label: "Peso", type: "number", minimum: 0, exclusiveMinimum: true, unitCode: "kg" },
      { key: "capacity", label: "Capacidad / contenido", type: "text" },
      { key: "warrantyMonths", label: "Garantía (meses)", type: "number", minimum: 0 },
      { key: "manufacturerCountry", label: "País de fabricación", type: "text" },
      { key: "details", label: "Detalles adicionales", type: "textarea", width: "full" },
    ],
  }],
});
