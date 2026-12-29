import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const [html, script, worker, preview, serviceWorker] = await Promise.all([
  readFile(new URL("../public/admin/index.html", import.meta.url), "utf8"),
  readFile(new URL("../public/assets/admin-v2.js", import.meta.url), "utf8"),
  readFile(new URL("../src/worker/index.mjs", import.meta.url), "utf8"),
  readFile(new URL("../scripts/performance-preview-server.mjs", import.meta.url), "utf8"),
  readFile(new URL("../public/admin/sw.js", import.meta.url), "utf8"),
]);

test("currency preferences have a dedicated settings view", () => {
  assert.ok(html.includes('data-operation-open="currency"'));
  assert.ok(html.includes('data-operation-view="currency" hidden'));
  for (const id of ["currency-settings-form", "accounting-base-currency", "usd-to-nio-rate", "currency-settings-summary", "save-currency-settings", "currency-settings-message"]) {
    assert.ok(html.includes('id="' + id + '"'), "Missing Admin control " + id);
  }
  assert.ok(script.includes("function renderCurrencySettings()"));
  assert.ok(script.includes("renderCurrencySettings()"));
  assert.ok(script.includes('api("/api/admin/currency-settings"'));
  assert.ok(script.includes("data.currencySettings"));
  assert.ok(html.includes("Moneda de referencia"));
});

test("currency settings are owner-authenticated and same-origin protected", () => {
  const start = worker.indexOf("async function handleAdmin(");
  const route = worker.indexOf('pathname === "/api/admin/currency-settings" && request.method === "PUT"', start);
  const guard = worker.indexOf("assertSameOrigin(request, url, env)", route);
  const next = worker.indexOf('if (pathname === "/api/admin/storefront-settings"', route);
  assert.ok(start >= 0 && route > start && guard > route && next > guard);
  assert.ok(worker.slice(route, next).includes("application.updateCurrencySettings"));
});

test("currency settings are isolated in the synthetic QA preview", () => {
  assert.ok(preview.includes('pathname==="/api/admin/currency-settings"'));
  assert.match(preview, /if \(pathname === "\/api\/admin\/currency-settings"\) \{\s*return \{ success: true, settings: \{ \.\.\.currencySettings \} \};\s*\}/u);
  assert.match(preview, /if \(pathname\.startsWith\("\/api\/admin\/"\) &&\s*!isSyntheticAdminRequest\(request\) &&\s*!isSyntheticReadOnlyAdminRequest\(request, pathname\)\)/u);
  assert.ok(preview.includes("normalizeCurrencySettings"));
  assert.ok(preview.includes("currencySettings: { ...currencySettings }"));
  assert.ok(serviceWorker.includes("perfumeria-jb-admin-shell-v123"));
});
