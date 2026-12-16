import { appendFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import { AUDIT_NAMES, classifyChangedFiles } from "./select-qa-scope.mjs";

function getChangedFiles() {
  const base = process.env.BASE_SHA || "";
  const head = process.env.HEAD_SHA || "";
  if (process.env.EVENT_NAME === "workflow_dispatch" && !base) return [];
  if (!base || !head || /^0+$/u.test(base)) throw new Error("No valid base/head commit pair");
  return execFileSync("git", ["diff", "--name-only", base, head], { encoding: "utf8" })
    .split(/\r?\n/u)
    .filter(Boolean);
}

function writeOutputs(result) {
  const outputPath = process.env.GITHUB_OUTPUT;
  if (!outputPath) return;

  const values = {
    run_full: result.full,
    run_tests: result.runTests,
    run_browser: result.runBrowser,
    run_preview: result.runPreview,
    run_engine: result.runEngine,
    run_install: result.runInstall,
    run_dependencies: result.runDependencies,
    run_worker: result.runWorker,
    run_project_audit: result.runProjectAudit,
    run_remote: result.runRemote,
    run_live: result.full,
    run_scope_guard: result.runScopeGuard,
    run_admin_browser: result.audits.adminBrowser,
    run_admin_responsive: result.audits.adminResponsive,
    run_admin_navigation: result.audits.adminNavigation,
    run_admin_pwa: result.audits.adminPwa,
    run_admin_storefront_settings: result.audits.adminStorefrontSettings,
    run_admin_mobile_functional: result.audits.adminMobileFunctional,
    run_admin_catalog_settings: result.audits.adminCatalogSettings,
    run_storefront_visual: result.audits.storefrontVisual,
    run_storefront_layout: result.audits.storefrontLayout,
    run_storefront_variants: result.audits.storefrontVariants,
    run_catalog_navigation: result.audits.catalogNavigation,
    run_product_image_viewer: result.audits.productImageViewer,
    run_public_advisor_focus: result.audits.publicAdvisorFocus,
    run_public_commercial_flow: result.audits.publicCommercialFlow,
    run_performance: result.audits.performance,
    run_worker_bundle: result.audits.workerBundle,
  };
  const lines = Object.entries(values).map(([key, value]) => key + "=" + String(value));
  lines.push("test_files=" + result.tests.join(" "));
  lines.push("unmapped_files=" + result.unmapped.join(" "));
  lines.push("qa_areas=" + result.areas.join(","));
  appendFileSync(outputPath, lines.join("\n") + "\n");

  console.log("Archivos modificados:", result.files.length);
  console.log("Áreas impactadas:", result.areas.join(", ") || "ninguna");
  console.log("Pruebas seleccionadas:", result.tests.length);
  console.log("Auditorías de navegador:", AUDIT_NAMES.filter((name) => result.audits[name]).join(", ") || "ninguna");
  if (result.unmapped.length) console.error("Archivos sin mapa de impacto:", result.unmapped.join(", "));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const forceFull = process.env.FORCE_FULL_QA === "true";
    const files = forceFull ? [] : getChangedFiles();
    const result = classifyChangedFiles(files, { forceFull });
    if (!forceFull && files.length === 0 && process.env.EVENT_NAME !== "pull_request" && process.env.EVENT_NAME !== "workflow_dispatch") {
      throw new Error("Empty changed-file list outside pull_request/workflow_dispatch; cannot prove impact scope");
    }
    if (process.env.EVENT_NAME === "workflow_dispatch" && process.env.TARGET_URL) {
      result.audits.remote = true;
      result.runRemote = true;
      result.runEngine = true;
      result.runInstall = true;
    }
    writeOutputs(result);
  } catch (error) {
    console.error("No se pudo determinar el alcance con seguridad:", error.message);
    const failedSafe = classifyChangedFiles([], { forceFull: false });
    failedSafe.unmapped = ["<scope-detection-error:" + error.message.replace(/\s+/gu, "_") + ">"];
    failedSafe.runScopeGuard = true;
    writeOutputs(failedSafe);
  }
  
}
