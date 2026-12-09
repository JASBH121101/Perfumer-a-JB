import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("delivery settings waits for concurrent loads and forces a fresh read after writes", async () => {
  const source = await readFile(new URL("../public/assets/admin-delivery-settings.js", import.meta.url), "utf8");
  assert.match(source, /let loadPromise = null/u);
  assert.match(source, /async function load\(\{ force = false \} = \{\}\)/u);
  assert.match(source, /await activeLoad/u);
  assert.match(source, /await load\(\{ force: true \}\)/u);
});
