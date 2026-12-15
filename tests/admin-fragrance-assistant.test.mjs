import test from "node:test";
import assert from "node:assert/strict";
import {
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
      source: { name: "Scento Perfume Database", url: "https://www.scento.com/perfume-database", attribution: "Scento — https://www.scento.com/perfume-database", license: "CC BY 4.0", licenseUrl: "https://creativecommons.org/licenses/by/4.0/", notice: "Scento no respalda ni avala a JBAE o JB Parfums." },
    },
  });
  assert.equal(match.name, "Invictus");
  assert.equal(match.brand, "Rabanne");
  assert.equal(match.concentration, "EDT");
  assert.equal(match.evidenceStatus, "unconfirmed");
  assert.deepEqual(match.topNotes, ["Pomelo", "Notas marinas"]);
  assert.deepEqual(match.heartNotes, ["Laurel"]);
  assert.deepEqual(match.baseNotes, ["Ámbar gris", "Madera de guayaco"]);
  assert.equal(match.source.attribution, "Scento — https://www.scento.com/perfume-database");
  assert.equal(match.source.license, "CC BY 4.0");
  assert.equal(match.source.licenseUrl, "https://creativecommons.org/licenses/by/4.0/");
  assert.match(match.source.notice, /Scento no respalda ni avala/u);
});

test("JBAE field patch contains only reference identity and olfactory notes", () => {
  const patch = buildJbaeFragranceFieldPatch({
    name: "Invictus",
    brand: "Rabanne",
    concentration: "EDT",
    olfactoryFamily: "Amaderada acuática",
    topNotes: ["Pomelo", "Notas marinas"],
    heartNotes: ["Laurel"],
    baseNotes: ["Ámbar gris"],
    priceNIO: 999,
    longevityHours: 12,
    stockQuantity: 100,
  });
  assert.deepEqual(patch, {
    inspiredBy: "Invictus",
    inspiredBrand: "Rabanne",
    olfactoryFamily: "Amaderada acuática",
    topNotes: "Pomelo\nNotas marinas",
    heartNotes: "Laurel",
    baseNotes: "Ámbar gris",
  });
  assert.equal("priceNIO" in patch, false);
  assert.equal("longevityHours" in patch, false);
  assert.equal("stockQuantity" in patch, false);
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
