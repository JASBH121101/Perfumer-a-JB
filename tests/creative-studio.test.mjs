import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const html = await readFile(new URL("../public/admin/index.html", import.meta.url), "utf8");
const navigation = await readFile(new URL("../public/assets/admin-navigation.js", import.meta.url), "utf8");
const studio = await readFile(new URL("../public/assets/admin-creative-studio.js", import.meta.url), "utf8");
const styles = await readFile(new URL("../public/assets/admin-creative-studio.css", import.meta.url), "utf8");
const worker = await readFile(new URL("../public/admin/sw.js", import.meta.url), "utf8");

test("Creative Studio is a private Admin route, separate from the public catalogue", () => {
  assert.match(html, /id="admin-nav-creative"[^>]*data-admin-nav="creative"[^>]*aria-controls="admin-panel-creative"/u);
  assert.match(html, /id="admin-panel-creative"[^>]*data-admin-panel="creative"[^>]*role="region"/u);
  assert.match(navigation, /creative:\s*\{\s*panel:\s*"creative",\s*owner:\s*"creative"\s*\}/u);
  assert.match(html, /admin-creative-studio\.js\?v=20261222-initial-editor-v1/u);
  assert.match(html, /admin-creative-studio\.css\?v=20261222-initial-editor-v1/u);
});

test("Creative Studio reads product data through the authenticated Admin products endpoint", () => {
  assert.match(studio, /readAdminSessionToken/u);
  assert.match(studio, /new URL\("admin\/products", apiRoot\)/u);
  assert.match(studio, /Authorization:\s*"Bearer "\s*\+\s*token/u);
  for (const key of ["inspiredBy", "inspiredBrand", "concentration", "volumeMl", "aromaticProfiles", "olfactoryFamily"]) {
    assert.ok(studio.includes(key), "Expected support for " + key);
  }
  assert.match(studio, /productPrice/u);
});

test("The editor provides movable layers, product collections and high-resolution social exports", () => {
  assert.match(html, /creative-canvas/u);
  assert.match(html, /creative-layer-list/u);
  assert.match(html, /creative-profile/u);
  assert.match(html, /creative-price/u);
  assert.match(studio, /pointerdown/u);
  assert.match(studio, /pointermove/u);
  assert.match(studio, /MAX_PRODUCTS = 5/u);
  assert.match(studio, /canvas\.toBlob/u);
  assert.match(studio, /width: 1080, height: 1080/u);
  assert.match(studio, /width: 1080, height: 1350/u);
  assert.match(studio, /width: 1080, height: 1920/u);
  assert.match(studio, /const BRAND = "MAISON JB"/u);
  assert.match(styles, /@media\(max-width:650px\)/u);
});

test("The service worker precaches the editor module and its scoped stylesheet", () => {
  assert.match(worker, /"\/assets\/admin-creative-studio\.js"/u);
  assert.match(worker, /"\/assets\/admin-creative-studio\.css"/u);
});
