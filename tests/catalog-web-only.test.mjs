import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const adminHtml = read("../public/admin/index.html");
const adminJs = read("../public/assets/admin-v2.js");
const adminSw = read("../public/admin/sw.js");
const mainQa = read("../.github/workflows/jb-expert-qa.yml");
const framingQa = read("../.github/workflows/product-image-framing-tests.yml");
const selector = read("../scripts/select-qa-scope.mjs");

test("Admin contains no catalog PDF navigation, panel, controls or generator", () => {
  assert.doesNotMatch(adminHtml, /admin-nav-pdf|admin-panel-pdf|preview-pdf|export-pdf|pdf-design-dialog|pdf-template|pdf-campaign/u);
  assert.doesNotMatch(adminJs, /catalog-pdf|generateCatalogPdf|loadCatalogPdfModule|preview-pdf|export-pdf/u);
  assert.doesNotMatch(adminSw, /catalog-pdf\.js|campaign-templates\.js/u);
  assert.doesNotMatch(adminSw, /storefront-campaigns\.js/u);
  assert.match(read("../public/assets/store.js"), /storefront-campaigns\.js/u);
});

test("JSON and CSV catalog backups remain available after PDF retirement", () => {
  for (const id of ["export-json", "export-csv", "verify-catalog-backup", "catalog-backup-file"]) {
    assert.match(adminHtml, new RegExp('id="' + id + '"'));
  }
  assert.match(adminJs, /exportCatalogJSON/u);
  assert.match(adminJs, /exportCatalogCSV/u);
  assert.match(adminJs, /verifyCatalogBackupFile/u);
  assert.match(adminJs, /loadCatalogTransferModule/u);
});

test("GitHub Actions no longer builds or uploads catalog PDF A4 evidence", () => {
  assert.doesNotMatch(mainQa, /audit-catalog-pdf-layout|pdf-catalog-layout-evidence|product-image-pdf-a4-evidence|run_pdf_layout/u);
  assert.doesNotMatch(framingQa, /catalog-pdf\.js|catalog-pdf\.test\.mjs|audit-catalog-pdf-layout|PDF tests/u);
  assert.match(mainQa, /perfumeria-jb-qa-reports/u);
});

test("Impact selector has no PDF audit output and routes legacy PDF path changes to web-only checks", () => {
  assert.doesNotMatch(selector, /TEST_GROUPS\.pdf|pdfLayout|run_pdf_layout/u);
  assert.match(selector, /catalog-pdf-retirement/u);
  assert.match(selector, /tests\/catalog-web-only\.test\.mjs/u);
  assert.match(selector, /tests\/storefront-campaigns\.test\.mjs/u);
});
