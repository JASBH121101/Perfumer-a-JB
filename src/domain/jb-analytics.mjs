const EVENT_TYPES = new Set([
  "page_view",
  "product_view",
  "product_click",
  "cart_add",
  "whatsapp_click",
]);
const PRODUCT_EVENT_TYPES = new Set(["product_view", "product_click", "cart_add"]);
const SESSION_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu;
const SAFE_SOURCE_PATTERN = /^[a-z0-9._-]{1,60}$/u;

function safeLabel(value, maxLength = 80) {
  if (typeof value !== "string") return null;
  const normalized = value.replace(/[\u0000-\u001f\u007f]/gu, " ").replace(/\s+/gu, " ").trim();
  return normalized ? normalized.slice(0, maxLength) : null;
}

function safePath(value) {
  if (typeof value !== "string" || !value.startsWith("/") || value.length > 500) return "/";
  try {
    const url = new URL(value, "https://analytics.invalid");
    if (url.origin !== "https://analytics.invalid") return "/";
    return url.pathname.slice(0, 300) || "/";
  } catch {
    return "/";
  }
}

function classifySource(utmSource, referer, origin) {
  const candidate = safeLabel(utmSource, 60)?.toLowerCase() || "";
  const hostOf = value => {
    try { return new URL(value).hostname.toLowerCase(); } catch { return ""; }
  };
  const refererHost = hostOf(referer);
  const originHost = hostOf(origin);
  const source = candidate || refererHost;
  if (!source || !refererHost && !candidate) return "direct";
  if (refererHost && originHost && refererHost === originHost && !candidate) return "internal";
  if (/google|bing|yahoo|duckduckgo|search/iu.test(source)) return "search";
  if (/facebook|instagram|tiktok|twitter|(^|\.)x\.com|pinterest|youtube/iu.test(source)) return "social";
  if (/whatsapp/iu.test(source)) return "whatsapp";
  if (candidate) return "campaign";
  return "referral";
}

function classifyDevice(userAgent) {
  const agent = String(userAgent || "").slice(0, 1000);
  if (/ipad|tablet|kindle|silk/iu.test(agent)) return "tablet";
  if (/mobi|iphone|ipod|android|windows phone/iu.test(agent)) return "mobile";
  return agent ? "desktop" : "unknown";
}

function normalizeCoordinateLabel(value) {
  const label = safeLabel(value, 80);
  return label;
}

function validDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/u.test(value)) return false;
  const parsed = new Date(value + "T00:00:00.000Z");
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

/**
 * Normalize one first-party analytics event. It deliberately excludes IP
 * addresses, raw user-agent strings, full referrer URLs, and GPS coordinates.
 */
export function normalizeAnalyticsEvent(input, {
  userAgent = "",
  referer = "",
  origin = "",
  cf = null,
  now = new Date(),
  idFactory = () => globalThis.crypto.randomUUID(),
} = {}) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new TypeError("El evento de analítica no es válido");
  }
  const type = String(input.type ?? "").trim();
  if (!EVENT_TYPES.has(type)) throw new TypeError("El tipo de evento no está permitido");

  const sessionId = String(input.sessionId ?? "").trim();
  if (!SESSION_ID_PATTERN.test(sessionId)) throw new TypeError("La sesión de analítica no es válida");

  let productId = null;
  if (input.productId !== undefined && input.productId !== null && input.productId !== "") {
    productId = String(input.productId).trim();
    if (!productId || productId.length > 128 || /[\u0000-\u001f]/u.test(productId)) {
      throw new TypeError("El producto de analítica no es válido");
    }
  }
  if (PRODUCT_EVENT_TYPES.has(type) && !productId) {
    throw new TypeError("El evento requiere un producto válido");
  }

  let contactChannel = null;
  if (type === "whatsapp_click") {
    const rawChannel = safeLabel(input.contactChannel, 20)?.toLowerCase() || "";
    contactChannel = rawChannel === "claro" ? "Claro" : rawChannel === "tigo" ? "Tigo" : "Otro";
  }

  const timestamp = now instanceof Date ? now : new Date(now);
  if (!Number.isFinite(timestamp.getTime())) throw new TypeError("La fecha del evento no es válida");

  return Object.freeze({
    id: String(idFactory()),
    sessionId,
    eventType: type,
    productId,
    pagePath: safePath(input.pagePath),
    trafficSource: classifySource(input.utmSource, referer, origin),
    deviceType: classifyDevice(userAgent),
    countryCode: /^[A-Z]{2}$/u.test(String(cf?.country ?? "").toUpperCase())
      ? String(cf.country).toUpperCase() : null,
    region: normalizeCoordinateLabel(cf?.regionCode || cf?.region),
    city: normalizeCoordinateLabel(cf?.city),
    contactChannel,
    createdAt: timestamp.toISOString(),
  });
}

export function normalizeAnalyticsDateRange({ from, to } = {}, now = new Date()) {
  const current = now instanceof Date ? now : new Date(now);
  if (!Number.isFinite(current.getTime())) throw new TypeError("La fecha del reporte no es válida");
  const today = current.toISOString().slice(0, 10);
  const defaultStart = new Date(current.getTime() - 29 * 86_400_000).toISOString().slice(0, 10);
  const start = from === undefined || from === null || from === "" ? defaultStart : String(from);
  const end = to === undefined || to === null || to === "" ? today : String(to);
  if (!validDate(start) || !validDate(end) || start > end || end > today) {
    throw new TypeError("El período de analítica no es válido");
  }
  const endExclusive = new Date(Date.parse(end + "T00:00:00.000Z") + 86_400_000).toISOString();
  return Object.freeze({
    from: start,
    to: end,
    fromInclusive: start + "T00:00:00.000Z",
    toExclusive: endExclusive,
  });
}

export const ANALYTICS_EVENT_TYPES = Object.freeze([...EVENT_TYPES]);
