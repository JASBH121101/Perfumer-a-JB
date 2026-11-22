import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const admin = await readFile(new URL("../public/assets/admin-v2.js", import.meta.url), "utf8");

test("Opening Add or Edit product creates only one temporary same-page history entry", () => {
  assert.match(admin, /if\(editor\.hidden&&!productEditorHistoryOpen\)\{\s*history\.pushState\(\{\.\.\.history\.state,jbProductEditor:true\}/);
  assert.match(admin, /productEditorHistoryOpen=true/);
});

test("Browser or Android Back closes the product editor before leaving Admin", () => {
  assert.match(admin, /window\.addEventListener\("popstate",\(\)=>\{[\s\S]*?if\(!productEditorHistoryOpen\)return[\s\S]*?closeProductEditorUI\(\)/);
  assert.match(admin, /function closeProductEditorUI\(\)[\s\S]*?editor\.hidden=true/);
});

test("Cancel and Escape return through the temporary history entry", () => {
  assert.match(admin, /if\(productEditorHistoryOpen\)\{\s*history\.back\(\);\s*return;\s*\}/);
  assert.match(admin, /event\.key==="Escape"[\s\S]*?\$\("#cancel-editor"\)\.click\(\)/);
});

test("Successful save removes the editor history entry without treating it as a user Back action", () => {
  assert.match(admin, /if\(productEditorHistoryOpen\)\{productEditorHistoryOpen=false;history\.back\(\);\}/);
});

test("Back during a save keeps the editor open until the request completes", () => {
  assert.match(admin, /if\(busy\)\{\s*history\.pushState\(\{\.\.\.history\.state,jbProductEditor:true\}/);
});
