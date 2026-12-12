const IDLE_STORAGE_KEY = "jb_admin_last_activity_at";
const REMEMBERED_TOKEN_KEY = "jb_remembered_session_token";
const IDLE_TIMEOUT_MS = 10 * 60 * 1000;
const HEARTBEAT_INTERVAL_MS = 30 * 1000;
const CHECK_INTERVAL_MS = 5 * 1000;

function getStoredActivity(storage) {
  try {
    const value = Number(storage?.getItem?.(IDLE_STORAGE_KEY));
    return Number.isFinite(value) && value > 0 ? value : 0;
  } catch {
    return 0;
  }
}

function setStoredActivity(storage, value) {
  try {
    storage?.setItem?.(IDLE_STORAGE_KEY, String(value));
  } catch {
    // Local storage may be unavailable; this tab still enforces its own idle timeout.
  }
}

export function startAdminIdleMonitor({ api, onTimeout, idleTimeoutMs = IDLE_TIMEOUT_MS, resetOnStart = false } = {}) {
  if (typeof api !== "function" || typeof onTimeout !== "function") {
    throw new TypeError("Admin idle monitor requires api and onTimeout callbacks");
  }
  const storage = (() => {
    try { return globalThis.localStorage ?? null; } catch { return null; }
  })();
  let lastActivityAt = resetOnStart ? Date.now() : getStoredActivity(storage);
  if (!lastActivityAt) lastActivityAt = Date.now();
  setStoredActivity(storage, lastActivityAt);
  let lastHeartbeatAt = resetOnStart ? 0 : lastActivityAt;
  let stopped = false;
  let timingOut = false;
  let heartbeatBusy = false;\n  let lastHeartbeatSentAt = 0;\n  let lastStorageWriteAt = 0;

  const currentActivity = () => Math.max(lastActivityAt, getStoredActivity(storage));

  async function sendHeartbeat() {
    const activityAt = currentActivity();
    const now = Date.now();
    if (stopped || heartbeatBusy || activityAt <= lastHeartbeatAt) return;
    if (now - activityAt >= idleTimeoutMs || now - lastHeartbeatSentAt < HEARTBEAT_INTERVAL_MS) return;
    heartbeatBusy = true;
    lastHeartbeatSentAt = now;
    try {
      await api("/api/auth/activity", { method: "POST", body: "{}" });
      lastHeartbeatAt = activityAt;
    } catch (error) {
      if (error?.status === 401) {
        void timeout();
      }
    } finally {
      heartbeatBusy = false;
    }
  }

  function noteActivity() {
    if (stopped || timingOut) return;
    lastActivityAt = Date.now();
    if (lastActivityAt - lastStorageWriteAt >= 1000) {
      setStoredActivity(storage, lastActivityAt);
      lastStorageWriteAt = lastActivityAt;
    }
  }

  async function timeout() {
    if (stopped || timingOut) return;
    timingOut = true;
    stop();
    await onTimeout();
  }

  function checkIdle() {
    if (Date.now() - currentActivity() >= idleTimeoutMs) {
      void timeout();
      return;
    }
    void sendHeartbeat();
  }

  function handleStorage(event) {
    if (event.key === IDLE_STORAGE_KEY && event.newValue) {
      const value = Number(event.newValue);
      if (Number.isFinite(value) && value > lastActivityAt) lastActivityAt = value;
    } else if (event.key === REMEMBERED_TOKEN_KEY && event.newValue === null) {
      // A persistent session was removed in another tab (logout or session-mode switch).
      void timeout();
    }
  }

  const activityEvents = ["pointerdown", "keydown", "touchstart", "wheel", "scroll"];
  activityEvents.forEach(name => window.addEventListener(name, noteActivity, { passive: true, capture: true }));
  window.addEventListener("focus", noteActivity);
  window.addEventListener("storage", handleStorage);
  const timer = window.setInterval(checkIdle, CHECK_INTERVAL_MS);
  checkIdle();

  function stop() {
    if (stopped) return;
    stopped = true;
    window.clearInterval(timer);
    activityEvents.forEach(name => window.removeEventListener(name, noteActivity, { capture: true }));
    window.removeEventListener("focus", noteActivity);
    window.removeEventListener("storage", handleStorage);
  }

  return stop;
}
