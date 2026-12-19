import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const adminHtml = await readFile(new URL("../public/admin/index.html", import.meta.url), "utf8");
const adminStyles = await readFile(new URL("../public/assets/admin-mobile-ux.css", import.meta.url), "utf8");
const adminWorker = await readFile(new URL("../public/admin/sw.js", import.meta.url), "utf8");

function linearChannel(hex, offset) {
  const value = Number.parseInt(hex.slice(offset, offset + 2), 16) / 255;
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

function luminance(hex) {
  return 0.2126 * linearChannel(hex, 1)
    + 0.7152 * linearChannel(hex, 3)
    + 0.0722 * linearChannel(hex, 5);
}

function contrastRatio(first, second) {
  const values = [luminance(first), luminance(second)].sort((a, b) => b - a);
  return (values[0] + 0.05) / (values[1] + 0.05);
}

test("Admin login accessibility styles are part of the existing page and offline shell", () => {
  assert.match(adminHtml, /admin-mobile-ux\.css\?/u);
  assert.match(adminWorker, /"\/assets\/admin-mobile-ux\.css"/u);
  assert.match(adminStyles, /Admin login accessibility remediation/u);
});

test("Admin login controls retain readable sizing, visible focus and keyboard-operable checkbox", () => {
  assert.match(adminStyles, /#login-panel,#setup-panel/u);
  assert.match(adminStyles, /min-height:\s*48px/u);
  assert.match(adminStyles, /font-size:\s*16px/u);
  assert.match(adminStyles, /border-color:\s*#8C737D !important/u);
  assert.match(adminStyles, /font-size:\s*16px !important/u);
  assert.match(adminStyles, /font-size:\s*15px !important/u);
  assert.match(adminStyles, /font-size:\s*14px !important/u);
  assert.match(adminStyles, /min-width:\s*24px/u);
  assert.match(adminStyles, /outline:\s*3px solid #F0D98B/u);
  assert.match(adminStyles, /:focus-visible/u);
  assert.match(adminStyles, /input\[type=checkbox\]:checked/u);
  assert.ok(adminStyles.includes(`.login-remember-row input[type=checkbox] {
  appearance: none;
  -webkit-appearance: none;
  display: inline-grid;
  place-content: center;
  flex: 0 0 24px;
  width: 24px;
  min-width: 24px;
  height: 24px;
  min-height: 24px;
  margin: 0;
  border: 2px solid #D4AF37;
  border-radius: 5px;
  background: #171619;`));
  assert.ok(adminStyles.includes(`.admin-body :is(#login-panel,#setup-panel) .login-remember-row input[type=checkbox]:checked {
  border-color: #D4AF37;
  background: #D4AF37;`));
});

test("Admin login palette meets WCAG contrast thresholds for text and non-text boundaries", () => {
  assert.ok(contrastRatio("#F0D98B", "#31242A") >= 4.5, "Password visibility text must meet 4.5:1.");
  assert.ok(contrastRatio("#3A0B15", "#D4AF37") >= 4.5, "Primary login button text must meet 4.5:1.");
  assert.ok(contrastRatio("#8C737D", "#1E1E1E") >= 3, "Input boundary must meet 3:1.");
  assert.ok(contrastRatio("#8C737D", "#1E1E1E") >= 3.8, "Override must visibly exceed the 3:1 minimum.");
  assert.ok(contrastRatio("#D4AF37", "#1E1E1E") >= 3, "Checkbox border and button boundaries must meet 3:1.");
});
