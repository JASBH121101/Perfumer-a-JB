import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { formatDayFirstDate, formatFinanceEventDate, maskDayFirstDate, parseDateSegments, parseDayFirstDate } from "../public/assets/admin-date-format.js";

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
  assert.equal((html.match(/data-date-format="dmy"/g) || []).length, 13);
  assert.match(html, /id="credit-condonation-date"[^>]*data-date-format="dmy"/u);
  assert.match(html, /id="purchase-receive-date"[^>]*data-date-format="dmy"/u);
  assert.match(html, /name="from" type="text" data-date-format="dmy"/u);
  assert.match(html, /name="to" type="text" data-date-format="dmy"/u);
  assert.doesNotMatch(html, /type="date"/);
});


test("segmented date editor accepts independent day, month and year values", () => {
  assert.equal(parseDateSegments("4", "12", "2026"), "2026-12-04");
  assert.equal(parseDateSegments("04", "2", "2026"), "2026-02-04");
  assert.equal(parseDateSegments("31", "2", "2026"), null);
  assert.equal(parseDateSegments("04", "12", "26"), null);
});

test("finance audit formats SQL calendar dates in Spanish without UTC day shifting", () => {
  assert.match(formatFinanceEventDate("2026-12-01"), /1 dic 2026/u);
  assert.match(formatFinanceEventDate("2026-12-01T00:00:00.000Z"), /1 dic 2026/u);
  assert.match(formatFinanceEventDate("Tue Dec 01 2026 00:00:00 GMT+0000 (Coordinated Universal Time)"), /1 dic 2026/u);
});

test("finance audit timestamps render in Nicaragua local time", () => {
  const formatted = formatFinanceEventDate("2026-12-04T14:00:00.000Z");
  assert.match(formatted, /4 dic 2026/u);
  assert.match(formatted, /8:00/u);
});

test("date fields are converted into accessible independent segments", () => {
  const helper = readFileSync(new URL("../public/assets/admin-date-format.js", import.meta.url), "utf8");
  assert.match(helper, /date-segment-group/u);
  assert.match(helper, /día/u);
  assert.match(helper, /mes/u);
  assert.match(helper, /año/u);
  assert.match(helper, /setSelectionRange/u);
});


test("segmented date controls use a fluid grid that fits narrow form columns", () => {
  const css = readFileSync(new URL("../public/assets/admin-mobile-pwa.css", import.meta.url), "utf8");
  assert.match(css, /date-segment-group\s*\{[\s\S]*?grid-template-columns:minmax\(0,1fr\) auto minmax\(0,1fr\) auto minmax\(0,1\.4fr\)/u);
  assert.match(css, /date-segment-group \.date-segment-field\s*\{[\s\S]*?min-width:0/u);
  assert.match(css, /width:min\(100%,250px\)/u);
});


test("mobile functional QA edits dates through visible segments instead of the hidden ISO field", () => {
  const audit = readFileSync(new URL("../scripts/audit-admin-mobile-functional.mjs", import.meta.url), "utf8");
  assert.match(audit, /const fillDateSegments=async\(scope,selector,value\)/u);
  assert.match(audit, /fillDateSegments\(expenseForm, '\[name="expenseDate"\]', expenseDate\)/u);
  assert.match(audit, /fillDateSegments\(page, "#sale-due-date", dueDate\)/u);
  assert.doesNotMatch(audit, /locator\('\[name="expenseDate"\]'\)\.fill/u);
  assert.doesNotMatch(audit, /page\.locator\("#sale-due-date"\)\.fill/u);
});
