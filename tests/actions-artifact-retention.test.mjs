import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const [qaWorkflow, cleanupWorkflow] = await Promise.all([
  readFile(new URL("../.github/workflows/jb-expert-qa.yml", import.meta.url), "utf8"),
  readFile(new URL("../.github/workflows/cleanup-qa-artifacts.yml", import.meta.url), "utf8")
]);

test("routine QA artifacts retain reports and representative evidence without the bulk variant gallery", () => {
  assert.match(qaWorkflow, /name: perfumeria-jb-qa-reports/);
  assert.match(qaWorkflow, /\.jb-expert-qa\/reports\/\*\*\/\*\.json/);
  assert.match(qaWorkflow, /\.jb-expert-qa\/reports\/admin-\*-evidence\/\*\*/);
  assert.match(qaWorkflow, /\.jb-expert-qa\/reports\/studio-compositions\/\*\*\/\*\.png/);
  assert.match(qaWorkflow, /classic--custom--light--desktop\.png/);
  assert.match(qaWorkflow, /modern--custom--dark--desktop\.png/);
  assert.match(qaWorkflow, /editorial--custom--light--desktop\.png/);
  const routineUpload = qaWorkflow.split("name: Publicar galería visual completa")[0];
  assert.doesNotMatch(routineUpload, /path: \.jb-expert-qa\/reports\/\s*$/m);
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
