import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const [adminHtml, styles, worker] = await Promise.all([
  readFile(new URL("../public/admin/index.html", import.meta.url), "utf8"),
  Promise.all([
    readFile(new URL("../public/assets/admin-mobile-ux.css", import.meta.url), "utf8"),
    readFile(new URL("../public/assets/admin-mobile-ux-category-hierarchy.css", import.meta.url), "utf8"),
  ]).then(parts => parts.join("\n")),
  readFile(new URL("../public/admin/sw.js", import.meta.url), "utf8"),
]);

function channel(hex, offset) {
  const value = Number.parseInt(hex.slice(offset, offset + 2), 16) / 255;
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}
function luminance(hex) {
  return 0.2126 * channel(hex, 1) + 0.7152 * channel(hex, 3) + 0.0722 * channel(hex, 5);
}
function contrast(first, second) {
  const values = [luminance(first), luminance(second)].sort((a, b) => b - a);
  return (values[0] + 0.05) / (values[1] + 0.05);
}

test("Login and owner setup accessibility styles ship in the Admin page and offline shell", () => {
  assert.match(adminHtml, /admin-mobile-ux\.css\?/u);
  assert.match(worker, /"\/assets\/admin-mobile-ux\.css"/u);
  assert.match(styles, /accessible login and owner-setup form/u);
});

test("Login fields, password toggle, remember-session and primary actions retain readable targets", () => {
  assert.match(styles, /#login-panel,#setup-panel/u);
  assert.match(styles, /min-height:48px/u);
  assert.match(styles, /font-size:16px/u);
  assert.match(styles, /min-width:24px/u);
  assert.match(styles, /min-height:44px/u);
  assert.match(styles, /#passkey-login-button/u);
  assert.match(styles, /input\[type=checkbox\]:checked/u);
});

test("Keyboard focus remains visible with a neutral outline, without a gold input glow", () => {
  assert.match(styles, /outline:2px solid #B59A78/u);
  assert.match(styles, /box-shadow:none/u);
  assert.doesNotMatch(styles, /outline:\s*3px solid #F0D98B/u);
  assert.ok(contrast("#B59A78", "#171619") >= 3);
});

test("Login text and input boundaries meet WCAG AA contrast thresholds", () => {
  assert.ok(contrast("#F3EEE9", "#1E1E1E") >= 4.5);
  assert.ok(contrast("#D0C3C8", "#1E1E1E") >= 4.5);
  assert.ok(contrast("#8C737D", "#171619") >= 3);
  assert.ok(contrast("#3A0B15", "#D4AF37") >= 4.5);
});
