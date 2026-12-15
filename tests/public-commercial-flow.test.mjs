import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const script = await readFile(new URL("../scripts/audit-public-commercial-flow.mjs", import.meta.url), "utf8");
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
  assert.match(script, /Browser Back restores the previous search input and result route/u);
  assert.match(script, /Browser Forward restores the confirmed search/u);
});


test("Product image viewer audit follows the accessible full-screen region contract", () => {
  assert.ok(script.includes('.product-image-lightbox[role="region"]'));
  assert.ok(script.includes('ariaHidden === "false"'));
  assert.ok(script.includes("verifyProductImageViewerScrollRestored"));
  assert.equal(script.includes("dialog.product-image-lightbox"), false);
  assert.equal(script.includes("productGridImageDialog"), false);
});


test("Product image viewer scroll audit restores the captured position and browser history policy", () => {
  assert.ok(script.includes("productImageViewerOpenState = await page.evaluate(() => ({"));
  assert.ok(script.includes("scrollY: Math.round(window.scrollY)"));
  assert.ok(script.includes("scrollRestoration: history.scrollRestoration"));
  assert.ok(script.includes("productImageViewerOpenScrollY = productImageViewerOpenState.scrollY"));
  assert.ok(script.includes("expectedScrollY = preservedCatalogScrollY"));
  assert.ok(script.includes('!Object.prototype.hasOwnProperty.call(history.state || {}, "jbImageViewer")'));
  assert.ok(script.includes("history.scrollRestoration === expectedScrollRestoration"));
  assert.ok(script.includes('"Product image viewer Escape close",\n    0,\n    productImageViewerOpenScrollY,\n    productImageViewerOpenState.scrollRestoration,'));
});;
