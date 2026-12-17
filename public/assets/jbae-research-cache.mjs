const DATABASE_NAME = "maison-jb-jbae-research-cache";
const DATABASE_VERSION = 1;
const STORE_NAME = "searches";
const MAX_RECORDS = 36;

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
          request.onsuccess = () => finish(request.result);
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
            for (const oldRecord of records.slice(MAX_RECORDS)) store.delete(oldRecord.key);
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
 * Stores only successful public fragrance-search results in this browser's IndexedDB.
 * It never stores Admin credentials, sessions, product records, prices, stock or images.
 */
export function createJbaeResearchCache({
  storage = createIndexedDbStorage(),
  now = () => Date.now(),
  engineVersion = "2.0.0-b2",
} = {}) {
  return Object.freeze({
    async get(query, brand = "") {
      if (!storage || typeof storage.get !== "function") return null;
      let key;
      try {
        key = buildJbaeResearchSearchCacheKey(query, brand, engineVersion);
        const record = await storage.get(key);
        if (!record || record.version !== engineVersion || !Number.isFinite(record.savedAt)) return null;
        const age = now() - record.savedAt;
        if (age < 0 || age > JBAE_RESEARCH_CACHE_RETENTION_MS) return null;
        if (record.payload?.engine !== "JBAE" || !Array.isArray(record.payload?.matches)) return null;
        return record;
      } catch {
        return null;
      }
    },

    async put(query, brand = "", payload) {
      if (!storage || typeof storage.put !== "function") return false;
      if (payload?.engine !== "JBAE" || !Array.isArray(payload.matches) || payload.matches.length === 0) return false;
      try {
        const record = {
          key: buildJbaeResearchSearchCacheKey(query, brand, engineVersion),
          version: engineVersion,
          savedAt: now(),
          payload,
        };
        return await storage.put(record) === true;
      } catch {
        return false;
      }
    },
  });
}

/**
 * Reuse is allowed only for at most 24 hours and when every reported attribute
 * is within its own B2 freshness window. Missing dates or conflicts force re-query.
 */
export function isJbaeResearchCacheReusable(
  record,
  normalizedMatches,
  now = Date.now(),
  engineVersion = "2.0.0-b2",
) {
  if (!record || record.version !== engineVersion || !Array.isArray(normalizedMatches) || normalizedMatches.length === 0) {
    return false;
  }
  const age = now - Number(record.savedAt);
  if (!Number.isFinite(age) || age < 0 || age > JBAE_RESEARCH_CACHE_FRESH_MS) return false;
  return normalizedMatches.every(match => {
    const fields = Object.values(match?.researchEvidence?.fields ?? {});
    const reportedFields = fields.filter(field => field?.status !== "not_reported");
    return reportedFields.length > 0 && reportedFields.every(field =>
      field?.freshness?.state === "fresh" && field?.conflict !== true
    );
  });
}
