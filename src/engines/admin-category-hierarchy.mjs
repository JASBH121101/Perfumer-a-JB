export function normalizeAdminCategoryParentId(value, { categories = [], categoryId = "" } = {}) {
  const parentCategoryId = value == null || String(value).trim() === ""
    ? null
    : String(value).trim();
  if (parentCategoryId === null) return null;
  if (parentCategoryId === String(categoryId)) {
    throw new TypeError("Una categoría no puede ser su propia categoría principal");
  }
  const parent = categories.find(category => String(category.id) === parentCategoryId);
  if (!parent) throw new TypeError("La categoría principal seleccionada no existe");
  if (parent.parentCategoryId != null && String(parent.parentCategoryId).trim() !== "") {
    throw new TypeError("Solo se permite un nivel de subcategorías");
  }
  const hasChildren = categories.some(category =>
    String(category.parentCategoryId ?? "") === String(categoryId));
  if (hasChildren) {
    throw new TypeError("Una categoría con subcategorías no puede convertirse en subcategoría");
  }
  return parentCategoryId;
}
