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

function createLocalStorage() {
  const values = new Map();
  return {
    get length() { return values.size; },
    getItem(key) { return values.get(key) ?? null; },
    setItem(key, value) { values.set(key, String(value)); },
    removeItem(key) { values.delete(key); },
    key(index) { return [...values.keys()][index] ?? null; },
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

test("JBAE cache persists successful candidates across cache instances using the same storage", async () => {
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
  const restored = await secondPageCache.get("Hónor & Glory", "lattafa");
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

test("JBAE cache retains legacy localStorage records from the 24-hour cache migration", async () => {
  const localStorage = createLocalStorage();
  const now = Date.parse("2026-12-17T03:00:00Z");
  const payload = {
    engine: "JBAE",
    attribution: "Data: 10ML Fragrance Index",
    matches: [{ name: "Honor & Glory", brand: "Lattafa" }],
  };
  localStorage.setItem(
    "jbae-query-cache:2.0.0-b2:lattafa::honor glory",
    JSON.stringify({ version: "2.0.0-b2", cachedAt: new Date(now - 2 * 60 * 60 * 1000).toISOString(), payload }),
  );
  const cache = createJbaeResearchCache({ indexedDB: null, localStorage, now: () => now });
  const result = await cache.get("Honor & Glory", "Lattafa");
  assert.equal(result.payload.matches[0].name, "Honor & Glory");
  assert.equal(result.savedAt, now - 2 * 60 * 60 * 1000);
});

test("JBAE cache falls back to bounded localStorage when IndexedDB is unavailable", async () => {
  const localStorage = createLocalStorage();
  const now = Date.parse("2026-12-17T03:00:00Z");
  const cache = createJbaeResearchCache({ indexedDB: null, localStorage, now: () => now });
  const payload = { engine: "JBAE", matches: [{ name: "Invictus", brand: "Rabanne" }] };
  assert.equal(await cache.put("Invictus", "Rabanne", payload), true);
  assert.equal(localStorage.length, 1);
  const restored = await cache.get("Invictus", "Rabanne");
  assert.equal(restored.payload.matches[0].name, "Invictus");
});

test("JBAE cache rejects oversized responses instead of filling browser storage", async () => {
  const storage = createMemoryStorage();
  const cache = createJbaeResearchCache({ storage, now: () => Date.now() });
  const payload = { engine: "JBAE", matches: [{ name: "X", notes: "x".repeat(100_000) }] };
  assert.equal(await cache.put("X fragrance", "Brand", payload), false);
  assert.equal(storage.records.size, 0);
});

test("JBAE cache reuse ignores absent attributes but revalidates values without field evidence", () => {
  const now = Date.parse("2026-12-17T03:00:00Z");
  const record = { version: "2.0.0-b2", savedAt: now, payload: { engine: "JBAE", matches: [{ name: "Honor & Glory" }] } };
  const match = { researchEvidence: { fields: {
    family: { status: "reported", freshness: { state: "fresh" }, conflict: false },
    audience: { status: "not_reported", freshness: { state: "unknown_date" }, conflict: false },
  } } };
  assert.equal(isJbaeResearchCacheReusable(record, [match], now), true);
  const withoutEvidence = { researchEvidence: { fields: {
    family: { status: "value_without_field_evidence", freshness: { state: "unknown_date" }, conflict: false },
  } } };
  assert.equal(isJbaeResearchCacheReusable(record, [withoutEvidence], now), false);
  const onlyMissing = { researchEvidence: { fields: {
    family: { status: "not_reported", freshness: { state: "unknown_date" }, conflict: false },
  } } };
  assert.equal(isJbaeResearchCacheReusable(record, [onlyMissing], now), false);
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
