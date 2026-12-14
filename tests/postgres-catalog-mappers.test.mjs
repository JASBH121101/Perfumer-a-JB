import test from "node:test";
import assert from "node:assert/strict";
import { PUBLIC_SEGMENT_SQL, publicSegmentFromRows } from "../src/platform/postgres-catalog-mappers.mjs";

test("inspiration products with a family join the corresponding public family section", () => {
  assert.deepEqual(publicSegmentFromRows({
    classification: "Inspiración",
    commercial_family: "Árabe",
  }), { id: "family:arabe", label: "Árabes" });
  assert.deepEqual(publicSegmentFromRows({
    classification: "Inspiración",
    commercial_family: "Diseñador",
  }), { id: "family:disenador", label: "Diseñadores" });
  assert.deepEqual(publicSegmentFromRows({
    classification: "Inspiración",
    commercial_family: "Nicho",
  }), { id: "family:nicho", label: "Nicho" });
});

test("legacy inspirations without a family remain in the general inspiration segment", () => {
  assert.deepEqual(publicSegmentFromRows({
    classification: "Inspiración",
    commercial_family: "",
  }), { id: "classification:inspiracion", label: "Inspiraciones" });
});

test("generic products remain separate even if stale family metadata exists", () => {
  assert.deepEqual(publicSegmentFromRows({
    classification: "Genérico",
    commercial_family: "Árabe",
  }), { id: "classification:generico", label: "Genéricos" });
});

test("PostgreSQL segment filter uses the same generic, family and legacy-inspiration precedence", () => {
  const generic = PUBLIC_SEGMENT_SQL.indexOf("= 'generico'");
  const family = PUBLIC_SEGMENT_SQL.indexOf("trim(COALESCE(p.attributes_json::jsonb ->> 'commercialFamily', '')) <> ''");
  const inspiration = PUBLIC_SEGMENT_SQL.indexOf("= 'inspiracion'");
  assert.ok(generic >= 0 && family > generic && inspiration > family);
});
