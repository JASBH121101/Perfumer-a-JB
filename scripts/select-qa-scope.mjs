import { readdirSync } from "node:fs";

const RETIRED_QA_ONLY_FILES = new Set([
  ".github/workflows/pdf-a4-focused.yml",
  "scripts/audit-catalog-pdf-layout.mjs",
  "tests/pdf-a4-qa-runtime-reuse.test.mjs",
]);

const INTEGRAL_QA_IMPACT_FILES = new Set([
  "public/admin/index.html",
  "public/admin/sw.js",
  "public/assets/admin-auth-ui.js",
  "public/assets/admin-password-visibility.js",
  "public/assets/admin-passkeys.js",
  "public/assets/admin-session.js",
  "public/assets/admin-v2.js",
  "public/assets/runtime-config.js",
  "src/worker/index.mjs",
  "src/platform/admin-auth.mjs",
  "src/platform/admin-passkeys.mjs",
  "src/platform/postgres-sales-operations.mjs",
  "src/domain/admin-rbac.mjs",
  "scripts/audit-admin-mobile-functional.mjs",
  "scripts/audit-admin-responsive-modules.mjs",
  "scripts/audit-admin-fixed-navigation.mjs",
  "scripts/audit-admin-catalog-settings.mjs",
  "scripts/audit-admin-pwa.mjs",
  "scripts/performance-preview-server.mjs",
  "wrangler.api.toml",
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
    "tests/admin-auth-ui.test.mjs",
    "tests/admin-password-visibility.test.mjs",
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
    "tests/automation-postgres-repository.test.mjs",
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

export const AUDIT_NAMES = [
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
  // QA policy, authentication, Admin shell, Worker and sales changes require integral certification.
  const integralConfigChanged = files.includes("jb-expert-qa.config.json");
  // Changes to gate-defining workflows or their impact selector require integral QA.
  // Domain-specific helper workflows (for example, the Worker bundle workflow) retain
  // their explicitly scoped contracts and do not automatically expand to every suite.
  const qaGatePolicyChanged = files.some((path) =>
    path === ".github/workflows/jb-expert-qa.yml" ||
    path === ".github/workflows/project-tests.yml" ||
    path === "scripts/select-qa-scope.mjs" ||
    path === "scripts/qa-scope-cli.mjs" ||
    path === "tests/qa-scope-selector.test.mjs"
  );
  const criticalPathChanged = files.some((path) => INTEGRAL_QA_IMPACT_FILES.has(path));
  let full = Boolean(forceFull || integralConfigChanged || criticalPathChanged || qaGatePolicyChanged);
  let dependencies = full;
  let worker = full;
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

      if (path === "src/automation/meta-webhooks.mjs") {
        areas.add("automation-meta-webhooks");
        addTests("tests/automation-meta-webhooks.test.mjs");
        continue;
      }

      if (path === "src/automation/rule-engine.mjs") {
        areas.add("automation-rule-engine");
        addTests("tests/automation-rule-engine.test.mjs");
        continue;
      }

      if (path === "src/platform/postgres-automation-repository.mjs") {
        areas.add("automation-persistence");
        addTests("tests/automation-meta-webhook-processor.test.mjs", "tests/automation-postgres-repository.test.mjs");
        continue;
      }

      if ([
        "src/platform/admin-notification-events.mjs",
        "src/platform/admin-web-push.mjs",
        "src/platform/postgres-admin-notifications-repository.mjs",
        "src/platform/automation-admin-alert-dispatcher.mjs",
      ].includes(path)) {
        areas.add("admin-notification-platform");
        addTests(
          "tests/admin-notification-events.test.mjs",
          "tests/admin-notification-repository.test.mjs",
          "tests/admin-web-push.test.mjs",
          "tests/automation-admin-alert-dispatcher.test.mjs",
        );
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

      if (path === "src/engines/nexora/perfumery-template.mjs") {
        areas.add("admin-perfumery-template");
        addTests(
          "tests/nexora-perfumery-engine.test.mjs",
          "tests/admin-engine.test.mjs",
          "tests/admin-form.test.mjs",
          "tests/catalog-application.test.mjs",
          "tests/site-engine.test.mjs",
        );
        addAudit("adminMobileFunctional");
        continue;
      }

      if (path === "src/application/catalog-application.mjs" || path === "src/engines/site-engine.mjs") {
        areas.add("public-catalog-application");
        addTests(TEST_GROUPS.storefront, TEST_GROUPS.catalogNavigation,
          "tests/site-engine.test.mjs", "tests/storefront-department-navigation.test.mjs");
        addAudit("catalogNavigation", "storefrontVisual");
        continue;
      }

      if (path === "src/advisor/fragrance/advisor.mjs") {
        areas.add("public-advisor-engine");
        addTests(TEST_GROUPS.advisorUi);
        addAudit("publicAdvisorFocus");
        continue;
      }

      if (path === "public/assets/shopify-catalog.mjs") {
        areas.add("catalog-route-state");
        addTests(TEST_GROUPS.catalogNavigation, "tests/storefront-department-navigation.test.mjs");
        addAudit("catalogNavigation");
        continue;
      }

      if (path === "wrangler.api.toml" || path.startsWith("src/worker/")) {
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

      if (path === "scripts/audit-pc-desktop-with-current-engine.mjs") {
        areas.add("pc-desktop-visual-audit");
        addTests("tests/qa-scope-selector.test.mjs");
        addAudit("remote", "adminResponsive");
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
        areas.add("storefront-static-hero-audit-contract");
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

      if (path === "public/assets/admin-push-notifications.js") {
        areas.add("admin-notifications-ui");
        addTests("tests/admin-mobile-functional-audit.test.mjs", "tests/admin-pwa.test.mjs");
        addAudit("adminMobileFunctional");
        continue;
      }

      if (path === "public/assets/admin-passkeys.js") {
        areas.add("admin-security");
        addTests(TEST_GROUPS.auth);
        continue;
      }

      if (path === "public/assets/admin-password-visibility.js") {
        areas.add("admin-auth-ui");
        addTests("tests/admin-password-visibility.test.mjs", "tests/admin-mobile-functional-audit.test.mjs");
        addAudit("adminBrowser", "adminMobileFunctional");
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

      if (path === "public/assets/admin-fragrance-assistant.mjs") {
        areas.add("admin-fragrance-research");
        addTests(TEST_GROUPS.fragranceAdvisor);
        addAudit("adminMobileFunctional");
        continue;
      }

      if (path === "public/assets/jbae-research-cache.mjs") {
        areas.add("jbae-research-cache");
        addTests(
          "tests/jbae-research-cache.test.mjs",
          "tests/admin-fragrance-assistant.test.mjs",
          "tests/admin-fragrance-assistant-ui.test.mjs",
        );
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
        // Storefront changes must also exercise the shared image viewer.
        addTests(TEST_GROUPS.productImageViewer);
        addAudit("storefrontVisual", "publicAdvisorFocus", "productImageViewer");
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

      if (path === "public/assets/maison-jb-copy-advisor-final.css") {
        areas.add("public-storefront-copy-advisor-style");
        addTests("tests/catalog-visual-density.test.mjs", "tests/public-storefront-experience.test.mjs", "tests/hero-carousel-browser-audit.test.mjs");
        addAudit("storefrontVisual", "publicAdvisorFocus");
        continue;
      }

      if (path === "public/assets/maison-jb-copy-advisor-polish.css") {
        areas.add("public-storefront-copy-advisor-style");
        addTests("tests/catalog-visual-density.test.mjs", "tests/public-storefront-experience.test.mjs", "tests/hero-carousel-browser-audit.test.mjs");
        addAudit("storefrontVisual", "publicAdvisorFocus");
        continue;
      }

      if (path === "public/assets/storefront-inline-views.css") {
        areas.add("public-inline-view-style");
        addTests("tests/public-storefront-experience.test.mjs", "tests/fragrance-advisor.test.mjs");
        continue;
      }

      if (path === "public/assets/maison-jb-clean-fragrance-carousel.css") {
        areas.add("public-storefront-clean-carousel-style");
        addTests("tests/catalog-visual-density.test.mjs", "tests/hero-carousel-browser-audit.test.mjs");
        addAudit("storefrontVisual");
        continue;
      }

      if (path === "public/assets/catalog-experience.css" || path === "public/assets/styles.css" || path === "public/assets/maison-jb-desktop-storefront.css" || path === "public/assets/aromatic-visual-scenes.css" || path === "public/assets/maison-jb-luxury-hybrid-phase1.css" || path === "public/assets/immersive-product-experience.css" || path === "public/assets/maison-jb-edge-to-edge-responsive.css" || path.startsWith("public/assets/storefront") || path.startsWith("public/assets/maison-jb-phase4-mobile-storefront")) {
        areas.add("public-storefront-layout");
        addTests("tests/public-storefront-experience.test.mjs", "tests/storefront-product-photo-layout.test.mjs", "tests/maison-jb-desktop-storefront.test.mjs", "tests/catalog-accessibility.test.mjs", "tests/immersive-product-experience.test.mjs", "tests/maison-jb-responsive-edge-to-edge.test.mjs", "tests/maison-jb-hero-centering.test.mjs", "tests/hero-carousel-browser-audit.test.mjs");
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

