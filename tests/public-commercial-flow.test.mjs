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
  assert.match(block, /github\.event_name == 'pull_request'/u);
  assert.match(block, /github\.ref == 'refs\/heads\/main'/u);
  assert.match(block, /scripts\/audit-public-commercial-flow\.mjs/u);
  assert.match(block, /public-commercial-flow\.json/u);
});

test("Commercial browser audit uses isolated GET fixtures and a synthetic order-submission write while restricting PDF generation to Admin", () => {
  assert.match(script, /127\.0\.0\.1/u);
  assert.match(script, /synthetic API fixtures/u);
  assert.match(script, /route\.request\(\)/u);
  assert.match(script, /request\.method\(\) !== "GET"/u);
  assert.match(script, /api\\/public-orders/u);
  assert.match(script, /createOrderResponse/u);
  assert.match(script, /idempotencyKeyPresent: true/u);
  assert.match(script, /clientSuppliedPriceFields: false/u);
  assert.match(script, /One public order request is persisted before WhatsApp handoff/u);
  assert.match(script, /api\\/public-orders/u);
  assert.match(script, /createOrderResponse/u);
  assert.match(script, /idempotencyKeyPresent: true/u);
  assert.match(script, /clientSuppliedPriceFields: false/u);
  assert.match(script, /One public order request is persisted before WhatsApp handoff/u);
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
  assert.match(script, /Adding a product to the order returns the customer to the catalog/u);
  assert.match(script, /Adding an on-order product also returns the customer to the catalog/u);
  assert.match(script, /#product-page"\)\.waitFor\(\{ state: "hidden" \}\)/u);
  assert.doesNotMatch(script, /backToAmbarResponse|backToInitialResponse|forwardToAmbarResponse/u);
  assert.match(script, /Browser Back restores the previous search input and result route/u);
  assert.match(script, /Browser Forward restores the confirmed search/u);
});
