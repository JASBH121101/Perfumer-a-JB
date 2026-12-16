import { appendFileSync, readdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";

const RETIRED_QA_ONLY_FILES = new Set([
  ".github/workflows/pdf-a4-focused.yml",
  "scripts/audit-catalog-pdf-layout.mjs",
  "tests/pdf-a4-qa-runtime-reuse.test.mjs",
]);

const IMAGE_TESTS = [
  "tests/product-image-background-removal.test.mjs",
  "tests/admin-existing-image-background-review.test.mjs",
  "tests/product-image-framing.test.mjs",
  "tests/product-image-framing-ui.test.mjs",
  "tests/product-image-studio-admin.test.mjs",
];

const TEST_GROUPS = {
  adminLayout: [
    "tests/admin-compact-ergonomics.test.mjs",
    "tests/admin-compact-organization.test.mjs",
    "tests/admin-content-height-compact.test.mjs",
    "tests/admin-dark-luxury-compact.test.mjs",
    "tests/admin-mobile-responsive.test.mjs",
    "tests/admin-responsive-consistency-block4.test.mjs",
    "tests/accessibility-color-contrast.test.mjs",
  ],
  adminCore: [
    "tests/admin-engine.test.mjs",
    "tests/admin-form.test.mjs",
    "tests/admin-form-containment.test.mjs",
    "tests/admin-compact-ergonomics.test.mjs",
    "tests/admin-product-form-ergonomics.test.mjs",
    "tests/admin-mobile-focus.test.mjs",
    "tests/admin-inline-operations.test.mjs",
  ],
  adminNavigation: [
    "tests/admin-operations-navigation.test.mjs",
    "tests/admin-back-navigation.test.mjs",
    "tests/admin-fixed-navigation.test.mjs",
    "tests/admin-navigation.test.mjs",
    "tests/admin-mobile-focus.test.mjs",
    "tests/admin-inline-operations.test.mjs",
  ],
  adminCatalog: [
    "tests/admin-catalog-menu.test.mjs",
    "tests/admin-navigation.test.mjs",
    "tests/catalog-settings.test.mjs",
    "tests/catalog-settings-application.test.mjs",
  ],
  fragranceAdvisor: [
    "tests/admin-fragrance-assistant.test.mjs",
    "tests/admin-fragrance-assistant-ui.test.mjs",
    "tests/fragrance-advisor.test.mjs",
    "tests/advisor-bridge.test.mjs",
    "tests/olfactory-notes.test.mjs",
  ],
  advisorUi: [
    "tests/fragrance-advisor.test.mjs",
    "tests/public-advisor-focus-audit.test.mjs",
    "tests/public-storefront-experience.test.mjs",
  ],
  storefrontSettings: [
    "tests/storefront-settings.test.mjs",
    "tests/hero-carousel-intelligence.test.mjs",
  ],
  publicOrderView: [
    "tests/public-storefront-experience.test.mjs",
    "tests/public-commercial-flow.test.mjs",
    "tests/public-orders.test.mjs",
    "tests/public-order-payments.test.mjs",
    "tests/public-order-inbox.test.mjs",
  ],
  customerAccountModal: [
    "tests/customer-account-ui.test.mjs",
    "tests/storefront-keyboard-account.test.mjs",
    "tests/storefront-modal-scroll-lock.test.mjs",
  ],
  productImageViewer: [
    "tests/product-image-lightbox.test.mjs",
    "tests/product-image-lightbox-audit.test.mjs",
    "tests/catalog-sharing.test.mjs",
    "tests/public-storefront-experience.test.mjs",
  ],
  carousel: [
    "tests/hero-carousel-intelligence.test.mjs",
    "tests/public-storefront-experience.test.mjs",
  ],
  storefront: [
    "tests/public-storefront-experience.test.mjs",
    "tests/storefront-application.test.mjs",
    "tests/storefront-integration.test.mjs",
    "tests/catalog-application.test.mjs",
    "tests/catalog-commercial.test.mjs",
    "tests/catalog-accessibility.test.mjs",
    "tests/catalog-publication-engine.test.mjs",
    "tests/public-catalog-query.test.mjs",
  ],
  publicCommercial: [
    "tests/public-commercial-flow.test.mjs",
    "tests/public-orders.test.mjs",
    "tests/public-order-payments.test.mjs",
    "tests/public-order-inbox.test.mjs",
    "tests/public-order-repository.test.mjs",
    "tests/sales-orders.test.mjs",
  ],
  catalogNavigation: [
    "tests/product-detail-page-race.test.mjs",
    "tests/product-image-lightbox.test.mjs",
    "tests/catalog-application.test.mjs",
    "tests/shopify-catalog-navigation.test.mjs",
    "tests/storefront-keyboard-account.test.mjs",
  ],
  pdf: [
    "tests/catalog-pdf.test.mjs",
    "tests/product-photo-presentation.test.mjs",
  ],
  worker: [
    "tests/worker-api.test.mjs",
    "tests/worker-api-hardening.test.mjs",
    "tests/worker-photo-upload.test.mjs",
  ],
  database: [
    "tests/neon-database.test.mjs",
    "tests/database-backup.test.mjs",
    "tests/currency-foreign-key-indexes.test.mjs",
    "tests/foreign-key-supporting-indexes-migration.test.mjs",
    "tests/postgres-analytics-repository.test.mjs",
    "tests/postgres-bank-account-repository.test.mjs",
    "tests/postgres-catalog-mappers.test.mjs",
    "tests/postgres-catalog-repository.test.mjs",
    "tests/postgres-commerce-operations.test.mjs",
    "tests/postgres-procurement-operations.test.mjs",
    "tests/currency-settings-application.test.mjs",
  ],
  inventory: [
    "tests/inventory-locations.test.mjs",
    "tests/inventory-metrics.test.mjs",
    "tests/inventory-replenishment.test.mjs",
    "tests/inventory-reservations.test.mjs",
    "tests/inventory-rotation.test.mjs",
    "tests/inventory-stock-movements.test.mjs",
    "tests/suppliers-procurement.test.mjs",
    "tests/procurement-application.test.mjs",
    "tests/admin-dashboard-inventory-blocks34.test.mjs",
  ],
  sales: [
    "tests/sales-orders.test.mjs",
    "tests/sales-register.test.mjs",
    "tests/order-deliveries.test.mjs",
    "tests/commerce-operations.test.mjs",
    "tests/credit-customers.test.mjs",
    "tests/credits-mobile-responsive.test.mjs",
    "tests/hybrid-payment-ui.test.mjs",
  ],
  finance: [
    "tests/operating-expenses.test.mjs",
    "tests/finance-date-presentation.test.mjs",
    "tests/cash-register.test.mjs",
    "tests/admin-bank-account-form.test.mjs",
  ],
  auth: [
    "tests/admin-access-control.test.mjs",
    "tests/admin-auth.test.mjs",
    "tests/admin-rbac.test.mjs",
    "tests/admin-session.test.mjs",
    "tests/admin-passkeys.test.mjs",
    "tests/content-security-policy.test.mjs",
    "tests/security-headers.test.mjs",
  ],
  performanceAuditContract: ["tests/compare-browser-performance.test.mjs"],
  qaPolicy: ["tests/qa-scope-selector.test.mjs"],
};

const AUDIT_NAMES = [
  "adminBrowser",
  "adminResponsive",
  "adminNavigation",
  "adminPwa",
  "adminStorefrontSettings",
  "adminMobileFunctional",
  "adminCatalogSettings",
  "storefrontVisual",
  "storefrontLayout",
  "storefrontVariants",
  "catalogNavigation",
  "productImageViewer",
  "publicAdvisorFocus",
  "publicCommercialFlow",
  "performance",
  "workerBundle",
  "remote",
];

const availableTestsOnDisk = () => {
  try {
    return readdirSync("tests")
      .filter((name) => name.endsWith(".test.mjs"))
      .map((name) => "tests/" + name);
  } catch {
    return [];
  }
};

const isDocs = (path) =>
  path.startsWith("docs/") ||
  path.startsWith(".github/ISSUE_TEMPLATE/") ||
  path.endsWith(".md") ||
  path.endsWith(".mdx");

const createAudits = () => Object.fromEntries(AUDIT_NAMES.map((name) => [name, false]));

export function classifyChangedFiles(changedFiles, { forceFull = false, availableTests } = {}) {
  const files = [...new Set(changedFiles.map((path) => path.replaceAll("\\", "/").replace(/^\.\//u, "")).filter(Boolean))].sort();
  const available = new Set(availableTests ?? availableTestsOnDisk());
  const selectedTests = new Set();
  const audits = createAudits();
  const areas = new Set();
  const unmapped = [];
  let full = Boolean(forceFull);
  let dependencies = Boolean(forceFull);
  let worker = Boolean(forceFull);
  let policyOnly = false;

  const addTests = (...groups) => {
    for (const group of groups) {
      const paths = Array.isArray(group) ? group : [group];
      for (const path of paths) if (available.has(path)) selectedTests.add(path);
    }
  };
  const addAudit = (...names) => {
    for (const name of names) audits[name] = true;
  };
  const addPolicy = () => {
    policyOnly = true;
    areas.add("qa-policy");
    addTests(TEST_GROUPS.qaPolicy);
  };

  if (full) {
    for (const path of available) selectedTests.add(path);
    for (const name of AUDIT_NAMES) audits[name] = true;
    areas.add("integral");
  } else {
    for (const path of files) {
      if (isDocs(path)) continue;

      if (RETIRED_QA_ONLY_FILES.has(path)) {
        addPolicy();
        continue;
      }

      if (
        path === ".github/workflows/jb-expert-qa.yml" ||
        path === "scripts/select-qa-scope.mjs" ||
        path === "tests/qa-scope-selector.test.mjs"
      ) {
        addPolicy();
        continue;
      }

      if (path.startsWith("tests/") && path.endsWith(".test.mjs")) {
        if (available.has(path)) {
          selectedTests.add(path);
          areas.add("direct-test");
        } else {
          unmapped.push(path);
        }
        continue;
      }

      if (path.startsWith("tests/")) {
        unmapped.push(path);
        continue;
      }

      if (/^(package\.json|package-lock\.json|pnpm-lock\.yaml|yarn\.lock|\.node-version)$/u.test(path)) {
        dependencies = true;
        areas.add("dependencies");
        continue;
      }

      if (path === "src/platform/postgres-sales-operations.mjs") {
        areas.add("sales-orders");
        addTests(TEST_GROUPS.sales);
        continue;
      }

      if (path === "src/platform/postgres-catalog-operations.mjs") {
        areas.add("database-catalog-queries");
        addTests(TEST_GROUPS.database, "tests/public-catalog-query.test.mjs");
        continue;
      }

      if (path === "src/application/catalog-application.mjs" || path === "src/engines/site-engine.mjs") {
        areas.add("public-catalog-application");
        addTests(TEST_GROUPS.storefront, TEST_GROUPS.catalogNavigation,
          "tests/site-engine.test.mjs", "tests/storefront-department-navigation.test.mjs");
        addAudit("catalogNavigation", "storefrontVisual");
        continue;
      }

      if (path === "public/assets/shopify-catalog.mjs") {
        areas.add("catalog-route-state");
        addTests(TEST_GROUPS.catalogNavigation, "tests/storefront-department-navigation.test.mjs");
        addAudit("catalogNavigation");
        continue;
      }

      if (path === "wrangler.api.toml" || path.startsWith("src/worker/")) {      if (path === "wrangler.api.toml" || path.startsWith("src/worker/")) {
        worker = true;
        areas.add("worker-api");
        addTests(TEST_GROUPS.worker);
        addAudit("workerBundle");
        continue;
      }

      if (path === "src/domain/admin-rbac.mjs" || path.startsWith("src/domain/auth/")) {
        areas.add("admin-security");
        addTests(TEST_GROUPS.auth);
        continue;
      }

      if (path === "src/domain/storefront-settings.mjs") {
        areas.add("storefront-settings-domain");
        addTests(TEST_GROUPS.storefrontSettings);
        continue;
      }

      if (path.startsWith("migrations/") || path.startsWith("schemas/") || path.startsWith("src/domain/database/")) {
        areas.add("database-schema");
        addTests(TEST_GROUPS.database);
        continue;
      }

      if (path === "scripts/audit-admin-responsive-modules.mjs") {
        areas.add("admin-layout-audit");
        addTests(TEST_GROUPS.adminLayout);
        addAudit("adminResponsive");
        continue;
      }
      if (path === "scripts/audit-admin-fixed-navigation.mjs") {
        areas.add("admin-navigation-audit");
        addTests(TEST_GROUPS.adminNavigation);
        addAudit("adminNavigation");
        continue;
      }
      if (path === "scripts/audit-admin-pwa.mjs") {
        areas.add("admin-pwa-audit-contract");
        addTests("tests/admin-pwa.test.mjs");
        continue;
      }
      if (path === "scripts/test-admin-storefront-settings.mjs") {
        areas.add("admin-storefront-settings-audit");
        addTests("tests/storefront-settings.test.mjs", "tests/admin-delivery-settings.test.mjs", "tests/admin-currency-settings.test.mjs");
        addAudit("adminStorefrontSettings");
        continue;
      }
      if (path === "scripts/audit-admin-mobile-functional.mjs" || path === "scripts/audit-admin-catalog-settings.mjs") {
        areas.add("admin-functional-audit-contract");
        addTests("tests/admin-mobile-functional-audit.test.mjs");
        continue;
      }

      if (path === "scripts/audit-catalog-product-navigation.mjs") {
        areas.add("catalog-navigation-audit");
        addTests(TEST_GROUPS.catalogNavigation);
        addAudit("catalogNavigation");
        continue;
      }
      if (path === "scripts/audit-maison-jb-carousel.mjs") {
        areas.add("storefront-carousel-audit-contract");
        addTests("tests/hero-carousel-browser-audit.test.mjs");
        continue;
      }
      if (path === "scripts/audit-maison-jb-hero-centering.mjs") {
        areas.add("storefront-hero-audit-contract");
        addTests("tests/maison-jb-hero-centering.test.mjs");
        continue;
      }
      if (path === "scripts/audit-maison-jb-studio-compositions.mjs") {
        areas.add("storefront-studio-audit-contract");
        addTests(TEST_GROUPS.storefront);
        continue;
      }
      if (path === "scripts/audit-product-image-lightbox.mjs") {
        areas.add("product-image-viewer-audit-contract");
        addTests("tests/product-image-lightbox-audit.test.mjs");
        continue;
      }
      if (path === "scripts/audit-public-advisor-focus.mjs") {
        areas.add("public-advisor-focus-audit-contract");
        addTests("tests/public-advisor-focus-audit.test.mjs");
        continue;
      }

      if (path === "scripts/audit-public-commercial-flow.mjs") {
        // Editing the auditor validates its contract; the live browser audit is
        // reserved for changes in the public order/advisor surfaces it protects.
        areas.add("public-commercial-audit-contract");
        addTests("tests/public-commercial-flow.test.mjs");
        continue;
      }
      if (path === "scripts/audit-storefront-variants.mjs") {
        areas.add("storefront-variants-audit");
        addTests(TEST_GROUPS.storefront);
        addAudit("storefrontVariants");
        continue;
      }
      if (
        path === "scripts/compare-browser-performance.mjs" ||
        path === "scripts/lib/pdf-design-chooser-state.mjs"
      ) {
        areas.add("performance-audit-contract");
        addTests(TEST_GROUPS.performanceAuditContract);
        continue;
      }
      if (path === "scripts/performance-preview-server.mjs" || path === "scripts/measure-live-storefront.mjs") {
        areas.add("performance-audit-runtime");
        addAudit("performance");
        continue;
      }

      if (path === ".github/workflows/build-worker-bundle.yml") {
        worker = true;
        areas.add("worker-bundle-pipeline");
        addTests(TEST_GROUPS.worker);
        addAudit("workerBundle");
        continue;
      }

      if (path.startsWith("scripts/") || path.startsWith(".github/workflows/")) {
        unmapped.push(path);
        continue;
      }

      if (path === "public/assets/product-image-lightbox.mjs") {
        areas.add("product-image-viewer");
        addTests(TEST_GROUPS.productImageViewer);
        addAudit("productImageViewer");
        continue;
      }

      if (path === "public/assets/campaign-templates.js") {
        areas.add("catalog-pdf-campaigns");
        addTests(TEST_GROUPS.pdf, "tests/campaign-templates.test.mjs");
        continue;
      }

      if (path === "public/assets/customer-account-ui.mjs" || path === "public/assets/customer-account.css") {
        areas.add("customer-account-modal");
        addTests(TEST_GROUPS.customerAccountModal);
        addAudit("storefrontLayout");
        continue;
      }

      if (["public/assets/logo-jb-mark.svg", "public/assets/pwa-admin-icon.svg", "public/assets/pwa-admin-maskable.svg"].includes(path)) {
        areas.add("admin-pwa-assets");
        addTests("tests/admin-pwa.test.mjs", "tests/accessibility-color-contrast.test.mjs");
        addAudit("adminPwa");
        continue;
      }

      if (path === "public/assets/shopify-catalog.css") {
        areas.add("catalog-navigation-styles");
        addTests(TEST_GROUPS.catalogNavigation, "tests/public-storefront-experience.test.mjs", "tests/catalog-accessibility.test.mjs");
        addAudit("storefrontLayout", "catalogNavigation");
        continue;
      }

      if (path === "public/assets/catalog-sharing.css") {
        areas.add("product-image-viewer-styles");
        addTests(TEST_GROUPS.productImageViewer);
        addAudit("productImageViewer");
        continue;
      }

      if (path.startsWith("public/assets/product-image-")) {
        areas.add("product-images");
        addTests(IMAGE_TESTS);
        continue;
      }

      if (path === "public/assets/admin-operations-navigation.js") {
        areas.add("admin-navigation");
        addTests(TEST_GROUPS.adminNavigation);
        addAudit("adminNavigation");
        continue;
      }

      if (path === "public/assets/admin-fragrance-assistant.mjs" || path.startsWith("public/assets/admin-fragrance-assistant/")) {
        areas.add("fragrance-advisor");
        addTests(TEST_GROUPS.fragranceAdvisor);
        continue;
      }

      if (path === "public/assets/advisor-ui.js") {
        areas.add("public-advisor-view");
        addTests(TEST_GROUPS.advisorUi);
        addAudit("publicAdvisorFocus");
        continue;
      }

      if (path === "public/assets/admin-catalog-navigation.js") {
        areas.add("admin-catalog-navigation");
        addTests(
          "tests/admin-catalog-menu.test.mjs",
          "tests/admin-inline-operations.test.mjs",
          "tests/admin-operations-navigation.test.mjs",
        );
        continue;
      }

      if (path === "public/admin/index.html" || path.startsWith("public/admin/") || path === "public/assets/maison-jb-admin-compact.css" || /^public\/assets\/admin[^/]*\.css$/u.test(path)) {
        areas.add("admin-layout");
        addTests(TEST_GROUPS.adminLayout);
        addAudit("adminBrowser", "adminResponsive");
        continue;
      }

      if (path === "public/assets/admin-product-wizard.js") {
        areas.add("admin-core");
        addTests(TEST_GROUPS.adminCore);
        addAudit("adminMobileFunctional");
        continue;
      }

      if (path === "public/assets/admin-v2.js") {
        areas.add("admin-core");
        addTests(TEST_GROUPS.adminCore);
        addAudit("adminMobileFunctional");
        continue;
      }

      if (/^public\/assets\/admin[^/]*\.(js|mjs)$/u.test(path)) {
        unmapped.push(path);
        continue;
      }

      if (path === "public/assets/hero-carousel-intelligence.mjs") {
        areas.add("hero-carousel");
        addTests(TEST_GROUPS.carousel);
        continue;
      }

      if (path === "public/assets/catalog-commercial-ui.mjs") {
        areas.add("public-order-inline-view");
        addTests(TEST_GROUPS.publicOrderView);
        addAudit("publicCommercialFlow");
        continue;
      }

      if (path === "public/assets/store.js") {
        areas.add("public-advisor-carousel-runtime");
        addTests(TEST_GROUPS.carousel, TEST_GROUPS.advisorUi);
        addAudit("storefrontVisual", "publicAdvisorFocus");
        continue;
      }

      if (path === "public/index.html") {
        areas.add("public-catalog-shell");
        addTests(TEST_GROUPS.storefront, TEST_GROUPS.catalogNavigation);
        addAudit("storefrontVisual", "catalogNavigation");
        continue;
      }

      if (path === "public/assets/storefront-modal-scroll-lock.css") {
        areas.add("customer-account-modal-style");
        addTests(TEST_GROUPS.customerAccountModal);
        continue;
      }

      if (path === "public/assets/storefront-inline-views.css") {
        areas.add("public-inline-view-style");
        addTests("tests/public-storefront-experience.test.mjs", "tests/fragrance-advisor.test.mjs");
        continue;
      }

      if (path === "public/assets/catalog-experience.css" || path === "public/assets/styles.css" || path === "public/assets/maison-jb-desktop-storefront.css" || /^public\/assets\/(storefront|maison-jb-phase4-mobile-storefront)[^/]*\.css$/u.test(path)) {
        areas.add("public-storefront-layout");
        addTests("tests/public-storefront-experience.test.mjs", "tests/storefront-product-photo-layout.test.mjs", "tests/maison-jb-desktop-storefront.test.mjs", "tests/catalog-accessibility.test.mjs");
        addAudit("storefrontVisual", "storefrontLayout");
        continue;
      }

      if (/^public\/assets\/(catalog-pdf|pdf-)[^/]*\./u.test(path)) {
        areas.add("catalog-pdf");
        addTests(TEST_GROUPS.pdf);
        continue;
      }

      if (/^public\/assets\/(catalog|storefront|product-detail|product-card)[^/]*\.(js|mjs|css)$/u.test(path)) {
        areas.add("public-catalog-components");
        addTests(TEST_GROUPS.storefront, TEST_GROUPS.catalogNavigation);
        addAudit("storefrontVisual", "catalogNavigation");
        continue;
      }

      if (/^public\/assets\/(inventory|stock|supplier|procurement|purchase)[^/]*\./u.test(path)) {
        areas.add("inventory-procurement");
        addTests(TEST_GROUPS.inventory);
        continue;
      }

      if (/^public\/assets\/(sales|orders?|checkout|payment)[^/]*\./u.test(path)) {
        areas.add("sales-orders");
        addTests(TEST_GROUPS.sales, TEST_GROUPS.publicCommercial);
        addAudit("publicCommercialFlow");
        continue;
      }

      if (/^public\/assets\/(finance|expense|bank|cash)[^/]*\./u.test(path)) {
        areas.add("finance-cash");
        addTests(TEST_GROUPS.finance);
        continue;
      }

      if (/^public\/assets\/(auth|security|session)[^/]*\./u.test(path)) {
        areas.add("authentication-security");
        addTests(TEST_GROUPS.auth);
        continue;
      }

      if (path.startsWith("public/")) {
        unmapped.push(path);
        continue;
      }

      unmapped.push(path);
    }
  }

  if (full) {
    for (const name of AUDIT_NAMES) audits[name] = true;
  }

  const tests = [...selectedTests].sort();
  const runTests = tests.length > 0;
  const browserAuditNames = [
    "adminBrowser",
    "adminResponsive",
    "adminNavigation",
    "adminPwa",
    "adminStorefrontSettings",
    "adminMobileFunctional",
    "adminCatalogSettings",
    "storefrontVisual",
    "storefrontLayout",
    "storefrontVariants",
    "catalogNavigation",
    "productImageViewer",
    "publicAdvisorFocus",
    "publicCommercialFlow",
    "performance",
    "remote",
  ];
  // The engine is needed for scoped Playwright audits; the generic full matrix is reserved for integral certification.
  const runBrowser = full;
  const previewAuditNames = browserAuditNames.filter((name) => !["performance", "remote"].includes(name));
  const runPreview = previewAuditNames.some((name) => audits[name]);
  const runProjectAudit = full;
  const runRemote = audits.remote;
  const runWorker = worker;
  const runDependencies = dependencies;
  const onlyPolicyTest = tests.length > 0 && tests.every((path) => path === "tests/qa-scope-selector.test.mjs");
  const runInstall = (runTests && !onlyPolicyTest) || runPreview || audits.performance || runWorker || runProjectAudit || runRemote;
  const runEngine = runPreview || audits.performance || runProjectAudit || runRemote;

  return {
    files,
    full,
    areas: [...areas].sort(),
    tests,
    audits,
    unmapped: [...new Set(unmapped)].sort(),
    policyOnly,
    images: areas.has("product-images"),
    storefront: [...areas].some((area) => area.startsWith("public-") || area.startsWith("storefront-") || area === "hero-carousel"),
    admin: [...areas].some((area) => area.startsWith("admin-") || area === "fragrance-advisor"),
    inventory: areas.has("inventory-procurement"),
    sales: areas.has("sales-orders"),
    finance: areas.has("finance-cash"),
    auth: areas.has("authentication-security") || areas.has("admin-security"),
    pdf: areas.has("catalog-pdf"),
    runTests,
    runBrowser,
    runPreview,
    runEngine,
    runInstall,
    runDependencies,
    runWorker,
    runProjectAudit,
    runRemote,
    runScopeGuard: unmapped.length > 0,
  };
}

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
