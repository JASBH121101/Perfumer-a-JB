import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const audit = readFileSync(new URL("../scripts/audit-admin-catalog-settings.mjs", import.meta.url), "utf8");
const preview = readFileSync(new URL("../scripts/performance-preview-server.mjs", import.meta.url), "utf8");
const adminHtml = readFileSync(new URL("../public/admin/index.html", import.meta.url), "utf8");
const adminScript = readFileSync(new URL("../public/assets/admin-v2.js", import.meta.url), "utf8");
const worker = readFileSync(new URL("../src/worker/index.mjs", import.meta.url), "utf8");
const repository = readFileSync(new URL("../src/platform/postgres-catalog-repository.mjs", import.meta.url), "utf8");

test("Admin catalog settings browser audit is confined to a local synthetic preview", () => {
  assert.match(audit, /127\.0\.0\.1","localhost/u);
  assert.match(audit, /isolated local synthetic preview/u);
  assert.match(audit, /__qa\/reset-catalog-config/u);
  assert.match(audit, /__qa\/reset-products/u);
  assert.match(audit, /catalog-settings-form/u);
  assert.match(audit, /QA Colección temporal/u);
  assert.match(audit, /A maximum of 5 WhatsApp contacts is allowed/u);
  assert.match(audit, /photosEnabled/u);
});

test("Catalog settings are owner-protected and persist only in existing business settings", () => {
  assert.match(adminHtml, /id="catalog-settings-form"/u);
  assert.match(adminHtml, /id="catalog-primary-currency"/u);
  assert.match(adminHtml, /id="catalog-photos-enabled"/u);
  assert.match(adminScript, /api\("\/api\/admin\/catalog-settings",\{method:"PUT"/u);
  const adminRoute = worker.slice(worker.indexOf("async function handleAdmin"), worker.indexOf("export async function handleRequest"));
  assert.match(adminRoute, /pathname === "\/api\/admin\/catalog-settings" && request\.method === "PUT"/u);
  assert.match(adminRoute, /requireAdmin\(request, database, now\)/u);
  assert.match(adminRoute, /assertSameOrigin\(request, url, env\)/u);
  assert.match(repository, /async saveCatalogSettings/u);
  assert.match(repository, /INSERT INTO business_settings/u);
});

test("Synthetic browser preview models catalog settings, category visibility and WhatsApp contacts in memory", () => {
  assert.match(preview, /normalizeCatalogSettings\(payload, \{ enabledCurrencies: adminBootstrap\.currencies \}\)/u);
  assert.match(preview, /catalogSettings\.photosEnabled \? product\.images : \[\]/u);
  assert.match(preview, /adminBootstrap\.categories\.filter\(category => category\.isActive === true\)/u);
  assert.match(preview, /pathname\.startsWith\(categoryStatusPrefix\)/u);
  assert.match(preview, /syntheticContactPrefix/u);
  assert.match(preview, /adminBootstrap\.contacts\.length >= 5/u);
  assert.match(preview, /reset-catalog-config/u);
});
