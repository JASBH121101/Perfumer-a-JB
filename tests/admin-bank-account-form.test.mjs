import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const script = await readFile(new URL("../public/assets/admin-bank-accounts.js", import.meta.url), "utf8");
const html = await readFile(new URL("../public/admin/index.html", import.meta.url), "utf8");

test("bank account creation retains its form reference across the async save", () => {
  const handler = script.match(/\$\("#bank-account-create-form"\)\?\.addEventListener\("submit", async event => \{([\s\S]*?)\n  \}\);/u)?.[1] ?? "";
  assert.match(handler, /const form = event\.currentTarget;/u);
  assert.match(handler, /const button = form\.querySelector/u);
  assert.match(handler, /await api\("\/api\/admin\/bank-accounts"/u);
  assert.match(handler, /form\.reset\(\)/u);
  assert.doesNotMatch(handler, /event\.currentTarget\.reset\(\)/u);
});

test("bank movement and transfer retain form references across asynchronous saves", () => {
  for (const [id, endpoint] of [
    ["bank-movement-form", "/movements"],
    ["bank-transfer-form", "/transfers"],
  ]) {
    const handler = script.match(new RegExp('\\$\\("#'+id+'"\\)\\?\\.addEventListener\\("submit", async event => \\{([\\s\\S]*?)\\n  \\}\\);', "u"))?.[1] ?? "";
    assert.match(handler, /const form = event\\.currentTarget;/u);
    assert.match(handler, /await api\\(/u);
    assert.match(handler, /form\\.reset\\(\\)/u);
    assert.doesNotMatch(handler, /event\\.currentTarget\\.reset\\(\\)/u);
  }
});

test("bank account save reports a successful creation separately from a failed list refresh", () => {
  const handler = script.match(/\$\("#bank-account-create-form"\)\?\.addEventListener\("submit", async event => \{([\s\S]*?)\n  \}\);/u)?.[1] ?? "";
  assert.match(handler, /Cuenta bancaria registrada\./u);
  assert.match(handler, /Cuenta registrada, pero no se pudo actualizar la lista/u);
  assert.match(handler, /finally \{\s*button\.disabled = false;/u);
});

test("Admin loads the repaired bank account module with a fresh cache key", () => {
  assert.match(html, /admin-bank-accounts\.js\?v=20261213-expense-installments-v1/u);
});
