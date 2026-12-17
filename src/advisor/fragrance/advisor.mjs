import { normalizeFragranceProduct } from "./adapter.mjs";
import { parseFragranceCustomerMessage } from "./intent.mjs";
import { matchFragrances } from "./matching.mjs";
import { buildFragranceCustomerExplanation } from "./customer-explanation.mjs";

const normalizeText = value => String(value ?? "").normalize("NFD")
  .replace(/[\u0300-\u036f]/gu, "").toLocaleLowerCase("es").trim();

function splitList(value) {
  if (Array.isArray(value)) return value.map(String).map(item => item.trim()).filter(Boolean);
  if (typeof value !== "string" || !value.trim()) return [];
  return value.split(/[,;|\n/]+/u).map(item => item.trim()).filter(Boolean);
}
function getRequestedCategory(message) {
  const text = normalizeText(message);
  if (/\b(body\s?mist|body\s?spray|bruma corporal)\b/u.test(text)) return "body-mist";
  if (/\b(decant|decants|muestra fraccionada|muestras fraccionadas)\b/u.test(text)) return "decants";
  return "perfumes";
}
function getRequestedProductTypes(message) {
  const text = normalizeText(message);
  if (/\b(body\s?mist|bruma corporal)\b/u.test(text)) return ["body_mist"];
  if (/\bbody\s?spray\b/u.test(text)) return ["body_spray"];
  if (/\b(travel spray|spray de viaje)\b/u.test(text)) return ["travel_spray"];
  if (/\b(manufacturer sample|muestra del fabricante|muestra de fabricante)\b/u.test(text)) return ["manufacturer_sample"];
  return null;
}

function getCommercialFilters(message) {
  const text = normalizeText(message);
  let classification = null;
  if (/\b(inspiracion|inspiraciones|inspirado|inspirada)\b/u.test(text)) classification = "inspiracion";
  else if (/\b(generico|generica)\b/u.test(text)) classification = "generico";
  else if (/\b(original|originales)\b/u.test(text)) classification = "original";
  let commercialFamily = null;
  if (/\barabe\b/u.test(text)) commercialFamily = "arabe";
  else if (/\bdisenador\b/u.test(text)) commercialFamily = "disenador";
  else if (/\bnicho\b/u.test(text)) commercialFamily = "nicho";
  return { classification, commercialFamily };
}
function getInspirationReference(message) {
  const normalized = normalizeText(message);
  const match = normalized.match(/\b(?:inspirad[oa]s? en|inspiracion de|inspiracion del perfume|parecido a|similar a|tipo|estilo de|como)\s+([a-z0-9][a-z0-9 .'-]{1,70}?)(?=\s+(?:por|hasta|con presupuesto|menos de|maximo|de menos de)\b|$)/u);
  return match?.[1]?.trim() || null;
}

function parseBudget(message, primaryCurrency) {
  const searchable = normalizeText(message);
  const marker = "(us\\$|c\\$|usd|nio|\\$)";
  const number = "(\\d{1,7}(?:[.,]\\d{1,2})?)";
  const match = searchable.match(new RegExp(
    "(?:hasta|maximo|menos de|presupuesto(?: de)?|no mas de)\\s*" + marker + "?\\s*" + number,
    "iu",
  )) || searchable.match(new RegExp(marker + "\\s*" + number, "iu"));
  if (!match) return null;
  const currencyToken = (match[1] || "").toUpperCase();
  const amount = Number(String(match[2] || "").replace(",", "."));
  if (!Number.isFinite(amount) || amount <= 0) return null;
  const currency = currencyToken === "C$" || currencyToken === "NIO" ? "NIO"
    : currencyToken === "US$" || currencyToken === "USD" || currencyToken === "$" ? "USD"
    : primaryCurrency;
  return { amount, currency };
}
function priceEntries(product) {
  const prices = product.prices;
  if (Array.isArray(prices)) {
    return prices.filter(item => item && typeof item.currency === "string" &&
      Number.isFinite(Number(item.amount))).map(item => ({
        currency: item.currency.toUpperCase(), amount: Number(item.amount),
      }));
  }
  if (prices && typeof prices === "object") {
    return Object.entries(prices).filter(([currency, amount]) =>
      /^[A-Z]{3}$/u.test(currency) && Number.isFinite(Number(amount)))
      .map(([currency, amount]) => ({ currency, amount: Number(amount) }));
  }
  if (product.price && typeof product.price.currency === "string" &&
      Number.isFinite(Number(product.price.amount))) {
    return [{ currency: product.price.currency.toUpperCase(), amount: Number(product.price.amount) }];
  }
  return [];
}
function getPrice(product, currency) {
  return priceEntries(product).find(item => item.currency === currency)?.amount;
}
function canonicalLevel(value, aliases) {
  if (typeof value !== "string" || !value.trim()) return value;
  const key = normalizeText(value).replace(/[_-]+/gu, " ");
  return aliases[key] ?? key.replace(/\s+/gu, "_");
}
const INTENSITY_LEVELS = Object.freeze({
  suave: "soft", moderada: "moderate", intensa: "strong", "muy intensa": "very_strong",
});
const PROJECTION_LEVELS = Object.freeze({
  cercana: "close", moderada: "moderate", alta: "strong", "muy alta": "very_strong",
});
const SILLAGE_LEVELS = Object.freeze({
  baja: "low", moderada: "moderate", alta: "strong", "muy alta": "very_strong",
});
function mapProduct(product) {
  const source = product.attributes ?? {};
  const attributes = { ...source };
  const sourceFamilies = splitList(source.scentFamilies ?? source.olfactoryFamily ?? source.aroma);
  const family = sourceFamilies.filter(value => !["fresca", "fresco", "fresh"].includes(normalizeText(value)));
  const top = splitList(source.topNotes);
  const heart = splitList(source.heartNotes ?? source.middleNotes);
  const base = splitList(source.baseNotes);
  if (family.length) attributes.scentFamilies = family;
  if (top.length) attributes.topNotes = top;
  if (heart.length) attributes.middleNotes = heart;
  if (base.length) attributes.baseNotes = base;
  for (const key of ["characterTraits", "timesOfDay", "occasionTags", "climateTags"]) {
    const values = splitList(source[key]);
    if (values.length) attributes[key] = values;
  }
  if (sourceFamilies.some(value => ["fresca", "fresco", "fresh"].includes(normalizeText(value)))) {
    attributes.characterTraits = [...new Set([...(attributes.characterTraits || []), "fresh"])];
  }
  if (attributes.intensityLevel !== undefined) attributes.intensityLevel = canonicalLevel(attributes.intensityLevel, INTENSITY_LEVELS);
  if (attributes.projectionLevel !== undefined) attributes.projectionLevel = canonicalLevel(attributes.projectionLevel, PROJECTION_LEVELS);
  if (attributes.sillageLevel !== undefined) attributes.sillageLevel = canonicalLevel(attributes.sillageLevel, SILLAGE_LEVELS);
  for (const { currency, amount } of priceEntries(product)) {
    if (Number.isFinite(amount) && amount > 0 && currency === "USD") attributes.priceUSD = amount;
    if (Number.isFinite(amount) && amount > 0 && currency === "NIO") attributes.priceNIO = amount;
  }
  return normalizeFragranceProduct({
    id: String(product.id),
    name: String(product.name),
    productType: String(product.productType),
    brand: typeof source.brand === "string" && source.brand.trim() ? source.brand.trim() : undefined,
    attributes,
  });
}
function publicCandidate(product, ranking, categories) {
  const category = categories.find(item => String(item.id) === String(product.catalogCategoryId));
  const prices = priceEntries(product);
  return {
    id: String(product.id), slug: product.slug || normalizeText(product.name).replace(/[^a-z0-9]+/gu, "-").replace(/^-+|-+$/gu, ""), name: product.name,
    productType: product.productType, categoryName: product.categoryName ?? category?.name ?? "Perfumería JB",
    classification: product.attributes?.classification ?? null,
    commercialFamily: product.attributes?.commercialFamily ?? null,
    inspiredBy: product.attributes?.inspiredBy ?? null,
    inspiredBrand: product.attributes?.inspiredBrand ?? null,
    prices, images: Array.isArray(product.images) ? product.images : [],
    score: ranking.score, coverage: ranking.coverage,
    eligibility: ranking.eligibility, reasons: ranking.reasons ?? [],
  };
}
function result(decision, text, extra = {}) {
  return {
    decision,
    explanation: { decision, text, reasons: [], performance: [],
      disclaimer: "La recomendación usa los atributos registrados en el catálogo; no certifica calidad ni garantiza el rendimiento." },
    candidates: [], filters: {}, ...extra,
  };
}
export function buildFragranceAdvice({ products = [], categories = [], message, primaryCurrency = "USD" } = {}) {
  if (typeof message !== "string" || !message.trim()) throw new TypeError("Escribí qué tipo de fragancia estás buscando.");
  if (message.length > 2000) throw new TypeError("El mensaje no debe superar los 2,000 caracteres.");
  const parsed = parseFragranceCustomerMessage(message);
  const categoryId = getRequestedCategory(message);
  const requestedProductTypes = getRequestedProductTypes(message);
  const commercial = getCommercialFilters(message);
  const inspirationReference = commercial.classification === "inspiracion"
    ? getInspirationReference(message) : null;
  const budget = parseBudget(message, primaryCurrency);
  if (parsed.needsClarification && !inspirationReference) {
    return result("needs_clarification",
      "Contame un poco más: ¿preferís un aroma fresco, dulce, floral o amaderado? También podés decirme para qué ocasión lo buscás y qué intensidad te gusta. Si buscás una Inspiración, también podés decirme el perfume original que tenés como referencia.",
      { filters: { categoryId, classification: commercial.classification, commercialFamily: commercial.commercialFamily, budget: budget ? { amount: budget.amount, currency: budget.currency } : null }, signals: parsed.signals });
  }
  if (commercial.classification === "inspiracion") {
    // Arabic/oriental is treated as an olfactory preference for Inspiration,
    // never as the original-only commercialFamily field.
    commercial.commercialFamily = null;
  }
  let candidates = products.filter(product =>
    ["published", "active"].includes(product.status) && product.categoryId === categoryId &&
    product.productType !== "perfume_set" &&
    (!requestedProductTypes || requestedProductTypes.includes(product.productType)));
  if (commercial.classification) {
    candidates = candidates.filter(product =>
      normalizeText(product.attributes?.classification) === commercial.classification);
  }
  if (commercial.commercialFamily) {
    candidates = candidates.filter(product =>
      normalizeText(product.attributes?.commercialFamily) === commercial.commercialFamily);
  }
  if (inspirationReference) {
    const reference = normalizeText(inspirationReference);
    candidates = candidates.filter(product => {
      const attributes = product.attributes ?? {};
      const inspiredBy = typeof attributes.inspiredBy === "string"
        ? normalizeText(attributes.inspiredBy) : "";
      const inspiredBrand = typeof attributes.inspiredBrand === "string"
        ? normalizeText(attributes.inspiredBrand) : "";
      // Match a complete reference identity, never a substring. This keeps
      // flankers such as "Sauvage Elixir" separate from "Sauvage".
      const exactReferences = [
        inspiredBy,
        inspiredBrand,
        inspiredBy && inspiredBrand ? inspiredBrand + " " + inspiredBy : "",
        inspiredBy && inspiredBrand ? inspiredBy + " " + inspiredBrand : "",
      ].filter(Boolean);
      return exactReferences.includes(reference);
    });
  }
  if (budget) {
    candidates = candidates.filter(product => {
      const price = getPrice(product, budget.currency);
      return price !== undefined && Number.isFinite(Number(price)) && Number(price) <= budget.amount;
    });
  }
  const explicitCurrency = /US\$|C\$|\bUSD\b|\bNIO\b|\$/iu.test(message);
  const filters = {
    categoryId, productTypes: requestedProductTypes,
    classification: commercial.classification,
    commercialFamily: commercial.commercialFamily,
    inspirationReference,
    budget: budget ? { amount: budget.amount, currency: budget.currency } : null,
    budgetCurrencySource: budget && !explicitCurrency ? "catalog_primary_currency" : null,
  };
  if (!candidates.length) {
    return result("no_catalog_candidates",
      "No encontré fragancias publicadas que cumplan esos filtros en el catálogo actual. Probá ampliar el presupuesto o quitar una clasificación.",
      { filters, signals: parsed.signals });
  }
  const normalized = [];
  const byId = new Map();
  for (const product of candidates.slice(0, 100)) {
    try {
      const mapped = mapProduct(product);
      normalized.push(mapped);
      byId.set(mapped.id, product);
    } catch {
      // Invalid or incomplete records are excluded rather than guessed.
    }
  }
  if (!normalized.length) {
    return result("no_catalog_candidates",
      "Los productos encontrados no tienen todavía los datos mínimos de formato que necesita el asesor. Revisá el tipo y la ficha de esos productos en el Admin.",
      { filters, signals: parsed.signals });
  }
  const productTypes = [...new Set(normalized.map(item => item.productType))];
  if (productTypes.length > 1) {
    return result("needs_product_type_clarification",
      "Encontré varios formatos distintos. Para no comparar productos que no son equivalentes, decime si buscás perfume, aceite/attar, body mist o decant.",
      { filters, availableFormats: productTypes, signals: parsed.signals });
  }
  const matched = inspirationReference && parsed.needsClarification
    ? {
      decision: "matched",
      ranking: normalized.map(item => ({
        id: item.id, name: item.name, score: 100, coverage: 100, eligibility: "eligible",
        reasons: ["La ficha registra como referencia " + inspirationReference + "."],
        explanation: { reasons: ["La ficha registra como referencia " + inspirationReference + "."] },
      })),
      limitations: ["La coincidencia se basa en el perfume o marca de referencia registrado; no compara todavía preferencias olfativas adicionales."],
    }
    : matchFragrances({ products: normalized, preferences: parsed.preferences, minimumMatchCoverage: 60 });
  const explanation = buildFragranceCustomerExplanation({ preferenceMatch: matched, performance: [] });
  return {
    decision: matched.decision,
    explanation,
    candidates: matched.ranking.slice(0, 3).map(item => publicCandidate(byId.get(item.id), item, categories)),
    filters, signals: parsed.signals,
    limitations: matched.limitations,
    candidateLimit: 100,
  };
}
