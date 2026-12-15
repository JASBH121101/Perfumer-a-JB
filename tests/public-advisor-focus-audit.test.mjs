import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const script = await readFile(new URL("../scripts/audit-public-advisor-focus.mjs", import.meta.url), "utf8");
const advisor = await readFile(new URL("../public/assets/advisor-ui.js", import.meta.url), "utf8");
const workflow = await readFile(new URL("../.github/workflows/jb-expert-qa.yml", import.meta.url), "utf8");

test("Public advisor focus browser audit is restricted to an isolated local preview", () => {
  assert.match(script, /127\.0\.0\.1/u);
  assert.match(script, /localhost/u);
  assert.match(script, /synthetic GET-only catalog/u);
  assert.match(script, /request\.method\(\) !== "GET"/u);
  assert.match(script, /apiMutations\.length === 0/u);
  assert.match(script, /externalRequests\.length === 0/u);
  assert.match(script, /serviceWorkers: "block"/u);
});

test("Public advisor focus audit covers both normal trigger return and obstructed catalog-heading fallback", () => {
  assert.match(script, /Closing the advisor returns focus to its unobstructed floating action/u);
  assert.match(script, /Closing the advisor while its floating action is obstructed returns focus to the accessible catalogue heading/u);
  assert.match(script, /dataset\.obstructed/u);
  assert.match(script, /data-brand-catalog-title/u);
  assert.match(script, /Open the advisor through its real, keyboard-accessible floating action first/u);
  assert.match(script, /await openAdvisor\(\);[\s\S]*?dataset\.qaAdvisorObstruction/u);
  assert.doesNotMatch(script, /trigger\.evaluate\(node => node\.click\(\)\)/u);
  assert.match(script, /main\.style\.minHeight = "2400px"/u);
  assert.match(script, /restoredScrollPositions: \[420, 620\]/u);
  assert.match(advisor, /window\.requestAnimationFrame\(\(\) => \{\s*window\.requestAnimationFrame\(/u);
  assert.match(advisor, /document\.activeElement === trigger && triggerIsAvailable\(trigger\)/u);
  assert.match(advisor, /focusCatalogFallback\(\)/u);
});

test("The isolated advisor focus browser audit runs only when its public advisor impact is selected", () => {
  const marker = "- name: Auditoría de foco del asesor público (PR)";
  const start = workflow.indexOf(marker);
  assert.notEqual(start, -1);
  const next = workflow.indexOf("\n      - name:", start + marker.length);
  const block = workflow.slice(start, next < 0 ? workflow.length : next);
  assert.match(block, /steps\.qa_scope\.outputs\.run_public_advisor_focus == 'true'/u);
  assert.match(block, /scripts\/audit-public-advisor-focus\.mjs/u);
  assert.match(block, /public-advisor-focus\.json/u);
});
