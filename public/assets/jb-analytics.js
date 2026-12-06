const apiBaseUrl = String(globalThis.PERFUMERIA_CONFIG?.apiBaseUrl ?? "").trim();
const apiRoot = apiBaseUrl
  ? new URL(apiBaseUrl.endsWith("/") ? apiBaseUrl : apiBaseUrl + "/")
  : null;
const SESSION_KEY = "jb_analytics_session_v1";
let pageViewRecorded = false;

function getSessionId() {
  try {
    let id = sessionStorage.getItem(SESSION_KEY);
    if (!id && globalThis.crypto?.randomUUID) {
      id = globalThis.crypto.randomUUID();
      sessionStorage.setItem(SESSION_KEY, id);
    }
    return id || null;
  } catch {
    return null;
  }
}

function track(type, extra = {}) {
  if (!apiRoot || !getSessionId() || typeof fetch !== "function") return;
  const event = {
    type,
    sessionId: getSessionId(),
    pagePath: location.pathname,
    utmSource: new URLSearchParams(location.search).get("utm_source") || null,
    ...extra,
  };
  if (["product_view", "product_click", "cart_add"].includes(type) && !event.productId) return;
  const endpoint = new URL("analytics/events", apiRoot);
  void fetch(endpoint, {
    method: "POST",
    mode: "cors",
    credentials: "omit",
    keepalive: true,
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify(event),
  }).catch(() => {});
}

function recordPageView() {
  if (pageViewRecorded) return;
  pageViewRecorded = true;
  track("page_view");
}

function resolveContactChannel(element) {
  const explicit = String(element?.dataset?.contactChannel || "").toLowerCase();
  if (explicit.includes("claro")) return "Claro";
  if (explicit.includes("tigo")) return "Tigo";
  const label = String(element?.textContent || "").toLowerCase();
  if (label.includes("claro")) return "Claro";
  if (label.includes("tigo")) return "Tigo";
  return "Otro";
}

document.addEventListener("jb:analytics-track", event => {
  const detail = event?.detail;
  if (!detail || typeof detail.type !== "string") return;
  track(detail.type, {
    ...(detail.productId ? { productId: String(detail.productId) } : {}),
    ...(detail.contactChannel ? { contactChannel: detail.contactChannel } : {}),
  });
});

document.addEventListener("click", event => {
  const link = event.target?.closest?.('a[href*="wa.me"]');
  if (!link) return;
  track("whatsapp_click", {
    contactChannel: resolveContactChannel(link),
    ...(link.dataset.productId ? { productId: String(link.dataset.productId) } : {}),
  });
}, true);

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", recordPageView, { once: true });
} else {
  recordPageView();
}

window.addEventListener("pageshow", event => {
  if (event.persisted) {
    pageViewRecorded = false;
    recordPageView();
  }
});
