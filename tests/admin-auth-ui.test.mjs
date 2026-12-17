import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = path => readFile(new URL(path, import.meta.url), "utf8");

test("Admin loads a classic startup watchdog and independent login before the dashboard bundle", async () => {
  const html = await read("../public/admin/index.html");
  const runtimeIndex = html.indexOf("runtime-config.js");
  const watchdogIndex = html.indexOf("admin-auth-watchdog.js");
  const loginIndex = html.indexOf("admin-auth-ui.js");
  const dashboardIndex = html.indexOf("admin-v2.js");
  assert.ok(runtimeIndex >= 0);
  assert.ok(watchdogIndex > runtimeIndex);
  assert.ok(loginIndex > watchdogIndex);
  assert.ok(dashboardIndex > loginIndex);
  assert.ok(html.includes("Preparando el acceso seguro…"));
  assert.ok(!html.includes("Conectando con el servicio de administración…"));
});

test("Password login has bounded requests and verifies the saved server session before reload", async () => {
  const script = await read("../public/assets/admin-auth-ui.js");
  assert.ok(script.includes('new URL("auth/login", apiRoot)'));
  assert.ok(script.includes('new URL("auth/me", apiRoot)'));
  assert.ok(script.includes('credentials: "include"'));
  assert.ok(script.includes("AbortController"));
  assert.ok(script.includes("saveAdminSessionToken(login.sessionToken, rememberMe)"));
  assert.ok(script.includes("readAdminSessionToken() !== login.sessionToken"));
  assert.ok(script.includes("clearAdminSessionToken()"));
  assert.ok(script.indexOf("!session.user") < script.indexOf("window.location.reload()"));
});

test("A failed Admin core bootstrap produces a visible error even if the ES module fails to load", async () => {
  const watchdog = await read("../public/assets/admin-auth-watchdog.js");
  const script = await read("../public/assets/admin-auth-ui.js");
  const admin = await read("../public/assets/admin-v2.js");
  assert.ok(watchdog.includes("15000"));
  assert.ok(watchdog.includes("__MAISON_JB_ADMIN_BOOTSTRAPPED__"));
  assert.ok(watchdog.includes("__MAISON_JB_ADMIN_AUTH_UI_READY__"));
  assert.ok(watchdog.includes('message.dataset.startupError = "true"'));
  assert.ok(script.includes("globalThis.__MAISON_JB_ADMIN_AUTH_UI_READY__ = true;"));
  assert.ok(!script.includes("BOOT_STATUS"), "The module must not rely on an exact punctuation match for the startup label");
  assert.ok(admin.includes("globalThis.__MAISON_JB_ADMIN_BOOTSTRAPPED__ = true;"));
  assert.ok(admin.indexOf("globalThis.__MAISON_JB_ADMIN_BOOTSTRAPPED__ = true;") < admin.lastIndexOf("verifySession();"));
});

test("The monolithic dashboard does not register a second password-login submit handler", async () => {
  const admin = await read("../public/assets/admin-v2.js");
  assert.ok(!admin.includes('$("#login-form").addEventListener("submit"'));
});

test("The PWA shell rotates and precaches the independent login and passkey modules", async () => {
  const worker = await read("../public/admin/sw.js");
  assert.ok(worker.includes('const CACHE_NAME="perfumeria-jb-admin-shell-v107"'));
  assert.ok(worker.includes('"/assets/admin-auth-ui.js"'));
  assert.ok(worker.includes('"/assets/admin-passkeys.js"'));
  assert.ok(worker.includes('await cache.delete("/assets/runtime-config.js")'));
});
