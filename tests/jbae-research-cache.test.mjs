import test from "node:test";
import assert from "node:assert/strict";
import {
  buildJbaeResearchSearchCacheKey,
  createJbaeResearchCache,
  isJbaeResearchCacheReusable,
  JBAE_RESEARCH_CACHE_FRESH_MS,
  JBAE_RESEARCH_CACHE_RETENTION_MS,
} from "../public/assets/jbae-research-cache.mjs";

function createMemoryStorage() {
  const records = new Map();
  return {
    records,
    async get(key) { return records.get(key) ?? null; },
    async put(record) { records.set(record.key, structuredClone(record)); return true; },
  };
}

test("JBAE cache key normalizes brand and fragrance identity without losing separation", () => {
  assert.equal(
    buildJbaeResearchSearchCacheKey("Hónor & Glory", "LATTAFA", "2.0.0-b2"),
    "2.0.0-b2::lattafa::honor glory",
  );
  assert.notEqual(
    buildJbaeResearchSearchCacheKey("Honor & Glory", "Lattafa", "2.0.0-b2"),
    buildJbaeResearchSearchCacheKey("Honor & Glory", "Armaf", "2.0.0-b2"),
  );
});

test("JBAE cache persists successful candidates across cache instances using the same browser store", async () => {
  const storage = createMemoryStorage();
  const now = Date.parse("2026-12-17T03:00:00Z");
  const firstPageCache = createJbaeResearchCache({ storage, now: () => now, engineVersion: "2.0.0-b2" });
  const payload = {
    engine: "JBAE",
    attribution: "Data: 10ML Fragrance Index",
    matches: [{ name: "Honor & Glory", brand: "Lattafa", evidence: { status: "unconfirmed" } }],
  };
  assert.equal(await firstPageCache.put("Honor & Glory", "Lattafa", payload), true);

  const secondPageCache = createJbaeResearchCache({ storage, now: () => now + 1000, engineVersion: "2.0.0-b2" });
  const restored = await secondPageCache.get("honor & glory", "lattafa");
  assert.equal(restored.payload.matches[0].name, "Honor & Glory");
  assert.equal(restored.payload.attribution, "Data: 10ML Fragrance Index");
  assert.equal(restored.version, "2.0.0-b2");
});

test("JBAE cache stores only successful non-empty search responses", async () => {
  const storage = createMemoryStorage();
  const cache = createJbaeResearchCache({ storage, now: () => 1000 });
  assert.equal(await cache.put("Honor & Glory", "Lattafa", { engine: "JBAE", matches: [] }), false);
  assert.equal(await cache.put("Honor & Glory", "Lattafa", { engine: "Other", matches: [{ name: "X" }] }), false);
  assert.equal(storage.records.size, 0);
});

test("JBAE cache reuse requires current version, 24-hour window, fresh dates and no conflicts", () => {
  const now = Date.parse("2026-12-17T03:00:00Z");
  const record = {
    version: "2.0.0-b2",
    savedAt: now - 60_000,
    payload: { engine: "JBAE", matches: [{ name: "Honor & Glory" }] },
  };
  const fresh = [{ researchEvidence: { fields: {
    concentration: { freshness: { state: "fresh" }, conflict: false },
    family: { freshness: { state: "fresh" }, conflict: false },
  } } }];
  assert.equal(isJbaeResearchCacheReusable(record, fresh, now, "2.0.0-b2"), true);
  assert.equal(isJbaeResearchCacheReusable(record, fresh, now, "2.0.0-b3"), false);
  assert.equal(isJbaeResearchCacheReusable({ ...record, savedAt: now - JBAE_RESEARCH_CACHE_FRESH_MS - 1 }, fresh, now), false);
  assert.equal(isJbaeResearchCacheReusable({ ...record, savedAt: now + 1 }, fresh, now), false);
  assert.equal(isJbaeResearchCacheReusable(record, [], now), false);
});

test("JBAE cache forces re-query for unknown, stale, future-dated or conflicting attributes", () => {
  const now = Date.parse("2026-12-17T03:00:00Z");
  const record = { version: "2.0.0-b2", savedAt: now, payload: { engine: "JBAE", matches: [{ name: "X" }] } };
  for (const field of [
    { freshness: { state: "unknown_date" }, conflict: false },
    { freshness: { state: "stale" }, conflict: false },
    { freshness: { state: "invalid_future_date" }, conflict: false },
    { freshness: { state: "fresh" }, conflict: true },
  ]) {
    const matches = [{ researchEvidence: { fields: { family: field } } }];
    assert.equal(isJbaeResearchCacheReusable(record, matches, now), false);
  }
});

test("JBAE cache does not serve entries older than its 30-day retention limit", async () => {
  const storage = createMemoryStorage();
  const now = Date.parse("2026-12-17T03:00:00Z");
  const key = buildJbaeResearchSearchCacheKey("Honor & Glory", "Lattafa");
  storage.records.set(key, {
    key,
    version: "2.0.0-b2",
    savedAt: now - JBAE_RESEARCH_CACHE_RETENTION_MS - 1,
    payload: { engine: "JBAE", matches: [{ name: "Honor & Glory" }] },
  });
  const cache = createJbaeResearchCache({ storage, now: () => now, engineVersion: "2.0.0-b2" });
  assert.equal(await cache.get("Honor & Glory", "Lattafa"), null);
});

test("JBAE cache reuse ignores absent attributes but revalidates values without field evidence", () => {
  const now = Date.parse("2026-12-17T03:00:00Z");
  const record = { version: "2.0.0-b2", savedAt: now, payload: { engine: "JBAE", matches: [{ name: "Honor & Glory" }] } };
  const match = { researchEvidence: { fields: {
    family: { status: "unconfirmed", freshness: { state: "fresh" }, conflict: false },
    audience: { status: "not_reported", freshness: { state: "unknown_date" }, conflict: false },
  } } };
  assert.equal(isJbaeResearchCacheReusable(record, [match], now), true);
  const missingEvidence = { researchEvidence: { fields: {
    family: { status: "value_without_field_evidence", freshness: { state: "unknown_date" }, conflict: false },
  } } };
  assert.equal(isJbaeResearchCacheReusable(record, [missingEvidence], now), false);
});
