import { readFileSync } from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";
import {
  CATALOG_DEPARTMENTS,
  getCatalogDepartment,
  inferCatalogDepartmentId,
  normalizeCatalogDepartmentId,
} from "../src/domain/catalog-departments.mjs";

test("commercial departments are a fixed set independent from product templates", () => {
  assert.deepEqual(CATALOG_DEPARTMENTS.map(item => item.id), ["beauty", "fashion", "lifestyle"]);
  assert.deepEqual(CATALOG_DEPARTMENTS.map(item => item.label), ["BEAUTY", "FASHION", "LIFESTYLE"]);
  assert.equal(getCatalogDepartment(" FASHION ")?.id, "fashion");
  assert.equal(getCatalogDepartment(null), null);
});

test("department IDs normalize known values and reject unknown or malformed values", () => {
  assert.equal(normalizeCatalogDepartmentId(" BEAUTY "), "beauty");
  assert.equal(normalizeCatalogDepartmentId("fashion"), "fashion");
  assert.equal(normalizeCatalogDepartmentId("lifestyle"), "lifestyle");
  assert.equal(normalizeCatalogDepartmentId(""), null);
  assert.throws(() => normalizeCatalogDepartmentId("collections"), /Unsupported catalog department/u);
  assert.throws(() => normalizeCatalogDepartmentId(12), /must be a string or null/u);
});

test("legacy fragrance templates map to BEAUTY while generic templates stay unassigned", () => {
  for (const templateId of ["perfumes", "body-mist", "sets", "decants"]) {
    assert.equal(inferCatalogDepartmentId({ templateId }), "beauty");
  }
  assert.equal(inferCatalogDepartmentId({ templateId: "general-products" }), null);
  assert.equal(inferCatalogDepartmentId({ templateId: "custom-clothing" }), null);
  assert.equal(inferCatalogDepartmentId({ departmentId: "FASHION", templateId: "perfumes" }), "fashion");
  assert.equal(inferCatalogDepartmentId({ departmentId: null, templateId: "perfumes" }), null);
});

test("category hierarchy migration is additive, preserves legacy roots and enforces one child level", () => {
  const migration = readFileSync(
    new URL("../migrations/0043_catalog_category_hierarchy.sql", import.meta.url),
    "utf8",
  );
  assert.match(migration, /ADD COLUMN IF NOT EXISTS parent_category_id TEXT/u);
  assert.match(migration, /REFERENCES catalog_categories\(id\) ON DELETE SET NULL/u);
  assert.match(migration, /parent_category_id IS NULL OR parent_category_id <> id/u);
  assert.match(migration, /idx_catalog_categories_parent_active_sort/u);
  assert.match(migration, /enforce_catalog_category_hierarchy_depth/u);
  assert.match(migration, /Only one subcategory level is allowed/u);
  assert.match(migration, /A category with subcategories cannot become a subcategory/u);
  assert.doesNotMatch(migration, /UPDATE products|SET catalog_category_id/u);
});

test("department migration is additive and never guesses a department for generic categories", () => {
  const migration = readFileSync(
    new URL("../migrations/0034_catalog_category_departments.sql", import.meta.url),
    "utf8",
  );
  assert.match(migration, /ADD COLUMN IF NOT EXISTS department_id TEXT/u);
  assert.match(migration, /DO \$\$[\s\S]*END;\s*\$\$;/u);
  assert.match(migration, /department_id IS NULL OR department_id IN \('beauty', 'fashion', 'lifestyle'\)/u);
  assert.match(migration, /template_id IN \('perfumes', 'body-mist', 'sets', 'decants'\)/u);
  assert.doesNotMatch(migration, /template_id\s*=\s*'general-products'/u);
  assert.match(migration, /CREATE INDEX IF NOT EXISTS idx_catalog_categories_department_active_sort/u);
});
