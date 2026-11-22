import test from "node:test";
import assert from "node:assert/strict";
import {
  readAdminSessionToken,
  saveAdminSessionToken,
  switchAdminSessionPersistence,
  isAdminSessionRemembered,
  setAdminSessionRememberedPreference,
  clearAdminSessionToken,
} from "../public/assets/admin-session.js";

function createStorage(seed = {}) {
  const values = new Map(Object.entries(seed));
  return {
    values,
    getItem(key) { return values.has(key) ? values.get(key) : null; },
    setItem(key, value) { values.set(key, String(value)); },
    removeItem(key) { values.delete(key); },
  };
}

test("ordinary sessions are stored in sessionStorage when remember-me is disabled", () => {
  const sessionStorage = createStorage();
  const localStorage = createStorage();
  assert.equal(saveAdminSessionToken("session-token", false, { sessionStorage, localStorage }), true);
  assert.equal(sessionStorage.getItem("jb_session_token"), "session-token");
  assert.equal(localStorage.getItem("jb_remembered_session_token"), null);
  assert.equal(isAdminSessionRemembered({ localStorage }), false);
  assert.equal(readAdminSessionToken({ sessionStorage, localStorage }), "session-token");
});

test("login remember preference stores only the opaque token persistently and never stores credentials", () => {
  const sessionStorage = createStorage({ jb_session_token: "old-tab-token" });
  const localStorage = createStorage();
  assert.equal(saveAdminSessionToken("remembered-token", true, { sessionStorage, localStorage }), true);
  assert.equal(localStorage.getItem("jb_remembered_session_token"), "remembered-token");
  assert.equal(localStorage.getItem("jb_remember_admin_session"), "true");
  assert.equal(localStorage.getItem("password"), null);
  assert.equal(localStorage.getItem("username"), null);
  assert.equal(sessionStorage.getItem("jb_session_token"), null);
  assert.equal(isAdminSessionRemembered({ localStorage }), true);
  assert.equal(readAdminSessionToken({ sessionStorage, localStorage }), "remembered-token");
});

test("Settings can disable persistence while keeping the current session in sessionStorage", () => {
  const sessionStorage = createStorage();
  const localStorage = createStorage({
    jb_remembered_session_token: "remembered-token",
    jb_remember_admin_session: "true",
  });
  assert.equal(switchAdminSessionPersistence("remembered-token", false, { sessionStorage, localStorage }), true);
  assert.equal(sessionStorage.getItem("jb_session_token"), "remembered-token");
  assert.equal(localStorage.getItem("jb_remembered_session_token"), null);
  assert.equal(localStorage.getItem("jb_remember_admin_session"), null);
  assert.equal(isAdminSessionRemembered({ localStorage }), false);
});

test("Settings can re-enable indefinite persistence from a temporary current session", () => {
  const sessionStorage = createStorage({ jb_session_token: "temporary-token" });
  const localStorage = createStorage();
  assert.equal(switchAdminSessionPersistence("temporary-token", true, { sessionStorage, localStorage }), true);
  assert.equal(localStorage.getItem("jb_remembered_session_token"), "temporary-token");
  assert.equal(sessionStorage.getItem("jb_session_token"), null);
  assert.equal(isAdminSessionRemembered({ localStorage }), true);
});

test("login preference can be changed before authentication", () => {
  const localStorage = createStorage();
  assert.equal(setAdminSessionRememberedPreference(true, { localStorage }), true);
  assert.equal(isAdminSessionRemembered({ localStorage }), true);
  assert.equal(setAdminSessionRememberedPreference(false, { localStorage }), true);
  assert.equal(isAdminSessionRemembered({ localStorage }), false);
});

test("unavailable persistent storage refuses to claim the session is remembered", () => {
  const sessionStorage = createStorage();
  const localStorage = {
    getItem() { return null; },
    setItem() { throw new Error("Storage disabled"); },
    removeItem() {},
  };
  assert.equal(saveAdminSessionToken("temporary-token", true, { sessionStorage, localStorage }), false);
  assert.equal(sessionStorage.getItem("jb_session_token"), "temporary-token");
  assert.equal(readAdminSessionToken({ sessionStorage, localStorage }), "temporary-token");
  assert.equal(isAdminSessionRemembered({ localStorage }), false);
});

test("logout clears both token stores but keeps the user's remember preference for the next login", () => {
  const sessionStorage = createStorage({ jb_session_token: "temporary-token" });
  const localStorage = createStorage({
    jb_remembered_session_token: "persistent-token",
    jb_remember_admin_session: "true",
  });
  clearAdminSessionToken({ sessionStorage, localStorage });
  assert.equal(sessionStorage.getItem("jb_session_token"), null);
  assert.equal(localStorage.getItem("jb_remembered_session_token"), null);
  assert.equal(isAdminSessionRemembered({ localStorage }), true);
  assert.equal(readAdminSessionToken({ sessionStorage, localStorage }), null);
});
