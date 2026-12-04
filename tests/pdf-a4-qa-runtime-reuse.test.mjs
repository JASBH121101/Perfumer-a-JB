import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = path => readFileSync(new URL("../" + path, import.meta.url), "utf8");
const qaWorkflow = read(".github/workflows/jb-expert-qa.yml");
const framingWorkflow = read(".github/workflows/product-image-framing-tests.yml");

test("PDF A4 visual audit reuses the Chromium runtime installed by JB Expert QA", () => {
  const chromiumInstallations = qaWorkflow.match(/playwright install chromium/gu) ?? [];
  assert.equal(chromiumInstallations.length, 1, "JB Expert QA must install Chromium only when it is not already available");
  assert.doesNotMatch(qaWorkflow, /playwright install --with-deps chromium/u, "Do not reinstall system dependencies on every run");
  assert.match(qaWorkflow, /chromium\.executablePath\(\)/u);
  assert.match(qaWorkflow, /if \[\[ -x "\$chromium_path" \]\]/u);
  const installStart = qaWorkflow.indexOf("- name: Instalar Chromium para la suite visual de JB Expert QA");
  const installEnd = qaWorkflow.indexOf("\\n      - name:", installStart + 1);
  const installStep = qaWorkflow.slice(installStart, installEnd);
  assert.match(installStep, /PLAYWRIGHT_MODULE: \\$\\{\\{ runner\\.temp \\}\\}\\/jb-expert-qa\\/node_modules\\/playwright\\/index\\.mjs/u);
  assert.match(qaWorkflow, /PLAYWRIGHT_MODULE: \$\{\{ runner\.temp \}\}\/jb-expert-qa\/node_modules\/playwright\/index\.mjs[\s\S]*?node scripts\/audit-catalog-pdf-layout\.mjs/u);
  assert.match(qaWorkflow, /name: product-image-pdf-a4-evidence/u);
  assert.match(qaWorkflow, /pdf-catalog-layout-evidence\/catalog-preview\.pdf/u);
});

test("Product image framing workflow contains unit tests only and does not install browsers", () => {
  assert.doesNotMatch(framingWorkflow, /playwright|chromium|pdf-a4-visual-layout/iu);
  assert.match(framingWorkflow, /tests\/product-image-framing\.test\.mjs/u);
  assert.match(framingWorkflow, /tests\/catalog-pdf\.test\.mjs/u);
});
