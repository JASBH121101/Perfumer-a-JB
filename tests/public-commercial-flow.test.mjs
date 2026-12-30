import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const script = await readFile(new URL("../scripts/audit-public-commercial-flow.mjs", import.meta.url), "utf8");
const commercialModuleSource = await readFile(new URL("../public/assets/catalog-commercial-ui.mjs", import.meta.url), "utf8");
const inlineViewsCss = await readFile(new URL("../public/assets/storefront-inline-views.css", import.meta.url), "utf8");
const workflow = await readFile(new URL("../.github/workflows/jb-expert-qa.yml", import.meta.url), "utf8");

test("Block 6 runs the public commercial browser audit on pull requests and main", () => {
  const name = "Auditoría comercial del catálogo público — pedido WhatsApp y PDF";
  const marker = "- name: " + name;
  const start = workflow.indexOf(marker);
  assert.notEqual(start, -1, "The full QA workflow must include the public commercial audit");
  const next = workflow.indexOf("\n      - name:", start + marker.length);
  const block = workflow.slice(start, next < 0 ? workflow.length : next);
  assert.match(block, /steps\.qa_scope\.outputs\.run_public_commercial_flow == 'true'/u);
  assert.doesNotMatch(block, /steps\.qa_scope\.outputs\.run_admin == 'true'/u);
  assert.match(block, /scripts\/audit-public-commercial-flow\.mjs/u);
  assert.match(block, /public-commercial-flow\.json/u);
});

test("Commercial browser audit isolates catalog reads, persists public order requests, and restricts PDF generation to Admin", () => {
  assert.match(script, /127\.0\.0\.1/u);
  assert.match(script, /synthetic API fixtures/u);
  assert.match(script, /route\.request\(\)/u);
  assert.match(script, /orderSubmissionRequests/u);
  assert.match(script, /JB-QA-ORDER-0001/u);
  assert.match(script, /Persisted public request contains validated contact data/u);
  assert.match(script, /request\.method\(\) !== "GET"/u);
  assert.match(script, /Amber Night × 3/u);
  assert.match(script, /Cart quantity control uses the latest public inventory cap/u);
  assert.match(script, /Cart rejects a quantity above real stock/u);
  assert.match(script, /Yara Candy × 1/u);
  assert.match(script, /wa\.me/u);
  assert.match(script, /Out-of-stock product cannot be added/u);
  assert.match(script, /Fragancia Agotada/u);
  assert.match(script, /data-availability.*out-of-stock/u);
  assert.match(script, /publicPdfButtonCount === 0/u);
  assert.match(script, /PDF preview and generation controls remain available in Admin/u);
  assert.match(script, /commercialModuleSource/iu);
  assert.match(script, /API writes/u);
  assert.match(script, /No unexpected public API writes/u);
  assert.match(script, /Closing the order dialog returns the customer to the same product detail/u);
  assert.match(script, /Adding an on-order product keeps the same product detail mounted behind the cart/u);
  assert.match(script, /#product-page"\)\.waitFor\(\{ state: "hidden" \}\)/u);
  assert.doesNotMatch(script, /backToAmbarResponse|backToInitialResponse|forwardToAmbarResponse/u);
  assert.match(script, /Successive searches do not create stale browser-history entries/u);
  assert.match(script, /Enter commits the current search and releases focus for the mobile keyboard/u);
  assert.doesNotMatch(script, /Browser Back restores the previous search input and result route/u);
  assert.doesNotMatch(script, /Browser Forward restores the confirmed search/u);
});


test("Closing the integrated order view restores its opening page scroll before product-history navigation", () => {
  assert.match(commercialModuleSource, /let orderViewReturnScrollY = null/u);
  assert.match(commercialModuleSource, /orderViewReturnScrollY = Number\.isFinite\(globalThis\.window\?\.scrollY\)/u);
  assert.match(commercialModuleSource, /window\.scrollTo\(\{\s*left: globalThis\.window\.scrollX,\s*top: returnScrollY,\s*behavior: "instant"/u);
  assert.match(script, /const orderViewOpenScrollY = await page\.evaluate\(\(\) => Math\.round\(window\.scrollY\)\)/u);
  assert.match(script, /Closing the integrated order view restores the catalog scroll position/u);
  assert.match(script, /auditPhase = "product-detail-history-restoration"/u);
});

test("Order opened from product detail overlays the fixed product route accessibly", () => {
  assert.match(commercialModuleSource, /productPage\.inert = true/u);
  assert.match(commercialModuleSource, /productPage\.setAttribute\("aria-hidden", "true"\)/u);
  assert.match(commercialModuleSource, /view\.classList\.add\("is-product-detail-order-view"\)/u);
  assert.match(commercialModuleSource, /orderViewProductPageWasInert/u);
  assert.match(inlineViewsCss, /#order-dialog\.storefront-inline-view\.is-product-detail-order-view:not\(\[hidden\]\)[\s\S]*?z-index:\s*1001/u);
  assert.match(script, /Order opened from product detail becomes the top accessible page view/u);
  assert.match(script, /Closing the product-detail order view restores the product route and focus/u);
  assert.match(script, /auditPhase = "product-detail-on-order-order-view"/u);
});

test("Product image history and focus are certified by the dedicated viewer audit, not the commercial flow", async () => {
  const viewerAudit = await readFile(new URL("../scripts/audit-product-image-lightbox.mjs", import.meta.url), "utf8");
  assert.doesNotMatch(script, /verifyProductImageViewerScrollRestored|auditPhase = "product-image-viewer-open"/u);
  assert.match(viewerAudit, /Browser Forward does not reopen a viewer/u);
  assert.match(viewerAudit, /Escape closes the viewer/u);
  assert.match(viewerAudit, /Browser\/Android Back closes the viewer/u);
  assert.match(viewerAudit, /imageSourceCleared/u);
});


test("Public advisor opening, obstruction and focus restoration are certified by its dedicated audit", async () => {
  const advisorAudit = await readFile(new URL("../scripts/audit-public-advisor-focus.mjs", import.meta.url), "utf8");
  assert.doesNotMatch(script, /auditPhase = "advisor-open"|advisor-focus-restore|restoreAdvisorTriggerFocus/u);
  assert.match(advisorAudit, /Closing the advisor returns focus to its unobstructed floating action/u);
  assert.match(advisorAudit, /Closing the advisor while its floating action is obstructed returns focus to the accessible catalogue heading/u);
  assert.match(advisorAudit, /restoredScrollPositions: \[420, 620\]/u);
});


test("Product-detail Back waits for catalog scroll restoration before checking the preserved position", () => {
  const phase = script.indexOf('auditPhase = "product-detail-history-restoration"');
  const close = script.indexOf('await page.locator("#back-to-catalog").click();', phase);
  assert.ok(phase >= 0 && close > phase);
  const closingFlow = script.slice(close, close + 700);
  assert.match(closingFlow, /await page\.locator\("#product-page"\)\.waitFor\(\{ state: "hidden", timeout: 10000 \}\);\s*await page\.waitForFunction\(\(\) => Math\.abs\(window\.scrollY - 620\) < 12/u);
});
