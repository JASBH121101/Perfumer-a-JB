import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const controller = await readFile(new URL("../public/assets/admin-password-visibility.js", import.meta.url), "utf8");
const html = await readFile(new URL("../public/admin/index.html", import.meta.url), "utf8");

test("Admin login and setup password visibility is handled by a standalone delegated controller", () => {
  assert.match(html, /admin-password-visibility\.js\?v=20261217-independent-v1/u);
  assert.match(controller, /document\.addEventListener\("click"/u);
  assert.match(controller, /closest\("button\[data-visibility-target\]"\)/u);
  assert.match(controller, /input\.type = shouldReveal \? "text" : "password"/u);
  assert.match(controller, /setAttribute\("aria-pressed", String\(shouldReveal\)\)/u);
  assert.match(html, /data-visibility-target="login-secret"/u);
  assert.match(html, /data-visibility-target="setup-secret"/u);
});

test("Standalone password visibility module is valid JavaScript", () => {
  execFileSync(process.execPath, ["--check", fileURLToPath(new URL("../public/assets/admin-password-visibility.js", import.meta.url))], { stdio: "pipe" });
});
