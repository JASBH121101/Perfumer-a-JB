import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const workflow = await readFile(new URL("../.github/workflows/jb-expert-qa.yml", import.meta.url), "utf8");
const liveMeasurement = await readFile(new URL("../scripts/measure-live-storefront.mjs", import.meta.url), "utf8");

const postMergeSteps = [
  "Preparar baseline de main para comparación de rendimiento",
  "Iniciar previews aisladas de main y de la rama optimizada",
  "Comparar rendimiento y accesibilidad con Chromium",
  "Medir tienda pública con API real (solo GET)",
  "Detener previews temporales",
  "Iniciar preview local aislada para auditoría visual de la PR",
  "Auditoría responsive + accesibilidad — catálogo público (PR)",
  "Auditoría responsive + accesibilidad — Admin simulado (PR)",
  "Matriz responsive de los siete módulos Admin (PR)",
  "Auditoría funcional de navegación fija — Admin (PR)",
  "Auditoría PWA instalable y fallback offline — Admin (PR)",
  "Prueba funcional Admin — configuración de tienda sintética (PR)",
  "Auditoría funcional móvil Admin — navegación, formularios, exportaciones y sesión (PR)",
  "Matriz visual de plantillas y campañas del catálogo (PR)",
  "Auditoría funcional del catálogo, configuraciones y contactos (PR)",
  "Auditoría comercial del catálogo público — pedido WhatsApp y PDF",
  "Detener preview visual local de la PR",
];

function stepBlock(name) {
  const marker = "- name: " + name;
  const start = workflow.indexOf(marker);
  assert.notEqual(start, -1, "Missing QA step: " + name);
  const next = workflow.indexOf("\n      - name:", start + marker.length);
  return workflow.slice(start, next < 0 ? workflow.length : next);
}

test("Full functional and visual QA also runs after merges pushed to main", () => {
  for (const name of postMergeSteps) {
    assert.match(stepBlock(name), /github\.ref == 'refs\/heads\/main'/u, name + " must run on main pushes");
  }
});

test("The main-branch audit keeps the real storefront measurement read-only", () => {
  const block = stepBlock("Medir tienda pública con API real (solo GET)");
  assert.match(block, /--site=https:\/\/perfumeria-jb\.pages\.dev\//u);
  assert.match(block, /--repetitions=2/u);
});

test("Browser runtime remains shared instead of installing a second Chromium", () => {
  assert.equal((workflow.match(/install chromium/gu) || []).length, 1);
  assert.doesNotMatch(workflow, /install --with-deps chromium/u);
  assert.match(workflow, /chromium\.executablePath\(\)/u);
  assert.ok(workflow.includes("PLAYWRIGHT_MODULE: ${{ runner.temp }}/jb-expert-qa/node_modules/playwright/index.mjs"));
});

test("The read-only live storefront measurement runs on same-repository pull requests", () => {
  const block = stepBlock("Medir tienda pública con API real (solo GET)");
  assert.match(block, /github\.event_name == 'pull_request'/u);
  assert.match(block, /github\.event\.pull_request\.head\.repo\.full_name == github\.repository/u);
  assert.ok(liveMeasurement.includes("noApiWriteRequests: nonGetCount(results) === 0"));
  assert.ok(liveMeasurement.includes("noApiRequestFailures: apiFailureCount(results) === 0"));
});
