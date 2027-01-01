const PENDING_ADMIN_ORDER_STATUSES = new Set(["received", "reviewing"]);

export function initializeAdminPendingOrders({ dashboard, adminApi, apiConfigured = true }) {
  if (!dashboard || typeof adminApi !== "function") return { refresh: async () => {} };
  const documentRef = dashboard.ownerDocument;
  const windowRef = documentRef.defaultView;
  let loading = false;
  let previousPendingOrderIds = new Set();
  let hasPendingOrderSnapshot = false;
  let audioContext = null;
  function unlockSound() {
    if (audioContext) return;
    const AudioContextConstructor = windowRef.AudioContext || windowRef.webkitAudioContext;
    if (typeof AudioContextConstructor !== "function") return;
    try { audioContext = new AudioContextConstructor(); if (audioContext.state === "suspended") void audioContext.resume().catch(() => {}); }
    catch { audioContext = null; }
  }
  function playSound() {
    if (!audioContext || audioContext.state !== "running") return;
    try {
      const oscillator = audioContext.createOscillator(); const gain = audioContext.createGain(); const start = audioContext.currentTime;
      oscillator.type = "sine"; oscillator.frequency.setValueAtTime(587.33, start); oscillator.frequency.exponentialRampToValueAtTime(880, start + 0.15);
      gain.gain.setValueAtTime(0.11, start); gain.gain.exponentialRampToValueAtTime(0.001, start + 0.4);
      oscillator.connect(gain); gain.connect(audioContext.destination); oscillator.start(start); oscillator.stop(start + 0.4);
    } catch { /* Visual notification remains available without audio output. */ }
  }
  function renderCount(count) {
    const safeCount = Math.max(0, Number(count) || 0); const navButton = documentRef.querySelector("#admin-nav-orders");
    const badge = navButton?.querySelector("[data-admin-pending-orders-count]"); const dashboardStat = documentRef.querySelector("#stat-pending-orders");
    if (badge) { badge.textContent = safeCount > 99 ? "99+" : String(safeCount); badge.hidden = safeCount === 0; }
    if (dashboardStat) dashboardStat.textContent = String(safeCount);
    if (navButton) navButton.setAttribute("aria-label", safeCount ? "Pedidos, " + safeCount + " por atender" : "Pedidos");
  }
  async function refresh() {
    if (dashboard.hidden || loading || !apiConfigured) return;
    const navButton = documentRef.querySelector("#admin-nav-orders");
    if (!navButton?.querySelector("[data-admin-pending-orders-count]") && !documentRef.querySelector("#stat-pending-orders")) return;
    loading = true;
    try {
      const result = await adminApi("/api/admin/public-orders?limit=100");
      const pendingOrders = (Array.isArray(result.orders) ? result.orders : []).filter(order => PENDING_ADMIN_ORDER_STATUSES.has(String(order?.status || "")));
      const currentIds = new Set(pendingOrders.map(order => String(order?.id || "")).filter(Boolean));
      if (hasPendingOrderSnapshot && [...currentIds].some(id => !previousPendingOrderIds.has(id))) playSound();
      previousPendingOrderIds = currentIds; hasPendingOrderSnapshot = true; renderCount(pendingOrders.length);
    } catch (error) { if (error?.status !== 401) { /* Keep the last confirmed count during network errors. */ } }
    finally { loading = false; }
  }
  documentRef.addEventListener("pointerdown", unlockSound, { once: true, capture: true });
  dashboard.addEventListener("jb:admin-module-change", event => { if (event.detail?.route === "orders") void refresh(); });
  dashboard.addEventListener("jb:admin-session-ready", () => void refresh());
  windowRef.setInterval(() => { if (!dashboard.hidden) void refresh(); }, 60_000);
  windowRef.addEventListener("focus", () => { if (!dashboard.hidden) void refresh(); });
  if (dashboard.dataset.activeRoute === "orders" && !dashboard.hidden) void refresh();
  return Object.freeze({ refresh });
}