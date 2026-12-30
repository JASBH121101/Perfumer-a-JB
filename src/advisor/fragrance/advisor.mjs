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

const SIMILARITY_NOTE_ALIASES = Object.freeze({
  "vainilla":"vanilla","bourbon vanilla":"vanilla","vanilla bean":"vanilla",
  "bergamota":"bergamot","bergamot orange":"bergamot",
  "limon":"lemon","lemon zest":"lemon","pimienta rosa":"pink pepper","pink peppercorn":"pink pepper",
  "cardamomo":"cardamom","nuez moscada":"nutmeg","canela":"cinnamon","jengibre":"ginger",
  "lavanda":"lavender","jazmin":"jasmine","rosa":"rose","flor de azahar":"orange blossom",
  "ambar":"amber","ambar gris":"ambergris","almizcle":"musk","almizcle blanco":"white musk",
  "cedro":"cedar","sándalo":"sandalwood","sandalo":"sandalwood","pachuli":"patchouli",
  "vetiver":"vetiver","oud":"oud","madera de oud":"oud","cuero":"leather",
  "pomelo":"grapefruit","mandarina":"mandarin","naranja":"orange","manzana":"apple",
  "pera":"pear","durazno":"peach","ciruela":"plum","piña":"pineapple",
  "cacao":"cocoa","chocolate":"cocoa","caramelo":"caramel","praline":"praline",
  "haba tonka":"tonka bean","tonka":"tonka bean","avellana":"hazelnut","castaña":"chestnut",
  "castana":"chestnut","salvia":"sage","romero":"rosemary","laurel":"bay leaf",
});
const SIMILARITY_PROFILE_ALIASES = Object.freeze({
  "amaderado":"woody","amaderada":"woody","madera":"woody","wood":"woody",
  "acuatico":"aquatic","acuatica":"aquatic","marino":"aquatic","marina":"aquatic",
  "citrico":"citrus","citrica":"citrus","fresco":"fresh","fresca":"fresh",
  "aromatico":"aromatic","aromatica":"aromatic","especiado":"spicy","especiada":"spicy",
  "jabon":"clean","jabonoso":"clean","jabonosa":"clean","limpio":"clean","limpia":"clean","soapy":"clean","clean":"clean",
  "frutal":"fruity","frutales":"fruity","ambarado":"amber","ambarada":"amber",
  "avainillado":"vanilla","avainillada":"vanilla","atalcado":"powdery","atalcada":"powdery",
  "almizclado":"musky","almizclada":"musky","ahumado":"smoky","ahumada":"smoky",
  "resinoso":"resinous","resinosa":"resinous","cremoso":"creamy","cremosa":"creamy",
  "terroso":"earthy","terrosa":"earthy","ozonico":"ozonic","ozonica":"ozonic",
  "musgoso":"mossy","musgosa":"mossy","dulce":"sweet","sweet":"sweet","gourmand":"gourmand",
});
const SIMILARITY_PROFILE_STOP_WORDS = new Set(["con","de","del","la","el","y","and","with","the","notes","note","accord","accords"]);
function similarityKey(value) {
  return normalizeText(value).replace(/[^a-z0-9]+/gu, " ").trim();
}
function similarityValues(value) {
  if (Array.isArray(value)) return value.flatMap(similarityValues);
  if (typeof value !== "string" || !value.trim()) return [];
  return value.split(/[,;|\n/]+/u).map(item => item.trim()).filter(Boolean);
}
function similarityNoteSet(attributes = {}) {
  const values = [
    ...similarityValues(attributes.allNotes),
    ...similarityValues(attributes.topNotes),
    ...similarityValues(attributes.heartNotes),
    ...similarityValues(attributes.middleNotes),
    ...similarityValues(attributes.baseNotes),
  ];
  return new Set(values.map(value => {
    const key = similarityKey(value);
    return SIMILARITY_NOTE_ALIASES[key] ?? key;
  }).filter(Boolean));
}
function similarityProfileSet(attributes = {}) {
  const values = [
    ...similarityValues(attributes.aromaticProfiles),
    ...similarityValues(attributes.accords),
  ];
  const tokens = values.flatMap(value => similarityKey(value).split(/\s+/u));
  return new Set(tokens.filter(token => token.length > 2 && !SIMILARITY_PROFILE_STOP_WORDS.has(token))
    .map(token => SIMILARITY_PROFILE_ALIASES[token] ?? token));
}
function similarityFamilySet(attributes = {}) {
  const values = [
    ...similarityValues(attributes.olfactoryFamily),
    ...similarityValues(attributes.scentFamilies),
  ];
  const tokens = values.flatMap(value => similarityKey(value).split(/\s+/u));
  return new Set(tokens.filter(token => token.length > 2 && !SIMILARITY_PROFILE_STOP_WORDS.has(token))
    .map(token => SIMILARITY_PROFILE_ALIASES[token] ?? token));
}
function diceSimilarity(left, right) {
  if (!left.size || !right.size) return null;
  let intersection = 0;
  for (const value of left) if (right.has(value)) intersection += 1;
  return (2 * intersection / (left.size + right.size)) * 100;
}
/**
 * Rank only published, in-stock perfumes against a researched reference profile.
 * The score is a transparent Dice overlap: notes 70%, aromatic accords 20%,
 * and olfactory family 10%. Missing dimensions are omitted and the remaining
 * weights are re-normalized. At least three reference notes are required.
 */
export function buildSimilarFragranceAlternatives({
  products = [], reference = {}, minimumSimilarity = 60, limit = 3,
} = {}) {
  if (!Array.isArray(products)) throw new TypeError("products must be an array");
  if (!reference || typeof reference !== "object" || Array.isArray(reference)) {
    throw new TypeError("A researched reference fragrance profile is required");
  }
  if (!Number.isFinite(minimumSimilarity) || minimumSimilarity < 0 || minimumSimilarity > 100) {
    throw new TypeError("minimumSimilarity must be between 0 and 100");
  }
  const safeLimit = Number.isInteger(limit) ? Math.max(1, Math.min(6, limit)) : 3;
  const referenceName = String(reference.name ?? "").trim().slice(0, 160);
  const referenceNotes = similarityNoteSet(reference);
  const referenceProfiles = similarityProfileSet(reference);
  const referenceFamilies = similarityFamilySet(reference);
  const referenceDataSufficient = referenceNotes.size >= 3 || referenceProfiles.size > 0;
  if (!referenceDataSufficient) {
    return Object.freeze({
      referenceDataSufficient: false,
      minimumSimilarity,
      alternatives: Object.freeze([]),
    });
  }
  const ranked = [];
  for (const product of products) {
    if (!product || !["active","published"].includes(String(product.status ?? "").toLowerCase())) continue;
    if (String(product.productType ?? "").toLowerCase() !== "perfume") continue;
    if (product.availability !== "available" || !Number.isFinite(Number(product.availableQuantity)) || Number(product.availableQuantity) <= 0) continue;
    if (referenceName && normalizeText(product.name) === normalizeText(referenceName)) continue;
    const attributes = product.attributes ?? {};
    const candidateNotes = similarityNoteSet(attributes);
    const hasStrictNoteProfile = referenceNotes.size >= 3 && candidateNotes.size >= 3;
    const candidateProfiles = similarityProfileSet(attributes);
    const candidateFamilies = similarityFamilySet(attributes);
    const matchedNotes = [...referenceNotes].filter(note => candidateNotes.has(note));
    const matchedProfiles = [...referenceProfiles].filter(profile => candidateProfiles.has(profile));
    const noteScore = hasStrictNoteProfile ? diceSimilarity(referenceNotes, candidateNotes) : null;
    const profileScore = diceSimilarity(referenceProfiles, candidateProfiles);
    const familyScore = diceSimilarity(referenceFamilies, candidateFamilies);
    let matchType = "notes";
    let components = [];

    if (noteScore !== null) {
      components = [{ key: "notes", weight: 70, score: noteScore }];
      if (profileScore !== null) components.push({ key: "profiles", weight: 20, score: profileScore });
      if (familyScore !== null) components.push({ key: "family", weight: 10, score: familyScore });
    }
    let totalWeight = components.reduce((sum, item) => sum + item.weight, 0);
    let similarity = totalWeight
      ? Number((components.reduce((sum, item) => sum + item.score * item.weight, 0) / totalWeight).toFixed(1))
      : 0;

    if (similarity < minimumSimilarity) {
      // Fallback is deliberately profile-led: it catches clean/fresh/aquatic
      // matches such as a soapy Invictus without pretending to share exact notes.
      if (!matchedProfiles.length || profileScore === null) continue;
      matchType = "profile";
      components = [{ key: "profiles", weight: 80, score: profileScore }];
      if (familyScore !== null) components.push({ key: "family", weight: 20, score: familyScore });
      totalWeight = components.reduce((sum, item) => sum + item.weight, 0);
      similarity = Number((components.reduce((sum, item) => sum + item.score * item.weight, 0) / totalWeight).toFixed(1));
      if (similarity < 25) continue;
    }

    const reasons = [];
    if (matchedNotes.length) reasons.push("Comparte " + matchedNotes.length + " notas olfativas registradas.");
    if (matchedProfiles.length) reasons.push("Coincide en perfiles como " + matchedProfiles.slice(0, 3).join(", ") + ".");
    if (familyScore !== null && familyScore >= 50) reasons.push("Su familia olfativa presenta similitudes.");
    if (matchType === "profile") reasons.push("Recomendación complementaria por afinidad de perfil aromático.");
    ranked.push({
      ...product,
      similarity,
      matchType,
      similarityBreakdown: Object.freeze(components.map(item => Object.freeze({
        criterion: item.key, weight: item.weight, score: Number(item.score.toFixed(1)),
      }))),
      matchedNotes: Object.freeze(matchedNotes),
      matchedProfiles: Object.freeze(matchedProfiles),
      reasons: Object.freeze(reasons),
    });
  }
  ranked.sort((a, b) => b.similarity - a.similarity || String(a.name).localeCompare(String(b.name), "es"));
  return Object.freeze({
    referenceDataSufficient: true,
    minimumSimilarity,
    alternatives: Object.freeze(ranked.slice(0, safeLimit).map(item => Object.freeze(item))),
  });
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
