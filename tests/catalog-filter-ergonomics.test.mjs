import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const html = await readFile(new URL("../public/index.html", import.meta.url), "utf8");
const css = await readFile(new URL("../public/assets/catalog-filter-ergonomics-desktop-floor.css", import.meta.url), "utf8");

test("Desktop catalog filters keep a 15px legibility floor after the shared filter sheet", () => {
  const baseLink = html.indexOf('href="./assets/catalog-filter-ergonomics.css?');
  const responsiveLink = html.indexOf('href="./assets/catalog-filter-ergonomics-desktop-floor.css?');
  assert.ok(baseLink >= 0 && responsiveLink > baseLink, "Responsive overrides must load after the shared stylesheet");
  for (const id of ["inspiration-filter","category-filter","family-filter","availability-filter"]) {
    assert.ok(css.includes("select#" + id), "Missing explicit selector for " + id);
  }
  assert.match(css, /font-size:\s*15px\s*!important/u);
});
