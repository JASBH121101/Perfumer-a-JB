import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("browser performance comparison measures web storefront and Admin without PDF code", async () => {
  const source = await readFile(new URL("../scripts/compare-browser-performance.mjs", import.meta.url), "utf8");
  assert.doesNotMatch(source, /catalog-pdf|pdf-design|pdfModule|pdfLayout|isPdfDesignChooserVisible/u);
  assert.match(source, /dashboardFinanceSummaryRequestsAtStart/u);
  assert.match(source, /candidateDeferredSalesUntilSalesSection/u);
  assert.match(source, /candidateAbortsObsoleteCatalogRequest/u);
  assert.match(source, /candidateKeepsLatestSearchQuery/u);
});
