const OLFACTORY_NOTE_FIELDS = Object.freeze(["topNotes", "heartNotes", "baseNotes"]);
const FIELD_EVIDENCE_STATUSES = new Set(["verified", "cross_checked", "reported"]);
const ALL_EVIDENCE_STATUSES = new Set(["verified", "cross_checked", "reported", "unconfirmed", "not_found", "unavailable"]);
const JBAE_LIBRARY_KEY = "maison-jb:jbae-library:v1";
const JBAE_LIBRARY_VERSION = 1;
const JBAE_LIBRARY_MAX_ENTRIES = 60;
const JBAE_LIBRARY_MAX_BYTES = 180000;
const JBAE_LIBRARY_TTL_MS = 90 * 24 * 60 * 60 * 1000;

function cleanText(value, maxLength = 240) {
  if (typeof value !== "string") return "";
  return value.trim().replace(/\s+/gu, " ").slice(0, maxLength);
}

function normalizeKey(value) {
  return cleanText(String(value ?? ""), 160)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/gu, "")
    .toLocaleLowerCase("es-NI");
}

function cleanNotes(value, maxItems = 24) {
  const values = Array.isArray(value)
    ? value
    : typeof value === "string"
      ? value.split(/\r\n?|\n|[;,|·]/u)
      : [];
  const seen = new Set();
  return values.map(item => cleanText(item, 80)).filter(item => {
    if (!item) return false;
    const key = normalizeKey(item);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  }).slice(0, maxItems);
}

function canonicalCommercialFamily(value) {
  const key = normalizeKey(value);
  const families = new Map([
    ["arabe", "Árabe"], ["arab", "Árabe"], ["arabic", "Árabe"],
    ["disenador", "Diseñador"], ["designer", "Diseñador"], ["design", "Diseñador"],
    ["nicho", "Nicho"], ["niche", "Nicho"],
  ]);
  return families.get(key) || "";
}

function normalizeSource(source, fallback = {}) {
  const value = source && typeof source === "object" && !Array.isArray(source) ? source : {};
  return Object.freeze({
    name: cleanText(value.name ?? value.label ?? fallback.name ?? fallback.label, 120),
    url: cleanText(value.url ?? fallback.url, 500),
    attribution: cleanText(value.attribution ?? fallback.attribution, 240),
    license: cleanText(value.license ?? fallback.license, 80),
    licenseUrl: cleanText(value.licenseUrl ?? fallback.licenseUrl, 500),
    notice: cleanText(value.notice ?? fallback.notice, 500),
  });
}

function normalizeFieldEvidence(raw, fallbackSource) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const status = cleanText(raw.status ?? raw.evidenceStatus, 40).toLowerCase();
  if (!ALL_EVIDENCE_STATUSES.has(status)) return null;
  return Object.freeze({
    status,
    confidence: Number.isFinite(Number(raw.confidence)) && Number(raw.confidence) >= 0 && Number(raw.confidence) <= 1
      ? Number(raw.confidence) : null,
    source: normalizeSource(raw.source, fallbackSource),
    note: cleanText(raw.note ?? raw.rationale, 240),
  });
}

function readFieldEvidence(input, attributes, key, fallbackSource) {
  const fieldMaps = [
    input.fieldEvidence,
    input.evidence?.fields,
    input.evidence?.fieldEvidence,
    attributes.fieldEvidence,
  ];
  for (const map of fieldMaps) {
    if (!map || typeof map !== "object" || Array.isArray(map)) continue;
    const aliases = key === "heartNotes" ? ["heartNotes", "middleNotes", "heart", "middle_notes"]
      : key === "olfactoryFamily" ? ["olfactoryFamily", "family", "scentFamily"]
      : [key];
    for (const alias of aliases) {
      const evidence = normalizeFieldEvidence(map[alias], fallbackSource);
      if (evidence) return evidence;
    }
  }
  return null;
}

function hasFieldEvidence(match, key) {
  return FIELD_EVIDENCE_STATUSES.has(match?.fieldEvidence?.[key]?.status);
}

function normalizeBoundedMetric(value, minimum, maximum) {
  const number = typeof value === "number" ? value : Number(value);
  return Number.isFinite(number) && number >= minimum && number <= maximum ? number : null;
}

function normalizeListField(value, maxItems = 8) {
  return cleanNotes(value, maxItems);
}

/**
 * Maps only claims explicitly returned by JBAE into an editable proposal.
 * Original-perfume concentration/version remain reference metadata and are never
 * written into the concentration of the product MAISON JB is selling.
 */
export function normalizeJbaeFragranceMatch(input, index = 0) {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;
  const nested = input.product ?? input.perfume ?? input.fragrance ?? input;
  const value = input.value && typeof input.value === "object" && !Array.isArray(input.value)
    ? input.value : {};
  const attributes = nested.attributes ?? nested.profile ?? input.attributes ?? value.attributes ?? value;
  const pyramid = attributes.pyramid ?? value.pyramid ?? {};
  const name = cleanText(nested.name ?? input.name ?? value.name ?? value.identity, 160);
  const brand = cleanText(nested.brand ?? nested.house ?? input.brand ?? input.house ?? value.brand ?? value.house, 120);
  if (!name || !brand) return null;

  const rawSource = input.evidence?.source ?? input.source ?? value.source ?? {};
  const source = normalizeSource(rawSource);
  const rawStatus = cleanText(input.evidence?.status ?? input.status ?? "unconfirmed", 40).toLowerCase();
  const evidenceStatus = ALL_EVIDENCE_STATUSES.has(rawStatus) ? rawStatus : "unconfirmed";
  const confidence = Number(input.evidence?.confidence ?? input.confidence);
  const fieldKeys = [
    "olfactoryFamily", "topNotes", "heartNotes", "baseNotes", "commercialFamily",
    "characterTraits", "intensityLevel", "projectionLevel", "sillageLevel", "timesOfDay", "climateTags",
  ];
  const fieldEvidence = Object.fromEntries(fieldKeys.map(key => [
    key, readFieldEvidence(input, attributes, key, rawSource),
  ]));

  const notes = {
    topNotes: cleanNotes(attributes.topNotes ?? attributes.top_notes ?? pyramid.top ?? value.topNotes),
    heartNotes: cleanNotes(attributes.heartNotes ?? attributes.middleNotes ?? attributes.heart_notes ?? attributes.middle_notes ?? pyramid.heart ?? value.heartNotes),
    baseNotes: cleanNotes(attributes.baseNotes ?? attributes.base_notes ?? pyramid.base ?? value.baseNotes),
  };
  const olfactoryFamily = cleanText(attributes.olfactoryFamily ?? attributes.scentFamily ?? attributes.family ?? attributes.scent_family ?? nested.family ?? value.family, 100);
  const commercialFamily = canonicalCommercialFamily(attributes.commercialFamily ?? attributes.brandFamily ?? value.commercialFamily);
  const characterTraits = normalizeListField(attributes.characterTraits ?? attributes.character_traits ?? value.characterTraits);
  const intensityLevel = cleanText(attributes.intensityLevel ?? attributes.intensity ?? value.intensityLevel, 40);
  const projectionLevel = cleanText(attributes.projectionLevel ?? attributes.projection ?? value.projectionLevel, 40);
  const sillageLevel = cleanText(attributes.sillageLevel ?? attributes.sillage ?? value.sillageLevel, 40);
  const timesOfDay = normalizeListField(attributes.timesOfDay ?? attributes.occasionTags ?? attributes.occasions ?? value.timesOfDay);
  const climateTags = normalizeListField(attributes.climateTags ?? attributes.climate ?? value.climateTags);
  const performanceSource = attributes.performance ?? nested.performance ?? input.performance ?? value.performance ?? {};
  const performance = Object.freeze({
    longevityHours: normalizeBoundedMetric(attributes.longevityHours ?? attributes.durationHours ?? performanceSource.longevityHours ?? performanceSource.durationHours ?? value.longevityHours, 0.25, 100),
    projectionDurationMinHours: normalizeBoundedMetric(attributes.projectionDurationMinHours ?? performanceSource.projectionDurationMinHours ?? value.projectionDurationMinHours, 0, 100),
    projectionDurationMaxHours: normalizeBoundedMetric(attributes.projectionDurationMaxHours ?? performanceSource.projectionDurationMaxHours ?? value.projectionDurationMaxHours, 0, 100),
    projectionMeters: normalizeBoundedMetric(attributes.projectionMeters ?? performanceSource.projectionMeters ?? value.projectionMeters, 0, 100),
  });

  return Object.freeze({
    id: cleanText(input.candidateId ?? input.id ?? nested.id, 240) || "match-" + index,
    name,
    brand,
    version: cleanText(attributes.version ?? nested.version ?? input.version ?? value.version, 100),
    edition: cleanText(attributes.edition ?? nested.edition ?? input.edition ?? value.edition, 100),
    concentration: cleanText(attributes.concentration ?? nested.concentration ?? input.concentration ?? value.concentration, 40),
    olfactoryFamily,
    commercialFamily,
    characterTraits: Object.freeze(characterTraits),
    intensityLevel,
    projectionLevel,
    sillageLevel,
    timesOfDay: Object.freeze(timesOfDay),
    climateTags: Object.freeze(climateTags),
    performance,
    ...notes,
    evidenceStatus,
    confidence: Number.isFinite(confidence) && confidence >= 0 && confidence <= 1 ? confidence : null,
    source,
    fieldEvidence: Object.freeze(fieldEvidence),
  });
}

export function buildJbaeCommercialDescription(match) {
  if (!match || typeof match !== "object") return "";
  const family = cleanText(match.olfactoryFamily, 100);
  const top = cleanNotes(match.topNotes, 3);
  const heart = cleanNotes(match.heartNotes, 3);
  const base = cleanNotes(match.baseNotes, 3);
  if (!family && !top.length && !heart.length && !base.length) return "";
  const sentences = [];
  if (family) sentences.push("Fragancia de perfil " + family.toLocaleLowerCase("es-NI") + ".");
  if (top.length) sentences.push("Su salida presenta " + top.join(", ") + ".");
  if (heart.length) sentences.push("En el corazón aparecen " + heart.join(", ") + ".");
  if (base.length) sentences.push("El fondo reúne " + base.join(", ") + ".");
  return sentences.join(" ").slice(0, 900);
}

export function buildJbaeFragranceFieldPatch(match) {
  if (!match || typeof match !== "object") throw new TypeError("A selected JBAE match is required");
  const patch = {};
  if (match.name) patch.inspiredBy = cleanText(match.name, 160);
  if (match.brand) patch.inspiredBrand = cleanText(match.brand, 120);
  if (match.olfactoryFamily) patch.olfactoryFamily = cleanText(match.olfactoryFamily, 100);
  for (const field of OLFACTORY_NOTE_FIELDS) {
    const notes = cleanNotes(match[field]);
    if (notes.length) patch[field] = notes.join("\n");
  }
  if (hasFieldEvidence(match, "commercialFamily") && match.commercialFamily) {
    patch.commercialFamily = match.commercialFamily;
  }
  if (hasFieldEvidence(match, "characterTraits") && match.characterTraits?.length) {
    patch.characterTraits = match.characterTraits.join(", ");
  }
  for (const field of ["intensityLevel", "projectionLevel", "sillageLevel"]) {
    if (hasFieldEvidence(match, field) && match[field]) patch[field] = cleanText(match[field], 40);
  }
  for (const field of ["timesOfDay", "climateTags"]) {
    if (hasFieldEvidence(match, field) && match[field]?.length) patch[field] = match[field].join(", ");
  }
  const generatedDescription = buildJbaeCommercialDescription(match);
  if (generatedDescription) patch.description = generatedDescription;
  return Object.freeze(patch);
}

function getStorage(storage) {
  if (storage !== undefined) return storage;
  try { return globalThis.localStorage ?? null; } catch { return null; }
}

function makeLookupKey(query, brand = "") {
  const normalizedQuery = normalizeKey(query);
  const normalizedBrand = normalizeKey(brand);
  return normalizedQuery.length >= 2 ? normalizedQuery + "|" + normalizedBrand : "";
}

function readLibraryEntries(storage, now = Date.now()) {
  const target = getStorage(storage);
  if (!target || typeof target.getItem !== "function") return [];
  try {
    const parsed = JSON.parse(target.getItem(JBAE_LIBRARY_KEY) || "null");
    if (!parsed || parsed.version !== JBAE_LIBRARY_VERSION || !Array.isArray(parsed.entries)) return [];
    return parsed.entries.filter(entry =>
      entry && typeof entry.key === "string" &&
      Number.isFinite(entry.storedAt) && entry.storedAt <= now &&
      now - entry.storedAt <= JBAE_LIBRARY_TTL_MS &&
      Array.isArray(entry.matches) && entry.matches.length > 0
    ).slice(0, JBAE_LIBRARY_MAX_ENTRIES);
  } catch {
    return [];
  }
}

/**
 * Small, browser-local cache of source-attributed JBAE responses.
 * No credentials, product records, stock, prices or customer data are stored.
 */
export function findJbaeLibraryEntry(query, brand = "", { storage, now = Date.now() } = {}) {
  const key = makeLookupKey(query, brand);
  if (!key) return null;
  const entry = readLibraryEntries(storage, now).find(item => item.key === key);
  if (!entry) return null;
  return Object.freeze({
    query: entry.query,
    brand: entry.brand,
    storedAt: entry.storedAt,
    matches: Object.freeze(entry.matches.map((match, index) => normalizeJbaeFragranceMatch(match, index)).filter(Boolean)),
  });
}

export function saveJbaeLibraryEntry(query, brand, matches, { storage, now = Date.now() } = {}) {
  const target = getStorage(storage);
  const key = makeLookupKey(query, brand);
  if (!target || typeof target.setItem !== "function" || !key || !Array.isArray(matches) || !matches.length) return false;
  const normalizedMatches = matches.map((match, index) => normalizeJbaeFragranceMatch(match, index)).filter(Boolean).slice(0, 6);
  if (!normalizedMatches.length) return false;
  const entries = readLibraryEntries(target, now).filter(item => item.key !== key);
  entries.unshift({
    key,
    query: cleanText(query, 120),
    brand: cleanText(brand, 80),
    storedAt: now,
    matches: normalizedMatches,
  });
  let payload = JSON.stringify({ version: JBAE_LIBRARY_VERSION, entries: entries.slice(0, JBAE_LIBRARY_MAX_ENTRIES) });
  while (payload.length > JBAE_LIBRARY_MAX_BYTES && entries.length > 1) {
    entries.pop();
    payload = JSON.stringify({ version: JBAE_LIBRARY_VERSION, entries });
  }
  try {
    target.setItem(JBAE_LIBRARY_KEY, payload);
    return true;
  } catch {
    return false;
  }
}

export function clearJbaeLibrary({ storage } = {}) {
  const target = getStorage(storage);
  if (!target || typeof target.removeItem !== "function") return false;
  try {
    target.removeItem(JBAE_LIBRARY_KEY);
    return true;
  } catch {
    return false;
  }
}
