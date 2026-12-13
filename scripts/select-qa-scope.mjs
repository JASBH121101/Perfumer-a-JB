import { appendFileSync, readdirSync } from "node:fs";
import { execFileSync } from "node:child_process";

const IMAGE_TESTS = [
  "tests/product-image-background-removal.test.mjs",
  "tests/admin-existing-image-background-review.test.mjs",
  "tests/product-image-framing.test.mjs",
  "tests/product-image-framing-ui.test.mjs",
  "tests/product-image-studio-admin.test.mjs",
];

const availableTestsOnDisk = () => {
  try {
    return readdirSync("tests").filter((name) => name.endsWith(".test.mjs")).map((name) => "tests/" + name);
  } catch {
    return [];
  }
};

const isDocs = (path) =>
  path.startsWith("docs/") ||
  path.startsWith(".github/ISSUE_TEMPLATE/") ||
  path.endsWith(".md") ||
  path.endsWith(".mdx");

function categoryForTest(path) {
  if (IMAGE_TESTS.includes(path)) return "images";
  if (/^tests\/(catalog-pdf|pdf-)/u.test(path)) return "pdf";
  if (/^tests\/(catalog-|public-storefront|shopify-catalog|storefront-)/u.test(path)) return "storefront";
  if (/^tests\/admin-/u.test(path)) return "admin";
  if (/^tests\/(inventory-|stock-|supplier-|procurement-|purchase-)/u.test(path)) return "inventory";
  if (/^tests\/(sales-|order-|checkout-|payment-)/u.test(path)) return "sales";
  if (/^tests\/(finance-|expense-|bank-|cash-)/u.test(path)) return "finance";
  if (/^tests\/(auth-|security-|session-)/u.test(path)) return "auth";
  return "unit";
}

export function classifyChangedFiles(changedFiles, { forceFull = false, availableTests } = {}) {
  const files = [...new Set(changedFiles.map((path) => path.replaceAll("\\", "/")).filter(Boolean))].sort();
  const available = new Set(availableTests ?? availableTestsOnDisk());
  const scopes = {
    full: Boolean(forceFull),
    images: false,
    storefront: false,
    admin: false,
    inventory: false,
    sales: false,
    finance: false,
    auth: false,
    pdf: false,
  };
  const directTests = new Set();
  let unknown = false;

  for (const path of files) {
    if (isDocs(path)) continue;

    if (
      path.startsWith(".github/workflows/") ||
      path.startsWith("scripts/") ||
      path.startsWith("src/") ||
      path.startsWith("migrations/") ||
      path.startsWith("schemas/") ||
      /^(package\.json|package-lock\.json|pnpm-lock\.yaml|yarn\.lock|\.node-version|wrangler[^/]*\.toml|cloudflare[^/]*)$/u.test(path) ||
      /(^|\/)(schema|database|db|worker|api|security)(\/|\.|$)/iu.test(path)
    ) {
      scopes.full = true;
      continue;
    }

    if (path.startsWith("tests/") && path.endsWith(".test.mjs")) {
      directTests.add(path);
      const category = categoryForTest(path);
      if (category !== "unit") scopes[category] = true;
      continue;
    }

    if (path.startsWith("tests/")) {
      unknown = true;
      continue;
    }

    if (path.startsWith("public/assets/product-image-")) {
      scopes.images = true;
      continue;
    }

    if (path === "public/assets/admin-v2.js") {
      // Resolved after all paths are known because this is a shared Admin bundle.
      continue;
    }

    if (path.startsWith("public/admin/") || path.startsWith("public/assets/admin-") || path.startsWith("public/assets/admin.")) {
      scopes.admin = true;
      continue;
    }

    if (path.startsWith("public/assets/catalog-pdf") || path.startsWith("public/assets/pdf-")) {
      scopes.pdf = true;
      continue;
    }

    if (
      path === "public/index.html" ||
      path.startsWith("public/assets/catalog-") ||
      path.startsWith("public/assets/storefront-") ||
      path === "public/assets/store.js" ||
      path === "public/assets/styles.css"
    ) {
      scopes.storefront = true;
      continue;
    }

    if (/^public\/assets\/(inventory|stock|supplier|procurement|purchase)[^/]*\./u.test(path)) {
      scopes.inventory = true;
      continue;
    }
    if (/^public\/assets\/(sales|orders?|checkout|payment)[^/]*\./u.test(path)) {
      scopes.sales = true;
      continue;
    }
    if (/^public\/assets\/(finance|expense|bank|cash)[^/]*\./u.test(path)) {
      scopes.finance = true;
      continue;
    }
    if (/^public\/assets\/(auth|security|session)[^/]*\./u.test(path)) {
      scopes.auth = true;
      continue;
    }
    if (/^public\/assets\/(catalog-pdf|pdf)[^/]*\./u.test(path)) {
      scopes.pdf = true;
      continue;
    }

    unknown = true;
  }

  const hasAdminV2 = files.includes("public/assets/admin-v2.js");
  const imageOnlyAdminV2 =
    hasAdminV2 &&
    files.some((path) => path.startsWith("public/assets/product-image-")) &&
    files.every((path) =>
      isDocs(path) ||
      path === "public/assets/admin-v2.js" ||
      path.startsWith("public/assets/product-image-") ||
      IMAGE_TESTS.includes(path)
    );
  if (hasAdminV2 && !imageOnlyAdminV2) scopes.admin = true;
  if (unknown) scopes.full = true;

  if (scopes.full) {
    scopes.images = true;
    scopes.storefront = true;
    scopes.admin = true;
    scopes.inventory = true;
    scopes.sales = true;
    scopes.finance = true;
    scopes.auth = true;
    scopes.pdf = true;
  }

  const allTests = [...available];
  const selectedTests = new Set();
  if (scopes.full) {
    for (const path of allTests) selectedTests.add(path);
  } else {
    for (const path of directTests) {
      if (available.has(path)) selectedTests.add(path);
    }
    const enabledCategories = new Set(
      Object.entries(scopes)
        .filter(([key, enabled]) => enabled && key !== "full")
        .map(([key]) => key),
    );
    for (const path of allTests) {
      if (enabledCategories.has(categoryForTest(path))) selectedTests.add(path);
    }
    if (scopes.images) {
      for (const path of IMAGE_TESTS) if (available.has(path)) selectedTests.add(path);
    }
  }

  const runTests = scopes.full || selectedTests.size > 0;
  const runBrowser = scopes.full || scopes.images || scopes.storefront || scopes.admin;
  const runStorefrontVisual = scopes.full || scopes.storefront || scopes.images;
  const runStorefrontLayout = scopes.full || scopes.storefront;
  const runPerformance = scopes.full || scopes.storefront || scopes.images;
  const runLive = scopes.full || scopes.storefront;
  const runAdmin = scopes.full || scopes.admin;
  const runProjectAudit = scopes.full;
  const runWorker = scopes.full;
  const runPdf = scopes.full || scopes.pdf;
  const runRemote = scopes.full;

  return {
    files,
    ...scopes,
    runTests,
    tests: [...selectedTests].sort(),
    runBrowser,
    runStorefrontVisual,
    runStorefrontLayout,
    runPerformance,
    runLive,
    runAdmin,
    runProjectAudit,
    runWorker,
    runPdf,
    runRemote,
    runEngine: runBrowser || runProjectAudit,
  };
}

function getChangedFiles() {
  const base = process.env.BASE_SHA || "";
  const head = process.env.HEAD_SHA || "";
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
    run_images: result.images,
    run_storefront: result.storefront,
    run_admin: result.admin,
    run_inventory: result.inventory,
    run_sales: result.sales,
    run_finance: result.finance,
    run_auth: result.auth,
    run_tests: result.runTests,
    run_browser: result.runBrowser,
    run_storefront_visual: result.runStorefrontVisual,
    run_storefront_layout: result.runStorefrontLayout,
    run_performance: result.runPerformance,
    run_live: result.runLive,
    run_project_audit: result.runProjectAudit,
    run_dependencies: result.full,
    run_worker: result.runWorker,
    run_pdf: result.runPdf,
    run_remote: result.runRemote,
    run_engine: result.runEngine,
  };
  const lines = Object.entries(values).map(([key, value]) => key + "=" + String(value));
  lines.push("test_files=" + result.tests.join(" "));
  appendFileSync(outputPath, lines.join("\n") + "\n");
  console.log("Archivos modificados:", result.files.length);
  console.log("Alcance QA:", result.full ? "completo" : Object.entries(result).filter(([key, value]) => ["images","storefront","admin","inventory","sales","finance","auth","pdf"].includes(key) && value).map(([key]) => key).join(", ") || "sin pruebas funcionales");
  console.log("Pruebas seleccionadas:", result.tests.length);
}

try {
  const forceFull = process.env.FORCE_FULL_QA === "true" || process.env.EVENT_NAME === "workflow_dispatch";
  const files = forceFull ? [] : getChangedFiles();
  const result = classifyChangedFiles(files, { forceFull });
  if (!forceFull && files.length === 0 && process.env.EVENT_NAME !== "pull_request") {
    result.full = true;
    result.images = result.storefront = result.admin = true;
    result.inventory = result.sales = result.finance = result.auth = result.pdf = true;
  }
  writeOutputs(result);
} catch (error) {
  console.error("No se pudo determinar con seguridad el alcance; se activa QA completo:", error.message);
  writeOutputs(classifyChangedFiles([], { forceFull: true }));
}
