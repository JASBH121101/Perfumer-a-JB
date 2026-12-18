import test from "node:test";
import assert from "node:assert/strict";
import {
  buildJbaeCommercialDescription,
  buildJbaeResearchEvidenceReport,
  buildJbaeResearchQueryCacheKey,
  readJbaeResearchCache,
  writeJbaeResearchCache,
  assessJbaeEvidenceConflict,
  buildJbaeResearchCacheDescriptor,
  evaluateJbaeEvidenceFreshness,
  rankJbaeEvidenceSources,
  buildJbaeFragranceFieldPatch,
  normalizeJbaeFragranceMatch,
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
  assert.deepEqual(match.topNotes, ["Piña", "Crema quemada"]);
  assert.deepEqual(match.heartNotes, ["Canela"]);
  assert.deepEqual(match.baseNotes, ["Vainilla", "Sándalo"]);
  assert.equal(match.characterTraits, "Cálido y envolvente");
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

test("JBAE keeps Gourmand distinct from Dulce and never derives aromatic profiles from technical family", () => {
  const match = normalizeJbaeFragranceMatch({
    name: "Asad Bourbon",
    brand: "Lattafa",
    attributes: {
      family: "Gourmand",
      accords: ["gourmand", "sweet", "green", "smoky"],
      topNotes: ["Cocoa", "Cardamom", "Caramel"],
      character: "A boozy, vanilla-heavy cousin of Asad",
    },
    evidence: { status: "unconfirmed" },
  });

  assert.equal(match.olfactoryFamily, "Gourmand");
  assert.deepEqual(match.aromaticProfiles, ["Gourmand", "Dulce", "Verde", "Ahumado"]);
  assert.deepEqual(match.topNotes, ["Cacao", "Cardamomo", "Caramelo"]);
  assert.equal(match.characterTraits, "Una variante de Asad con notas licorosas y un marcado protagonismo de vainilla.");

  const familyOnly = normalizeJbaeFragranceMatch({
    name: "Family Only",
    brand: "Unknown House",
    attributes: { family: "Gourmand" },
    evidence: { status: "unconfirmed" },
  });
  assert.equal(familyOnly.olfactoryFamily, "Gourmand");
  assert.deepEqual(familyOnly.aromaticProfiles, []);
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


test("Research Engine B2 prioritizes official evidence without discarding secondary alternatives", () => {
  const ranked = rankJbaeEvidenceSources({
    status: "reported",
    value: "EDP",
    observedAt: "2026-12-10T00:00:00Z",
    source: { name: "Secondary index", type: "secondary" },
    alternatives: [
      { value: "EDT", observedAt: "2026-12-11T00:00:00Z", source: { name: "Manufacturer", type: "official" } },
      { value: "Parfum", source: { name: "Community", type: "community" } },
    ],
  });
  assert.equal(ranked[0].value, "EDT");
  assert.equal(ranked[0].sourceClass, "official");
  assert.equal(ranked.find(item => item.value === "EDP").sourceClass, "secondary");
  assert.equal(ranked.find(item => item.value === "Parfum").sourceClass, "community");
  assert.equal(ranked.length, 3, "All source alternatives must remain available");
});

test("Research Engine B2 never auto-resolves contradictory values even when an official source ranks first", () => {
  const decision = assessJbaeEvidenceConflict({
    status: "conflict",
    value: "EDP",
    source: { name: "Secondary", type: "secondary" },
    alternatives: [{ value: "EDT", source: { name: "Manufacturer", type: "official" } }],
  });
  assert.equal(decision.conflict, true);
  assert.equal(decision.preferredValue, undefined);
  assert.equal(decision.requiresHumanReview, true);
  assert.match(decision.reason, /revisión humana/u);
});

test("Research Engine B2 freshness policy is deterministic and treats unknown/future dates as stale for review", () => {
  const now = Date.parse("2026-12-17T00:00:00Z");
  assert.equal(evaluateJbaeEvidenceFreshness({ observedAt: "2026-12-01T00:00:00Z" }, "concentration", now).state, "fresh");
  assert.equal(evaluateJbaeEvidenceFreshness({ observedAt: "2025-01-01T00:00:00Z" }, "concentration", now).state, "stale");
  assert.equal(evaluateJbaeEvidenceFreshness({}, "family", now).state, "unknown_date");
  assert.equal(evaluateJbaeEvidenceFreshness({ observedAt: "2027-01-01T00:00:00Z" }, "family", now).state, "invalid_future_date");
});

test("Research Engine B2 creates a stable versioned cache descriptor without persisting or exposing product operations", () => {
  const match = normalizeJbaeFragranceMatch({
    name: "Honor & Glory",
    brand: "Lattafa",
    attributes: { concentration: "EDP" },
    evidence: { fields: { concentration: { status: "reported", value: "EDP", observedAt: "2026-12-10T00:00:00Z" } } },
  });
  const descriptor = buildJbaeResearchCacheDescriptor(match);
  assert.equal(descriptor.key, "jbae-research:lattafa::honor glory");
  assert.equal(descriptor.version, "2.1.0-b1");
  assert.ok(descriptor.fields.concentration);
  assert.throws(() => buildJbaeResearchCacheDescriptor({ name: "Only name", fieldEvidence: {} }), /brand and fragrance identity/u);
});


test("Research Engine B2 report is attached to normalized candidates with source, conflict and freshness diagnostics", () => {
  const now = Date.parse("2026-12-17T00:00:00Z");
  const report = buildJbaeResearchEvidenceReport({
    concentration: {
      status: "conflict",
      value: "EDP",
      observedAt: "2026-12-10T00:00:00Z",
      source: { name: "Secondary", type: "secondary" },
      alternatives: [{ value: "EDT", observedAt: "2026-12-11T00:00:00Z", source: { name: "Manufacturer", type: "official" } }],
    },
    family: { status: "reported", value: "Woody", source: { name: "Provider", type: "provider" } },
  }, now);
  assert.equal(report.version, "2.1.0-b1");
  assert.equal(report.fields.concentration.conflict, true);
  assert.equal(report.fields.concentration.requiresHumanReview, true);
  assert.equal(report.fields.concentration.sources[0].sourceClass, "official");
  assert.deepEqual(report.conflictFields, ["concentration"]);
  assert.deepEqual(report.unknownDateFields, ["family"]);
});


test("Research Engine B2 local cache is versioned, expires after 24 hours and degrades safely without storage", () => {
  const values = new Map();
  const storage = {
    get length() { return values.size; },
    getItem(key) { return values.has(key) ? values.get(key) : null; },
    setItem(key, value) { values.set(key, String(value)); },
    removeItem(key) { values.delete(key); },
    key(index) { return [...values.keys()][index] ?? null; },
  };
  const now = Date.parse("2026-12-17T12:00:00Z");
  const key = buildJbaeResearchQueryCacheKey("Honor & Glory", "Lattafa");
  const payload = { engine: "JBAE", matches: [{ name: "Honor & Glory", brand: "Lattafa" }] };
  assert.ok(key.includes("2.1.0-b1:lattafa::honor glory"));
  assert.equal(writeJbaeResearchCache(storage, key, payload, now), true);
  assert.deepEqual(readJbaeResearchCache(storage, key, now)?.payload, payload);
  assert.equal(readJbaeResearchCache(storage, key, now + 25 * 60 * 60 * 1000), null);
  assert.equal(writeJbaeResearchCache(storage, key, { engine: "OTHER", matches: [] }, now), false);
  assert.equal(readJbaeResearchCache({ getItem() { throw new Error("blocked"); } }, key, now), null);
  assert.throws(() => buildJbaeResearchQueryCacheKey("x"), /query is required/u);
});

test("Research Engine B2 keeps provider, specialist, community, editorial and manual source classes distinct", () => {
  const ranked = rankJbaeEvidenceSources({
    value: "provider", source: { type: "provider" },
    alternatives: [
      { value: "specialist", source: { type: "specialist" } },
      { value: "editorial", source: { type: "editorial_inference" } },
      { value: "manual", source: { type: "manual" } },
      { value: "unknown", source: { type: "other" } },
    ],
  });
  assert.deepEqual(Object.fromEntries(ranked.map(item => [item.value, item.sourceClass])), {
    specialist: "secondary", provider: "provider", editorial: "editorial_inference", manual: "manual", unknown: "unclassified",
  });
});


test("JBAE preserves Gourmand as a distinct allowed Spanish aromatic profile and removes unavailable notes", () => {
  const match=normalizeJbaeFragranceMatch({
    name:"Honor & Glory",brand:"Lattafa",
    attributes:{
      accords:["woody","gourmand"],
      topNotes:["Not available","Pink pepper"],
      heartNotes:["Unknown"],
      baseNotes:["Vanilla"],
    },
  });
  assert.deepEqual(match.aromaticProfiles,["Amaderado","Gourmand"]);
  assert.deepEqual(match.topNotes,["Pimienta rosa"]);
  assert.deepEqual(match.heartNotes,[]);
  assert.deepEqual(match.baseNotes,["Vainilla"]);
  const patch=buildJbaeFragranceFieldPatch(match);
  assert.deepEqual(patch.aromaticProfiles,["Amaderado","Gourmand"]);
  assert.equal(patch.topNotes,"Pimienta rosa");
  assert.equal("heartNotes" in patch,false);
});

test("JBAE translates known English note phrases and suppresses unknown English notes", () => {
  const match=normalizeJbaeFragranceMatch({
    name:"Language Safety Sample",
    brand:"Test House",
    attributes:{
      topNotes:["Bourbon vanilla","Mysterious woodland petals","Oud"],
      heartNotes:["Calabrian bergamot","Fresh green leaves"],
    },
  });
  assert.deepEqual(match.topNotes,["Vainilla Bourbon","Oud"]);
  assert.deepEqual(match.heartNotes,["Bergamota de Calabria"]);
});
