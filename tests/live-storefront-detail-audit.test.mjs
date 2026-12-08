import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const audit = await readFile(new URL("../scripts/measure-live-storefront.mjs", import.meta.url), "utf8");

test("Live storefront detail audit waits for a real API response and visible product page", () => {
  assert.match(audit, /timeout:\s*45000/u);
  assert.match(audit, /#product-page:not\(\[hidden\]\)/u);
  assert.match(audit, /productPageOpened/u);
  assert.match(audit, /item\.productDetail\.status === 200/u);
});

test("Read-only live measurement suppresses storefront analytics before page scripts run", () => {
  const route = audit.indexOf('await page.route("**/assets/jb-analytics.js*"');
  const navigation = audit.indexOf("await page.goto(siteUrl.href");
  assert.ok(route >= 0, "The live audit must stub the analytics module");
  assert.ok(navigation > route, "Analytics must be stubbed before navigation");
  assert.match(audit, /body: ["']\/\* Analytics intentionally disabled for read-only QA\. \*\//u);
  assert.match(audit, /noApiWriteRequests: nonGetCount\(results\) === 0/u);
  assert.match(audit, /noApiRequestFailures: apiFailureCount\(results\) === 0/u);
});

test("Live storefront catalog audit waits for real catalog readiness before sampling", () => {
  assert.match(audit, /const initialCatalogResponsePromise = page\.waitForResponse/u);
  assert.match(audit, /initialCatalogResponse\.status\(\) !== 200/u);
  assert.match(audit, /!\/cargando\/iu\.test\(count\)/u);
  assert.match(audit, /images\.every\(\(image\) => image\.complete\)/u);
});

const settingsAudit = await readFile(
  new URL("../scripts/test-admin-storefront-settings.mjs", import.meta.url),
  "utf8"
);

test("Admin storefront settings audit waits for catalog API completion before checking the public theme", () => {
  assert.match(settingsAudit, /async function navigateCatalogAndWait\(page, navigate\)/u);
  assert.match(settingsAudit, /url\.pathname === "\/api\/catalog"/u);
  assert.match(settingsAudit, /payload\?\.success, true/u);
  assert.match(settingsAudit, /!\/cargando\/iu\.test\(count\)/u);
  assert.doesNotMatch(settingsAudit, /#catalog-count.*includes\(["']productos["']\)/u);
});

const storefrontScript = await readFile(
  new URL("../public/assets/store.js", import.meta.url),
  "utf8"
);

test("JB Advisor is visually suppressed while it overlaps catalog controls and recalculates after layout changes", () => {
  assert.match(storefrontScript, /fab\.style\.visibility = obstructed \? "hidden" : ""/u);
  assert.match(storefrontScript, /fab\.style\.pointerEvents = obstructed \? "none" : ""/u);
  assert.match(storefrontScript, /new ResizeObserver\(scheduleAdvisorFabObstructionCheck\)/u);
  assert.match(storefrontScript, /new MutationObserver\(/u);
  assert.match(storefrontScript, /window\.addEventListener\("scroll", scheduleAdvisorFabObstructionCheck/u);
  assert.match(storefrontScript, /window\.addEventListener\("resize", scheduleAdvisorFabObstructionCheck/u);
  assert.match(storefrontScript, /document\.fonts\.ready\.then\(scheduleAdvisorFabObstructionCheck\)/u);
});
