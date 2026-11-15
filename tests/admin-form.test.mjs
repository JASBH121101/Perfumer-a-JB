import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("../public/assets/admin-v2.js", import.meta.url), "utf8");

test("async owner setup and login retain their form element across await", () => {
  const setupStart = source.indexOf('$("#setup-form").addEventListener("submit"');
  const loginStart = source.indexOf('$("#login-form").addEventListener("submit"');
  const logoutStart = source.indexOf('$("#logout-button").addEventListener("click"');

  assert.ok(setupStart >= 0 && loginStart > setupStart && logoutStart > loginStart);
  const setupHandler = source.slice(setupStart, loginStart);
  const loginHandler = source.slice(loginStart, logoutStart);

  for (const handler of [setupHandler, loginHandler]) {
    assert.match(handler, /const formElement\s*=\s*event\.currentTarget;/u);
    assert.match(handler, /new FormData\(formElement\)/u);
    assert.doesNotMatch(handler, /\.reset\s*\(/u);
    assert.match(handler, /querySelector(All)?\(/u);
  }
  assert.match(source, /formElement\.querySelectorAll\('input\[type="password"\]'\)/u);
  assert.match(source, /if\(passwordInput\) passwordInput\.value=""/u);
});
//
  }
});
