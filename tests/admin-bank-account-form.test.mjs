import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const script = await readFile(new URL("../public/assets/admin-bank-accounts.js", import.meta.url), "utf8");
const html = await readFile(new URL("../public/admin/index.html", import.meta.url), "utf8");

function handlerFor(id) {
  const start = script.indexOf('$("#' + id + '")?.addEventListener("submit"');
  assert.notEqual(start, -1, "expected submit handler for " + id);
  const end = script.indexOf("\n  });", start);
  assert.notEqual(end, -1, "expected handler terminator for " + id);
  return script.slice(start, end);
}

test("bank movement and transfer preserve their form references after awaiting the API", () => {
  for (const id of ["bank-movement-form", "bank-transfer-form"]) {
    const handler = handlerFor(id);
    assert.match(handler, /const form = event\.currentTarget;/u);
    assert.match(handler, /await api\(/u);
    assert.match(handler, /form\.reset\(\)/u);
    assert.doesNotMatch(handler, /event\.currentTarget\.reset\(\)/u);
  }
});

test("bank account form loads the corrected module with a fresh cache key", () => {
  assert.match(html, /admin-bank-accounts\.js\?v=20261221-lazy-account-options-v1/u);
});
