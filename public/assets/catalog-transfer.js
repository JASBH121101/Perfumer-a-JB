const FORMAT = "com.jb.perfumeria.catalog-export";
const SUPPORTED_PRODUCT_TYPES = new Set([
  "perfume", "perfume_set", "body_mist", "body_spray", "traditional_attar",
  "concentrated_perfume_oil", "attar_labelled_perfume_oil", "body_oil",
  "lotion_cream", "decant", "manufacturer_sample", "travel_spray",
  "attar_oil", "body_lotion",
]);

const CSV_COLUMNS = [
  "id", "sku", "name", "slug", "categoryId", "catalogCategoryId", "productType", "description",
  "status", "isFeatured", "sortOrder", "priceAmount", "priceCurrency", "pricesJson",
  "purchaseCost", "purchaseCostCurrencyCode", "stockQuantity", "volumeMl", "concentration",
  "classification", "brand", "inspiredBy", "audience", "olfactoryFamily", "olfactoryNotes",
  "aroma", "contents", "pieceCount", "parentFragranceId", "scentFamilies", "topNotes",
  "middleNotes", "baseNotes", "accords", "attributesJson", "imagesJson", "imagePaths",
  "tags", "createdAt", "updatedAt",
];

function isRecord(value) {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function cloneJson(value, label) {
  try {
    return JSON.parse(JSON.stringify(value));
  } catch {
    throw new TypeError(label + " must contain only JSON-compatible values");
  }
}

function requiredText(value, field) {
  if (typeof value !== "string" || !value.trim()) {
    throw new TypeError(field + " must be a non-empty string");
  }
  return value.trim();
}

function validateList(value, field) {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value) || value.some(item => typeof item !== "string" || !item.trim())) {
    throw new TypeError(field + " must be an array of non-empty strings");
  }
  return [...value];
}

function validatePrices(value, field) {
  if (value === undefined || value === null) return undefined;
  if (!isRecord(value)) throw new TypeError(field + " must be an object keyed by currency");
  for (const [currency, amount] of Object.entries(value)) {
    if (!/^[A-Z]{3}$/u.test(currency) || !Number.isFinite(amount) || amount < 0) {
      throw new TypeError(field + " contains an invalid currency amount");
    }
  }
  return cloneJson(value, field);
}

function validateProduct(product, index) {
  const prefix = "catalog.products[" + index + "]";
  if (!isRecord(product)) throw new TypeError(prefix + " must be an object");
  const id = requiredText(product.id, prefix + ".id");
  const name = requiredText(product.name, prefix + ".name");
  const productType = requiredText(product.productType, prefix + ".productType").toLowerCase();
  if (!SUPPORTED_PRODUCT_TYPES.has(productType)) {
    throw new TypeError(prefix + ".productType is not supported by the fragrance catalog contract");
  }
  const attributes = product.attributes === undefined ? {} : product.attributes;
  if (!isRecord(attributes)) throw new TypeError(prefix + ".attributes must be an object");
  const images = product.images === undefined ? [] : product.images;
  if (!Array.isArray(images) || images.some(image => !isRecord(image) ||
      typeof image.path !== "string" || !image.path.trim())) {
    throw new TypeError(prefix + ".images must contain objects with a non-empty path");
  }
  const tags = validateList(product.tags, prefix + ".tags");
  if (product.price !== undefined && product.price !== null) {
    if (!isRecord(product.price) || !Number.isFinite(product.price.amount) ||
        product.price.amount < 0 || typeof product.price.currency !== "string" ||
        !/^[A-Z]{3}$/u.test(product.price.currency)) {
      throw new TypeError(prefix + ".price must contain a non-negative amount and a 3-letter currency code");
    }
  }
  const prices = validatePrices(product.prices, prefix + ".prices");
  if (product.purchaseCost !== undefined &&
      (!Number.isFinite(Number(product.purchaseCost)) || Number(product.purchaseCost) < 0)) {
    throw new TypeError(prefix + ".purchaseCost must be a non-negative number");
  }
  if (product.purchaseCostCurrencyCode !== undefined &&
      !/^[A-Z]{3}$/u.test(String(product.purchaseCostCurrencyCode))) {
    throw new TypeError(prefix + ".purchaseCostCurrencyCode must be a 3-letter currency code");
  }
  if (product.stockQuantity !== undefined &&
      (!Number.isSafeInteger(Number(product.stockQuantity)) || Number(product.stockQuantity) < 0 ||
       Number(product.stockQuantity) > 1000000)) {
    throw new TypeError(prefix + ".stockQuantity must be an integer from 0 to 1000000");
  }
  if (product.sortOrder !== undefined &&
      (!Number.isSafeInteger(Number(product.sortOrder)) || Number(product.sortOrder) < 0)) {
    throw new TypeError(prefix + ".sortOrder must be a non-negative integer");
  }
  if (product.isFeatured !== undefined && typeof product.isFeatured !== "boolean") {
    throw new TypeError(prefix + ".isFeatured must be boolean");
  }
  if (productType === "decant") {
    const parentId = attributes.parentFragranceId;
    if (typeof parentId !== "string" || !parentId.trim()) {
      throw new TypeError(prefix + ".attributes.parentFragranceId is required for decants");
    }
    if (!Number.isFinite(attributes.volumeMl) || attributes.volumeMl <= 0) {
      throw new TypeError(prefix + ".attributes.volumeMl must be positive for decants");
    }
  }
  return {
    ...cloneJson(product, prefix),
    id,
    name,
    productType,
    attributes: cloneJson(attributes, prefix + ".attributes"),
    images: cloneJson(images, prefix + ".images"),
    tags,
    ...(prices ? { prices } : {}),
  };
}

function validateNamedRecords(records, field) {
  if (records === undefined || records === null) return [];
  if (!Array.isArray(records)) throw new TypeError(field + " must be an array");
  const ids = new Set();
  return records.map((record, index) => {
    const prefix = field + "[" + index + "]";
    if (!isRecord(record)) throw new TypeError(prefix + " must be an object");
    const id = requiredText(record.id, prefix + ".id");
    const name = requiredText(record.name, prefix + ".name");
    if (ids.has(id)) throw new TypeError("Duplicate " + field + " ID: " + id);
    ids.add(id);
    return { ...cloneJson(record, prefix), id, name };
  });
}

export function validateCatalogExport(document) {
  if (!isRecord(document)) throw new TypeError("Catalog export must be an object");
  if (document.format !== FORMAT) throw new TypeError("Unsupported catalog export format");
  if (document.schemaVersion !== 1) throw new TypeError("Unsupported catalog export schema version");
  if (!isRecord(document.metadata)) throw new TypeError("Catalog export metadata is required");
  if (document.metadata.application !== "Perfumería JB") {
    throw new TypeError("metadata.application must identify Perfumería JB");
  }
  const exportedAt = requiredText(document.metadata.exportedAt, "metadata.exportedAt");
  const timestamp = new Date(exportedAt);
  if (Number.isNaN(timestamp.getTime()) || timestamp.toISOString() !== exportedAt) {
    throw new TypeError("metadata.exportedAt must be a canonical ISO 8601 timestamp");
  }
  if (!Number.isInteger(document.metadata.productCount) || document.metadata.productCount < 0) {
    throw new TypeError("metadata.productCount must be a non-negative integer");
  }
  if (!isRecord(document.catalog)) throw new TypeError("Catalog export catalog is required");

  const products = Array.isArray(document.catalog.products)
    ? document.catalog.products.map(validateProduct)
    : (() => { throw new TypeError("catalog.products must be an array"); })();
  const productIds = new Set();
  for (const product of products) {
    if (productIds.has(product.id)) throw new TypeError("Duplicate product ID: " + product.id);
    productIds.add(product.id);
  }
  if (document.metadata.productCount !== products.length) {
    throw new TypeError("metadata.productCount does not match catalog.products.length");
  }

  const categories = validateNamedRecords(document.catalog.categories, "catalog.categories");
  const brands = validateNamedRecords(document.catalog.brands, "catalog.brands");
  const categoryIds = new Set(categories.map(item => item.id));
  const brandIds = new Set(brands.map(item => item.id));
  for (const product of products) {
    const catalogCategoryId = product.catalogCategoryId !== undefined && product.catalogCategoryId !== null
      ? product.catalogCategoryId
      : (Object.hasOwn(product, "catalogCategoryId") ? null : product.categoryId);
    if (catalogCategoryId && categoryIds.size && !categoryIds.has(String(catalogCategoryId))) {
      throw new TypeError("Product " + product.id + " references missing catalog category " + catalogCategoryId);
    }
    if (product.brandId && brandIds.size && !brandIds.has(String(product.brandId))) {
      throw new TypeError("Product " + product.id + " references missing brand " + product.brandId);
    }
  }

  const settings = document.catalog.settings === undefined ? {} : document.catalog.settings;
  if (!isRecord(settings)) throw new TypeError("catalog.settings must be an object");
  return {
    format: FORMAT,
    schemaVersion: 1,
    metadata: cloneJson(document.metadata, "metadata"),
    catalog: { products, categories, brands, settings: cloneJson(settings, "catalog.settings") },
  };
}

export function exportCatalogJSON(catalog, { clock = () => new Date() } = {}) {
  if (!isRecord(catalog)) throw new TypeError("Catalog must be an object");
  const date = clock();
  const exportedAt = (date instanceof Date ? date : new Date(date)).toISOString();
  const document = validateCatalogExport({
    format: FORMAT,
    schemaVersion: 1,
    metadata: {
      application: "Perfumería JB",
      exportedAt,
      productCount: Array.isArray(catalog.products) ? catalog.products.length : 0,
    },
    catalog: {
      products: catalog.products ?? [],
      categories: catalog.categories ?? [],
      brands: catalog.brands ?? [],
      settings: catalog.settings ?? {},
    },
  });
  return JSON.stringify(document, null, 2) + "\n";
}

export function importCatalogJSON(input) {
  let document = input;
  if (typeof input === "string") {
    try {
      document = JSON.parse(input);
    } catch (error) {
      throw new TypeError("Invalid catalog JSON: " + error.message);
    }
  }
  return validateCatalogExport(document);
}

function safeCsvCell(value) {
  const text = value === undefined || value === null ? "" : String(value);
  // Prevent spreadsheet formula execution when customer-controlled values are opened in Excel/Sheets.
  return /^[\s\u0000-\u001f]*[=+\-@]/u.test(text) ? "'" + text : text;
}

function csvEscape(value) {
  const text = safeCsvCell(value);
  return /[",\r\n]/u.test(text) ? '"' + text.replace(/"/gu, '""') + '"' : text;
}

function csvJson(value) {
  return value === undefined || value === null ? "" : JSON.stringify(value);
}

function parseCsv(text) {
  if (typeof text !== "string") throw new TypeError("CSV input must be text");
  text = text.replace(/^\uFEFF/u, "");
  const rows = [];
  let row = [];
  let cell = "";
  let quoted = false;
  let closedQuote = false;
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (quoted) {
      if (char === '"' && text[index + 1] === '"') {
        cell += '"';
        index += 1;
      } else if (char === '"') {
        quoted = false;
        closedQuote = true;
      } else {
        cell += char;
      }
    } else if (closedQuote && char !== "," && char !== "\r" && char !== "\n") {
      throw new TypeError("CSV contains unexpected text after a quoted field");
    } else if (char === '"' && cell.length === 0 && !closedQuote) {
      quoted = true;
    } else if (char === ",") {
      row.push(cell);
      cell = "";
      closedQuote = false;
    } else if (char === "\n") {
      row.push(cell.replace(/\r$/u, ""));
      if (row.some(value => value !== "")) rows.push(row);
      row = [];
      cell = "";
      closedQuote = false;
    } else {
      cell += char;
    }
  }
  if (quoted) throw new TypeError("CSV contains an unterminated quoted field");
  row.push(cell.replace(/\r$/u, ""));
  if (row.some(value => value !== "")) rows.push(row);
  if (rows.length === 0) throw new TypeError("CSV is empty");
  const headers = rows.shift().map(value => value.trim());
  if (headers.some(value => !value) || new Set(headers).size !== headers.length) {
    throw new TypeError("CSV headers must be non-empty and unique");
  }
  const parsedRows = rows.map((values, index) => {
    if (values.length !== headers.length) {
      throw new TypeError("CSV row " + (index + 2) + " has " + values.length +
        " columns; expected " + headers.length);
    }
    return Object.fromEntries(headers.map((header, column) => [header, values[column]]));
  });
  return { headers, rows: parsedRows };
}

function parseOptionalNumber(value, field, rowNumber, { integer = false, max = Number.MAX_SAFE_INTEGER } = {}) {
  if (value === undefined || value === "") return undefined;
  const number = Number(value);
  if (!Number.isFinite(number) || number < 0 || number > max || (integer && !Number.isSafeInteger(number))) {
    throw new TypeError("CSV row " + rowNumber + " has an invalid " + field);
  }
  return number;
}

function parseJson(value, field, rowNumber, expected) {
  if (!value) return undefined;
  let parsed;
  try {
    parsed = JSON.parse(value);
  } catch {
    throw new TypeError("CSV row " + rowNumber + " has invalid JSON in " + field);
  }
  if (expected === "object" && !isRecord(parsed)) {
    throw new TypeError("CSV row " + rowNumber + " " + field + " must be a JSON object");
  }
  if (expected === "array" && !Array.isArray(parsed)) {
    throw new TypeError("CSV row " + rowNumber + " " + field + " must be a JSON array");
  }
  return parsed;
}

export function exportProductsCSV(products) {
  if (!Array.isArray(products)) throw new TypeError("Products must be an array");
  const rows = [CSV_COLUMNS];
  products.forEach((raw, index) => {
    const product = validateProduct(raw, index);
    const attributes = product.attributes;
    const price = product.price ?? {};
    const images = product.images ?? [];
    const row = {
      id: product.id, sku: product.sku, name: product.name, slug: product.slug,
      categoryId: product.categoryId, catalogCategoryId: product.catalogCategoryId,
      productType: product.productType, description: product.description,
      status: product.status, isFeatured: product.isFeatured, sortOrder: product.sortOrder,
      priceAmount: price.amount, priceCurrency: price.currency,
      pricesJson: csvJson(product.prices),
      purchaseCost: product.purchaseCost,
      purchaseCostCurrencyCode: product.purchaseCostCurrencyCode,
      stockQuantity: product.stockQuantity,
      volumeMl: attributes.volumeMl, concentration: attributes.concentration,
      classification: attributes.classification, brand: attributes.brand, inspiredBy: attributes.inspiredBy,
      audience: attributes.audience, olfactoryFamily: attributes.olfactoryFamily,
      olfactoryNotes: attributes.olfactoryNotes, aroma: attributes.aroma, contents: attributes.contents,
      pieceCount: attributes.pieceCount, parentFragranceId: attributes.parentFragranceId,
      scentFamilies: csvJson(attributes.scentFamilies),
      topNotes: csvJson(attributes.topNotes), middleNotes: csvJson(attributes.middleNotes),
      baseNotes: csvJson(attributes.baseNotes), accords: csvJson(attributes.accords),
      attributesJson: csvJson(attributes), imagesJson: csvJson(images),
      imagePaths: csvJson(images.map(image => image.path)),
      tags: csvJson(product.tags), createdAt: product.createdAt, updatedAt: product.updatedAt,
    };
    rows.push(CSV_COLUMNS.map(column => csvEscape(row[column])));
  });
  return rows.map(row => row.join(",")).join("\r\n") + "\r\n";
}

export function importProductsCSV(csv, { clock = () => new Date() } = {}) {
  const parsed = parseCsv(csv);
  for (const column of ["id", "name", "productType"]) {
    if (!parsed.headers.includes(column)) throw new TypeError("CSV is missing required column " + column);
  }
  const products = parsed.rows.map((row, index) => {
    const rowNumber = index + 2;
    const attributes = parseJson(row.attributesJson, "attributesJson", rowNumber, "object") ?? {};
    for (const [field, source] of [
      ["volumeMl", "volumeMl"], ["concentration", "concentration"], ["classification", "classification"],
      ["brand", "brand"], ["inspiredBy", "inspiredBy"], ["audience", "audience"],
      ["olfactoryFamily", "olfactoryFamily"], ["olfactoryNotes", "olfactoryNotes"],
      ["aroma", "aroma"], ["contents", "contents"], ["parentFragranceId", "parentFragranceId"],
    ]) {
      if (attributes[field] === undefined && row[source] !== undefined && row[source] !== "") {
        attributes[field] = source === "volumeMl" ? parseOptionalNumber(row[source], source, rowNumber) : row[source];
      }
    }
    if (attributes.pieceCount === undefined && row.pieceCount !== undefined && row.pieceCount !== "") {
      attributes.pieceCount = parseOptionalNumber(row.pieceCount, "pieceCount", rowNumber, { integer: true });
    }
    for (const field of ["scentFamilies", "topNotes", "middleNotes", "baseNotes", "accords"]) {
      if (attributes[field] === undefined) {
        const parsedValues = parseJson(row[field], field, rowNumber, "array");
        if (parsedValues !== undefined) attributes[field] = parsedValues;
      }
    }

    const amount = parseOptionalNumber(row.priceAmount, "priceAmount", rowNumber);
    let price;
    if (amount !== undefined || row.priceCurrency) {
      if (amount === undefined || !/^[A-Z]{3}$/u.test(row.priceCurrency ?? "")) {
        throw new TypeError("CSV row " + rowNumber + " must include both priceAmount and a 3-letter priceCurrency");
      }
      price = { amount, currency: row.priceCurrency };
    }
    const prices = parseJson(row.pricesJson, "pricesJson", rowNumber, "object");
    const images = parseJson(row.imagesJson, "imagesJson", rowNumber, "array") ??
      (parseJson(row.imagePaths, "imagePaths", rowNumber, "array") ?? []).map(path => ({ path }));
    const product = {
      id: row.id, name: row.name, productType: row.productType,
      attributes, images, tags: parseJson(row.tags, "tags", rowNumber, "array") ?? [],
    };
    for (const field of [
      "sku", "slug", "brandId", "categoryId", "catalogCategoryId", "description",
      "status", "createdAt", "updatedAt", "purchaseCostCurrencyCode",
    ]) {
      if (row[field]) product[field] = row[field];
    }
    if (row.isFeatured !== undefined && row.isFeatured !== "") {
      if (!["true", "false", "1", "0"].includes(row.isFeatured.toLowerCase())) {
        throw new TypeError("CSV row " + rowNumber + " has an invalid isFeatured");
      }
      product.isFeatured = row.isFeatured === "true" || row.isFeatured === "1";
    }
    const sortOrder = parseOptionalNumber(row.sortOrder, "sortOrder", rowNumber, { integer: true });
    const stockQuantity = parseOptionalNumber(row.stockQuantity, "stockQuantity", rowNumber, { integer: true, max: 1000000 });
    const purchaseCost = parseOptionalNumber(row.purchaseCost, "purchaseCost", rowNumber);
    if (sortOrder !== undefined) product.sortOrder = sortOrder;
    if (stockQuantity !== undefined) product.stockQuantity = stockQuantity;
    if (purchaseCost !== undefined) product.purchaseCost = purchaseCost;
    if (price) product.price = price;
    if (prices) product.prices = prices;
    return validateProduct(product, index);
  });
  const date = clock();
  const exportedAt = (date instanceof Date ? date : new Date(date)).toISOString();
  return validateCatalogExport({
    format: FORMAT,
    schemaVersion: 1,
    metadata: {
      application: "Perfumería JB",
      sourceFormat: "CSV",
      exportedAt,
      productCount: products.length,
    },
    catalog: { products, categories: [], brands: [], settings: {} },
  });
}
