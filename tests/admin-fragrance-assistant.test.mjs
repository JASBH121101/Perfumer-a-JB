import test from "node:test";
import assert from "node:assert/strict";
import {
  buildJbaeCommercialDescription,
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
