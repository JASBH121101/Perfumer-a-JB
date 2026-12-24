import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const [qaWorkflow, cleanupWorkflow] = await Promise.all([
  readFile(new URL("../.github/workflows/jb-expert-qa.yml", import.meta.url), "utf8"),
  readFile(new URL("../.github/workflows/cleanup-qa-artifacts.yml", import.meta.url), "utf8")
]);

test("routine QA artifacts retain machine-readable reports only, leaving screenshot galleries on demand", () => {
  assert.match(qaWorkflow, /name: perfumeria-jb-qa-reports/);
  const routineUpload = qaWorkflow.slice(qaWorkflow.indexOf("name: Publicar reportes compactos de QA"), qaWorkflow.indexOf("name: Publicar galería visual completa bajo demanda"));
  assert.ok(routineUpload.includes("path: .jb-expert-qa/reports/**/*.json"));
  assert.doesNotMatch(routineUpload, /admin-\*-evidence|performance-evidence|visual-evidence|storefront-variant-evidence|studio-compositions/u);
  assert.match(routineUpload, /retention-days: 1/);
});

test("full storefront screenshot gallery is retained only for manual QA dispatch", () => {
  assert.match(qaWorkflow, /if: github\.event_name == 'workflow_dispatch' && steps\.source\.outputs\.found == 'true'/);
  assert.match(qaWorkflow, /name: perfumeria-jb-full-storefront-evidence/);
  assert.match(qaWorkflow, /retention-days: 1/);
});

test("routine QA evidence retention is one day", () => {
  assert.match(qaWorkflow, /name: perfumeria-jb-qa-reports[\s\S]*?retention-days: 1/);
});

test("cleanup only deletes old QA evidence artifacts and runs after main-branch QA", () => {
  assert.match(cleanupWorkflow, /workflows:[\s\S]*?JB Expert QA — Perfumería JB/);
  assert.match(cleanupWorkflow, /github\.event\.workflow_run\.event == 'push' && github\.event\.workflow_run\.head_branch == 'main'/);
  assert.match(cleanupWorkflow, /actions: write/);
  assert.match(cleanupWorkflow, /perfumeria-jb-qa-reports/);
  assert.match(cleanupWorkflow, /perfumeria-jb-full-storefront-evidence/);
  assert.match(cleanupWorkflow, /date -u -d '24 hours ago'/);
  assert.match(cleanupWorkflow, /gh api --method DELETE/);
  assert.doesNotMatch(cleanupWorkflow, /actions\/runs\/.*--method DELETE/);
});
