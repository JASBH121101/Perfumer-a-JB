import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const publicHtml = read("../public/index.html");
const publicStore = read("../public/assets/store.js");
const publicCss = read("../public/assets/styles.css");
const adminHtml = read("../public/admin/index.html");
const adminScript = read("../public/assets/admin-v2.js");
const worker = read("../src/worker/index.mjs");
const repository = read("../src/platform/postgres-catalog-repository.mjs");

test("public catalogue defaults to the dark-luxury storefront with campaign banner hidden", () => {
  assert.match(publicHtml, /<body data-storefront-template="luxury" data-storefront-campaign="none">/u);
  assert.match(publicHtml, /id="storefront-campaign-banner"[^>]*hidden/u);
  assert.ok(publicHtml.indexOf('id="storefront-campaign-banner"') < publicHtml.indexOf('id="catalogo"'));
});

test("public storefront exposes configurable brand identity and generic multi-category copy", () => {
  assert.ok(publicHtml.includes("./assets/storefront-brand.css"));
  assert.ok(publicHtml.includes("logo-jb-monogram.svg"));
  assert.ok(publicHtml.includes("id=\"storefront-brand-mark\""));
  assert.ok(publicHtml.includes("id=\"storefront-hero-title\""));
  assert.ok(publicHtml.includes("Catálogo de productos"));
  assert.ok(publicHtml.includes("Calidad, elegancia y selección."));
  assert.ok(publicStore.includes("function applyBrandIdentity(input = {})"));
  assert.ok(publicStore.includes("getBrandName: () => storefrontBrand.name || storefrontBrand.mark"));
  assert.ok(!publicHtml.includes("Perfumería JB"));
});

test("public storefront applies only validated theme identifiers and inserts campaign name as text", () => {
  assert.ok(publicStore.includes("function applyStorefrontSettings(settings = {})"));
  assert.ok(publicStore.includes("allowedTemplates.has(settings.template)"));
  assert.ok(publicStore.includes("allowedCampaigns.has(campaign.id)"));
  assert.ok(publicStore.includes("title.textContent = campaignActive ? String(campaign.name"));
  assert.ok(publicStore.includes("applyStorefrontSettings(data.storefront || {})"));
});

test("admin offers template, seasonal, custom and scheduled campaign controls", () => {
  for (const id of [
    "storefront-form", "storefront-template", "storefront-brand-mark", "storefront-brand-name", "storefront-brand-tagline", "storefront-campaign",
    "storefront-custom-campaign-name", "storefront-campaign-enabled",
    "storefront-campaign-start", "storefront-campaign-end",
  ]) assert.ok(adminHtml.includes(`id="${id}"`), id);
  assert.ok(adminScript.includes('api("/api/admin/storefront-settings", { method: "PUT"'));
  assert.ok(adminScript.includes("return date.toISOString()"));
});

test("campaign configuration writes are owner-authenticated and same-origin protected", () => {
  const route = worker.slice(worker.indexOf('async function handleAdmin'), worker.indexOf('export async function handleRequest'));
  assert.ok(route.includes("const session = await requireAdmin(request, database, now)"));
  assert.match(route, /\/api\/admin\/storefront-settings/u);
  assert.ok(route.includes("assertSameOrigin(request, url, env)"));
  assert.ok(route.includes("normalizeStorefrontSettings(body)"));
});

test("storefront preferences use the existing business_settings table with an upsert", () => {
  assert.match(repository, /SELECT setting_key, setting_value FROM business_settings/u);
  assert.ok(repository.includes("INSERT INTO business_settings (setting_key, setting_value)"));
  assert.ok(repository.includes("      storefront,"));
  assert.ok(publicCss.includes('body[data-storefront-template="editorial"]'));
  assert.ok(publicCss.includes('body[data-storefront-template="luxury"]'));
  assert.ok(publicCss.includes('body[data-storefront-template="modern"]'));
  for (const campaign of ["valentines", "mothers-day", "fathers-day", "agostinas", "independence", "halloween", "black-november", "christmas"]) {
    assert.ok(publicCss.includes(`data-storefront-campaign="${campaign}"`), campaign);
  }
});


test("Admin exposes validated primary-currency and public-photo catalog settings", () => {
  const route = worker.slice(worker.indexOf("async function handleAdmin"), worker.indexOf("export async function handleRequest"));
  assert.ok(adminHtml.includes('id="catalog-settings-form"'));
  assert.ok(adminHtml.includes('id="catalog-primary-currency"'));
  assert.ok(adminHtml.includes('id="catalog-photos-enabled"'));
  assert.ok(adminScript.includes('api("/api/admin/catalog-settings",{method:"PUT"'));
  assert.ok(route.includes('pathname === "/api/admin/catalog-settings" && request.method === "PUT"'));
  assert.ok(route.includes("requireAdmin(request, database, now)"));
  assert.ok(route.includes("assertSameOrigin(request, url, env)"));
  assert.ok(route.includes("application.updateCatalogSettings"));
  assert.match(repository, /INSERT INTO business_settings[\s\S]*primaryCurrency/u);
  assert.match(repository, /INSERT INTO business_settings[\s\S]*photosEnabled/u);
});


test("Admin catalog settings browser audit is confined to a local synthetic preview", () => {
  const audit = read("../scripts/audit-admin-catalog-settings.mjs");
  const preview = read("../scripts/performance-preview-server.mjs");
  assert.ok(audit.includes('["127.0.0.1", "localhost"]'));
  assert.ok(audit.includes("isolated local synthetic preview"));
  assert.ok(audit.includes("/__qa/reset-catalog-config"));
  assert.ok(audit.includes("/__qa/reset-products"));
  assert.ok(audit.includes("catalog-settings-form"));
  assert.ok(audit.includes("QA Colección temporal"));
  assert.ok(audit.includes("A maximum of 5 WhatsApp contacts is allowed"));
  assert.ok(preview.includes("normalizeCatalogSettings"));
  assert.ok(preview.includes("catalogSettings.photosEnabled ? product.images : []"));
  assert.ok(preview.includes("syntheticContactPrefix"));
  assert.ok(preview.includes("adminBootstrap.contacts.length >= 5"));
});
