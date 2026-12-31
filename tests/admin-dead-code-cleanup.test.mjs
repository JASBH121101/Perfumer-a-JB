import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const files = Object.fromEntries(await Promise.all([
  ["store", "../public/assets/store.js"],
  ["admin", "../public/assets/admin-v2.js"],
  ["assistant", "../public/assets/admin-fragrance-assistant.mjs"],
  ["campaigns", "../public/assets/campaign-templates.js"],
  ["pdf", "../public/assets/catalog-pdf.js"],
  ["brand", "../public/assets/storefront-brand.mjs"],
  ["canvas", "../public/assets/admin-creative-studio-canvas.js"],
  ["studio", "../public/assets/product-image-studio.js"],
  ["matching", "../src/advisor/fragrance/matching.mjs"],
  ["siteEngine", "../src/engines/site-engine.mjs"],
  ["backup", "../src/platform/database-backup.mjs"],
  ["security", "../src/platform/postgres-admin-security-repository.mjs"],
  ["bank", "../src/platform/postgres-bank-account-repository.mjs"],
  ["staff", "../src/platform/postgres-admin-staff-repository.mjs"],
  ["storeHtml", "../public/index.html"],
  ["adminHtml", "../public/admin/index.html"],
].map(async ([key, path]) => [key, await readFile(new URL(path, import.meta.url), "utf8")])));

const functionPattern = name => new RegExp("function\\s+" + name + "\\s*\\(", "u");

test("legacy storefront facet renderers are removed while active select-based facets remain", () => {
  for (const name of ["buildDiscoveryGroups", "renderCatalogFacetButtons", "renderSegments", "renderProductTypes", "renderProductTypeNavigation", "renderClassificationNavigation"]) {
    assert.doesNotMatch(files.store, functionPattern(name), name + " is no longer active");
  }
  for (const name of ["renderCategories", "renderInspirations", "renderFamilyNavigation", "renderAudienceNavigation"]) {
    assert.match(files.store, functionPattern(name), name + " remains active");
  }
  assert.doesNotMatch(files.store, /parseOlfactoryNotes/u);
});

test("Admin modules no longer retain unused imports and state-only bindings", () => {
  for (const name of ["rankJbaeEvidenceSources", "getInspirationLabel", "activeCustomerProfileId", "cashRegisterState"]) {
    assert.doesNotMatch(files.admin, new RegExp(name, "u"), name + " is not retained as an unused binding");
  }
  assert.doesNotMatch(files.assistant, /OCCASION_OPTIONS|hasEvidenceValue/u);
  assert.doesNotMatch(files.brand, /const setText =/u);
  assert.doesNotMatch(files.canvas, functionPattern("box"));
  assert.doesNotMatch(files.staff.split(/\r?\n/u)[0], /permissionsForRole/u);
});

test("PDF, fragrance matcher and image studio no longer contain confirmed orphaned private helpers", () => {
  assert.doesNotMatch(files.campaigns, /WATERMARK_MODES|const watermarkMode/u);
  assert.match(files.campaigns, /const watermarkEnabled = false/u);
  assert.doesNotMatch(files.pdf, /TYPE_LABELS|function productClassification\(/u);
  for (const name of ["noteFields", "completeNoteCoverage", "applyCeiling", "explain"]) {
    assert.doesNotMatch(files.matching, functionPattern(name));
  }
  assert.doesNotMatch(files.studio, /drawStudioPedestal|drawPedestalGroundShadow|drawPlatformTopTexture|tracePolygon/u);
});

test("Worker repositories and site engine no longer contain private unused helpers", () => {
  for (const [source, name] of [
    [files.siteEngine, "publicProductType"],
    [files.backup, "identifierColumns"],
    [files.security, "changes"],
    [files.bank, "amountMinor"],
  ]) assert.doesNotMatch(source, functionPattern(name));
});

test("Changed browser modules use fresh entry URLs after dead-code cleanup", () => {
  assert.match(files.storeHtml, /store\.js\?[^"]*deadcode-cleanup=20261231-v1/u);
  assert.match(files.adminHtml, /admin-v2\.js\?[^"]*deadcode-cleanup=20261231-v1/u);
  assert.match(files.adminHtml, /admin-commerce-operations\.js\?[^"]*deadcode-cleanup=20261231-v1/u);
  assert.match(files.adminHtml, /admin-creative-studio\.js\?[^"]*deadcode-cleanup=20261231-v1/u);
});
