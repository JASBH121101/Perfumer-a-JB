import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { formatDayFirstDate, maskDayFirstDate, parseDayFirstDate } from "../public/assets/admin-date-format.js";

test("formats ISO dates as DD/MM/YYYY without timezone conversion", () => {
  assert.equal(formatDayFirstDate("2026-11-30"), "30/11/2026");
  assert.equal(formatDayFirstDate("2026-11-30T00:00:00.000Z"), "30/11/2026");
  assert.equal(formatDayFirstDate("11/30/2026"), "");
});

test("parses day-first dates to API-compatible ISO dates", () => {
  assert.equal(parseDayFirstDate("30/11/2026"), "2026-11-30");
  assert.equal(parseDayFirstDate("29/02/2024"), "2024-02-29");
});

test("rejects impossible and malformed dates", () => {
  assert.equal(parseDayFirstDate("31/02/2026"), null);
  assert.equal(parseDayFirstDate("29/02/2025"), null);
  assert.equal(parseDayFirstDate("11/30/2026"), null);
  assert.equal(parseDayFirstDate("1/2/2026"), null);
});

test("masks numeric mobile input as DD/MM/YYYY", () => {
  assert.equal(maskDayFirstDate("30112026"), "30/11/2026");
  assert.equal(maskDayFirstDate("30/11/2026"), "30/11/2026");
  assert.equal(maskDayFirstDate("3011"), "30/11");
});

test("all admin date controls use the explicit day-first format", () => {
  const html = readFileSync(new URL("../public/admin/index.html", import.meta.url), "utf8");
  assert.equal((html.match(/data-date-format="dmy"/g) || []).length, 8);
  assert.match(html, /id="purchase-receive-date"[^>]*data-date-format="dmy"/u);
  assert.doesNotMatch(html, /type="date"/);
});
