import test from "node:test";
import assert from "node:assert/strict";
import {
  MAISON_JB_COMMERCIAL_LINES,
  getMaisonJbCommercialLine,
  listMaisonJbCommercialLines,
  normalizeMaisonJbCommercialLineId,
} from "../src/domain/maison-jb-commercial-lines.mjs";

test("MAISON JB exposes the three approved commercial lines in display order", () => {
  assert.deepEqual(
    MAISON_JB_COMMERCIAL_LINES.map(({ id, name, subtitle, sortOrder }) => ({ id, name, subtitle, sortOrder })),
    [
      {
        id: "essences-privees",
        name: "ESSENCES PRIVÉES",
        subtitle: "Creaciones originales de la casa",
        sortOrder: 10,
      },
      {
        id: "maison-jb-signature",
        name: "MAISON JB SIGNATURE",
        subtitle: "Fragancias preparadas por la casa",
        sortOrder: 20,
      },
      {
        id: "fragancias",
        name: "FRAGANCIAS",
        subtitle: "Inspiraciones para cada estilo",
        sortOrder: 30,
      },
    ],
  );
});

test("commercial line normalization accepts only known IDs and preserves unassigned records", () => {
  assert.equal(normalizeMaisonJbCommercialLineId(" ESSENCES-PRIVEES "), "essences-privees");
  assert.equal(normalizeMaisonJbCommercialLineId("maison-jb-signature"), "maison-jb-signature");
  assert.equal(normalizeMaisonJbCommercialLineId("FRAGANCIAS"), "fragancias");
  assert.equal(normalizeMaisonJbCommercialLineId(null), null);
  assert.equal(normalizeMaisonJbCommercialLineId(undefined), null);
  assert.equal(normalizeMaisonJbCommercialLineId("  "), null);
  assert.throws(
    () => normalizeMaisonJbCommercialLineId("beauty"),
    /Unsupported MAISON JB commercial line/u,
  );
  assert.throws(
    () => normalizeMaisonJbCommercialLineId(3),
    /must be a string or null/u,
  );
});

test("commercial line lookup returns the approved public copy", () => {
  assert.deepEqual(getMaisonJbCommercialLine("essences-privees"), {
    id: "essences-privees",
    name: "ESSENCES PRIVÉES",
    subtitle: "Creaciones originales de la casa",
    description: "Composiciones exclusivas desarrolladas por MAISON JB.",
    sortOrder: 10,
  });
  assert.equal(getMaisonJbCommercialLine(null), null);
});

test("commercial line registry is immutable and list results cannot mutate the source", () => {
  assert.ok(Object.isFrozen(MAISON_JB_COMMERCIAL_LINES));
  assert.ok(MAISON_JB_COMMERCIAL_LINES.every(Object.isFrozen));
  const listed = listMaisonJbCommercialLines();
  listed[0].name = "Altered";
  assert.equal(getMaisonJbCommercialLine("essences-privees").name, "ESSENCES PRIVÉES");
});
