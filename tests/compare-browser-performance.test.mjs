import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { isPdfDesignChooserVisible } from "../scripts/lib/pdf-design-chooser-state.mjs";

test("PDF design chooser accepts the legacy native dialog only while open", () => {
  assert.equal(isPdfDesignChooserVisible({ tagName: "DIALOG", open: true, hidden: false }), true);
  assert.equal(isPdfDesignChooserVisible({ tagName: "DIALOG", open: false, hidden: false }), false);
});

test("PDF design chooser accepts the replacement inline view only while unhidden", () => {
  assert.equal(isPdfDesignChooserVisible({ tagName: "SECTION", open: false, hidden: false }), true);
  assert.equal(isPdfDesignChooserVisible({ tagName: "SECTION", open: false, hidden: true }), false);
});

test("missing or invalid chooser state fails closed", () => {
  assert.equal(isPdfDesignChooserVisible(null), false);
  assert.equal(isPdfDesignChooserVisible(undefined), false);
  assert.equal(isPdfDesignChooserVisible({}), false);
});

test("browser performance audit waits for actual visibility and checks the shared state predicate", async () => {
  const source = await readFile(new URL("../scripts/compare-browser-performance.mjs", import.meta.url), "utf8");
  assert.match(source, /isPdfDesignChooserVisible/u);
  assert.match(source, /chooser\.waitFor\(\{\s*state:\s*"visible",\s*timeout:\s*8000\s*\}\)/u);
  assert.match(source, /!isPdfDesignChooserVisible\(chooserState\)/u);
  assert.doesNotMatch(source, /chooser\.tagName === "DIALOG" \? chooser\.open : !chooser\.hidden/u);
  assert.match(source, /advisorDialogOpened = await page\.locator\("#advisor-dialog"\)\.evaluate\(element =>[\s\S]*?!element\.hidden && element\.getAttribute\("aria-hidden"\) === "false"/u);
  assert.doesNotMatch(source, /advisorDialogOpened = await page\\.locator\\("#advisor-dialog"\\)\\.evaluate\\(element => element\\.open\\)/u);
});


test("browser performance audit resolves PDF ownership from each preview DOM", async () => {
  const source = await readFile(new URL("../scripts/compare-browser-performance.mjs", import.meta.url), "utf8");
  assert.match(source, /legacyPdfNavigationExists = await page\.locator\("#admin-nav-pdf"\)\.count\(\) > 0/u);
  assert.match(source, /catalogNavigationExists = await page\.locator\("#admin-nav-catalog"\)\.count\(\) > 0/u);
  assert.match(source, /legacyPdfNavigationExists\s*\?\s*"pdf"\s*:\s*catalogNavigationExists\s*\?\s*"catalog"\s*:\s*null/u);
  assert.doesNotMatch(source, /variant\.name === "candidate" \? "#admin-nav-catalog" : "#admin-nav-pdf"/u);
});
