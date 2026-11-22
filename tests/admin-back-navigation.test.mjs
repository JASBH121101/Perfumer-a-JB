import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const admin = await readFile(new URL("../public/assets/admin-v2.js", import.meta.url), "utf8");
const html = await readFile(new URL("../public/admin/index.html", import.meta.url), "utf8");

test("Product classification Inspiration uses the simple visible label", () => {
  assert.match(admin, /key==="classification"&&option==="Inspiración"\?"Inspiración"/);
  assert.doesNotMatch(admin, /Inspiración olfativa/);
});

test("Opening product editor adds a browser history entry", () => {
  assert.match(admin, /history\.pushState\(\{\.\.\.history\.state,jbProductEditor:true\}/);
  assert.match(admin, /productEditorHistoryOpen=true/);
});

test("Browser Back closes product editor instead of leaving the Admin app", () => {
  assert.match(admin, /window\.addEventListener\("popstate",\(\)=>\{[\s\S]*?closeProductEditorUI\(\)/);
  assert.match(admin, /if\(!productEditorHistoryOpen\)return/);
  assert.match(admin, /$("#cancel-editor")\.addEventListener\("click",\(\)=>\{[\s\S]*?history\.back\(\)/);
});

test("Product editor save clears its temporary history entry and cache-busts script", () => {
  assert.match(admin, /if\(productEditorHistoryOpen\)\{productEditorHistoryOpen=false;history\.back\(\)\}/);
  assert.match(html, /admin-v2\.js\?v=20261122-back-navigation-labels/);
});
