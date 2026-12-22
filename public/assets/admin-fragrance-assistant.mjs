import { normalizeAromaticProfiles } from "./aromatic-profiles.mjs?v=20261217-spanish-taxonomy-v1";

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

const FRAGRANCE_NOTE_TRANSLATIONS = new Map([
  ["lavender","Lavanda"],["mirabelle","Ciruela mirabel"],["pink pepper","Pimienta rosa"],["creme brulee","Crema quemada"],
  ["cocoa","Cacao"],["cacao","Cacao"],["nutmeg","Nuez moscada"],["davana","Davana"],
  ["bergamot","Bergamota"],["lemon","Limón"],["lime","Lima"],["orange","Naranja"],
  ["mandarin","Mandarina"],["grapefruit","Pomelo"],["apple","Manzana"],["pear","Pera"],
  ["peach","Durazno"],["plum","Ciruela"],["blackcurrant","Grosella negra"],
  ["red berries","Frutos rojos"],["pineapple","Piña"],["jasmine","Jazmín"],
  ["rose","Rosa"],["orange blossom","Flor de azahar"],["tuberose","Nardo"],
  ["lily of the valley","Muguete"],["geranium","Geranio"],["violet","Violeta"],
  ["cinnamon","Canela"],["cardamom","Cardamomo"],["saffron","Azafrán"],
  ["ginger","Jengibre"],["clove","Clavo de olor"],["vanilla","Vainilla"],
  ["tonka bean","Haba tonka"],["amber","Ámbar"],["musk","Almizcle"],
  ["white musk","Almizcle blanco"],["cedar","Cedro"],["sandalwood","Sándalo"],
  ["patchouli","Pachulí"],["vetiver","Vetiver"],["oud","Oud"],["agarwood","Madera de oud"],
  ["leather","Cuero"],["incense","Incienso"],["benzoin","Benjuí"],
  ["cashmere wood","Madera de cachemira"],["guaiac wood","Madera de guayaco"],
  ["sea notes","Notas marinas"],["marine notes","Notas marinas"],["aquatic notes","Notas acuáticas"],
  ["pink peppercorn","Pimienta rosa"],["black pepper","Pimienta negra"],
  ["caramel","Caramelo"],["praline","Praliné"],["coffee","Café"],["chocolate","Chocolate"],
  ["coconut","Coco"],["milk","Leche"],["almond","Almendra"],["hazelnut","Avellana"],
  ["pistachio","Pistacho"],["honey","Miel"],["rum","Ron"],["whiskey","Whisky"],
  ["cognac","Coñac"],["tobacco","Tabaco"],["oakmoss","Musgo de roble"],["moss","Musgo"],
  ["labdanum","Lábdano"],["myrrh","Mirra"],["styrax","Estoraque"],["resins","Resinas"],
  ["resin","Resina"],["balsam","Bálsamo"],["cypress","Ciprés"],["rosemary","Romero"],
  ["sage","Salvia"],["thyme","Tomillo"],["mint","Menta"],["basil","Albahaca"],
  ["anise","Anís"],["fennel","Hinojo"],["juniper","Enebro"],["coriander","Cilantro"],
  ["clary sage","Salvia esclarea"],["ylang ylang","Ylang-ylang"],["iris","Iris"],
  ["heliotrope","Heliotropo"],["orchid","Orquídea"],["freesia","Fresia"],
  ["magnolia","Magnolia"],["lilac","Lila"],["peony","Peonía"],["chamomile","Manzanilla"],
  ["oak","Roble"],["cedarwood","Cedro"],["suede","Ante"],["ambergris","Ámbar gris"],
  ["salt","Sal"],["sea salt","Sal marina"],["ozone","Ozono"],["mineral notes","Notas minerales"],
  ["smoke","Humo"],["lemon zest","Ralladura de limón"],["orange zest","Ralladura de naranja"],
  ["mandarin orange","Mandarina"],["grapefruit zest","Ralladura de pomelo"],
  ["blackcurrant bud","Brotes de grosella negra"],["raspberry","Frambuesa"],
  ["strawberry","Fresa"],["blackberry","Mora"],["blueberry","Arándano"],["cherry","Cereza"],
  ["fig","Higo"],["mango","Mango"],["lychee","Lichi"],["melon","Melón"],
  ["watermelon","Sandía"],["carrot seed","Semilla de zanahoria"],
  ["sichuan pepper","Pimienta de Sichuan"],["citrus zest","Cáscara de cítricos"],
  ["apple blossom","Flor de manzano"],["orange peel","Cáscara de naranja"],
  ["lemon peel","Cáscara de limón"],["green apple","Manzana verde"],
  ["pink pepper","Pimienta rosa"],["pink peppercorn","Pimienta rosa"],
  ["bourbon vanilla","Vainilla Bourbon"],["madagascar vanilla","Vainilla de Madagascar"],
  ["tahitian vanilla","Vainilla de Tahití"],["vanilla absolute","Absoluto de vainilla"],
  ["calabrian bergamot","Bergamota de Calabria"],["sicilian bergamot","Bergamota siciliana"],
  ["bergamot peel","Cáscara de bergamota"],["bergamot zest","Ralladura de bergamota"],
  ["white flowers","Flores blancas"],["white floral notes","Notas florales blancas"],
  ["black tea","Té negro"],["green tea","Té verde"],["tea leaves","Hojas de té"],
  ["mint leaves","Hojas de menta"],["cedar leaves","Hojas de cedro"],
  ["orange flower","Flor de azahar"],["orange flowers","Flores de azahar"],
  ["fig leaf","Hoja de higuera"],["fig leaves","Hojas de higuera"],
  ["cashmere","Cachemira"],["cashmere musk","Almizcle de cachemira"],
]);
const LIKELY_ENGLISH_NOTE_WORDS = new RegExp(
  "\\b(wood|woods|flower|flowers|blossom|pepper|berry|berries|fruit|fruits|leaf|leaves|root|roots|seed|seeds|petal|petals|musk|vanilla|amber|coconut|cream|sugar|caramel|spice|spices|powder|salt|sea|ocean|water|fresh|green|sweet|warm|dry|earthy|woody|aquatic|citrus|floral|fruity|gourmand|herbal|aromatic|ozonic|mineral|moss|leather|suede|cedar|sandal|patchouli|vetiver|cardamom|cinnamon|nutmeg|clove|ginger|orange|lemon|lime|grapefruit|mandarin|apple|pear|peach|plum|cherry|fig|jasmine|rose|iris|violet|lavender|cocoa|coffee|chocolate|honey|almond|hazelnut|pistachio|rum|whiskey|cognac|tobacco|incense|myrrh|labdanum|benzoin|balsam|resin|cypress|rosemary|sage|thyme|mint|basil|anise|fennel|juniper|coriander|heliotrope|orchid|freesia|magnolia|lilac|peony|chamomile|oak|ambergris|ozone|smoke|raspberry|strawberry|blackberry|blueberry|mango|lychee|melon|watermelon|pineapple)\\b",
  "iu"
);

function translateFragranceNote(value) {
  const original=cleanText(String(value??""),80);
  if(!original)return "";
  const key=normalizeKey(original);
  const translated=FRAGRANCE_NOTE_TRANSLATIONS.get(key);
  if(translated)return translated;
  // Never leak an unrecognized English note into the Spanish product form.
  if(LIKELY_ENGLISH_NOTE_WORDS.test(key))return "";
  return original;
}

const CHARACTER_TRANSLATIONS = new Map([
  ["warm and inviting", "Cálido y envolvente"],
  ["fresh and clean", "Fresco y limpio"],
  ["sweet and spicy", "Dulce y especiado"],
  ["soft and elegant", "Suave y elegante"],
  ["bold and intense", "Intenso y marcado"],
  ["rich and warm", "Rico y cálido"],
  ["smooth and creamy", "Suave y cremoso"],
  ["dark and mysterious", "Oscuro y misterioso"],
  ["bright and refreshing", "Brillante y refrescante"],
  ["sweet and gourmand", "Dulce y gourmand"],
  ["warm sweet and spicy", "Cálido, dulce y especiado"],
]);

function translateCharacterTrait(value) {
  const original=cleanText(String(value??""),100);
  if(!original)return "";
  const key=normalizeKey(original);
  const exact=CHARACTER_TRANSLATIONS.get(key);
  if(exact)return exact;
  const boozyVanillaCousin=original.match(/^a boozy,?\s*vanilla-heavy cousin of\s+(.+)$/iu);
  if(boozyVanillaCousin){
    return "Una variante de " + cleanText(boozyVanillaCousin[1],60) +
      " con notas licorosas y un marcado protagonismo de vainilla.";
  }
  // Do not push an unrecognized English sentence into a Spanish catalogue.
  if(/\b(a|an|the|and|with|of|cousin|heavy|boozy|sweet|fresh|warm|woody|vanilla|spicy|soft|bold|intense)\b/iu.test(original))return "";
  return original;
}
function cleanNotes(value) {
  const blocked = new Set(["not available","unavailable","unknown","not reported","n a","none","no data","sin dato","no disponible","desconocido"]);
  return cleanList(value, 24, 80)
    .filter(item => !blocked.has(normalizeKey(item)))
    .map(translateFragranceNote).filter(Boolean);
}

function normalizeAudience(value) {
  const key = normalizeKey(value);
  if (/\b(unisex|all genders|para todos)\b/u.test(key)) return "Unisex";
  if (/\b(female|feminine|women|woman|mujer|femenino|dama)\b/u.test(key)) return "Dama";
  if (/\b(male|masculine|men|man|hombre|masculino|caballero)\b/u.test(key)) return "Caballero";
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

function normalizeProfiles(accords) {
  // Only provider accords populate public-facing profile labels.
  // The technical olfactory family is stored separately.
  return normalizeAromaticProfiles(accords, 4);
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

function normalizeEvidenceSource(input) {
  const source = input && typeof input === "object" && !Array.isArray(input) ? input : {};
  return Object.freeze({
    name: cleanText(source.name ?? source.label, 120),
    type: cleanText(source.type, 40),
    url: cleanText(source.url, 500),
    attribution: cleanText(source.attribution, 240),
    license: cleanText(source.license, 120),
    licenseUrl: cleanText(source.licenseUrl, 500),
    notice: cleanText(source.notice, 500),
  });
}

function normalizeEvidenceAlternative(input) {
  const candidate = input && typeof input === "object" && !Array.isArray(input)
    ? input : { value: input };
  const value = normalizeEvidenceValue(candidate.value);
  if (value === undefined) return null;
  const confidence = candidate.confidence === undefined || candidate.confidence === null ? NaN : Number(candidate.confidence);
  return Object.freeze({
    value,
    confidence: Number.isFinite(confidence) && confidence >= 0 && confidence <= 1 ? confidence : null,
    observedAt: cleanText(candidate.observedAt, 80),
    source: normalizeEvidenceSource(candidate.source),
  });
}

function normalizeEvidenceField(input, { valuePresent = false } = {}) {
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
      source: normalizeEvidenceSource(null),
    });
  }
  const rawStatus = cleanText(input.status, 40).toLowerCase();
  const status = FIELD_EVIDENCE_STATUSES.has(rawStatus)
    ? rawStatus
    : rawStatus ? "unrecognized_status" : fallbackStatus;
  const confidence = input.confidence === undefined || input.confidence === null ? NaN : Number(input.confidence);
  const alternatives = Array.isArray(input.alternatives)
    ? input.alternatives.slice(0, 5).map(normalizeEvidenceAlternative).filter(Boolean)
    : [];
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
    observedAt: cleanText(input.observedAt, 80),
    method: cleanText(input.method, 80),
    version: cleanText(input.version, 80),
    note,
    value: normalizeEvidenceValue(input.value),
    alternatives: Object.freeze(alternatives),
    source: normalizeEvidenceSource(input.source),
  });
}

function hasBlockedFieldEvidence(match, field) {
  return BLOCKED_FIELD_EVIDENCE_STATUSES.has(match?.fieldEvidence?.[field]?.status);
}


export const RESEARCH_ENGINE_VERSION = "2.1.0-b1";
const EVIDENCE_FRESHNESS_DAYS = Object.freeze({
  identity: 365, house: 365, concentration: 180, family: 180,
  topNotes: 180, heartNotes: 180, baseNotes: 180, accords: 180,
  audience: 365, occasions: 180, seasons: 180, character: 180,
  intensity: 90, projection: 90, sillage: 90, longevity: 90,
});
const SOURCE_TYPE_PRIORITY = Object.freeze({
  official: 0, manufacturer: 0, official_brand: 0,
  secondary: 1, specialist: 1, provider: 2, community: 3,
  editorial_inference: 4, manual: 5, unknown: 6,
});

/** Deterministic source ordering. It never erases alternatives or resolves a conflict automatically. */
export function rankJbaeEvidenceSources(field) {
  const candidates = [
    ...(field?.value !== undefined ? [{ value: field.value, confidence: field.confidence, observedAt: field.observedAt, source: field.source, primary: true }] : []),
    ...(Array.isArray(field?.alternatives) ? field.alternatives.map(item => ({ ...item, primary: false })) : []),
  ];
  return candidates.map((item, index) => {
    const type = cleanText(item.source?.type, 40).toLowerCase();
    const priority = SOURCE_TYPE_PRIORITY[type] ?? SOURCE_TYPE_PRIORITY.unknown;
    const observed = Date.parse(item.observedAt || "");
    const sourceClass = priority === 0 ? "official"
      : priority === 1 ? "secondary"
        : priority === 2 ? "provider"
          : priority === 3 ? "community"
            : priority === 4 ? "editorial_inference"
              : priority === 5 ? "manual" : "unclassified";
    return { ...item, sourcePriority: priority, sourceClass, observedTimestamp: Number.isFinite(observed) ? observed : 0, originalIndex: index };
  }).sort((a, b) => a.sourcePriority - b.sourcePriority || b.observedTimestamp - a.observedTimestamp || (b.confidence ?? -1) - (a.confidence ?? -1) || a.originalIndex - b.originalIndex)
    .map(({ observedTimestamp, originalIndex, ...item }) => Object.freeze(item));
}

/** Reports freshness per attribute; unknown dates remain unknown, never silently fresh. */
export function evaluateJbaeEvidenceFreshness(field, fieldName, now = Date.now()) {
  const maxAgeDays = EVIDENCE_FRESHNESS_DAYS[fieldName] ?? 90;
  const observedAt = Date.parse(field?.observedAt || "");
  if (!Number.isFinite(observedAt)) return Object.freeze({ state: "unknown_date", maxAgeDays, ageDays: null, recheck: true });
  const ageMs = now - observedAt;
  if (ageMs < 0) return Object.freeze({ state: "invalid_future_date", maxAgeDays, ageDays: null, recheck: true });
  const ageDays = Math.floor(ageMs / 86400000);
  return Object.freeze({ state: ageDays > maxAgeDays ? "stale" : "fresh", maxAgeDays, ageDays, recheck: ageDays > maxAgeDays });
}

/** Builds the B2 report consumed by normalized candidates and Admin preview integrations. */
export function buildJbaeResearchEvidenceReport(fieldEvidence, now = Date.now()) {
  const fields = {};
  for (const [fieldName, field] of Object.entries(fieldEvidence ?? {})) {
    const rankedSources = rankJbaeEvidenceSources(field);
    const conflict = assessJbaeEvidenceConflict(field);
    const freshness = evaluateJbaeEvidenceFreshness(field, fieldName, now);
    fields[fieldName] = Object.freeze({
      status: field?.status ?? "not_reported",
      freshness,
      conflict: conflict.conflict,
      preferredSourceClass: conflict.preferredSourceClass,
      requiresHumanReview: conflict.requiresHumanReview || freshness.recheck,
      reason: conflict.reason,
      sources: Object.freeze(rankedSources),
    });
  }
  return Object.freeze({
    version: RESEARCH_ENGINE_VERSION,
    generatedAt: new Date(now).toISOString(),
    fields: Object.freeze(fields),
    staleFields: Object.freeze(Object.entries(fields).filter(([, item]) => item.freshness.state === "stale").map(([name]) => name)),
    unknownDateFields: Object.freeze(Object.entries(fields).filter(([, item]) => ["unknown_date", "invalid_future_date"].includes(item.freshness.state)).map(([name]) => name)),
    conflictFields: Object.freeze(Object.entries(fields).filter(([, item]) => item.conflict).map(([name]) => name)),
  });
}

/** Produces a stable, non-sensitive cache identity/version descriptor; it does not persist data. */
export function buildJbaeResearchCacheDescriptor(match) {
  if (!match || typeof match !== "object") throw new TypeError("A normalized JBAE match is required");
  const identity = [normalizeKey(match.brand), normalizeKey(match.name)].filter(Boolean).join("::");
  if (!identity || !identity.includes("::")) throw new TypeError("A brand and fragrance identity are required for research caching");
  return Object.freeze({
    key: "jbae-research:" + identity,
    version: RESEARCH_ENGINE_VERSION,
    identity,
    fields: Object.freeze(Object.fromEntries(Object.entries(match.fieldEvidence ?? {}).map(([field, evidence]) => [field, evaluateJbaeEvidenceFreshness(evidence, field)]))),
  });
}

const JBAE_QUERY_CACHE_PREFIX = "jbae-query-cache:";
const JBAE_QUERY_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const JBAE_QUERY_CACHE_MAX_ENTRIES = 12;
const JBAE_QUERY_CACHE_MAX_BYTES = 96 * 1024;

/** Stable per-browser cache key. Version changes intentionally invalidate older entries. */
export function buildJbaeResearchQueryCacheKey(query, brand = "") {
  const normalizedQuery = normalizeKey(query);
  if (normalizedQuery.length < 2) throw new TypeError("A fragrance query is required for research caching");
  const normalizedBrand = normalizeKey(brand);
  return JBAE_QUERY_CACHE_PREFIX + RESEARCH_ENGINE_VERSION + ":" +
    (normalizedBrand ? normalizedBrand + "::" : "") + normalizedQuery;
}

/** Returns only a valid, unexpired JBAE entry. Storage failures degrade to a cache miss. */
export function readJbaeResearchCache(storage, key, now = Date.now()) {
  if (!storage || typeof storage.getItem !== "function" || typeof key !== "string" ||
      !key.startsWith(JBAE_QUERY_CACHE_PREFIX + RESEARCH_ENGINE_VERSION + ":")) return null;
  try {
    const raw = storage.getItem(key);
    if (!raw || new TextEncoder().encode(raw).byteLength > JBAE_QUERY_CACHE_MAX_BYTES) return null;
    const entry = JSON.parse(raw);
    const cachedAt = Date.parse(entry?.cachedAt || "");
    if (entry?.version !== RESEARCH_ENGINE_VERSION || !Number.isFinite(cachedAt) ||
        cachedAt > now || now - cachedAt > JBAE_QUERY_CACHE_TTL_MS ||
        entry?.payload?.engine !== "JBAE" || !Array.isArray(entry.payload.matches)) {
      storage.removeItem?.(key);
      return null;
    }
    return Object.freeze({ payload: entry.payload, cachedAt: entry.cachedAt, ageMs: now - cachedAt });
  } catch {
    return null;
  }
}

/** Stores research-only results locally; it never stores Admin tokens or product records. */
export function writeJbaeResearchCache(storage, key, payload, now = Date.now()) {
  if (!storage || typeof storage.setItem !== "function" || typeof key !== "string" ||
      !key.startsWith(JBAE_QUERY_CACHE_PREFIX + RESEARCH_ENGINE_VERSION + ":") ||
      payload?.engine !== "JBAE" || !Array.isArray(payload.matches)) return false;
  try {
    const entry = JSON.stringify({ version: RESEARCH_ENGINE_VERSION, cachedAt: new Date(now).toISOString(), payload });
    if (new TextEncoder().encode(entry).byteLength > JBAE_QUERY_CACHE_MAX_BYTES) return false;
    storage.setItem(key, entry);
    if (typeof storage.length === "number" && typeof storage.key === "function") {
      const entries = [];
      for (let index = 0; index < storage.length; index++) {
        const storedKey = storage.key(index);
        if (!storedKey?.startsWith(JBAE_QUERY_CACHE_PREFIX)) continue;
        try {
          const stored = JSON.parse(storage.getItem(storedKey) || "null");
          entries.push({ key: storedKey, cachedAt: Date.parse(stored?.cachedAt || "") || 0 });
        } catch {
          entries.push({ key: storedKey, cachedAt: 0 });
        }
      }
      entries.sort((a, b) => b.cachedAt - a.cachedAt);
      for (const old of entries.slice(JBAE_QUERY_CACHE_MAX_ENTRIES)) storage.removeItem(old.key);
    }
    return true;
  } catch {
    return false;
  }
}

/** Gives an explainable preference without auto-selecting conflicting evidence. */
export function assessJbaeEvidenceConflict(field) {
  const ranked = rankJbaeEvidenceSources(field);
  const distinct = new Set(ranked.map(item => JSON.stringify(item.value)));
  const conflict = field?.status === "conflict" || distinct.size > 1;
  const preferred = ranked[0] ?? null;
  return Object.freeze({
    conflict,
    preferredSourceClass: preferred?.sourceClass ?? "unclassified",
    preferredValue: conflict ? undefined : preferred?.value,
    reason: conflict
      ? "Hay valores contradictorios; se conservan todas las alternativas y se requiere revisión humana."
      : preferred?.sourceClass === "official"
        ? "La evidencia oficial tiene prioridad sobre fuentes secundarias."
        : "No hay evidencia oficial identificada; la fuente disponible no se eleva a oficial.",
    candidates: Object.freeze(ranked),
    requiresHumanReview: conflict || !preferred || preferred.sourceClass !== "official",
  });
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
  const rawOlfactoryFamily = cleanText(attributes.olfactoryFamily ?? attributes.scentFamily ?? attributes.family ?? attributes.scent_family ?? nested.family ?? value.family, 100);
  const olfactoryFamily = ({
    "woody aquatic": "Amaderada acuática", "aquatic woody": "Amaderada acuática",
    "woody": "Amaderada", "wood": "Amaderada", "aquatic": "Acuática",
    "citrus": "Cítrica", "citrusy": "Cítrica", "floral": "Floral",
    "fruity": "Frutal", "gourmand": "Gourmand", "sweet": "Dulce",
    "amber": "Ambarada", "powdery": "Atalcada", "leather": "Cuero",
    "musky": "Almizclada", "aromatic": "Aromática", "fresh": "Fresca",
    "spicy": "Especiada", "fresh spicy": "Fresca especiada",
    "aromatic fougere": "Aromática fougère", "fruity gourmand": "Frutal gourmand",
    "amber vanilla": "Ambarada avainillada", "green": "Verde", "herbal": "Herbal",
    "earthy": "Terrosa", "smoky": "Ahumada", "resinous": "Resinosa",
    "creamy": "Cremosa", "mineral": "Mineral", "ozonic": "Ozónica", "mossy": "Musgosa",
    "amber woody": "Ambarada amaderada", "woody amber": "Amaderada ambarada",
    "amber floral": "Ambarada floral", "amber spicy": "Ambarada especiada",
    "amber gourmand": "Ambarada gourmand", "amber fougere": "Ambarada fougère",
    "citrus aromatic": "Cítrica aromática", "citrus fresh": "Cítrica fresca",
    "floral fruity": "Floral frutal", "fruity floral": "Frutal floral",
    "floral woody": "Floral amaderada", "woody aromatic": "Amaderada aromática",
    "woody spicy": "Amaderada especiada", "fruity sweet": "Frutal dulce",
    "fresh aquatic": "Fresca acuática", "aquatic fresh": "Acuática fresca",
    "aromatic spicy": "Aromática especiada", "vanilla gourmand": "Avainillada gourmand",
    "vanilla amber": "Avainillada ambarada", "powdery floral": "Floral atalcada",
    "leather woody": "Amaderada con cuero", "green woody": "Verde amaderada",
  })[normalizeKey(rawOlfactoryFamily)] ||
    (/\b(woody|aquatic|citrus|citrusy|fruity|gourmand|amber|powdery|leather|musky|aromatic|fresh|spicy|vanilla|green|herbal|earthy|smoky|resinous|creamy|mineral|ozonic|mossy)\b/u.test(normalizeKey(rawOlfactoryFamily))
      ? ""
      : rawOlfactoryFamily);
  const audience = normalizeAudience(attributes.audience ?? attributes.gender ?? nested.audience ?? value.audience ?? value.gender);
  const rawCharacterInput = attributes.character ?? attributes.characterTraits ?? attributes.styles ?? value.character;
  const rawCharacterTraits = Array.isArray(rawCharacterInput)
    ? rawCharacterInput.map(item => cleanText(String(item ?? ""), 160)).filter(Boolean).slice(0, 6)
    : [cleanText(String(rawCharacterInput ?? ""), 320)].filter(Boolean);
  const characterTraits = rawCharacterTraits.map(translateCharacterTrait).filter(Boolean).join(", ");
  const accords = cleanList(attributes.accords ?? value.accords, 12, 100);
  const aromaticProfiles = normalizeProfiles(accords);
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
    identity: normalizeEvidenceField(rawFieldEvidence.identity, { valuePresent: Boolean(name) }),
    house: normalizeEvidenceField(rawFieldEvidence.house, { valuePresent: Boolean(brand) }),
    concentration: normalizeEvidenceField(rawFieldEvidence.concentration, { valuePresent: Boolean(concentration) }),
    family: normalizeEvidenceField(rawFieldEvidence.family, { valuePresent: Boolean(olfactoryFamily) }),
    topNotes: normalizeEvidenceField(rawFieldEvidence.top_notes ?? rawFieldEvidence.topNotes, { valuePresent: notes.topNotes.length > 0 }),
    heartNotes: normalizeEvidenceField(rawFieldEvidence.heart_notes ?? rawFieldEvidence.heartNotes, { valuePresent: notes.heartNotes.length > 0 }),
    baseNotes: normalizeEvidenceField(rawFieldEvidence.base_notes ?? rawFieldEvidence.baseNotes, { valuePresent: notes.baseNotes.length > 0 }),
    accords: normalizeEvidenceField(rawFieldEvidence.accords, { valuePresent: accords.length > 0 }),
    audience: normalizeEvidenceField(rawFieldEvidence.audience, { valuePresent: Boolean(audience) }),
    character: normalizeEvidenceField(rawFieldEvidence.character, { valuePresent: Boolean(characterTraits) }),
    occasions: normalizeEvidenceField(rawFieldEvidence.occasions, { valuePresent: timesOfDay.length > 0 }),
    seasons: normalizeEvidenceField(rawFieldEvidence.seasons, { valuePresent: climateTags.length > 0 }),
    intensity: normalizeEvidenceField(rawFieldEvidence.intensity, { valuePresent: Boolean(intensityLevel) }),
    longevity: normalizeEvidenceField(rawFieldEvidence.longevity, { valuePresent: Boolean(longevityOption) }),
    projection: normalizeEvidenceField(rawFieldEvidence.projection, { valuePresent: Boolean(projectionLevel) }),
    sillage: normalizeEvidenceField(rawFieldEvidence.sillage, { valuePresent: Boolean(sillageLevel) }),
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
    researchEvidence: buildJbaeResearchEvidenceReport(fieldEvidence),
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
  if (Array.isArray(match.aromaticProfiles) && match.aromaticProfiles.length >= 2 && usable("accords")) {
    patch.aromaticProfiles = normalizeAromaticProfiles(match.aromaticProfiles, 4);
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
