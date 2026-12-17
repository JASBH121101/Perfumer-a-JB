import test from "node:test";
import assert from "node:assert/strict";
import {
  buildJbaeCommercialDescription,
  buildJbaeFragranceFieldPatch,
  buildJbaeResearchCacheKey,
  classifyJbaeEvidenceSource,
  evaluateJbaeEvidenceFreshness,
  normalizeJbaeFragranceMatch,
  readJbaeResearchCache,
  writeJbaeResearchCache,
} from "../public/assets/admin-fragrance-assistant.mjs";

test("JBAE candidate preview normalizes identity, note pyramid and evidence metadata", () => {
  const match = normalizeJbaeFragranceMatch({
    candidateId: "candidate:10ml:invictus",
    value: {
      name: "Invictus",
      house: "Rabanne",
      concentration: "EDT",
      family: "Amaderada acuática",
      pyramid: {
        top: ["Pomelo", "Notas marinas"],
        heart: ["Laurel"],
        base: ["Ámbar gris", "Madera de guayaco"],
      },
    },
    evidence: {
      status: "unconfirmed",
      confidence: 0.82,
      source: {
        name: "10ML Fragrance Index",
        url: "https://10ml.com/perfume-api",
        attribution: "Data: 10ML Fragrance Index",
        license: "Free commercial use with attribution",
        notice: "Claims remain unconfirmed.",
      },
    },
  });
  assert.equal(match.name, "Invictus");
  assert.equal(match.brand, "Rabanne");
  assert.equal(match.concentration, "EDT");
  assert.equal(match.evidenceStatus, "unconfirmed");
  assert.deepEqual(match.topNotes, ["Pomelo", "Notas marinas"]);
  assert.deepEqual(match.heartNotes, ["Laurel"]);
  assert.deepEqual(match.baseNotes, ["Ámbar gris", "Madera de guayaco"]);
  assert.equal(match.source.attribution, "Data: 10ML Fragrance Index");
  assert.equal(match.source.license, "Free commercial use with attribution");
  assert.match(match.source.notice, /unconfirmed/u);
});

test("field patch applies template-compatible values and excludes unsupported or operational claims", () => {
  const patch = buildJbaeFragranceFieldPatch({
    name: "Invictus",
    brand: "Rabanne",
    commercialFamily: "Diseñador",
    concentration: "EDT",
    olfactoryFamily: "Amaderada acuática",
    topNotes: ["Pomelo", "Notas marinas"],
    heartNotes: ["Laurel"],
    baseNotes: ["Ámbar gris"],
    priceNIO: 999,
    longevityHours: 12,
    stockQuantity: 100,
    intensityLevel: "Muy intensa",
    projectionLevel: "Alta",
    sillageLevel: "Alta",
  });
  assert.deepEqual(patch, {
    inspiredBy: "Invictus",
    inspiredBrand: "Rabanne",
    commercialFamily: "Diseñador",
    concentration: "EDT",
    olfactoryFamily: "Amaderada acuática",
    intensityLevel: "Muy intensa",
    projectionLevel: "Alta",
    sillageLevel: "Alta",
    topNotes: "Pomelo\nNotas marinas",
    heartNotes: "Laurel",
    baseNotes: "Ámbar gris",
    description: "Inspirada en Invictus de Rabanne, esta fragancia destaca por su familia olfativa: Amaderada acuática. En su recorrido, la salida reúne Pomelo y Notas marinas; el corazón reúne Laurel; el fondo reúne Ámbar gris.",
  });
  assert.equal("priceNIO" in patch, false);
  assert.equal("longevityHours" in patch, false);
  assert.equal("stockQuantity" in patch, false);
  assert.equal(patch.intensityLevel, "Muy intensa");
  assert.equal(patch.sillageLevel, "Alta");
});

test("JBAE normalizes researched attributes, field evidence, occasions, seasons and commercial tags", () => {
  const match = normalizeJbaeFragranceMatch({
    id: "honor-glory",
    name: "Honor & Glory",
    brand: "Lattafa",
    attributes: {
      concentration: "Eau de Parfum",
      family: "Woody Aquatic",
      topNotes: ["Pineapple", "Crème brûlée"],
      heartNotes: ["Cinnamon"],
      baseNotes: ["Vanilla", "Sandalwood"],
      accords: ["woody", "aquatic", "gourmand"],
      audience: "Unisex",
      character: "Warm and inviting",
      occasions: ["day", "night", "office", "date night"],
      seasons: ["winter", "summer"],
      longevity: "8-10 hours",
      intensity: "intense",
      projection: "high",
      sillage: "strong",
    },
    evidence: {
      status: "unconfirmed",
      confidence: 0.82,
      source: { name: "10ML Fragrance Index", url: "https://10ml.com/perfume-api" },
      fields: {
        identity: { value: "Honor & Glory", status: "unconfirmed", confidence: 0.82, source: { name: "10ML", url: "https://10ml.com/perfume-api" } },
        concentration: { value: "Eau de Parfum", status: "unconfirmed", confidence: 0.82, source: { name: "10ML", url: "https://10ml.com/perfume-api" } },
        top_notes: { value: ["Pineapple", "Crème brûlée"], status: "unconfirmed", confidence: 0.82, source: { name: "10ML", url: "https://10ml.com/perfume-api" } },
      },
    },
  });

  assert.equal(match.concentration, "Eau de Parfum");
  assert.equal(match.audience, "Unisex");
  assert.deepEqual(match.aromaticProfiles, ["Amaderado", "Acuático", "Gourmand"]);
  assert.deepEqual(match.timesOfDay, ["Diario", "Salida nocturna", "Oficina / Trabajo", "Cita romántica"]);
  assert.deepEqual(match.climateTags, ["Invierno", "Verano"]);
  assert.equal(match.intensityLevel, "Intensa");
  assert.equal(match.projectionLevel, "Alta");
  assert.equal(match.sillageLevel, "Alta");
  assert.equal(match.longevityOption, "8–10 horas");
  assert.equal(match.fieldEvidence.identity.source.name, "10ML");
  assert.equal(match.fieldEvidence.topNotes.status, "unconfirmed");

  const patch = buildJbaeFragranceFieldPatch(match);
  assert.equal(patch.concentration, "EDP");
  assert.equal(patch.audience, "Unisex");
  assert.deepEqual(patch.aromaticProfiles, ["Amaderado", "Acuático", "Gourmand"]);
  assert.deepEqual(patch.timesOfDay, ["Diario", "Salida nocturna", "Oficina / Trabajo", "Cita romántica"]);
  assert.equal(patch.climateTags, "Invierno, Verano");
  assert.equal(patch.intensityLevel, "Intensa");
  assert.equal(patch.projectionLevel, "Alta");
  assert.equal(patch.sillageLevel, "Alta");
  assert.equal(patch.longevity, "8–10 horas");
  assert.equal(match.commercialFamily, "Árabe");
  assert.equal(match.commercialFamilyEvidence.ruleId, "brand-family:arabic:v1");
  assert.equal(match.commercialFamilyEvidence.status, "curated_rule");
  assert.equal(patch.commercialFamily, "Árabe", "Commercial family comes from the brand registry, not olfactory notes");
  assert.equal("volumeMl" in patch, false, "The sold bottle volume must be entered from its physical label");
  assert.equal("classification" in patch, false, "Original/Inspiration/Generic product type stays user-controlled");
  assert.ok(patch.description.length > 80);
});

test("Research Engine distinguishes unreported values, untraceable values, unavailable fields and conflicts", () => {
  const match = normalizeJbaeFragranceMatch({
    id: "sauvage-evidence",
    name: "Sauvage",
    brand: "Dior",
    attributes: {
      concentration: "EDP",
      family: "Amaderada",
      topNotes: ["Bergamota"],
      heartNotes: ["Pimienta"],
      baseNotes: ["Cedro"],
      accords: ["woody", "spicy"],
      audience: "Masculino",
      occasions: ["date night"],
      seasons: ["winter"],
      intensity: "moderate",
      longevity: "8 hours",
      projection: "moderate",
      sillage: "moderate",
    },
    evidence: {
      status: "unconfirmed",
      fields: {
        identity: { value: "Sauvage", status: "unconfirmed", confidence: 0.82, observedAt: "2026-12-17T01:00:00Z", source: { name: "Brand index", type: "official", url: "https://example.com/identity" } },
        house: { value: "Dior", status: "reported", source: { name: "Brand index", url: "https://example.com/house" } },
        concentration: {
          status: "conflict",
          note: "Las fuentes consultadas difieren entre EDP y EDT.",
          alternatives: [
            { value: "EDP", confidence: 0.82, source: { name: "Provider A", url: "https://example.com/a" } },
            { value: "EDT", source: { name: "Provider B", url: "https://example.com/b" } },
          ],
        },
        family: { value: "Amaderada", status: "unconfirmed", source: { name: "Brand index" } },
        top_notes: { status: "not_found", note: "La fuente no publica notas de salida." },
        heart_notes: { status: "unavailable", note: "El atributo no estuvo disponible en la consulta." },
        accords: { value: ["woody", "spicy"], status: "reported", source: { name: "Provider" } },
        audience: { value: "Masculino", status: "reported", source: { name: "Provider" } },
        occasions: { status: "not_found", note: "No se encontraron ocasiones publicadas." },
        seasons: { value: ["winter"], status: "reported", source: { name: "Provider" } },
        intensity: { status: "inferred", note: "Estimado a partir del perfil; no es una afirmación directa." },
        longevity: { value: "8 hours", status: "reported", source: { name: "Provider" } },
        projection: { value: "moderate", status: "reported", source: { name: "Provider" } },
        sillage: { value: "moderate", status: "reported", source: { name: "Provider" } },
      },
    },
  });

  assert.equal(match.fieldEvidence.concentration.status, "conflict");
  assert.equal(match.fieldEvidence.concentration.alternatives.length, 2);
  assert.equal(match.fieldEvidence.concentration.alternatives[1].confidence, null, "Missing confidence must stay null, not become 0%");
  assert.equal(match.fieldEvidence.topNotes.status, "not_found");
  assert.equal(match.fieldEvidence.heartNotes.status, "unavailable");
  assert.equal(match.fieldEvidence.baseNotes.status, "value_without_field_evidence");
  assert.equal(match.fieldEvidence.occasions.status, "not_found");
  assert.equal(match.fieldEvidence.intensity.status, "inferred");
  assert.equal(match.fieldEvidence.intensity.confidence, null, "Missing field confidence must stay null, not become 0%");
  assert.equal(match.fieldEvidence.identity.observedAt, "2026-12-17T01:00:00Z");

  const patch = buildJbaeFragranceFieldPatch(match);
  assert.equal("concentration" in patch, false, "Conflicting concentration must not enter the autofill patch");
  assert.equal("topNotes" in patch, false, "Not-found notes must not enter the patch");
  assert.equal("heartNotes" in patch, false, "Unavailable notes must not enter the patch");
  assert.equal("timesOfDay" in patch, false, "Not-found occasions must not enter the patch");
  assert.equal(patch.baseNotes, "Cedro", "A value without field evidence stays visible for explicit human review");
  assert.match(patch.description, /Cedro/u);
  assert.doesNotMatch(patch.description, /Bergamota|Pimienta|date night/u);
});

test("Research Engine marks attributes with no provider value or evidence as not reported, not as negative findings", () => {
  const match = normalizeJbaeFragranceMatch({
    name: "Unknown fragrance",
    brand: "Unknown house",
    attributes: {},
    evidence: { status: "unconfirmed", fields: {} },
  });
  assert.equal(match.fieldEvidence.concentration.status, "not_reported");
  assert.equal(match.fieldEvidence.topNotes.status, "not_reported");
  assert.equal(match.fieldEvidence.projection.status, "not_reported");
  assert.match(match.fieldEvidence.topNotes.note, /no devolvió un valor ni un estado/u);
  const patch = buildJbaeFragranceFieldPatch(match);
  assert.equal("concentration" in patch, false);
  assert.equal("topNotes" in patch, false);
  assert.equal("projectionLevel" in patch, false);
});

class MemoryStorage {
  #values = new Map();
  get length() { return this.#values.size; }
  key(index) { return [...this.#values.keys()][index] ?? null; }
  getItem(key) { return this.#values.has(key) ? this.#values.get(key) : null; }
  setItem(key, value) { this.#values.set(String(key), String(value)); }
  removeItem(key) { this.#values.delete(key); }
}

test("Research Engine classifies only explicitly declared source types and never trusts a source display name", () => {
  assert.equal(classifyJbaeEvidenceSource({ type: "manufacturer", name: "Community forum" }).rank, 1);
  assert.equal(classifyJbaeEvidenceSource({ type: "database", name: "Official Dior" }).rank, 2);
  assert.equal(classifyJbaeEvidenceSource({ type: "community" }).rank, 3);
  assert.equal(classifyJbaeEvidenceSource({ name: "Official manufacturer", url: "https://dior.com" }).rank, 99);
  assert.equal(classifyJbaeEvidenceSource({ type: "unknown" }).tier, "unclassified");
});

test("Research Engine applies attribute-specific freshness windows and flags invalid or future timestamps", () => {
  const now = Date.parse("2026-12-16T20:00:00Z");
  assert.equal(evaluateJbaeEvidenceFreshness("concentration", "2025-01-01T00:00:00Z", now).status, "aging");
  assert.equal(evaluateJbaeEvidenceFreshness("topNotes", "2026-06-01T00:00:00Z", now).status, "fresh");
  assert.equal(evaluateJbaeEvidenceFreshness("occasions", "2025-01-01T00:00:00Z", now).status, "stale");
  assert.equal(evaluateJbaeEvidenceFreshness("occasions", "", now).status, "unknown");
  assert.equal(evaluateJbaeEvidenceFreshness("family", "not-a-date", now).status, "invalid_timestamp");
  assert.equal(evaluateJbaeEvidenceFreshness("identity", "2027-01-01T00:00:00Z", now).status, "future_timestamp");
});

test("Research Engine suggests a source-review order without resolving a declared conflict", () => {
  const match = normalizeJbaeFragranceMatch({
    name: "Sauvage",
    brand: "Dior",
    attributes: { concentration: "EDP" },
    evidence: {
      fields: {
        concentration: {
          status: "conflict",
          alternatives: [
            { value: "EDT", confidence: 0.99, source: { name: "Aggregator", type: "database" } },
            { value: "EDP", confidence: 0.55, source: { name: "Brand", type: "manufacturer" } },
          ],
        },
      },
    },
  });
  assert.equal(match.fieldEvidence.concentration.reviewPriorityHint.value, "EDP");
  assert.match(match.fieldEvidence.concentration.reviewPriorityHint.note, /no resuelve el conflicto/u);
  assert.equal(match.fieldEvidence.concentration.status, "conflict");
  assert.equal("concentration" in buildJbaeFragranceFieldPatch(match), false);
});

test("Research Engine prevents stale fields from entering the autofill patch or commercial description", () => {
  const now = Date.parse("2026-12-16T20:00:00Z");
  const match = normalizeJbaeFragranceMatch({
    name: "Sauvage",
    brand: "Dior",
    attributes: {
      family: "Amaderada",
      occasions: ["date night"],
      baseNotes: ["Cedro"],
    },
    evidence: {
      fields: {
        family: { status: "reported", value: "Amaderada", observedAt: "2026-05-01T00:00:00Z", source: { type: "manufacturer", name: "Dior" } },
        occasions: { status: "reported", value: ["date night"], observedAt: "2025-01-01T00:00:00Z", source: { type: "database", name: "Aggregator" } },
        baseNotes: { status: "reported", value: ["Cedro"], observedAt: "2026-12-01T00:00:00Z", source: { type: "database", name: "Index" } },
      },
    },
  });
  assert.equal(match.fieldEvidence.family.freshness.status, "fresh");
  assert.equal(match.fieldEvidence.occasions.freshness.status, "stale");
  const patch = buildJbaeFragranceFieldPatch(match);
  assert.equal(patch.olfactoryFamily, "Amaderada");
  assert.equal("timesOfDay" in patch, false);
  assert.equal(patch.baseNotes, "Cedro");
  assert.doesNotMatch(patch.description, /date night/u);
});

test("JBAE session cache reuses matches for 15 minutes, no-matches for 2 minutes, and can be isolated by brand", () => {
  const storage = new MemoryStorage();
  const now = Date.parse("2026-12-16T20:00:00Z");
  const matched = { engine: "JBAE", matches: [{ id: "sauvage" }] };
  const saved = writeJbaeResearchCache(storage, "Sauvage", "Dior", matched, now);
  assert.equal(saved.stored, true);
  assert.equal(saved.ttlMs, 15 * 60 * 1000);
  assert.equal(buildJbaeResearchCacheKey(" SÁUVAGE ", "DIOR"), buildJbaeResearchCacheKey("Sauvage", "Dior"));
  assert.equal(readJbaeResearchCache(storage, "sauvage", "dior", now + 60_000).payload.matches[0].id, "sauvage");
  assert.equal(readJbaeResearchCache(storage, "sauvage", "Chanel", now + 60_000), null);
  assert.equal(readJbaeResearchCache(storage, "sauvage", "dior", now + 16 * 60_000), null);

  const empty = { engine: "JBAE", matches: [] };
  const emptySaved = writeJbaeResearchCache(storage, "Unknown perfume", "Unknown brand", empty, now);
  assert.equal(emptySaved.ttlMs, 2 * 60 * 1000);
  assert.equal(readJbaeResearchCache(storage, "Unknown perfume", "Unknown brand", now + 3 * 60_000), null);
  assert.equal(writeJbaeResearchCache(storage, "bad", "", { engine: "OTHER", matches: [] }, now).stored, false);
});

test("JBAE session cache is bounded to the newest twenty entries", () => {
  const storage = new MemoryStorage();
  const now = Date.parse("2026-12-16T20:00:00Z");
  for (let index = 0; index < 22; index += 1) {
    writeJbaeResearchCache(storage, "Perfume " + index, "Brand", {
      engine: "JBAE", matches: [{ id: String(index) }],
    }, now + index);
  }
  assert.equal(readJbaeResearchCache(storage, "Perfume 0", "Brand", now + 30), null);
  assert.ok(readJbaeResearchCache(storage, "Perfume 21", "Brand", now + 30));
  assert.equal(storage.length, 20);
});

test("commercial family remains empty for an unregistered brand even when its accords resemble Arabic or gourmand profiles", () => {
  const match = normalizeJbaeFragranceMatch({
    name: "Unknown Amber",
    brand: "Unknown Maison",
    attributes: { family: "Amber gourmand", accords: ["arabic", "sweet", "spicy"], topNotes: ["Pineapple"] },
  });
  assert.equal(match.commercialFamily, "");
  assert.equal(match.commercialFamilyEvidence, null);
  const patch = buildJbaeFragranceFieldPatch(match);
  assert.equal("commercialFamily" in patch, false);
  assert.equal("volumeMl" in patch, false);
});

test("unknown and incomplete JBAE candidates are not selectable", () => {
  assert.equal(normalizeJbaeFragranceMatch({ name: "Invictus" }), null);
  assert.equal(normalizeJbaeFragranceMatch(null), null);
});

test("JBAE preview removes duplicate notes and leaves unsupported claims out", () => {
  const match = normalizeJbaeFragranceMatch({
    name: "Y",
    brand: "H",
    value: { name: "Y", house: "H", topNotes: ["Rosa", "rosa", "Jazmín"] },
    confidence: 1.4,
    status: "claimed_by_provider",
  });
  assert.deepEqual(match.topNotes, ["Rosa", "Jazmín"]);
  assert.equal(match.confidence, null);
  assert.equal(match.evidenceStatus, "unconfirmed");
});

test("commercial copy is based on supplied facts and does not invent longevity or performance", () => {
  const copy = buildJbaeCommercialDescription({
    name: "Born in Roma",
    brand: "Valentino",
    olfactoryFamily: "Amaderada",
    characterTraits: "moderna y elegante",
    topNotes: ["Bergamota"],
    heartNotes: ["Jazmín"],
    baseNotes: ["Vainilla"],
    timesOfDay: ["Cita romántica", "Salida nocturna"],
  });
  assert.match(copy, /Born in Roma de Valentino/u);
  assert.match(copy, /Bergamota/u);
  assert.match(copy, /Jazmín/u);
  assert.match(copy, /Vainilla/u);
  assert.match(copy, /cita romántica, salida nocturna/u);
  assert.doesNotMatch(copy, /horas|larga duración|proyección intensa|estela/u);
});
