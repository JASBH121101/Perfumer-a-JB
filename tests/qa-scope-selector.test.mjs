import test from "node:test";
import assert from "node:assert/strict";
import { classifyChangedFiles } from "../scripts/select-qa-scope.mjs";

const availableTests = [
  "tests/product-image-background-removal.test.mjs",
  "tests/admin-existing-image-background-review.test.mjs",
  "tests/product-image-framing.test.mjs",
  "tests/product-image-framing-ui.test.mjs",
  "tests/product-image-studio-admin.test.mjs",
  "tests/admin-form.test.mjs",
  "tests/admin-operations-navigation.test.mjs",
  "tests/catalog-pdf.test.mjs",
  "tests/catalog-publication-engine.test.mjs",
  "tests/public-storefront-experience.test.mjs",
  "tests/inventory-stock.test.mjs",
];

test("Product-image changes stay within image tests and catalog visual regression", () => {
  const result = classifyChangedFiles(
    [
      "public/assets/product-image-background-removal.js",
      "public/assets/admin-v2.js",
      "tests/product-image-background-removal.test.mjs",
      "tests/admin-existing-image-background-review.test.mjs",
    ],
    { availableTests },
  );
  assert.equal(result.full, false);
  assert.equal(result.images, true);
  assert.equal(result.admin, false);
  assert.equal(result.storefront, false);
  assert.equal(result.runStorefrontVisual, true);
  assert.equal(result.runAdmin, false);
  assert.equal(result.runPerformance, true);
  assert.ok(result.tests.includes("tests/product-image-background-removal.test.mjs"));
  assert.ok(result.tests.includes("tests/admin-existing-image-background-review.test.mjs"));
  assert.ok(!result.tests.includes("tests/admin-form.test.mjs"));
});

test("Admin form changes run Admin checks but not storefront or image suites", () => {
  const result = classifyChangedFiles(["public/assets/admin-v2.js", "tests/admin-form.test.mjs"], { availableTests });
  assert.equal(result.full, false);
  assert.equal(result.admin, true);
  assert.equal(result.images, false);
  assert.equal(result.storefront, false);
  assert.equal(result.runAdmin, true);
  assert.equal(result.runStorefrontVisual, false);
  assert.ok(result.tests.includes("tests/admin-form.test.mjs"));
  assert.ok(!result.tests.includes("tests/product-image-background-removal.test.mjs"));
});

test("Storefront styling runs catalog visual checks without Admin functional tests", () => {
  const result = classifyChangedFiles(["public/assets/styles.css"], { availableTests });
  assert.equal(result.full, false);
  assert.equal(result.storefront, true);
  assert.equal(result.admin, false);
  assert.equal(result.runStorefrontVisual, true);
  assert.equal(result.runAdmin, false);
  assert.ok(result.tests.includes("tests/public-storefront-experience.test.mjs"));
  assert.ok(!result.tests.includes("tests/admin-form.test.mjs"));
});

test("Shared architecture, workflow, and dependency changes fail safe to full QA", () => {
  for (const path of [".github/workflows/jb-expert-qa.yml", "scripts/audit-admin-pwa.mjs", "package-lock.json", "src/api/catalog.js", "migrations/0040.sql"]) {
    const result = classifyChangedFiles([path], { availableTests });
    assert.equal(result.full, true, path);
    assert.equal(result.runAdmin, true, path);
    assert.equal(result.runWorker, true, path);
  }
});

test("A directly changed isolated unit test does not trigger browser audits", () => {
  const result = classifyChangedFiles(["tests/isolated-helper.test.mjs"], {
    availableTests: [...availableTests, "tests/isolated-helper.test.mjs"],
  });
  assert.equal(result.full, false);
  assert.equal(result.runBrowser, false);
  assert.deepEqual(result.tests, ["tests/isolated-helper.test.mjs"]);
});

test("PDF tests trigger the PDF suite without Admin or storefront browser audits", () => {
  const result = classifyChangedFiles(["tests/catalog-pdf.test.mjs"], { availableTests });
  assert.equal(result.full, false);
  assert.equal(result.pdf, true);
  assert.equal(result.runPdf, true);
  assert.equal(result.runBrowser, false);
  assert.ok(result.tests.includes("tests/catalog-pdf.test.mjs"));
  assert.ok(!result.tests.includes("tests/admin-form.test.mjs"));
});

test("Documentation-only changes do not trigger functional QA", () => {
  const result = classifyChangedFiles(["docs/qa-policy.md", "README.md"], { availableTests });
  assert.equal(result.full, false);
  assert.equal(result.runBrowser, false);
  assert.equal(result.runTests, false);
});
