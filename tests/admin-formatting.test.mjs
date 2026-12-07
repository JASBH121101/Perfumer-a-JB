import test from "node:test";
import assert from "node:assert/strict";
import {
  formatFileSize,
  toDateTimeLocal,
  fromDateTimeLocal,
} from "../public/assets/admin-formatting.mjs";

test("formatFileSize keeps the admin upload presentation for KB and MB", () => {
  assert.equal(formatFileSize(0), "1 KB");
  assert.equal(formatFileSize(1024), "1 KB");
  assert.equal(formatFileSize(1536), "2 KB");
  assert.equal(formatFileSize(1024 * 1024), "1.00 MB");
  assert.equal(formatFileSize(2.5 * 1024 * 1024), "2.50 MB");
});

test("toDateTimeLocal returns an empty value for missing or invalid input", () => {
  assert.equal(toDateTimeLocal(null), "");
  assert.equal(toDateTimeLocal("not-a-date"), "");
});

test("date-time helpers preserve the existing ISO/local conversion contract", () => {
  const iso = "2026-12-04T18:30:00.000Z";
  const local = toDateTimeLocal(iso);
  assert.match(local, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/u);
  assert.equal(fromDateTimeLocal(local), new Date(local).toISOString());
  assert.equal(fromDateTimeLocal(""), null);
});

test("fromDateTimeLocal rejects invalid values with the existing user-facing message", () => {
  assert.throws(
    () => fromDateTimeLocal("not-a-date"),
    /Revisá la fecha y la hora programadas\./u,
  );
});
