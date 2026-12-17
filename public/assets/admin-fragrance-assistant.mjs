const OLFACTORY_NOTE_FIELDS = Object.freeze(["topNotes", "heartNotes", "baseNotes"]);
const OCCASION_OPTIONS = Object.freeze([
  "Diario",
  "Oficina / Trabajo",
  "Salida nocturna",
  "Fiesta / Eventos",
  "Cita romántica",
  "Formal / Ocasión especial",
  "Casual / Fin de semana",
  "Gimnasio / Actividad deportiva",
]);
const AROMATIC_PROFILE_MAP = new Map([
  ["citrus", "Cítrico"], ["citrusy", "Cítrico"], ["citrico", "Cítrico"], ["citrica", "Cítrico"],
  ["gourmand", "Gourmand"], ["sweet", "Dulce"], ["dulce", "Dulce"],
  ["woody", "Amaderado"], ["wood", "Amaderado"], ["amaderado", "Amaderado"], ["amaderada", "Amaderado"],
  ["aromatic", "Aromático"], ["aromatica", "Aromático"],
  ["fresh", "Fresco"], ["fresca", "Fresco"], ["fresco", "Fresco"],
  ["aquatic", "Acuático"], ["aquatic notes", "Acuático"], ["marine", "Acuático"], ["acuatico", "Acuático"],
  ["spicy", "Especiado"], ["warm spicy", "Especiado"], ["especiado", "Especiado"],
  ["floral", "Floral"], ["fruity", "Frutal"], ["frutal", "Frutal"],
  ["vanilla", "Avainillado"], ["vanillic", "Avainillado"], ["vainilla", "Avainillado"],
  ["amber", "Ambarado"], ["ambery", "Ambarado"], ["ambarado", "Ambarado"],
  ["powdery", "Atalcado"], ["atalcado", "Atalcado"],
  ["leather", "Cuero"], ["leathery", "Cuero"], ["cuero", "Cuero"],
  ["musky", "Almizclado"], ["musk", "Almizclado"], ["almizclado", "Almizclado"],
]);

function cleanText(value, maxLength = 240) {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, maxLength);
}

function normalizeKey(value) {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/gu, "")
    .toLocaleLowerCase("es-NI")
    .replace(/[^a-z0-9]+/gu, " ")
    .trim();
}

const COMMERCIAL_FAMILY_RULES = Object.freeze([
  Object.freeze({
    id: "brand-family:arabic:v1",
    value: "Árabe",
    aliases: Object.freeze([
      "Lattafa", "Afnan", "Armaf", "Rasasi", "Ajmal", "Swiss Arabian",
      "Al Haramain", "Maison Alhambra", "Fragrance World", "Paris Corner",
      "Ard Al Zaafaran", "Khadlaj", "Zimaya", "Nusuk", "Arabiyat",
    ]),
    sourceName: "MAISON JB · Registro curado de marcas",
    sourceUrl: "https://lattafa.com/about-us/",
    rationale: "Marca reconocida en la regla comercial Árabe. La referencia oficial de Lattafa declara herencia emiratí y establecimiento en EAU.",
  }),
  Object.freeze({
    id: "brand-family:designer:v1",
    value: "Diseñador",
    aliases: Object.freeze([
      "Chanel", "Dior", "Gucci", "Prada", "Yves Saint Laurent", "YSL",
      "Giorgio Armani", "Armani", "Versace", "Dolce & Gabbana", "Dolce&Gabbana",
      "Givenchy", "Valentino", "Rabanne", "Paco Rabanne", "Burberry",
      "Carolina Herrera", "Jean Paul Gaultier", "Hugo Boss", "Calvin Klein",
      "Bvlgari", "Lancôme", "Tom Ford", "Coach", "Lacoste", "Mercedes-Benz",
    ]),
    sourceName: "MAISON JB · Registro curado de marcas",
    sourceUrl: "",
    rationale: "Clasificación editorial de una casa de moda/diseñador. No se deduce de notas ni de la familia olfativa.",
  }),
  Object.freeze({
    id: "brand-family:niche:v1",
    value: "Nicho",
    aliases: Object.freeze([
      "Creed", "Xerjoff", "Amouage", "Parfums de Marly", "Maison Francis Kurkdjian",
      "MFK", "Byredo", "Le Labo", "Diptyque", "Frédéric Malle", "Frederic Malle",
      "Initio", "Initio Parfums Privés", "Nishane", "BDK Parfums", "Kilian",
      "Kilian Paris", "Memo Paris", "Roja", "Roja Parfums", "Clive Christian",
      "Tiziana Terenzi", "Mancera", "Montale", "Orto Parisi", "Nasomatto",
      "Serge Lutens", "Penhaligon's", "The House of Oud", "Ormonde Jayne",
      "Vilhelm Parfumerie",
    ]),
    sourceName: "MAISON JB · Registro curado de marcas",
    sourceUrl: "",
    rationale: "Clasificación editorial de una casa de perfumería nicho. No se deduce de notas ni de la familia olfativa.",
  }),
]);

function resolveCommercialFamily(brand) {
  const normalizedBrand = normalizeKey(brand);
  if (!normalizedBrand) return null;
  const rule = COMMERCIAL_FAMILY_RULES.find(item =>
    item.aliases.some(alias => normalizeKey(alias) === normalizedBrand),
  );
  if (!rule) return null;
  const isLattafaOfficialReference =
    rule.id === "brand-family:arabic:v1" && normalizedBrand === "lattafa";
  return Object.freeze({
    value: rule.value,
    ruleId: rule.id,
    sourceName: rule.sourceName,
    sourceUrl: isLattafaOfficialReference ? rule.sourceUrl : "",
    rationale: isLattafaOfficialReference
      ? rule.rationale
      : "Clasificación editorial registrada por MAISON JB. No es una afirmación del proveedor ni una propiedad deducida de las notas; requiere revisión del propietario.",
    status: "curated_rule",
  });
}

function cleanList(value, maxItems = 24, maxLength = 80) {
  const values = Array.isArray(value)
    ? value
    : typeof value === "string"
      ? value.split(/\r\n?|\n|[;,|·]/u)
      : [];
  const seen = new Set();
  return values.map(item => cleanText(String(item ?? ""), maxLength)).filter(item => {
    if (!item) return false;
    const key = normalizeKey(item);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  }).slice(0, maxItems);
}

function cleanNotes(value) {
  return cleanList(value, 24, 80);
}

function normalizeAudience(value) {
  const key = normalizeKey(value);
  if (/\b(unisex|all genders|para todos)\b/u.test(key)) return "Unisex";
  if (/\b(female|feminine|women|woman|mujer|femenino)\b/u.test(key)) return "Mujer";
  if (/\b(male|masculine|men|man|hombre|masculino)\b/u.test(key)) return "Hombre";
  return "";
}

function normalizeConcentration(value) {
  const key = normalizeKey(value);
  if (["parfum", "pure parfum", "perfume"].includes(key)) return "Parfum";
  if (/\b(extrait|extrait de parfum|pure extract)\b/u.test(key)) return "Extrait";
  if (/\b(eau de parfum|edp)\b/u.test(key)) return "EDP";
  if (/\b(eau de toilette|edt)\b/u.test(key)) return "EDT";
  if (/\b(eau de cologne|edc)\b/u.test(key)) return "EDC";
  if (/\b(eau fraiche|eau fraiche)\b/u.test(key)) return "Eau Fraîche";
  if (/\b(perfume oil|attar oil|aceite perfumado)\b/u.test(key)) return "Aceite perfumado";
  return "";
}

function normalizeProjection(value) {
  const key = normalizeKey(value);
  if (!key || /\b(reported|unconfirmed|unknown|not available|n a)\b/u.test(key)) return "";
  if (/\b(very strong|very high|beast mode|muy alta|muy alto)\b/u.test(key)) return "Muy alta";
  if (/\b(strong|high|alta|alto|powerful)\b/u.test(key)) return "Alta";
  if (/\b(moderate|moderada|moderado|medium|average)\b/u.test(key)) return "Moderada";
  if (/\b(intimate|close|skin scent|low|soft|cercana|baja|suave)\b/u.test(key)) return "Cercana";
  return "";
}

function normalizeIntensity(value) {
  const key = normalizeKey(value);
  if (!key || /\b(reported|unconfirmed|unknown|not available|n a)\b/u.test(key)) return "";
  if (/\b(very intense|very strong|very high|muy intensa|muy intenso)\b/u.test(key)) return "Muy intensa";
  if (/\b(intense|strong|high|intensa|intenso|alta|alto)\b/u.test(key)) return "Intensa";
  if (/\b(moderate|medium|moderada|moderado|media|medio)\b/u.test(key)) return "Moderada";
  if (/\b(soft|light|mild|suave|baja|bajo)\b/u.test(key)) return "Suave";
  return "";
}

function normalizeSillage(value) {
  const key = normalizeKey(value);
  if (!key || /\b(reported|unconfirmed|unknown|not available|n a)\b/u.test(key)) return "";
  if (/\b(very strong|very high|beast mode|muy alta|muy alto)\b/u.test(key)) return "Muy alta";
  if (/\b(strong|high|heavy|alta|alto|fuerte)\b/u.test(key)) return "Alta";
  if (/\b(moderate|medium|moderada|moderado|media|medio)\b/u.test(key)) return "Moderada";
  if (/\b(low|soft|light|subtle|baja|bajo|suave|discreta)\b/u.test(key)) return "Baja";
  return "";
}

function normalizeLongevityOption(value) {
  const key = normalizeKey(value).replace(/\b(hours|hour|hrs|hr|horas|hora)\b/gu, "").trim();
  if (/\b(10\+|10 plus|10 or more)\b/u.test(key)) return "10+ horas";
  if (/\b8\s*(?:(?:to|-)\s*|\s+)10\b/u.test(key)) return "8–10 horas";
  if (/\b6\s*(?:(?:to|-)\s*|\s+)8\b/u.test(key)) return "6–8 horas";
  if (/\b4\s*(?:(?:to|-)\s*|\s+)6\b/u.test(key)) return "4–6 horas";
  return "";
}

const OCCASION_MAP = new Map([
  ["diario", "Diario"], ["daily", "Diario"], ["day", "Diario"], ["daytime", "Diario"],
  ["office", "Oficina / Trabajo"], ["work", "Oficina / Trabajo"], ["business", "Oficina / Trabajo"],
  ["night", "Salida nocturna"], ["night out", "Salida nocturna"], ["evening", "Salida nocturna"],
  ["party", "Fiesta / Eventos"], ["event", "Fiesta / Eventos"], ["events", "Fiesta / Eventos"],
  ["date", "Cita romántica"], ["date night", "Cita romántica"], ["romantic date", "Cita romántica"], ["romantic evening", "Cita romántica"], ["cita", "Cita romántica"],
  ["formal", "Formal / Ocasión especial"], ["special occasion", "Formal / Ocasión especial"],
  ["casual", "Casual / Fin de semana"], ["weekend", "Casual / Fin de semana"],
  ["gym", "Gimnasio / Actividad deportiva"], ["sport", "Gimnasio / Actividad deportiva"], ["sporty", "Gimnasio / Actividad deportiva"],
]);
const SEASON_MAP = new Map([
  ["spring", "Primavera"], ["primavera", "Primavera"],
  ["summer", "Verano"], ["verano", "Verano"],
  ["autumn", "Otoño"], ["fall", "Otoño"], ["otono", "Otoño"],
  ["winter", "Invierno"], ["invierno", "Invierno"],
]);

function mapKnownValues(values, mapping) {
  const result = [];
  const seen = new Set();
  for (const raw of cleanList(values, 24, 100)) {
    const key = normalizeKey(raw);
    const mapped = mapping.get(key);
    if (!mapped || seen.has(mapped)) continue;
    seen.add(mapped);
    result.push(mapped);
  }
  return result;
}

function normalizeProfiles(accords, family) {
  const raw = [...cleanList(accords, 24, 100), ...cleanList(family, 4, 100)];
  const result = [];
  const seen = new Set();
  for (const value of raw) {
    const key = normalizeKey(value);
    const direct = AROMATIC_PROFILE_MAP.get(key);
    if (direct && !seen.has(direct)) {
      seen.add(direct);
      result.push(direct);
      continue;
    }
    for (const [alias, label] of AROMATIC_PROFILE_MAP) {
      if (key === alias || key.includes(" " + alias) || key.startsWith(alias + " ") || key.endsWith(" " + alias)) {
        if (!seen.has(label)) {
          seen.add(label);
          result.push(label);
        }
      }
    }
  }
  // Admin requires at least two selections for aromaticProfiles.
  return result.length >= 2 ? result.slice(0, 4) : [];
}

const FIELD_EVIDENCE_STATUSES = new Set([
  "verified", "cross_checked", "reported", "unconfirmed", "not_found",
  "unavailable", "conflict", "inferred", "invalid_response",
  "not_reported", "value_without_field_evidence",
]);
const BLOCKED_FIELD_EVIDENCE_STATUSES = new Set([
  "not_found", "unavailable", "conflict", "invalid_response", "unrecognized_status",
]);

function hasEvidenceValue(value) {
  if (typeof value === "string") return Boolean(value.trim());
  if (typeof value === "number") return Number.isFinite(value);
  if (typeof value === "boolean") return true;
  if (Array.isArray(value)) return value.some(hasEvidenceValue);
  return Boolean(value && typeof value === "object" && Object.keys(value).length);
}

function normalizeEvidenceValue(value) {
  if (typeof value === "string") return cleanText(value, 320);
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "boolean") return value;
  if (Array.isArray(value)) {
    return value.slice(0, 12).map(item => cleanText(String(item ?? ""), 120)).filter(Boolean);
  }
  return undefined;
}

const EVIDENCE_SOURCE_TYPES = Object.freeze({
  official: Object.freeze(["official", "manufacturer", "brand_owner", "first_party", "primary_source", "official_catalog"]),
  secondary: Object.freeze(["database", "licensed_database", "aggregator", "secondary", "secondary_database"]),
  community: Object.freeze(["community", "user_generated", "forum", "community_database"]),
});
const FIELD_FRESHNESS_MAX_AGE_DAYS = Object.freeze({
  identity: 730, house: 730, concentration: 730,
  family: 730, topNotes: 730, heartNotes: 730, baseNotes: 730, accords: 730,
  audience: 365, character: 365, occasions: 365, seasons: 365,
  intensity: 365, longevity: 365, projection: 365, sillage: 365,
});
const RESEARCH_CACHE_VERSION = "maison-jbae-session-v1";
const RESEARCH_CACHE_PREFIX = "maison-jbae:research:v1:";
const RESEARCH_CACHE_MATCH_TTL_MS = 15 * 60 * 1000;
const RESEARCH_CACHE_EMPTY_TTL_MS = 2 * 60 * 1000;
const RESEARCH_CACHE_MAX_ENTRIES = 20;

function normalizeDeclaredSourceType(value) {
  return cleanText(value, 40).toLowerCase().replace(/[\\s-]+/gu, "_");
}

/**
 * Source priority uses only the explicit source.type supplied with evidence.
 * It does not verify a domain or promote a source based on its display name.
 */
export function classifyJbaeEvidenceSource(source) {
  const type = normalizeDeclaredSourceType(
    source && typeof source === "object" ? source.type : source,
  );
  if (EVIDENCE_SOURCE_TYPES.official.includes(type)) {
    return Object.freeze({
      tier: "official_declared",
      rank: 1,
      label: "Fuente oficial / primaria declarada",
      caveat: "Clasificación declarada por el proveedor; el dominio no se ha verificado automáticamente.",
    });
  }
  if (EVIDENCE_SOURCE_TYPES.secondary.includes(type)) {
    return Object.freeze({
      tier: "secondary_declared",
      rank: 2,
      label: "Base de datos / agregador declarado",
      caveat: "Fuente secundaria declarada; no equivale a confirmación del fabricante.",
    });
  }
  if (EVIDENCE_SOURCE_TYPES.community.includes(type)) {
    return Object.freeze({
      tier: "community_declared",
      rank: 3,
      label: "Fuente comunitaria declarada",
      caveat: "Dato comunitario; requiere contraste antes de considerarse fiable.",
    });
  }
  return Object.freeze({
    tier: "unclassified",
    rank: 99,
    label: "Tipo de fuente no declarado",
    caveat: "No hay tipo de fuente suficiente para priorizarla.",
  });
}

export function evaluateJbaeEvidenceFreshness(field, observedAt, now = Date.now()) {
  const maxAgeDays = FIELD_FRESHNESS_MAX_AGE_DAYS[field] ?? 365;
  const timestamp = typeof observedAt === "string" && observedAt.trim()
    ? Date.parse(observedAt)
    : NaN;
  if (!observedAt || !String(observedAt).trim()) {
    return Object.freeze({ status: "unknown", ageDays: null, maxAgeDays, label: "Antigüedad desconocida" });
  }
  if (!Number.isFinite(timestamp)) {
    return Object.freeze({ status: "invalid_timestamp", ageDays: null, maxAgeDays, label: "Fecha de evidencia inválida" });
  }
  const ageMs = now - timestamp;
  if (ageMs < -5 * 60 * 1000) {
    return Object.freeze({ status: "future_timestamp", ageDays: null, maxAgeDays, label: "Fecha futura; revisar reloj de origen" });
  }
  const ageDays = Math.max(0, ageMs) / 86_400_000;
  if (ageDays > maxAgeDays) {
    return Object.freeze({ status: "stale", ageDays: Math.floor(ageDays), maxAgeDays, label: "Evidencia caducada" });
  }
  if (ageDays > maxAgeDays / 2) {
    return Object.freeze({ status: "aging", ageDays: Math.floor(ageDays), maxAgeDays, label: "Evidencia próxima a caducar" });
  }
  return Object.freeze({ status: "fresh", ageDays: Math.floor(ageDays), maxAgeDays, label: "Evidencia vigente" });
}

function normalizeEvidenceSource(input) {
  const source = input && typeof input === "object" && !Array.isArray(input) ? input : {};
  const type = cleanText(source.type, 40);
  return Object.freeze({
    name: cleanText(source.name ?? source.label, 120),
    type,
    priority: classifyJbaeEvidenceSource({ type }),
    url: cleanText(source.url, 500),
    attribution: cleanText(source.attribution, 240),
    license: cleanText(source.license, 120),
    licenseUrl: cleanText(source.licenseUrl, 500),
    notice: cleanText(source.notice, 500),
  });
}

function normalizeEvidenceAlternative(input, { field = "", now = Date.now() } = {}) {
  const candidate = input && typeof input === "object" && !Array.isArray(input)
    ? input : { value: input };
  const value = normalizeEvidenceValue(candidate.value);
  if (value === undefined) return null;
  const confidence = candidate.confidence === undefined || candidate.confidence === null ? NaN : Number(candidate.confidence);
  const source = normalizeEvidenceSource(candidate.source);
  const observedAt = cleanText(candidate.observedAt, 80);
  return Object.freeze({
    value,
    confidence: Number.isFinite(confidence) && confidence >= 0 && confidence <= 1 ? confidence : null,
    observedAt,
    freshness: evaluateJbaeEvidenceFreshness(field, observedAt, now),
    source,
  });
}

export function buildJbaeResearchCacheKey(query, brand = "") {
  const normalizedQuery = normalizeKey(query);
  const normalizedBrand = normalizeKey(brand);
  if (!normalizedQuery) return "";
  return RESEARCH_CACHE_PREFIX + encodeURIComponent(normalizedQuery + "|" + normalizedBrand);
}

export function readJbaeResearchCache(storage, query, brand = "", now = Date.now()) {
  const key = buildJbaeResearchCacheKey(query, brand);
  if (!storage || !key) return null;
  try {
    const raw = storage.getItem(key);
    if (!raw) return null;
    const entry = JSON.parse(raw);
    if (entry?.version !== RESEARCH_CACHE_VERSION ||
        !Number.isFinite(entry.storedAt) ||
        !Number.isFinite(entry.expiresAt) ||
        entry.expiresAt <= now ||
        entry?.payload?.engine !== "JBAE" ||
        !Array.isArray(entry.payload.matches)) {
      storage.removeItem(key);
      return null;
    }
    return Object.freeze({
      payload: entry.payload,
      storedAt: entry.storedAt,
      ageMs: Math.max(0, now - entry.storedAt),
      ttlMs: entry.ttlMs,
    });
  } catch {
    return null;
  }
}

export function writeJbaeResearchCache(storage, query, brand, payload, now = Date.now()) {
  const key = buildJbaeResearchCacheKey(query, brand);
  if (!storage || !key || payload?.engine !== "JBAE" || !Array.isArray(payload.matches)) {
    return Object.freeze({ stored: false, reason: "invalid_or_unavailable" });
  }
  const ttlMs = payload.matches.length
    ? RESEARCH_CACHE_MATCH_TTL_MS
    : RESEARCH_CACHE_EMPTY_TTL_MS;
  try {
    const entry = {
      version: RESEARCH_CACHE_VERSION,
      storedAt: now,
      expiresAt: now + ttlMs,
      ttlMs,
      payload,
    };
    storage.setItem(key, JSON.stringify(entry));
    const entries = [];
    const existingKeys = Array.from({ length: storage.length }, (_, index) => storage.key(index))
      .filter(candidateKey => candidateKey?.startsWith(RESEARCH_CACHE_PREFIX));
    for (const candidateKey of existingKeys) {
      try {
        const candidate = JSON.parse(storage.getItem(candidateKey) || "null");
        if (!candidate || candidate.version !== RESEARCH_CACHE_VERSION ||
            !Number.isFinite(candidate.expiresAt) || candidate.expiresAt <= now) {
          storage.removeItem(candidateKey);
        } else {
          entries.push({ key: candidateKey, storedAt: candidate.storedAt });
        }
      } catch {
        storage.removeItem(candidateKey);
      }
    }
    entries.sort((a, b) => b.storedAt - a.storedAt);
    for (const oldEntry of entries.slice(RESEARCH_CACHE_MAX_ENTRIES)) storage.removeItem(oldEntry.key);
    return Object.freeze({ stored: true, ttlMs, key });
  } catch {
    return Object.freeze({ stored: false, reason: "storage_unavailable" });
  }
}

function normalizeEvidenceField(input, { valuePresent = false, field = "", now = Date.now() } = {}) {
  const fallbackStatus = valuePresent ? "value_without_field_evidence" : "not_reported";
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return Object.freeze({
      status: fallbackStatus,
      confidence: null,
      observedAt: "",
      method: "",
      version: "",
      note: valuePresent
        ? "El proveedor devolvió un valor, pero no entregó evidencia individual para este atributo."
        : "El proveedor no devolvió un valor ni un estado para este atributo; esto no equivale a una respuesta negativa.",
      value: undefined,
      alternatives: Object.freeze([]),
      freshness: evaluateJbaeEvidenceFreshness(field, "", now),
      source: normalizeEvidenceSource(null),
      reviewPriorityHint: null,
    });
  }
  const rawStatus = cleanText(input.status, 40).toLowerCase();
  const status = FIELD_EVIDENCE_STATUSES.has(rawStatus)
    ? rawStatus
    : rawStatus ? "unrecognized_status" : fallbackStatus;
  const confidence = input.confidence === undefined || input.confidence === null ? NaN : Number(input.confidence);
  const observedAt = cleanText(input.observedAt, 80);
  const alternatives = Array.isArray(input.alternatives)
    ? input.alternatives.slice(0, 5)
      .map(item => normalizeEvidenceAlternative(item, { field, now }))
      .filter(Boolean)
    : [];
  const source = normalizeEvidenceSource(input.source);
  const freshness = evaluateJbaeEvidenceFreshness(field, observedAt, now);
  const reviewCandidates = alternatives
    .map((item, index) => ({ item, index }))
    .sort((a, b) =>
      a.item.source.priority.rank - b.item.source.priority.rank ||
      (b.item.confidence ?? -1) - (a.item.confidence ?? -1) ||
      a.index - b.index,
    );
  const reviewPriorityHint = status === "conflict" && reviewCandidates.length > 1 &&
      reviewCandidates[0].item.source.priority.rank < reviewCandidates[1].item.source.priority.rank
    ? Object.freeze({
        value: reviewCandidates[0].item.value,
        source: reviewCandidates[0].item.source.name,
        priority: reviewCandidates[0].item.source.priority.label,
        note: "Sugerencia de orden de revisión según el tipo declarado por el proveedor; no resuelve el conflicto ni autoriza autorrelleno.",
      })
    : null;
  const note = cleanText(input.note, 500) || (
    status === "value_without_field_evidence"
      ? "El proveedor devolvió un valor, pero no entregó evidencia individual para este atributo."
      : status === "not_reported"
        ? "El proveedor no devolvió un valor ni un estado para este atributo; esto no equivale a una respuesta negativa."
        : status === "conflict"
          ? "Hay fuentes o valores en conflicto; no se debe aplicar este atributo automáticamente."
          : ""
  );
  return Object.freeze({
    status,
    confidence: Number.isFinite(confidence) && confidence >= 0 && confidence <= 1 ? confidence : null,
    observedAt,
    method: cleanText(input.method, 80),
    version: cleanText(input.version, 80),
    note,
    value: normalizeEvidenceValue(input.value),
    freshness,
    source,
    reviewPriorityHint,
    alternatives: Object.freeze(alternatives),
  });
}

function hasBlockedFieldEvidence(match, field) {
  const evidence = match?.fieldEvidence?.[field];
  return BLOCKED_FIELD_EVIDENCE_STATUSES.has(evidence?.status) ||
    ["stale", "invalid_timestamp", "future_timestamp"].includes(evidence?.freshness?.status);
}

/**
 * Creates a Spanish commercial description from research fields already present
 * in the selected JBAE candidate. It does not invent performance, price or stock.
 */
export function buildJbaeCommercialDescription(match) {
  if (!match || typeof match !== "object") throw new TypeError("A selected JBAE match is required");
  const usable = field => !hasBlockedFieldEvidence(match, field);
  const family = usable("family") ? cleanText(match.olfactoryFamily, 100) : "";
  const character = usable("character") ? cleanText(match.characterTraits, 140) : "";
  const notes = [
    ["salida", "topNotes", match.topNotes],
    ["corazón", "heartNotes", match.heartNotes],
    ["fondo", "baseNotes", match.baseNotes],
  ].filter(([, field]) => usable(field))
    .map(([stage, , values]) => [stage, cleanNotes(values)])
    .filter(([, values]) => values.length);
  const occasions = usable("occasions") ? cleanList(match.timesOfDay, 8, 100) : [];
  const profiles = usable("accords") && usable("family")
    ? cleanList(match.aromaticProfiles, 4, 40) : [];
  const inspiration = [
    usable("identity") ? cleanText(match.name, 160) : "",
    usable("house") ? cleanText(match.brand, 120) : "",
  ].filter(Boolean);
  const parts = [];

  if (inspiration.length) {
    parts.push("Inspirada en " + inspiration.join(" de ") + ", esta fragancia");
  } else {
    parts.push("Esta fragancia");
  }

  if (family) {
    parts[0] += " destaca por su familia olfativa: " + family + ".";
  } else if (profiles.length) {
    parts[0] += " reúne un perfil " + profiles.join(", ").toLocaleLowerCase("es-NI") + ".";
  } else if (character) {
    parts[0] += " se distingue por un carácter " + character.toLocaleLowerCase("es-NI") + ".";
  } else {
    parts[0] += " es una propuesta para descubrir.";
  }

  if (character && (family || profiles.length)) {
    parts.push("Su carácter se describe como " + character.toLocaleLowerCase("es-NI") + ".");
  }
  if (notes.length) {
    const phrase = notes.map(([stage, values]) => {
      const label = stage === "salida" ? "la salida" : "el " + stage;
      return label + " reúne " + values.join(" y ");
    });
    parts.push("En su recorrido, " + phrase.join("; ") + ".");
  }
  if (occasions.length) {
    parts.push("Una opción para acompañar " + occasions.join(", ").toLocaleLowerCase("es-NI") + ".");
  }
  return parts.join(" ").replace(/\s+/gu, " ").trim().slice(0, 1400);
}

/**
 * Normalizes a JBAE candidate while retaining evidence per researched field.
 * External claims remain unconfirmed; absent attributes remain absent.
 */
export function normalizeJbaeFragranceMatch(input, index = 0) {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;
  const nested = input.product ?? input.perfume ?? input.fragrance ?? input;
  const value = input.value && typeof input.value === "object" && !Array.isArray(input.value)
    ? input.value
    : {};
  const attributes = nested.attributes ?? nested.profile ?? input.attributes ?? value.attributes ?? value;
  const pyramid = attributes.pyramid ?? value.pyramid ?? {};
  const name = cleanText(nested.name ?? input.name ?? value.name ?? value.identity, 160);
  const brand = cleanText(nested.brand ?? nested.house ?? input.brand ?? input.house ?? value.brand ?? value.house, 120);
  if (!name || !brand) return null;

  const source = input.evidence?.source ?? input.source ?? value.source ?? {};
  const evidenceStatus = cleanText(input.evidence?.status ?? input.status ?? "unconfirmed", 40).toLowerCase();
  const allowedStatuses = new Set(["verified", "cross_checked", "reported", "unconfirmed", "not_found", "unavailable"]);
  const concentration = cleanText(attributes.concentration ?? nested.concentration ?? value.concentration, 40);
  const notes = {
    topNotes: cleanNotes(attributes.topNotes ?? attributes.top_notes ?? pyramid.top ?? value.topNotes),
    heartNotes: cleanNotes(attributes.heartNotes ?? attributes.middleNotes ?? attributes.heart_notes ?? attributes.middle_notes ?? pyramid.heart ?? value.heartNotes),
    baseNotes: cleanNotes(attributes.baseNotes ?? attributes.base_notes ?? pyramid.base ?? value.baseNotes),
  };
  const olfactoryFamily = cleanText(attributes.olfactoryFamily ?? attributes.scentFamily ?? attributes.family ?? attributes.scent_family ?? nested.family ?? value.family, 100);
  const audience = normalizeAudience(attributes.audience ?? attributes.gender ?? nested.audience ?? value.audience ?? value.gender);
  const characterTraits = cleanList(attributes.character ?? attributes.characterTraits ?? attributes.styles ?? value.character, 6, 100).join(", ");
  const accords = cleanList(attributes.accords ?? value.accords, 12, 100);
  const aromaticProfiles = normalizeProfiles(accords, olfactoryFamily);
  const timesOfDay = mapKnownValues(attributes.occasions ?? attributes.timesOfDay ?? value.occasions, OCCASION_MAP);
  const climateTags = mapKnownValues(attributes.seasons ?? attributes.climateTags ?? value.seasons, SEASON_MAP);
  const intensityLevel = normalizeIntensity(attributes.intensityLevel ?? attributes.intensity ?? value.intensityLevel ?? value.intensity);
  const projectionLevel = normalizeProjection(attributes.projectionLevel ?? attributes.projection ?? value.projectionLevel ?? value.projection);
  const sillageLevel = normalizeSillage(attributes.sillageLevel ?? attributes.sillage ?? value.sillageLevel ?? value.sillage);
  const longevity = cleanText(attributes.longevity ?? value.longevity, 120);
  const longevityOption = normalizeLongevityOption(longevity);
  // Commercial family is resolved from a curated brand registry, never from notes or accords.
  const commercialFamilyEvidence = resolveCommercialFamily(brand);
  const confidence = Number(input.evidence?.confidence ?? input.confidence);
  const rawFieldEvidence = input.evidence?.fields && typeof input.evidence.fields === "object"
    ? input.evidence.fields
    : {};
  const fieldEvidence = Object.freeze({
    identity: normalizeEvidenceField(rawFieldEvidence.identity, { valuePresent: Boolean(name), field: "identity" }),
    house: normalizeEvidenceField(rawFieldEvidence.house, { valuePresent: Boolean(brand), field: "house" }),
    concentration: normalizeEvidenceField(rawFieldEvidence.concentration, { valuePresent: Boolean(concentration), field: "concentration" }),
    family: normalizeEvidenceField(rawFieldEvidence.family, { valuePresent: Boolean(olfactoryFamily), field: "family" }),
    topNotes: normalizeEvidenceField(rawFieldEvidence.top_notes ?? rawFieldEvidence.topNotes, { valuePresent: notes.topNotes.length > 0, field: "topNotes" }),
    heartNotes: normalizeEvidenceField(rawFieldEvidence.heart_notes ?? rawFieldEvidence.heartNotes, { valuePresent: notes.heartNotes.length > 0, field: "heartNotes" }),
    baseNotes: normalizeEvidenceField(rawFieldEvidence.base_notes ?? rawFieldEvidence.baseNotes, { valuePresent: notes.baseNotes.length > 0, field: "baseNotes" }),
    accords: normalizeEvidenceField(rawFieldEvidence.accords, { valuePresent: accords.length > 0, field: "accords" }),
    audience: normalizeEvidenceField(rawFieldEvidence.audience, { valuePresent: Boolean(audience), field: "audience" }),
    character: normalizeEvidenceField(rawFieldEvidence.character, { valuePresent: Boolean(characterTraits), field: "character" }),
    occasions: normalizeEvidenceField(rawFieldEvidence.occasions, { valuePresent: timesOfDay.length > 0, field: "occasions" }),
    seasons: normalizeEvidenceField(rawFieldEvidence.seasons, { valuePresent: climateTags.length > 0, field: "seasons" }),
    intensity: normalizeEvidenceField(rawFieldEvidence.intensity, { valuePresent: Boolean(intensityLevel), field: "intensity" }),
    longevity: normalizeEvidenceField(rawFieldEvidence.longevity, { valuePresent: Boolean(longevityOption), field: "longevity" }),
    projection: normalizeEvidenceField(rawFieldEvidence.projection, { valuePresent: Boolean(projectionLevel), field: "projection" }),
    sillage: normalizeEvidenceField(rawFieldEvidence.sillage, { valuePresent: Boolean(sillageLevel), field: "sillage" }),
  });
  const match = {
    id: cleanText(input.candidateId ?? input.id ?? nested.id, 240) || "match-" + index,
    name,
    brand,
    concentration,
    audience,
    olfactoryFamily,
    characterTraits,
    accords,
    aromaticProfiles,
    timesOfDay,
    climateTags,
    intensityLevel,
    projectionLevel,
    sillageLevel,
    longevity,
    longevityOption,
    commercialFamily: commercialFamilyEvidence?.value ?? "",
    commercialFamilyEvidence,
    ...notes,
    evidenceStatus: allowedStatuses.has(evidenceStatus) ? evidenceStatus : "unconfirmed",
    confidence: Number.isFinite(confidence) && confidence >= 0 && confidence <= 1 ? confidence : null,
    fieldEvidence,
    source: Object.freeze({
      name: cleanText(source.name ?? source.label, 120),
      url: cleanText(source.url, 500),
      attribution: cleanText(source.attribution, 240),
      license: cleanText(source.license, 120),
      licenseUrl: cleanText(source.licenseUrl, 500),
      notice: cleanText(source.notice, 500),
    }),
  };
  match.commercialDescription = buildJbaeCommercialDescription(match);
  return Object.freeze(match);
}

/**
 * Returns only fields supported by the candidate and the Admin template.
 * Manual/financial/operational fields are never included in this patch.
 */
export function buildJbaeFragranceFieldPatch(match) {
  if (!match || typeof match !== "object") throw new TypeError("A selected JBAE match is required");
  const patch = {};
  const usable = field => !hasBlockedFieldEvidence(match, field);
  if (match.name && usable("identity")) patch.inspiredBy = cleanText(match.name, 160);
  if (match.brand && usable("house")) patch.inspiredBrand = cleanText(match.brand, 120);
  if (usable("house") && ["Árabe", "Diseñador", "Nicho"].includes(match.commercialFamily)) {
    patch.commercialFamily = match.commercialFamily;
  }
  if (match.concentration && usable("concentration")) {
    const concentration = normalizeConcentration(match.concentration);
    if (concentration) patch.concentration = concentration;
  }
  if (match.audience && usable("audience")) patch.audience = normalizeAudience(match.audience);
  if (match.olfactoryFamily && usable("family")) patch.olfactoryFamily = cleanText(match.olfactoryFamily, 100);
  if (match.characterTraits && usable("character")) patch.characterTraits = cleanText(match.characterTraits, 240);
  if (match.intensityLevel && usable("intensity")) {
    const intensity = normalizeIntensity(match.intensityLevel);
    if (intensity) patch.intensityLevel = intensity;
  }
  if (match.projectionLevel && usable("projection")) {
    const projection = normalizeProjection(match.projectionLevel);
    if (projection) patch.projectionLevel = projection;
  }
  if (match.sillageLevel && usable("sillage")) {
    const sillage = normalizeSillage(match.sillageLevel);
    if (sillage) patch.sillageLevel = sillage;
  }
  if (match.longevityOption && usable("longevity")) patch.longevity = match.longevityOption;
  if (Array.isArray(match.aromaticProfiles) && match.aromaticProfiles.length >= 2 &&
      usable("accords") && usable("family")) {
    patch.aromaticProfiles = match.aromaticProfiles.slice(0, 4);
  }
  if (Array.isArray(match.timesOfDay) && match.timesOfDay.length && usable("occasions")) {
    patch.timesOfDay = match.timesOfDay.slice(0, 8);
  }
  if (Array.isArray(match.climateTags) && match.climateTags.length && usable("seasons")) {
    patch.climateTags = match.climateTags.join(", ");
  }
  const noteEvidenceFields = {
    topNotes: "topNotes",
    heartNotes: "heartNotes",
    baseNotes: "baseNotes",
  };
  for (const field of OLFACTORY_NOTE_FIELDS) {
    const notes = cleanNotes(match[field]);
    if (notes.length && usable(noteEvidenceFields[field])) patch[field] = notes.join("\n");
  }
  const description = cleanText(buildJbaeCommercialDescription(match), 1400);
  if (description) patch.description = description;
  return Object.freeze(patch);
}
