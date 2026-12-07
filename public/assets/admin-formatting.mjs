/**
 * Pure formatting and date-time conversion helpers used by the admin UI.
 * Kept separate from admin-v2.js so they can be tested without a browser.
 */
export function formatFileSize(bytes) {
  const size = Number(bytes) || 0;
  return size >= 1024 * 1024
    ? (size / (1024 * 1024)).toFixed(2) + " MB"
    : Math.max(1, Math.round(size / 1024)) + " KB";
}

export function toDateTimeLocal(value) {
  if (!value) return "";
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "";
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
}

export function fromDateTimeLocal(value) {
  if (!value) return null;
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) {
    throw new Error("Revisá la fecha y la hora programadas.");
  }
  return date.toISOString();
}
