import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { classifyChangedFiles } from "../scripts/select-qa-scope.mjs";

const availableTests = [
  "tests/accessibility-color-contrast.test.mjs",
  "tests/catalog-sharing.test.mjs",
  "tests/catalog-visual-density.test.mjs",
  "tests/hero-carousel-browser-audit.test.mjs",
  "tests/customer-account-ui.test.mjs",
  "tests/storefront-modal-scroll-lock.test.mjs",
  "tests/qa-scope-selector.test.mjs",
  "tests/automation-meta-webhooks.test.mjs",
  "tests/automation-rule-engine.test.mjs",
  "tests/automation-postgres-repository.test.mjs",
  "tests/automation-meta-webhook-processor.test.mjs",
  "tests/automation-admin-alert-dispatcher.test.mjs",
  "tests/admin-web-push.test.mjs",
  "tests/admin-notification-events.test.mjs",
  "tests/admin-notification-repository.test.mjs",
  "tests/admin-mobile-functional-audit.test.mjs",
  "tests/admin-auth-ui.test.mjs",
  "tests/admin-password-visibility.test.mjs",
  "tests/admin-pwa.test.mjs",
  "tests/maison-jb-hero-centering.test.mjs",
  "tests/maison-jb-responsive-edge-to-edge.test.mjs",
  "tests/immersive-product-experience.test.mjs",
  "tests/compare-browser-performance.test.mjs",
  "tests/product-image-background-removal.test.mjs",
  "tests/admin-existing-image-background-review.test.mjs",
  "tests/product-image-framing.test.mjs",
  "tests/product-image-framing-ui.test.mjs",
  "tests/product-image-studio-admin.test.mjs",
  "tests/admin-engine.test.mjs",
  "tests/nexora-perfumery-engine.test.mjs",
  "tests/admin-form.test.mjs",
  "tests/admin-form-containment.test.mjs",
  "tests/admin-compact-ergonomics.test.mjs",
  "tests/admin-compact-organization.test.mjs",
  "tests/admin-content-height-compact.test.mjs",
  "tests/admin-dark-luxury-compact.test.mjs",
  "tests/admin-mobile-responsive.test.mjs",
  "tests/admin-responsive-consistency-block4.test.mjs",
  "tests/admin-product-form-ergonomics.test.mjs",
  "tests/admin-mobile-focus.test.mjs",
  "tests/admin-inline-operations.test.mjs",
  "tests/admin-operations-navigation.test.mjs",
  "tests/admin-back-navigation.test.mjs",
  "tests/admin-fixed-navigation.test.mjs",
  "tests/admin-navigation.test.mjs",
  "tests/admin-catalog-menu.test.mjs",
  "tests/catalog-settings.test.mjs",
  "tests/catalog-settings-application.test.mjs",
  "tests/admin-fragrance-assistant.test.mjs",
  "tests/admin-fragrance-assistant-ui.test.mjs",
  "tests/jbae-research-cache.test.mjs",
  "tests/fragrance-advisor.test.mjs",
  "tests/advisor-bridge.test.mjs",
  "tests/olfactory-notes.test.mjs",
  "tests/public-storefront-experience.test.mjs",
  "tests/storefront-settings.test.mjs",
  "tests/hero-carousel-intelligence.test.mjs",
  "tests/site-engine.test.mjs",
  "tests/storefront-department-navigation.test.mjs",
  "tests/catalog-commercial-grouping.test.mjs",
  "tests/catalog-sensory-experience.test.mjs",
  "tests/public-storefront-experience.test.mjs",
  "tests/storefront-application.test.mjs",
  "tests/storefront-integration.test.mjs",
  "tests/catalog-application.test.mjs",
  "tests/catalog-commercial.test.mjs",
  "tests/catalog-accessibility.test.mjs",
  "tests/catalog-publication-engine.test.mjs",
  "tests/public-catalog-query.test.mjs",
  "tests/public-commercial-flow.test.mjs",
  "tests/public-advisor-focus-audit.test.mjs",
  "tests/public-orders.test.mjs",
  "tests/public-order-payments.test.mjs",
  "tests/public-order-inbox.test.mjs",
  "tests/public-order-repository.test.mjs",
  "tests/sales-orders.test.mjs",
  "tests/product-detail-page-race.test.mjs",
  "tests/product-image-lightbox-audit.test.mjs",
  "tests/product-image-lightbox.test.mjs",
  "tests/shopify-catalog-navigation.test.mjs",
  "tests/storefront-keyboard-account.test.mjs",
  "tests/catalog-pdf.test.mjs",
  "tests/campaign-templates.test.mjs",
  "tests/product-photo-presentation.test.mjs",
  "tests/worker-api.test.mjs",
  "tests/worker-api-hardening.test.mjs",
  "tests/worker-photo-upload.test.mjs",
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
  "tests/inventory-locations.test.mjs",
  "tests/inventory-metrics.test.mjs",
  "tests/inventory-replenishment.test.mjs",
  "tests/inventory-reservations.test.mjs",
  "tests/inventory-rotation.test.mjs",
  "tests/inventory-stock-movements.test.mjs",
  "tests/suppliers-procurement.test.mjs",
  "tests/procurement-application.test.mjs",
  "tests/admin-dashboard-inventory-blocks34.test.mjs",
  "tests/sales-register.test.mjs",
  "tests/order-deliveries.test.mjs",
  "tests/commerce-operations.test.mjs",
  "tests/credit-customers.test.mjs",
  "tests/credits-mobile-responsive.test.mjs",
  "tests/hybrid-payment-ui.test.mjs",
  "tests/operating-expenses.test.mjs",
  "tests/finance-date-presentation.test.mjs",
  "tests/cash-register.test.mjs",
  "tests/admin-bank-account-form.test.mjs",
  "tests/admin-access-control.test.mjs",
  "tests/admin-auth.test.mjs",
  "tests/admin-rbac.test.mjs",
  "tests/admin-session.test.mjs",
  "tests/admin-passkeys.test.mjs",
  "tests/content-security-policy.test.mjs",
  "tests/security-headers.test.mjs",
];

test("Cambiar los workflows que definen los gates o el selector exige certificación integral", () => {
  const result = classifyChangedFiles(
    [
      ".github/workflows/jb-expert-qa.yml",
      ".github/workflows/project-tests.yml",
      "scripts/select-qa-scope.mjs",
      "scripts/qa-scope-cli.mjs",
      "tests/qa-scope-selector.test.mjs",
    ],
    { availableTests },
  );
  assert.equal(result.full, true);
  assert.deepEqual(result.unmapped, []);
  assert.deepEqual(result.tests, [...new Set(availableTests)].sort());
  assert.equal(result.runBrowser, true);
  assert.equal(result.runProjectAudit, true);
  assert.equal(result.runWorker, true);
  assert.equal(result.runDependencies, true);
  assert.equal(result.runInstall, true);
  assert.equal(result.runEngine, true);
  assert.equal(result.runScopeGuard, false);
  assert.ok(Object.values(result.audits).every(Boolean));
});

test("Retirar el workflow, auditor y contrato exclusivos de PDF A4 ejecuta solo la política QA", () => {
  const result = classifyChangedFiles([
    ".github/workflows/pdf-a4-focused.yml",
    "scripts/audit-catalog-pdf-layout.mjs",
    "tests/pdf-a4-qa-runtime-reuse.test.mjs",
  ], { availableTests });
  assert.equal(result.full, false);
  assert.deepEqual(result.tests, ["tests/qa-scope-selector.test.mjs"]);
  assert.equal(result.runScopeGuard, false);
  assert.equal(result.runPreview, false);
  assert.equal(result.audits.pdfLayout, undefined);
});

test("El CSS compacto Admin certifica únicamente ergonomía y responsive Admin", () => {
  const result = classifyChangedFiles(["public/assets/maison-jb-admin-compact.css"], { availableTests });
  assert.equal(result.full, false);
  assert.deepEqual(result.tests, [
    "tests/accessibility-color-contrast.test.mjs",
    "tests/admin-compact-ergonomics.test.mjs",
    "tests/admin-compact-organization.test.mjs",
    "tests/admin-content-height-compact.test.mjs",
    "tests/admin-dark-luxury-compact.test.mjs",
    "tests/admin-mobile-responsive.test.mjs",
    "tests/admin-responsive-consistency-block4.test.mjs",
  ]);
  assert.equal(result.audits.adminResponsive, true);
  assert.equal(result.audits.adminPwa, false);
  assert.equal(result.audits.adminMobileFunctional, false);
  assert.equal(result.runPreview, true);
  assert.equal(result.runEngine, true);
  assert.equal(result.runBrowser, false);
});

test("El CSS del carrusel minimalista activa sus pruebas de contrato y auditoría visual", () => {
  const result = classifyChangedFiles(["public/assets/maison-jb-clean-fragrance-carousel.css"], { availableTests });
  assert.equal(result.full, false);
  assert.deepEqual(result.tests, [
    "tests/catalog-visual-density.test.mjs",
    "tests/hero-carousel-browser-audit.test.mjs",
  ]);
  assert.deepEqual(result.unmapped, []);
  assert.equal(result.audits.storefrontVisual, true);
  assert.equal(result.runPreview, true);
  assert.equal(result.runScopeGuard, false);
});

test("Los controles independientes de autenticación Admin exigen certificación integral", () => {
  const result = classifyChangedFiles(["public/assets/admin-password-visibility.js"], { availableTests });
  assert.equal(result.full, true);
  assert.deepEqual(result.unmapped, []);
  assert.ok(result.tests.includes("tests/admin-mobile-functional-audit.test.mjs"));
  assert.ok(result.tests.includes("tests/admin-password-visibility.test.mjs"));
  assert.equal(result.audits.adminBrowser, true);
  assert.equal(result.audits.adminMobileFunctional, true);
  assert.equal(result.runWorker, true);
  assert.equal(result.runDependencies, true);
  assert.equal(result.runBrowser, true);
  assert.equal(result.runProjectAudit, true);
});

test("El módulo de autenticación por passkey exige certificación integral", () => {
  const result = classifyChangedFiles(["public/assets/admin-passkeys.js"], { availableTests });
  assert.equal(result.full, true);
  assert.deepEqual(result.unmapped, []);
  for (const path of [
    "tests/admin-access-control.test.mjs",
    "tests/admin-auth.test.mjs",
    "tests/admin-passkeys.test.mjs",
    "tests/admin-rbac.test.mjs",
    "tests/admin-session.test.mjs",
    "tests/content-security-policy.test.mjs",
    "tests/security-headers.test.mjs",
  ]) assert.ok(result.tests.includes(path), "Missing integral auth test: " + path);
  assert.equal(result.auth, false, "Integral scope is distinct from a single scoped auth area");
  assert.equal(result.audits.adminBrowser, true);
  assert.equal(result.runScopeGuard, false);
  assert.equal(result.runWorker, true);
  assert.equal(result.runDependencies, true);
  assert.equal(result.runBrowser, true);
});

test("El cliente Admin Push ejecuta su contrato PWA y la auditoría funcional móvil", () => {
  const result = classifyChangedFiles(["public/assets/admin-push-notifications.js"], { availableTests });
  assert.equal(result.full, false);
  assert.deepEqual(result.areas, ["admin-notifications-ui"]);
  assert.deepEqual(result.tests, [
    "tests/admin-mobile-functional-audit.test.mjs",
    "tests/admin-pwa.test.mjs",
  ]);
  assert.deepEqual(result.unmapped, []);
  assert.equal(result.audits.adminMobileFunctional, true);
  assert.equal(result.runPreview, true);
  assert.equal(result.runEngine, true);
  assert.equal(result.runBrowser, false);
  assert.equal(result.runWorker, false);
});

test("La navegación operativa Admin ejecuta solo navegación, foco e historial relacionados", () => {
  const result = classifyChangedFiles(["public/assets/admin-operations-navigation.js"], { availableTests });
  assert.equal(result.full, false);
  assert.deepEqual(result.tests, [
    "tests/admin-back-navigation.test.mjs",
    "tests/admin-fixed-navigation.test.mjs",
    "tests/admin-inline-operations.test.mjs",
    "tests/admin-mobile-focus.test.mjs",
    "tests/admin-navigation.test.mjs",
    "tests/admin-operations-navigation.test.mjs",
  ]);
  assert.equal(result.audits.adminNavigation, true);
  assert.equal(result.audits.adminPwa, false);
  assert.equal(result.audits.adminStorefrontSettings, false);
});

test("El asistente de fragancias no dispara inventario, finanzas ni ventas", () => {
  const result = classifyChangedFiles(["public/assets/admin-fragrance-assistant.mjs"], { availableTests });
  assert.equal(result.full, false);
  assert.deepEqual(result.tests, [
    "tests/admin-fragrance-assistant.test.mjs",
    "tests/admin-fragrance-assistant-ui.test.mjs",
    "tests/advisor-bridge.test.mjs",
    "tests/fragrance-advisor.test.mjs",
    "tests/olfactory-notes.test.mjs",
  ].sort());
  assert.equal(result.runBrowser, false);
  assert.equal(result.runWorker, false);
  assert.equal(result.inventory, false);
  assert.equal(result.finance, false);
  assert.equal(result.sales, false);
});

test("La caché persistente JBAE ejecuta contratos de almacenamiento y del asistente sin auditorías ajenas", () => {
  const result = classifyChangedFiles(["public/assets/jbae-research-cache.mjs"], { availableTests });
  assert.equal(result.full, false);
  assert.deepEqual(result.tests, [
    "tests/admin-fragrance-assistant-ui.test.mjs",
    "tests/admin-fragrance-assistant.test.mjs",
    "tests/jbae-research-cache.test.mjs",
  ]);
  assert.deepEqual(result.unmapped, []);
  assert.equal(result.runWorker, false);
  assert.equal(result.runBrowser, false);
  assert.equal(result.runPreview, false);
  assert.equal(result.runDependencies, false);
  assert.equal(result.inventory, false);
  assert.equal(result.finance, false);
  assert.equal(result.sales, false);
  assert.equal(result.runScopeGuard, false);
});

test("La vista pública del asesor ejecuta únicamente sus contratos de asesor y storefront", () => {
  const result = classifyChangedFiles(["public/assets/advisor-ui.js"], { availableTests });
  assert.equal(result.full, false);
  assert.deepEqual(result.tests, [
    "tests/fragrance-advisor.test.mjs",
    "tests/public-advisor-focus-audit.test.mjs",
    "tests/public-storefront-experience.test.mjs",
  ]);
  assert.equal(result.runBrowser, false);
  assert.equal(result.audits.publicAdvisorFocus, true);
  assert.equal(result.audits.publicCommercialFlow, false);
  assert.equal(result.runPreview, true);
  assert.equal(result.inventory, false);
  assert.equal(result.finance, false);
  assert.equal(result.sales, false);
});

test("El dominio de configuración storefront cierra sus dependencias de ajustes y carrusel", () => {
  const result = classifyChangedFiles(["src/domain/storefront-settings.mjs"], { availableTests });
  assert.equal(result.full, false);
  assert.deepEqual(result.tests, [
    "tests/hero-carousel-intelligence.test.mjs",
    "tests/storefront-settings.test.mjs",
  ]);
  assert.equal(result.runBrowser, false);
  assert.equal(result.runWorker, false);
  assert.equal(result.inventory, false);
});

test("El runtime público selecciona regresión de catálogo y asesoría, además del visor compartido, sin Admin", () => {
  const result = classifyChangedFiles(["public/assets/store.js"], { availableTests });
  assert.equal(result.full, false);
  assert.ok(result.tests.includes("tests/fragrance-advisor.test.mjs"));
  assert.ok(result.tests.includes("tests/hero-carousel-intelligence.test.mjs"));
  assert.ok(result.tests.includes("tests/public-advisor-focus-audit.test.mjs"));
  assert.ok(result.tests.includes("tests/public-storefront-experience.test.mjs"));
  assert.ok(result.tests.includes("tests/product-image-lightbox.test.mjs"));
  assert.ok(result.tests.includes("tests/product-image-lightbox-audit.test.mjs"));
  assert.ok(result.tests.includes("tests/catalog-sharing.test.mjs"));
  assert.ok(!result.tests.some((path) => path.startsWith("tests/admin-")));
  assert.equal(result.audits.publicCommercialFlow, false);
  assert.equal(result.audits.catalogNavigation, false);
  assert.equal(result.audits.storefrontVisual, true);
  assert.equal(result.audits.publicAdvisorFocus, true);
  assert.equal(result.audits.productImageViewer, true);
  assert.equal(result.runPreview, true);
  assert.equal(result.runBrowser, false);
  assert.equal(result.audits.performance, false);
  assert.equal(result.audits.remote, false);
});

test("El motor de recomendaciones del asesor público ejecuta sus contratos y auditoría de foco", () => {
  const result = classifyChangedFiles(["src/advisor/fragrance/advisor.mjs"], { availableTests });
  assert.equal(result.full, false);
  assert.deepEqual(result.unmapped, []);
  assert.deepEqual(result.tests, [
    "tests/fragrance-advisor.test.mjs",
    "tests/public-advisor-focus-audit.test.mjs",
    "tests/public-storefront-experience.test.mjs",
  ]);
  assert.equal(result.audits.publicAdvisorFocus, true);
  assert.equal(result.audits.publicCommercialFlow, false);
  assert.equal(result.runPreview, true);
  assert.equal(result.runBrowser, false);
  assert.equal(result.runScopeGuard, false);
  assert.equal(result.inventory, false);
  assert.equal(result.finance, false);
  assert.equal(result.sales, false);
});

test("El módulo de pedido público certifica la vista integrada y el flujo comercial", () => {
  const result = classifyChangedFiles(["public/assets/catalog-commercial-ui.mjs"], { availableTests });
  assert.equal(result.full, false);
  assert.ok(result.tests.includes("tests/public-storefront-experience.test.mjs"));
  assert.ok(result.tests.includes("tests/public-commercial-flow.test.mjs"));
  assert.ok(result.tests.includes("tests/public-orders.test.mjs"));
  assert.equal(result.audits.publicCommercialFlow, true);
  assert.equal(result.audits.adminPwa, false);
  assert.equal(result.inventory, false);
});

test("El visor de producto ejecuta su contrato y E2E dedicado, sin pedidos, finanzas o framing de imágenes", () => {
  const result = classifyChangedFiles(["public/assets/product-image-lightbox.mjs", "public/assets/catalog-sharing.css"], { availableTests });
  assert.equal(result.full, false);
  assert.ok(result.tests.includes("tests/product-image-lightbox.test.mjs"));
  assert.ok(result.tests.includes("tests/product-image-lightbox-audit.test.mjs"));
  assert.ok(result.tests.includes("tests/catalog-sharing.test.mjs"));
  assert.ok(!result.tests.includes("tests/product-image-background-removal.test.mjs"));
  assert.equal(result.audits.productImageViewer, true);
  assert.equal(result.audits.publicCommercialFlow, false);
  assert.equal(result.audits.adminResponsive, false);
  assert.equal(result.runPreview, true);
  assert.equal(result.runBrowser, false);
  assert.equal(result.sales, false);
  assert.equal(result.inventory, false);
  assert.equal(result.finance, false);
});

test("Editar el auditor de foco del asesor valida su contrato sin ejecutar otra vez el navegador", () => {
  const result = classifyChangedFiles(["scripts/audit-public-advisor-focus.mjs"], { availableTests });
  assert.equal(result.full, false);
  assert.deepEqual(result.tests, ["tests/public-advisor-focus-audit.test.mjs"]);
  assert.equal(result.audits.publicAdvisorFocus, false);
  assert.equal(result.audits.publicCommercialFlow, false);
  assert.equal(result.runPreview, false);
  assert.equal(result.runEngine, false);
  assert.equal(result.runScopeGuard, false);
});

test("Editar el auditor específico del visor valida su contrato sin volver a ejecutar Chromium", () => {
  const result = classifyChangedFiles(["scripts/audit-product-image-lightbox.mjs"], { availableTests });
  assert.equal(result.full, false);
  assert.deepEqual(result.tests, ["tests/product-image-lightbox-audit.test.mjs"]);
  assert.equal(result.audits.productImageViewer, false);
  assert.equal(result.audits.publicCommercialFlow, false);
  assert.equal(result.runPreview, false);
  assert.equal(result.runEngine, false);
  assert.equal(result.runScopeGuard, false);
});

test("Los estilos de cuenta y vistas inline se certifican por separado", () => {
  const account = classifyChangedFiles(["public/assets/storefront-modal-scroll-lock.css"], { availableTests });
  assert.deepEqual(account.tests, [
    "tests/customer-account-ui.test.mjs",
    "tests/storefront-keyboard-account.test.mjs",
    "tests/storefront-modal-scroll-lock.test.mjs",
  ]);
  assert.equal(account.runPreview, false);

  const inlineViews = classifyChangedFiles(["public/assets/storefront-inline-views.css"], { availableTests });
  assert.deepEqual(inlineViews.tests, [
    "tests/fragrance-advisor.test.mjs",
    "tests/public-storefront-experience.test.mjs",
  ]);
  assert.equal(inlineViews.audits.publicCommercialFlow, false);
  assert.equal(inlineViews.runPreview, false);
  assert.equal(inlineViews.runEngine, false);
  assert.equal(inlineViews.audits.adminPwa, false);
});

test("Editar la comparación de rendimiento ejecuta el contrato del auditor, no el benchmark", () => {
  const result = classifyChangedFiles(["scripts/compare-browser-performance.mjs"], { availableTests });
  assert.equal(result.full, false);
  assert.deepEqual(result.tests, ["tests/compare-browser-performance.test.mjs"]);
  assert.equal(result.audits.performance, false);
  assert.equal(result.runEngine, false);
  assert.equal(result.runPreview, false);
});

test("El helper del selector PDF ejecuta el mismo contrato unitario", () => {
  const result = classifyChangedFiles(["scripts/lib/pdf-design-chooser-state.mjs"], { availableTests });
  assert.equal(result.full, false);
  assert.deepEqual(result.tests, ["tests/compare-browser-performance.test.mjs"]);
  assert.equal(result.audits.performance, false);
  assert.equal(result.runEngine, false);
  assert.equal(result.runPreview, false);
});

test("El servidor de preview usado por los flujos críticos exige certificación integral", () => {
  const result = classifyChangedFiles(["scripts/performance-preview-server.mjs"], { availableTests });
  assert.equal(result.full, true);
  assert.equal(result.audits.performance, true);
  assert.equal(result.runEngine, true);
  assert.equal(result.runBrowser, true);
  assert.equal(result.runProjectAudit, true);
  assert.equal(result.runWorker, true);
  assert.equal(result.runDependencies, true);
});

test("Un cambio del catálogo PDF conserva sus contratos comerciales sin generar evidencia visual A4", () => {
  const result = classifyChangedFiles(["public/assets/catalog-pdf-renderer.mjs"], { availableTests });
  assert.equal(result.full, false);
  assert.ok(result.tests.includes("tests/catalog-pdf.test.mjs"));
  assert.ok(result.tests.includes("tests/product-photo-presentation.test.mjs"));
  assert.ok(!result.tests.includes("tests/pdf-a4-qa-runtime-reuse.test.mjs"));
  assert.equal(result.audits.adminBrowser, false);
  assert.equal(result.audits.publicCommercialFlow, false);
  assert.equal(result.pdf, true, "commercial PDF remains a supported product capability");
  assert.equal(result.audits.pdfLayout, undefined, "the retired A4 audit is not scheduled");
  assert.equal(result.runPreview, false);
});

test("Editar el auditor comercial ejecuta su contrato, no el recorrido funcional completo", () => {
  const result = classifyChangedFiles(["scripts/audit-public-commercial-flow.mjs"], { availableTests });
  assert.equal(result.full, false);
  assert.deepEqual(result.tests, ["tests/public-commercial-flow.test.mjs"]);
  assert.equal(result.audits.publicCommercialFlow, false);
  assert.equal(result.audits.adminPwa, false);
  assert.equal(result.runPreview, false);
  assert.equal(result.runEngine, false);
  assert.equal(result.runScopeGuard, false);
});

test("Cambiar la vista pública del asesor no activa pedidos, pagos ni ventas", () => {
  const result = classifyChangedFiles(["public/assets/advisor-ui.js"], { availableTests });
  assert.deepEqual(result.tests, [
    "tests/fragrance-advisor.test.mjs",
    "tests/public-advisor-focus-audit.test.mjs",
    "tests/public-storefront-experience.test.mjs",
  ]);
  assert.equal(result.audits.publicAdvisorFocus, true);
  assert.equal(result.runPreview, true);
  assert.equal(result.runBrowser, false);
  assert.equal(result.audits.publicCommercialFlow, false);
  assert.equal(result.audits.catalogNavigation, false);
  assert.equal(result.sales, false);
  assert.equal(result.inventory, false);
  assert.equal(result.finance, false);
});

test("La navegación interna del catálogo Admin ejecuta contratos de navegación, no CRUD/configuración completa", () => {
  const result = classifyChangedFiles(["public/assets/admin-catalog-navigation.js"], { availableTests });
  assert.equal(result.full, false);
  assert.deepEqual(result.tests, [
    "tests/admin-catalog-menu.test.mjs",
    "tests/admin-inline-operations.test.mjs",
    "tests/admin-operations-navigation.test.mjs",
  ]);
  assert.equal(result.audits.adminCatalogSettings, false);
  assert.equal(result.runPreview, false);
  assert.equal(result.runEngine, false);
  assert.equal(result.inventory, false);
  assert.equal(result.finance, false);
  assert.equal(result.sales, false);
});

test("Editar scripts críticos de auditoría Admin/PWA exige certificación integral", () => {
  const critical = [
    "scripts/audit-admin-mobile-functional.mjs",
    "scripts/audit-admin-catalog-settings.mjs",
    "scripts/audit-admin-pwa.mjs",
  ];
  for (const path of critical) {
    const result = classifyChangedFiles([path], { availableTests });
    assert.equal(result.full, true, path);
    assert.deepEqual(result.unmapped, [], path);
    assert.ok(result.tests.length > 0, path);
    assert.equal(result.audits.adminPwa, true, path);
    assert.equal(result.audits.adminMobileFunctional, true, path);
    assert.equal(result.audits.adminCatalogSettings, true, path);
    assert.equal(result.runBrowser, true, path);
    assert.equal(result.runProjectAudit, true, path);
    assert.equal(result.runWorker, true, path);
    assert.equal(result.runDependencies, true, path);
  }
  const hero = classifyChangedFiles(["scripts/audit-maison-jb-hero-centering.mjs"], { availableTests });
  assert.equal(hero.full, false);
  assert.deepEqual(hero.tests, ["tests/maison-jb-hero-centering.test.mjs"]);
  assert.equal(hero.audits.adminPwa, false);
  assert.equal(hero.audits.adminMobileFunctional, false);
  assert.equal(hero.runPreview, false);
});

test("El workflow de bundle API ejecuta contrato Worker y auditoría de bundle", () => {
  const result = classifyChangedFiles([".github/workflows/build-worker-bundle.yml"], { availableTests });
  assert.equal(result.full, false);
  assert.deepEqual(result.tests, [
    "tests/worker-api-hardening.test.mjs",
    "tests/worker-api.test.mjs",
    "tests/worker-photo-upload.test.mjs",
  ]);
  assert.equal(result.runWorker, true);
  assert.equal(result.audits.workerBundle, true);
  assert.equal(result.runBrowser, false);
});

test("Cambios del Worker exigen contrato, bundle y certificación integral", () => {
  const result = classifyChangedFiles(["src/worker/index.mjs", "wrangler.api.toml"], { availableTests });
  assert.equal(result.full, true);
  for (const path of [
    "tests/worker-api-hardening.test.mjs",
    "tests/worker-api.test.mjs",
    "tests/worker-photo-upload.test.mjs",
  ]) assert.ok(result.tests.includes(path), "Missing Worker test: " + path);
  assert.equal(result.runWorker, true);
  assert.equal(result.runBrowser, true);
  assert.equal(result.runDependencies, true);
  assert.equal(result.runProjectAudit, true);
});

test("Manifiestos ejecutan auditoría de dependencias, sin todas las pruebas funcionales", () => {
  const result = classifyChangedFiles(["package-lock.json"], { availableTests });
  assert.equal(result.full, false);
  assert.equal(result.runDependencies, true);
  assert.equal(result.runTests, false);
  assert.equal(result.runBrowser, false);
});

test("Los estilos visuales MAISON JB ejecutan la matriz responsive y de catálogo", () => {
  for (const path of [
    "public/assets/aromatic-visual-scenes.css",
    "public/assets/maison-jb-luxury-hybrid-phase1.css",
  ]) {
    const result = classifyChangedFiles([path], { availableTests });
    assert.equal(result.full, false, path);
    assert.deepEqual(result.unmapped, [], path);
    assert.equal(result.runScopeGuard, false, path);
    assert.equal(result.runPreview, true, path);
    assert.equal(result.audits.storefrontVisual, true, path);
    assert.equal(result.audits.storefrontLayout, true, path);
    assert.ok(result.tests.includes("tests/public-storefront-experience.test.mjs"), path);
  }
});

test("El pulido móvil del copy y asesor público activa pruebas visuales y auditoría responsive", () => {
  const result = classifyChangedFiles(["public/assets/maison-jb-copy-advisor-polish.css"], { availableTests });
  assert.equal(result.full, false);
  assert.deepEqual(result.unmapped, []);
  assert.equal(result.runScopeGuard, false);
  assert.equal(result.runPreview, true);
  assert.equal(result.audits.storefrontVisual, true);
  assert.equal(result.audits.publicAdvisorFocus, true);
  assert.ok(result.tests.includes("tests/catalog-visual-density.test.mjs"));
  assert.ok(result.tests.includes("tests/public-storefront-experience.test.mjs"));
  assert.ok(result.tests.includes("tests/hero-carousel-browser-audit.test.mjs"));
});

test("La hoja final de copy y asesor activa su matriz visual y responsive", () => {
  const result = classifyChangedFiles(["public/assets/maison-jb-copy-advisor-final.css"], { availableTests });
  assert.equal(result.full, false);
  assert.deepEqual(result.unmapped, []);
  assert.equal(result.runScopeGuard, false);
  assert.equal(result.runPreview, true);
  assert.equal(result.audits.storefrontVisual, true);
  assert.equal(result.audits.publicAdvisorFocus, true);
  assert.ok(result.tests.includes("tests/catalog-visual-density.test.mjs"));
  assert.ok(result.tests.includes("tests/public-storefront-experience.test.mjs"));
  assert.ok(result.tests.includes("tests/hero-carousel-browser-audit.test.mjs"));
});

test("Una ruta de código desconocida bloquea el CI y pide mapear el impacto, sin QA integral automático", () => {
  const result = classifyChangedFiles(["public/assets/new-unmapped-feature.mjs"], { availableTests });
  assert.equal(result.full, false);
  assert.equal(result.runScopeGuard, true);
  assert.deepEqual(result.unmapped, ["public/assets/new-unmapped-feature.mjs"]);
  assert.equal(result.runBrowser, false);
});

test("La persistencia PostgreSQL de ventas exige regresión de ventas y certificación integral", () => {
  const result = classifyChangedFiles(["src/platform/postgres-sales-operations.mjs"], { availableTests });
  assert.equal(result.full, true);
  assert.deepEqual(result.unmapped, []);
  assert.ok(result.tests.includes("tests/sales-orders.test.mjs"));
  assert.ok(result.tests.includes("tests/credit-customers.test.mjs"));
  assert.equal(result.runBrowser, true);
  assert.equal(result.runProjectAudit, true);
  assert.equal(result.runWorker, true);
  assert.equal(result.runDependencies, true);
});

test("Una prueba unitaria modificada corre por sí sola", () => {
  const result = classifyChangedFiles(["tests/admin-currency-settings.test.mjs"], {
    availableTests: [...availableTests, "tests/admin-currency-settings.test.mjs"],
  });
  assert.equal(result.full, false);
  assert.deepEqual(result.tests, ["tests/admin-currency-settings.test.mjs"]);
  assert.equal(result.runBrowser, false);
});

test("Documentación no ejecuta suites funcionales", () => {
  const result = classifyChangedFiles(["README.md", "docs/qa-policy.md"], { availableTests });
  assert.equal(result.full, false);
  assert.equal(result.runTests, false);
  assert.equal(result.runBrowser, false);
});

test("La certificación integral solo se activa por solicitud explícita", () => {
  const result = classifyChangedFiles([], { forceFull: true, availableTests });
  assert.equal(result.full, true);
  assert.equal(result.tests.length, new Set(availableTests).size);
  assert.ok(Object.values(result.audits).every(Boolean));
  assert.equal(result.runWorker, true);
  assert.equal(result.runDependencies, true);
  assert.equal(result.runBrowser, true);
  assert.equal(result.runPreview, true);
  assert.equal(result.runEngine, true);
});

test("El workflow tiene auditorías condicionadas por impacto y conserva la entrada de certificación integral", () => {
  const workflow = readFileSync(".github/workflows/jb-expert-qa.yml", "utf8");
  assert.match(workflow, /run_admin_responsive/u);
  assert.match(workflow, /run_admin_navigation/u);
  assert.match(workflow, /run_product_image_viewer/u);
  assert.match(workflow, /run_public_commercial_flow/u);
  assert.match(workflow, /run_full_qa/u);
  assert.match(workflow, /github\.event\.pull_request\.head\.ref == 'feat\/admin-perfume-registration-ux-20261215'/u);
  assert.match(workflow, /github\.ref == 'refs\/heads\/feat\/admin-perfume-registration-ux-20261215'/u);
  assert.equal(workflow.split("github.event.pull_request.head.ref == 'feat/maison-occasion-zoom-ux'").length - 1, 2);
  assert.equal(workflow.split("github.ref == 'refs/heads/feat/maison-occasion-zoom-ux'").length - 1, 2);
  assert.match(workflow, /run_scope_guard/u);
  assert.match(workflow, /run_preview/u);
  assert.doesNotMatch(workflow, /steps\.qa_scope\.outputs\.run_admin == 'true'/u);
  assert.doesNotMatch(workflow, /steps\.qa_scope\.outputs\.run_storefront == 'true'/u);
});


test("Campaign, customer modal, Admin identity and catalog CSS assets have explicit QA impact", () => {
  const result = classifyChangedFiles([
    "public/assets/campaign-templates.js",
    "public/assets/customer-account-ui.mjs",
    "public/assets/customer-account.css",
    "public/assets/logo-jb-mark.svg",
    "public/assets/pwa-admin-icon.svg",
    "public/assets/pwa-admin-maskable.svg",
    "public/assets/shopify-catalog.css",
  ], { availableTests });
  assert.equal(result.full, false);
  assert.deepEqual(result.unmapped, []);
  assert.ok(result.tests.includes("tests/catalog-pdf.test.mjs"));
  assert.ok(result.tests.includes("tests/campaign-templates.test.mjs"));
  assert.ok(result.tests.includes("tests/customer-account-ui.test.mjs"));
  assert.ok(result.tests.includes("tests/storefront-modal-scroll-lock.test.mjs"));
  assert.ok(result.tests.includes("tests/admin-pwa.test.mjs"));
  assert.ok(result.tests.includes("tests/shopify-catalog-navigation.test.mjs"));
  assert.equal(result.audits.adminPwa, true);
  assert.equal(result.audits.storefrontLayout, true);
  assert.equal(result.audits.catalogNavigation, true);
  assert.equal(result.runScopeGuard, false);
});

test("Los filtros independientes del catálogo seleccionan sus contratos de Site Engine, rutas y PostgreSQL", () => {
  const result = classifyChangedFiles([
    "public/assets/shopify-catalog.mjs",
    "src/application/catalog-application.mjs",
    "src/engines/site-engine.mjs",
    "src/platform/postgres-catalog-operations.mjs",
  ], { availableTests });
  assert.deepEqual(result.unmapped, []);
  assert.ok(result.tests.includes("tests/site-engine.test.mjs"));
  assert.ok(result.tests.includes("tests/shopify-catalog-navigation.test.mjs"));
  assert.ok(result.tests.includes("tests/postgres-catalog-repository.test.mjs"));
  assert.ok(result.tests.includes("tests/storefront-department-navigation.test.mjs"));
  assert.equal(result.audits.catalogNavigation, true);
  assert.equal(result.runWorker, false);
});

 
test("La plantilla NEXORA de perfumería ejecuta contratos de motor, formulario y catálogo", () => {
  const result = classifyChangedFiles(["src/engines/nexora/perfumery-template.mjs"], { availableTests });
  assert.equal(result.full, false);
  assert.deepEqual(result.unmapped, []);
  assert.ok(result.tests.includes("tests/nexora-perfumery-engine.test.mjs"));
  assert.ok(result.tests.includes("tests/admin-engine.test.mjs"));
  assert.ok(result.tests.includes("tests/admin-form.test.mjs"));
  assert.ok(result.tests.includes("tests/catalog-application.test.mjs"));
  assert.ok(result.tests.includes("tests/site-engine.test.mjs"));
  assert.equal(result.admin, true);
  assert.equal(result.audits.adminMobileFunctional, true);
  assert.equal(result.runPreview, true);
  assert.equal(result.runScopeGuard, false);
});

test("El archivo de configuración de JB Expert QA exige certificación integral", () => {
  const result = classifyChangedFiles(["jb-expert-qa.config.json"], { availableTests });
  assert.equal(result.full, true);
  assert.deepEqual(result.unmapped, []);
  assert.equal(result.runTests, true);
  assert.equal(result.runBrowser, true);
  assert.equal(result.runEngine, true);
  assert.equal(result.runProjectAudit, true);
  assert.equal(result.runDependencies, true);
  assert.ok(Object.values(result.audits).every(Boolean));
});

test("Standalone password authentication changes require the integral Admin suite", () => {
  const result = classifyChangedFiles(["public/assets/admin-auth-ui.js"], { availableTests });
  assert.equal(result.full, true);
  assert.ok(result.tests.includes("tests/admin-auth-ui.test.mjs"));
  assert.equal(result.runWorker, true);
  assert.equal(result.runBrowser, true);
  assert.equal(result.runProjectAudit, true);
});


test("PC desktop visual audit script selects its focused browser contracts", () => {
  const result = classifyChangedFiles(
    ["scripts/audit-pc-desktop-with-current-engine.mjs"],
    { availableTests }
  );
  assert.equal(result.runScopeGuard, false);
  assert.equal(result.audits.remote, true);
  assert.equal(result.audits.adminResponsive, true);
  assert.equal(result.runPreview, true);
  assert.ok(result.areas.includes("pc-desktop-visual-audit"));
});

test("PC desktop audit loads the isolated JB Expert QA package through a static import", () => {
  const script = readFileSync(new URL("../scripts/audit-pc-desktop-with-current-engine.mjs", import.meta.url), "utf8");
  const workflow = readFileSync(new URL("../.github/workflows/jb-expert-qa.yml", import.meta.url), "utf8");
  assert.ok(script.includes('import { auditViewports } from "@jb/expert-qa";'));
  assert.ok(script.includes('readFile(resolve(packageRoot, "package.json"), "utf8")'));
  assert.ok(script.includes("packageManifest.version"));
  assert.equal(script.includes("pathToFileURL"), false);
  assert.equal(script.includes("await import("), false);
  assert.ok(workflow.includes('ln -sfn "$runtime/node_modules/@jb/expert-qa" "$GITHUB_WORKSPACE/node_modules/@jb/expert-qa"'));
});


test("Automation Engine changes select only their webhook and rule-engine contracts", () => {
  const result = classifyChangedFiles(
    ["src/automation/meta-webhooks.mjs", "src/automation/rule-engine.mjs"],
    { availableTests }
  );
  assert.equal(result.full, false);
  assert.deepEqual(result.unmapped, []);
  assert.deepEqual(result.tests, [
    "tests/automation-meta-webhooks.test.mjs",
    "tests/automation-rule-engine.test.mjs",
  ]);
  assert.equal(result.runScopeGuard, false);
  assert.equal(result.runBrowser, false);
  assert.equal(result.runWorker, false);
});

test("Automation persistence modules select their database and processor contracts", () => {
  const result = classifyChangedFiles(
    ["src/platform/postgres-automation-repository.mjs"],
    { availableTests }
  );
  assert.equal(result.full, false);
  assert.deepEqual(result.unmapped, []);
  assert.deepEqual(result.tests, [
    "tests/automation-meta-webhook-processor.test.mjs",
    "tests/automation-postgres-repository.test.mjs",
  ]);
  assert.equal(result.runScopeGuard, false);
});

test("Admin notification platform modules select Push, event and idempotency contracts", () => {
  const result = classifyChangedFiles(
    [
      "src/platform/admin-notification-events.mjs",
      "src/platform/admin-web-push.mjs",
      "src/platform/postgres-admin-notifications-repository.mjs",
      "src/platform/automation-admin-alert-dispatcher.mjs",
    ],
    { availableTests }
  );
  assert.equal(result.full, false);
  assert.deepEqual(result.unmapped, []);
  assert.deepEqual(result.tests, [
    "tests/admin-notification-events.test.mjs",
    "tests/admin-notification-repository.test.mjs",
    "tests/admin-web-push.test.mjs",
    "tests/automation-admin-alert-dispatcher.test.mjs",
  ]);
  assert.equal(result.runScopeGuard, false);
});


test("Immersive product-detail styling selects catalogue visual QA and its focused contracts", () => {
  const result = classifyChangedFiles(
    ["public/assets/immersive-product-experience.css"],
    { availableTests }
  );
  assert.equal(result.full, false);
  assert.deepEqual(result.unmapped, []);
  assert.ok(result.tests.includes("tests/immersive-product-experience.test.mjs"));
  assert.ok(result.tests.includes("tests/catalog-accessibility.test.mjs"));
  assert.equal(result.audits.storefrontVisual, true);
  assert.equal(result.audits.storefrontLayout, true);
  assert.equal(result.runScopeGuard, false);
});

test("The final MAISON JB edge-to-edge stylesheet selects storefront layout, photo and browser contracts", () => {
  const result = classifyChangedFiles(
    ["public/assets/maison-jb-edge-to-edge-responsive.css"],
    { availableTests },
  );
  assert.equal(result.full, false);
  assert.deepEqual(result.unmapped, []);
  assert.ok(result.tests.includes("tests/maison-jb-responsive-edge-to-edge.test.mjs"));
  assert.ok(result.tests.includes("tests/maison-jb-hero-centering.test.mjs"));
  assert.ok(result.tests.includes("tests/hero-carousel-browser-audit.test.mjs"));
  assert.ok(result.tests.includes("tests/immersive-product-experience.test.mjs"));
  assert.equal(result.audits.storefrontVisual, true);
  assert.equal(result.audits.storefrontLayout, true);
  assert.equal(result.runPreview, true);
  assert.equal(result.runScopeGuard, false);
});
