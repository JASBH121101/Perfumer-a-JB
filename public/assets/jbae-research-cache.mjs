const DATABASE_NAME = "maison-jb-jbae-research-cache";
const DATABASE_VERSION = 1;
const STORE_NAME = "searches";
const LEGACY_LOCAL_PREFIX = "jbae-query-cache:";
const MAX_RECORDS = 36;
const MAX_LOCAL_RECORDS = 12;
const MAX_ENTRY_BYTES = 96 * 1024;

export const JBAE_RESEARCH_CACHE_FRESH_MS = 24 * 60 * 60 * 1000;
export const JBAE_RESEARCH_CACHE_RETENTION_MS = 30 * 24 * 60 * 60 * 1000;

function normalizeKeyPart(value) {
  return String(value ?? "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/gu, " ")
    .trim()
    .replace(/\s+/gu, " ");
}

export function buildJbaeResearchSearchCacheKey(query, brand = "", engineVersion = "2.0.0-b2") {
  const normalizedQuery = normalizeKeyPart(query);
  const normalizedBrand = normalizeKeyPart(brand);
  if (normalizedQuery.length < 2) throw new TypeError("A fragrance query is required for research caching");
  return [String(engineVersion), normalizedBrand, normalizedQuery].join("::");
}

function buildLegacyLocalStorageKey(query, brand, engineVersion) {
  const normalizedQuery = normalizeKeyPart(query);
  const normalizedBrand = normalizeKeyPart(brand);
  return LEGACY_LOCAL_PREFIX + String(engineVersion) + ":" +
    (normalizedBrand ? normalizedBrand + "::" : "") + normalizedQuery;
}

function withinEntryLimit(value) {
  try {
    return new TextEncoder().encode(JSON.stringify(value)).byteLength <= MAX_ENTRY_BYTES;
  } catch {
    return false;
  }
}

function createIndexedDbStorage(indexedDB = globalThis.indexedDB) {
  if (!indexedDB || typeof indexedDB.open !== "function") return null;
  let databasePromise;

  function openDatabase() {
    if (!databasePromise) {
      databasePromise = new Promise(resolve => {
        let settled = false;
        const finish = value => {
          if (settled) return;
          settled = true;
          resolve(value);
        };
        try {
          const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);
          request.onupgradeneeded = () => {
            const database = request.result;
            if (!database.objectStoreNames.contains(STORE_NAME)) {
              database.createObjectStore(STORE_NAME, { keyPath: "key" });
            }
          };
          request.onsuccess = () => {
            const database = request.result;
            database.onversionchange = () => database.close();
            finish(database);
          };
          request.onerror = () => finish(null);
          request.onblocked = () => finish(null);
        } catch {
          finish(null);
        }
      });
    }
    return databasePromise;
  }

  return {
    async get(key) {
      const database = await openDatabase();
      if (!database) return null;
      return new Promise(resolve => {
        try {
          const transaction = database.transaction(STORE_NAME, "readonly");
          const request = transaction.objectStore(STORE_NAME).get(key);
          request.onsuccess = () => resolve(request.result ?? null);
          request.onerror = () => resolve(null);
          transaction.onabort = () => resolve(null);
        } catch {
          resolve(null);
        }
      });
    },

    async put(record) {
      if (!withinEntryLimit(record)) return false;
      const database = await openDatabase();
      if (!database) return false;
      return new Promise(resolve => {
        try {
          const transaction = database.transaction(STORE_NAME, "readwrite");
          const store = transaction.objectStore(STORE_NAME);
          const request = store.getAll();
          request.onsuccess = () => {
            const records = [...(request.result ?? []).filter(item => item.key !== record.key), record]
              .sort((a, b) => Number(b.savedAt) - Number(a.savedAt));
            const cutoff = Number(record.savedAt) - JBAE_RESEARCH_CACHE_RETENTION_MS;
            for (const oldRecord of records) {
              if (!Number.isFinite(oldRecord.savedAt) || oldRecord.savedAt < cutoff) {
                store.delete(oldRecord.key);
              }
            }
            for (const oldRecord of records.filter(item => item.key !== record.key).slice(MAX_RECORDS - 1)) {
              store.delete(oldRecord.key);
            }
            store.put(record);
          };
          request.onerror = () => transaction.abort();
          transaction.oncomplete = () => resolve(true);
          transaction.onerror = () => resolve(false);
          transaction.onabort = () => resolve(false);
        } catch {
          resolve(false);
        }
      });
    },
  };
}

/**
 * Backward-compatible localStorage fallback. It uses the existing v2 B2 key
 * and payload shape so results already cached by PR #402 remain readable.
 */
function createLegacyLocalStorageStorage(localStorage = globalThis.localStorage) {
  if (!localStorage || typeof localStorage.getItem !== "function" ||
      typeof localStorage.setItem !== "function") return null;

  return {
    async get(key) {
      try {
        const rawKeyParts = String(key).split("::");
        if (rawKeyParts.length !== 2 && rawKeyParts.length !== 3) return null;
        const [version, brand = "", query] = rawKeyParts.length === 3
          ? rawKeyParts
          : [rawKeyParts[0], "", rawKeyParts[1]];
        const legacyKey = buildLegacyLocalStorageKey(query, brand, version);
        const raw = localStorage.getItem(legacyKey);
        if (!raw || new TextEncoder().encode(raw).byteLength > MAX_ENTRY_BYTES) return null;
        const entry = JSON.parse(raw);
        const savedAt = Date.parse(entry?.cachedAt || "");
        if (entry?.version !== version || !Number.isFinite(savedAt) ||
            entry?.payload?.engine !== "JBAE" || !Array.isArray(entry.payload.matches)) return null;
        return { key, version, savedAt, query, brand, payload: entry.payload };
      } catch {
        return null;
      }
    },

    async put(record) {
      if (!withinEntryLimit(record)) return false;
      try {
        const legacyKey = buildLegacyLocalStorageKey(record.query, record.brand, record.version);
        const entry = JSON.stringify({
          version: record.version,
          cachedAt: new Date(record.savedAt).toISOString(),
          payload: record.payload,
        });
        if (new TextEncoder().encode(entry).byteLength > MAX_ENTRY_BYTES) return false;
        localStorage.setItem(legacyKey, entry);

        const entries = [];
        for (let index = 0; index < localStorage.length; index += 1) {
          const key = localStorage.key(index);
          if (!key?.startsWith(LEGACY_LOCAL_PREFIX)) continue;
          try {
            const value = JSON.parse(localStorage.getItem(key) || "null");
            entries.push({ key, savedAt: Date.parse(value?.cachedAt || "") || 0 });
          } catch {
            entries.push({ key, savedAt: 0 });
          }
        }
        entries.sort((a, b) => b.savedAt - a.savedAt);
        for (const old of entries.slice(MAX_LOCAL_RECORDS)) localStorage.removeItem(old.key);
        return true;
      } catch {
        return false;
      }
    },
  };
}

function validRecord(record, engineVersion, now) {
  if (!record || record.version !== engineVersion || !Number.isFinite(record.savedAt)) return false;
  const age = now - record.savedAt;
  return age >= 0 && age <= JBAE_RESEARCH_CACHE_RETENTION_MS &&
    record.payload?.engine === "JBAE" && Array.isArray(record.payload.matches) &&
    record.payload.matches.length > 0 && withinEntryLimit(record);
}

/**
 * Stores only successful fragrance-search results in this browser. IndexedDB is
 * primary; localStorage remains a no-new-infrastructure fallback and migrates
 * the existing PR #402 cache records. No credentials or product records are saved.
 */
export function createJbaeResearchCache({
  storage,
  indexedDB,
  localStorage,
  now = () => Date.now(),
  engineVersion = "2.0.0-b2",
} = {}) {
  let availableIndexedDB = indexedDB;
  let availableLocalStorage = localStorage;
  if (availableIndexedDB === undefined) {
    try { availableIndexedDB = globalThis.indexedDB; } catch { availableIndexedDB = null; }
  }
  if (availableLocalStorage === undefined) {
    try { availableLocalStorage = globalThis.localStorage; } catch { availableLocalStorage = null; }
  }
  const primary = storage ?? createIndexedDbStorage(availableIndexedDB);
  const fallback = storage ? null : createLegacyLocalStorageStorage(availableLocalStorage);

  return Object.freeze({
    async get(query, brand = "") {
      try {
        const key = buildJbaeResearchSearchCacheKey(query, brand, engineVersion);
        const [version, normalizedBrand, normalizedQuery] = key.split("::");
        let record = null;
        try {
          record = await primary?.get?.(key);
        } catch {
          record = null;
        }
        if (!validRecord(record, engineVersion, now()) && fallback) {
          record = await fallback.get(key);
        }
        if (!validRecord(record, engineVersion, now())) return null;
        return Object.freeze({ ...record, query: record.query ?? normalizedQuery, brand: record.brand ?? normalizedBrand });
      } catch {
        return null;
      }
    },

    async put(query, brand = "", payload) {
      if (payload?.engine !== "JBAE" || !Array.isArray(payload.matches) || payload.matches.length === 0) return false;
      try {
        const key = buildJbaeResearchSearchCacheKey(query, brand, engineVersion);
        const [version, normalizedBrand, normalizedQuery] = key.split("::");
        const record = {
          key,
          version,
          savedAt: now(),
          query: normalizedQuery,
          brand: normalizedBrand,
          payload,
        };
        if (!withinEntryLimit(record)) return false;
        let stored = false;
        try {
          stored = await primary?.put?.(record) === true;
        } catch {
          stored = false;
        }
        if (stored) return true;
        return fallback ? await fallback.put(record) : false;
      } catch {
        return false;
      }
    },
  });
}

/**
 * A record is fresh only for 24 hours and only when every reported attribute is
 * within its B2 freshness window. Unknown/future dates and conflicts re-query.
 */
export function isJbaeResearchCacheReusable(
  record,
  normalizedMatches,
  now = Date.now(),
  engineVersion = "2.0.0-b2",
) {
  if (!validRecord(record, engineVersion, now) ||
      !Array.isArray(normalizedMatches) || normalizedMatches.length === 0) return false;
  const age = now - Number(record.savedAt);
  if (!Number.isFinite(age) || age < 0 || age > JBAE_RESEARCH_CACHE_FRESH_MS) return false;
  return normalizedMatches.every(match => {
    const allFields = Object.values(match?.researchEvidence?.fields ?? {});
    // An unreported field is absence of a value, not stale evidence. Ignore it,
    // but never ignore a supplied value that lacks field-level evidence.
    const reportedFields = allFields.filter(field => field?.status !== "not_reported");
    return reportedFields.length > 0 && reportedFields.every(field =>
      field?.freshness?.state === "fresh" && field?.conflict !== true
    );
  });
}
