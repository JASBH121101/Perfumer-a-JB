import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { runInNewContext } from "node:vm";

const read = path => readFile(new URL(path, import.meta.url), "utf8");

test("Admin loads a classic startup watchdog and classic login before the dashboard bundle", async () => {
  const html = await read("../public/admin/index.html");
  const runtimeIndex = html.indexOf("runtime-config.js");
  const watchdogIndex = html.indexOf("admin-auth-watchdog.js");
  const loginIndex = html.indexOf("admin-auth-ui.js");
  const dashboardIndex = html.indexOf("admin-v2.js");
  assert.ok(runtimeIndex >= 0);
  assert.ok(watchdogIndex > runtimeIndex);
  assert.ok(loginIndex > watchdogIndex);
  assert.match(html, /<script defer src="\.\.\/assets\/admin-auth-ui\.js\?v=20261218-access-network-diagnostics-v3"><\/script>/u);
  assert.doesNotMatch(html, /type="module" src="\.\.\/assets\/admin-auth-ui\.js/u);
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
  assert.ok(!script.includes('from "./admin-session.js'), "Login must not depend on the ES-module graph");
  assert.ok(script.includes("function readAdminSessionToken()"));
  assert.ok(script.includes("readAdminSessionToken() !== login.sessionToken"));
  assert.ok(script.includes("clearAdminSessionToken()"));
  assert.ok(script.indexOf("!session.user") < script.indexOf("window.location.reload()"));
});

test("Admin auth rejects HTML and Access redirects instead of treating them as successful JSON", async () => {
  const script = await read("../public/assets/admin-auth-ui.js");
  const start = script.indexOf("async function requestJson(");
  const end = script.indexOf("\n\nif (form && submitButton)", start);
  assert.ok(start >= 0 && end > start, "requestJson must remain a self-contained classic-script function");
  const functionSource = script.slice(start, end);
  const makeRequest = response => runInNewContext("(" + functionSource + ")", {
    fetch: async () => response,
    URL,
    AbortController: undefined,
  });
  const htmlResponse = {
    ok: true,
    status: 200,
    redirected: true,
    url: "https://perfumeria-jb-stage.jaredblancoh19.workers.dev/cdn-cgi/access/login",
    headers: new Headers({ "content-type": "text/html; charset=utf-8" }),
    json: async () => ({ sessionToken: "should-not-be-read" }),
  };
  await assert.rejects(
    () => makeRequest(htmlResponse)(new URL("https://perfumeria-jb-stage.jaredblancoh19.workers.dev/api/auth/login")),
    error => error.code === "admin_api_intercepted" && error.status === 200 &&
      error.message.includes("Cloudflare Access"),
  );
  const nonRedirectHtml = {
    ...htmlResponse,
    redirected: false,
    url: "https://perfumeria-jb-stage.jaredblancoh19.workers.dev/api/auth/login",
  };
  await assert.rejects(
    () => makeRequest(nonRedirectHtml)(new URL("https://perfumeria-jb-stage.jaredblancoh19.workers.dev/api/auth/login")),
    error => error.code === "admin_api_intercepted",
  );
});

test("Admin auth gives an Access and CORS diagnostic when fetch is blocked before a response", async () => {
  const script = await read("../public/assets/admin-auth-ui.js");
  const start = script.indexOf("async function requestJson(");
  const end = script.indexOf("\n\nif (form && submitButton)", start);
  const functionSource = script.slice(start, end);
  const requestJson = runInNewContext("(" + functionSource + ")", {
    fetch: async () => { throw new TypeError("Failed to fetch"); },
    URL,
    TypeError,
    AbortController: undefined,
  });
  await assert.rejects(
    () => requestJson(new URL("https://perfumeria-jb-stage.jaredblancoh19.workers.dev/api/auth/login")),
    error => error.code === "admin_api_network_or_access" &&
      error.message.includes("Cloudflare Access") && error.message.includes("CORS"),
  );
});

test("Admin auth preserves real JSON API errors and accepts valid JSON responses", async () => {
  const script = await read("../public/assets/admin-auth-ui.js");
  const start = script.indexOf("async function requestJson(");
  const end = script.indexOf("\n\nif (form && submitButton)", start);
  const functionSource = script.slice(start, end);
  const makeRequest = response => runInNewContext("(" + functionSource + ")", {
    fetch: async () => response,
    URL,
    AbortController: undefined,
  });
  const url = new URL("https://perfumeria-jb-stage.jaredblancoh19.workers.dev/api/auth/login");
  const unauthorized = {
    ok: false,
    status: 401,
    redirected: false,
    url: url.href,
    headers: new Headers({ "content-type": "application/json; charset=utf-8" }),
    json: async () => ({ error: "invalid_credentials", message: "Usuario o contraseña incorrectos." }),
  };
  await assert.rejects(
    () => makeRequest(unauthorized)(url),
    error => error.status === 401 && error.code === "invalid_credentials" &&
      error.message === "Usuario o contraseña incorrectos.",
  );
  const success = {
    ...unauthorized,
    ok: true,
    status: 200,
    json: async () => ({ success: true, user: { id: "owner-fixture" }, sessionToken: "opaque-fixture-token" }),
  };
  const result = await makeRequest(success)(url);
  assert.equal(result.success, true);
  assert.equal(result.user.id, "owner-fixture");
});

test("A failed Admin core bootstrap produces a visible error even if the login controller fails to load", async () => {
  const watchdog = await read("../public/assets/admin-auth-watchdog.js");
  const script = await read("../public/assets/admin-auth-ui.js");
  const admin = await read("../public/assets/admin-v2.js");
  assert.ok(watchdog.includes("15000"));
  assert.ok(watchdog.includes("__MAISON_JB_ADMIN_BOOTSTRAPPED__"));
  assert.ok(watchdog.includes("__MAISON_JB_ADMIN_AUTH_UI_READY__"));
  assert.ok(watchdog.includes('message.dataset.startupError = "true"'));
  assert.ok(script.includes("globalThis.__MAISON_JB_ADMIN_AUTH_UI_READY__ = true;"));
  assert.ok(!script.includes("BOOT_STATUS"), "The controller must not rely on an exact punctuation match for the startup label");
  assert.ok(admin.includes("globalThis.__MAISON_JB_ADMIN_BOOTSTRAPPED__ = true;"));
  assert.ok(admin.indexOf("globalThis.__MAISON_JB_ADMIN_BOOTSTRAPPED__ = true;") < admin.lastIndexOf("verifySession();"));
});

test("The monolithic dashboard does not register a second password-login submit handler", async () => {
  const admin = await read("../public/assets/admin-v2.js");
  assert.ok(!admin.includes('$("#login-form").addEventListener("submit"'));
});

test("The PWA shell rotates, precaches the watchdog and leaves the login controller network-only", async () => {
  const worker = await read("../public/admin/sw.js");
  assert.ok(worker.includes('const CACHE_NAME="perfumeria-jb-admin-shell-v126"'));
  const staticAssets = worker.match(/const STATIC_ASSETS=\[([\s\S]*?)\];/)?.[1] ?? "";
  assert.ok(!staticAssets.includes('"/assets/admin-auth-ui.js"'));
  assert.ok(worker.includes('"/assets/admin-auth-watchdog.js"'));
  assert.ok(worker.includes('if(url.pathname==="/assets/admin-auth-ui.js")return;'));
  assert.ok(worker.includes('"/assets/admin-passkeys.js"'));
  assert.ok(worker.includes('await cache.delete("/assets/runtime-config.js")'));
});


test("Manual passkey refresh is queued after a quiet startup request", async () => {
  const [passkeys, audit] = await Promise.all([
    read("../public/assets/admin-passkeys.js"),
    read("../scripts/audit-admin-mobile-functional.mjs"),
  ]);
  assert.match(passkeys, /let loadingListPromise = null;/u);
  assert.match(passkeys, /if \(!quiet\) message\(managementMessage, "Actualizando llaves de acceso…"/u);
  assert.match(passkeys, /while \(loadingListPromise\) \{[\s\S]*?await pendingRequest;[\s\S]*?if \(quiet\) return;/u);
  assert.match(passkeys, /if \(loadingListPromise === requestPromise\) loadingListPromise = null;/u);
  assert.match(audit, /await page\.locator\("#admin-passkey-refresh"\)\.click\(\);[\s\S]*?Llaves de acceso actualizadas/u);
  assert.doesNotMatch(audit, /response\.request\(\)===passkeyRefreshRequest/u);
});
