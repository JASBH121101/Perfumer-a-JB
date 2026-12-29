import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const read = path => readFile(new URL(path, import.meta.url), "utf8");

test("Admin bootstrap diagnostics load before the core ES module and its error watchdog", async () => {
  const html = await read("../public/admin/index.html");
  const diagnosticIndex = html.indexOf("admin-bootstrap-diagnostics.js");
  const coreIndex = html.indexOf('id="admin-core-module"');
  const watchdogIndex = html.indexOf("admin-auth-watchdog.js");
  assert.ok(watchdogIndex >= 0);
  assert.ok(diagnosticIndex > watchdogIndex);
  assert.ok(coreIndex > diagnosticIndex);
  assert.match(html, /id="admin-core-module" type="module" src="\.\.\/assets\/admin-v2\.js\?v=20261228-customer-codes-reminders-v1/u);
  assert.ok(html.includes("&bootstrap-diagnostics=20261217-v1"), "Core module URL must bust the installed browser cache for the diagnostic markers");
});

test("Core Admin records its last completed bootstrap phase", async () => {
  const admin = await read("../public/assets/admin-v2.js");
  assert.ok(admin.includes('phase = "admin-v2-body-entered"'));
  assert.ok(admin.includes('phase = "admin-v2-date-controls-bound"'));
  assert.ok(admin.includes('phase = "admin-v2-initialization-complete"'));
  assert.ok(admin.indexOf('phase = "admin-v2-initialization-complete"') <
    admin.indexOf("globalThis.__MAISON_JB_ADMIN_BOOTSTRAPPED__ = true;"));
});

test("A JavaScript exception is reported with a sanitized file and line", async () => {
  const source = await read("../public/assets/admin-bootstrap-diagnostics.js");
  const handlers = {};
  const message = { textContent: "Preparando el acceso seguro…", style: {}, dataset: {} };
  const script = {
    id: "admin-core-module",
    tagName: "SCRIPT",
    src: "https://perfumeria-jb.pages.dev/assets/admin-v2.js?v=private-query",
    dataset: {},
    listeners: {},
    addEventListener(name, fn) { this.listeners[name] = fn; },
  };
  const document = {
    readyState: "interactive",
    getElementById(id) {
      return id === "login-message" ? message : id === "admin-core-module" ? script : null;
    },
    addEventListener(name, fn) { handlers["document:" + name] = fn; },
  };
  const window = {
    location: { href: "https://perfumeria-jb.pages.dev/admin/index.html" },
    addEventListener(name, fn) { handlers[name] = fn; },
  };
  const logged = [];
  const context = {
    window,
    document,
    URL,
    Date,
    Error,
    console: { error(...args) { logged.push(args); } },
  };
  vm.createContext(context);
  vm.runInContext(source, context);

  handlers.error({
    target: window,
    message: "TypeError: Cannot read properties of null",
    filename: "https://perfumeria-jb.pages.dev/assets/admin-v2.js?v=private-query",
    lineno: 229,
    colno: 7,
  });

  assert.match(message.textContent, /TypeError/u);
  assert.match(message.textContent, /admin-v2\.js:229/u);
  assert.equal(message.dataset.startupError, "true");
  assert.equal(context.__MAISON_JB_BOOT_DIAGNOSTICS__.lastError.file, "/assets/admin-v2.js");
  assert.equal(message.textContent.includes("private-query"), false);
  assert.equal(logged.length, 1);
});

test("Failed core-module loading produces a visible module-load diagnosis", async () => {
  const source = await read("../public/assets/admin-bootstrap-diagnostics.js");
  const handlers = {};
  const message = { textContent: "Preparando el acceso seguro…", style: {}, dataset: {} };
  const script = {
    id: "admin-core-module",
    tagName: "SCRIPT",
    src: "https://perfumeria-jb.pages.dev/assets/admin-v2.js?v=1",
    dataset: {},
    listeners: {},
    addEventListener(name, fn) { this.listeners[name] = fn; },
  };
  const document = {
    readyState: "interactive",
    getElementById(id) { return id === "login-message" ? message : id === "admin-core-module" ? script : null; },
    addEventListener(name, fn) { handlers["document:" + name] = fn; },
  };
  const window = {
    location: { href: "https://perfumeria-jb.pages.dev/admin/index.html" },
    addEventListener(name, fn) { handlers[name] = fn; },
  };
  const context = { window, document, URL, Date, Error, console: { error() {} } };
  vm.createContext(context);
  vm.runInContext(source, context);

  handlers.error({ target: script });

  assert.match(message.textContent, /module-load/u);
  assert.match(message.textContent, /No se pudo descargar o evaluar/u);
  assert.equal(context.__MAISON_JB_BOOT_DIAGNOSTICS__.coreScriptLoad, "error");
});

test("A rejected initialization promise is visible without sending telemetry or reading session data", async () => {
  const source = await read("../public/assets/admin-bootstrap-diagnostics.js");
  assert.ok(source.includes('window.addEventListener("unhandledrejection"'));
  assert.ok(source.includes('window.addEventListener("error"'));
  assert.doesNotMatch(source, /fetch\s*\(|XMLHttpRequest|sendBeacon|localStorage|sessionStorage/u);
});
