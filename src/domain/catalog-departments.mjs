/**
 * Commercial departments are separate from technical product templates.
 * A category may remain unassigned while its owner classifies legacy data.
 */
export const CATALOG_DEPARTMENTS = Object.freeze([
  Object.freeze({ id: "beauty", code: "BEAUTY", name: "Beauty", label: "BEAUTY", sortOrder: 10 }),
  Object.freeze({ id: "fashion", code: "FASHION", name: "Fashion", label: "FASHION", sortOrder: 20 }),
  Object.freeze({ id: "lifestyle", code: "LIFESTYLE", name: "Lifestyle", label: "LIFESTYLE", sortOrder: 30 }),
]);

const DEPARTMENT_IDS = new Set(CATALOG_DEPARTMENTS.map(item => item.id));
const FRAGRANCE_TEMPLATE_IDS = new Set(["perfumes", "body-mist", "sets", "decants"]);

/**
 * Returns a canonical department ID or null for an intentionally unassigned
 * category. Unknown values are rejected instead of silently creating a new
 * department.
 */
export function normalizeCatalogDepartmentId(value) {
  if (value == null || (typeof value === "string" && value.trim() === "")) return null;
  if (typeof value !== "string") throw new TypeError("departmentId must be a string or null");
  const id = value.trim().toLowerCase();
  if (!DEPARTMENT_IDS.has(id)) throw new TypeError("Unsupported catalog department: " + id);
  return id;
}

/**
 * Legacy fragrance templates belong to BEAUTY. General/custom categories are
 * deliberately left unassigned because their commercial department cannot be
 * inferred safely from the technical template alone.
 */
export function inferCatalogDepartmentId({ departmentId, templateId } = {}) {
  if (departmentId !== undefined) return normalizeCatalogDepartmentId(departmentId);
  const template = String(templateId ?? "").trim().toLowerCase();
  return FRAGRANCE_TEMPLATE_IDS.has(template) ? "beauty" : null;
}

export function getCatalogDepartment(value) {
  const id = normalizeCatalogDepartmentId(value);
  return id === null ? null : CATALOG_DEPARTMENTS.find(item => item.id === id) ?? null;
}
