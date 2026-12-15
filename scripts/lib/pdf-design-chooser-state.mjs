export function isPdfDesignChooserVisible(state) {
  if (!state || typeof state !== "object") return false;
  const tagName = String(state.tagName || "").toUpperCase();
  if (!tagName) return false;
  if (tagName === "DIALOG") return state.open === true;
  return state.hidden !== true;
}
