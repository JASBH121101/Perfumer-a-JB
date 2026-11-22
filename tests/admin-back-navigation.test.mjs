import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const admin = await readFile(new URL("../public/assets/admin-v2.js", import.meta.url), "utf8");

test("Product classification Inspiration uses the simple visible label", () => {
  assert.match(admin, /key==="classification"&&option==="Inspiración"\?"Inspiración"/);
  assert.doesNotMatch(admin, /Inspiración olfativa/);
});
