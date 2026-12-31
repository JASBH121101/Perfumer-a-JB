import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const workflow = await readFile(new URL("../.github/workflows/jb-expert-qa.yml", import.meta.url), "utf8");
const selector = await readFile(new URL("../scripts/select-qa-scope.mjs", import.meta.url), "utf8");
const selectorCli = await readFile(new URL("../scripts/qa-scope-cli.mjs", import.meta.url), "utf8");
const liveMeasurement = await readFile(new URL("../scripts/measure-live-storefront.mjs", import.meta.url), "utf8");

function stepBlock(name) {
  const marker = "- name: " + name;
  const start = workflow.indexOf(marker);
  assert.notEqual(start, -1, "Missing QA step: " + name);
  const next = workflow.indexOf("\n      - name:", start + marker.length);
  return workflow.slice(start, next < 0 ? workflow.length : next);
}

test("Main pushes use the same changed-file QA scope as pull requests", () => {
  assert.ok(workflow.includes("BASE_SHA: ${{ github.event.pull_request.base.sha || github.event.before || '' }}"));
  assert.ok(workflow.includes("HEAD_SHA: ${{ github.event.pull_request.head.sha || github.sha }}"));
  assert.ok(workflow.includes("run: node scripts/qa-scope-cli.mjs"));
  assert.ok(selectorCli.includes('execFileSync("git", ["diff", "--name-only", base, head]'));
  assert.ok(selectorCli.includes("classifyChangedFiles(files, { forceFull })"));
  assert.match(workflow, /if: steps\.qa_scope\.outputs\.run_admin_mobile_functional == 'true'/u);
  assert.doesNotMatch(workflow, /run_admin_mobile_functional[\s\S]{0,180}github\.ref == 'refs\/heads\/main'/u);
});

test("The real storefront measurement remains read-only and is scoped to storefront changes", () => {
  const block = stepBlock("Medir tienda pública con API real (solo GET)");
  assert.ok(block.includes("steps.qa_scope.outputs.run_live == 'true'"));
  assert.ok(block.includes("--site=https://perfumeria-jb.pages.dev/"));
  assert.ok(block.includes("--repetitions=2"));
  assert.ok(liveMeasurement.includes("noApiWriteRequests: nonGetCount(results) === 0"));
  assert.ok(liveMeasurement.includes("noApiRequestFailures: apiFailureCount(results) === 0"));
});

test("Browser runtime remains shared instead of installing a second Chromium", () => {
  assert.equal((workflow.match(/install chromium/gu) || []).length, 1);
  assert.doesNotMatch(workflow, /install --with-deps chromium/u);
  assert.ok(workflow.includes("chromium.executablePath()"));
  assert.ok(workflow.includes("PLAYWRIGHT_MODULE: ${{ runner.temp }}/jb-expert-qa/node_modules/playwright/index.mjs"));
});

test("High-risk workflow and architecture changes are explicitly mapped or fail closed", () => {
  assert.ok(selector.includes('path === ".github/workflows/jb-expert-qa.yml"'));
  assert.ok(selector.includes('path === "scripts/select-qa-scope.mjs"'));
  assert.ok(selector.includes('path === "wrangler.api.toml" || path.startsWith("src/worker/")'));
  assert.ok(selector.includes('path === "src/domain/admin-rbac.mjs" || path.startsWith("src/domain/auth/")'));
  assert.ok(selector.includes('path.startsWith("migrations/") || path.startsWith("schemas/") || path.startsWith("src/domain/database/")'));
  assert.ok(selector.includes("unmapped.push(path)"));
  assert.ok(selector.includes("forceFull"));
  assert.ok(selector.includes('path.startsWith("scripts/") || path.startsWith(".github/workflows/")'));
  assert.ok(selector.includes('if (path.startsWith("tests/"))'));
});

test("Integral JB Expert QA applies the engine CLI coverage gate and allows the mobile audit to finish", () => {
  assert.match(workflow, /project-audit:[\s\S]*?timeout-minutes: 35/u);
  const gate = stepBlock("Aplicar veredicto final de JB Expert QA — cobertura y score estático");
  for (const condition of [
    "scope.assessmentStatus",
    'scope.deadCodeAnalysis?.status === "partial"',
    'scope.codeMetrics?.status === "partial"',
    'scope.changeImpact?.status === "partial"',
    "report.scoring?.passed === true && !coverageIncomplete"
  ]) assert.ok(gate.includes(condition), "Final gate must reject incomplete audit coverage: " + condition);
});

test("Functional and responsive PR audits run before the non-blocking Chromium performance benchmark", () => {
  const positions = [
    "id: audit_admin_mobile_functional",
    "id: audit_full_browser",
    "id: prepare_performance_baseline",
    "id: start_performance_previews",
    "id: performance_comparison",
    "id: stop_performance_previews",
    "id: project_audit_gate"
  ].map(marker => workflow.indexOf(marker));
  assert.ok(positions.every(position => position >= 0), "Every QA stage must remain present.");
  for (let index = 1; index < positions.length; index += 1) {
    assert.ok(positions[index] > positions[index - 1], "Functional and responsive audits must precede performance comparison.");
  }
  assert.match(stepBlock("Comparar rendimiento y accesibilidad con Chromium"), /continue-on-error: true/u);
});

test("QA concurrency isolates event and source commit so stale runs cannot cancel current certification", () => {
  const block = workflow.slice(workflow.indexOf("concurrency:"), workflow.indexOf("\njobs:"));
  assert.ok(block.includes("github.event_name"));
  assert.ok(block.includes("github.event.pull_request.number || github.ref"));
  assert.ok(block.includes("github.event.pull_request.head.sha || github.sha"));
  assert.match(block, /cancel-in-progress: true/u);
});


test("Integral QA consolidation reads raw step outcomes and blocks critical Admin functional failures", () => {
  const start = workflow.indexOf("AUDIT_OUTCOMES: |");
  const end = workflow.indexOf("\n        run: |", start);
  assert.ok(start >= 0 && end > start, "Consolidated QA outcomes must be present");
  const outcomes = workflow.slice(start, end);
  assert.match(outcomes, /steps\.audit_admin_storefront_settings\.outcome \|\| 'skipped'/u);
  assert.match(outcomes, /steps\.audit_admin_mobile_functional\.outcome \|\| 'skipped'/u);
  assert.match(outcomes, /steps\.audit_admin_catalog_settings\.outcome \|\| 'skipped'/u);
  assert.doesNotMatch(outcomes, /\.conclusion \|\| 'skipped'/u);

  for (const name of [
    "Prueba funcional Admin — configuración de tienda sintética (PR)",
    "Auditoría funcional móvil Admin — navegación, formularios, exportaciones y sesión (PR)",
    "Auditoría funcional del catálogo, configuraciones y contactos (PR)",
  ]) {
    assert.doesNotMatch(stepBlock(name), /continue-on-error:\s*true/u, name + " must block certification when it fails");
  }
});
