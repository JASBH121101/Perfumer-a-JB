import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const html = await readFile(new URL("../public/admin/index.html", import.meta.url), "utf8");
const navigation = await readFile(new URL("../public/assets/admin-navigation.js", import.meta.url), "utf8");
const studio = await readFile(new URL("../public/assets/admin-creative-studio.js", import.meta.url), "utf8");
const canvasRenderer = await readFile(new URL("../public/assets/admin-creative-studio-canvas.js", import.meta.url), "utf8");
const view = await readFile(new URL("../public/assets/admin-creative-studio-view.js", import.meta.url), "utf8");
const styles = await readFile(new URL("../public/assets/admin-creative-studio.css", import.meta.url), "utf8");
const worker = await readFile(new URL("../public/admin/sw.js", import.meta.url), "utf8");

test("Creative Studio is a private Admin route, separate from the public catalogue", () => {
  assert.match(html, /id="admin-nav-creative"[^>]*data-admin-nav="creative"[^>]*aria-controls="admin-panel-creative"/u);
  assert.match(html, /id="admin-panel-creative"[^>]*data-admin-panel="creative"[^>]*role="region"/u);
  assert.match(navigation, /creative:\s*\{\s*panel:\s*"creative",\s*owner:\s*"creative"\s*\}/u);
  assert.match(navigation, /admin-creative-studio\.js\?v=20261224-lazy-init-v4/u);
  assert.match(studio, /createCreativeCanvasRenderer/u);
  assert.match(studio, /mountCreativeStudioView/u);
  assert.ok(view.includes("creative-canvas"));
  assert.ok(canvasRenderer.includes("function drawCanvas"));
  assert.ok(canvasRenderer.includes("function renderCanvas"));
  assert.match(html, /admin-creative-studio\.css\?v=20261224-nav-button-v2/u);
});

test("Creative Studio navigation control remains visibly actionable and has a verified route activation path", () => {
  assert.match(html, /<button id="admin-nav-creative" type="button" data-admin-nav="creative" aria-controls="admin-panel-creative"/u);
  assert.ok(navigation.includes('creative: { panel: "creative", owner: "creative" }'));
  assert.ok(navigation.includes("controls.forEach(button => {"));
  assert.ok(navigation.includes('activateRoute(key, { updateLocation: true })'));
  assert.ok(navigation.includes("panels.forEach(panel => { panel.hidden = panel !== activePanel; }"));
  assert.ok(styles.includes("#admin-nav-creative{"));
  assert.ok(styles.includes('#admin-nav-creative[aria-current="page"]'));
});

test("Creative Studio deployment invalidates the previous Admin PWA shell and module cache", () => {
  assert.match(navigation, /admin-creative-studio\\.js\\?v=20261224-lazy-init-v4/u);
  assert.match(worker, /perfumeria-jb-admin-shell-v120/u);
  assert.ok(worker.includes('cache.delete("/assets/admin-navigation.js")'));
  assert.ok(worker.includes('cache.delete("/assets/admin-creative-studio.js")'));
});

test("Creative Studio is loaded on selection and reports module-loading errors in its panel", () => {
  assert.match(navigation, /if \(key === "creative"\) void loadCreativeStudio\(\)/u);
  assert.match(navigation, /creativePanel\.dataset\.initialized !== "true"/u);
  assert.match(navigation, /No se pudo abrir Creative Studio/u);
  assert.match(navigation, /creativePanel\.append\(notice\)/u);
  assert.match(studio, /if \(dashboard\.dataset\.activeModule === "creative"\) void loadProducts\(\)/u);
});

test("Creative Studio reads product data through the authenticated Admin products endpoint", () => {
  assert.match(studio, /readAdminSessionToken/u);
  assert.match(studio, /new URL\("admin\/products", apiRoot\)/u);
  assert.match(studio, /Authorization:\s*"Bearer "\s*\+\s*token/u);
  for (const key of ["inspiredBy", "inspiredBrand", "concentration", "volumeMl", "aromaticProfiles", "olfactoryFamily"]) {
    assert.ok(studio.includes(key), "Expected support for " + key);
  }
  assert.match(studio, /productPrice/u);
  assert.match(studio, /if \(state\.loading\) return;/u);
  assert.doesNotMatch(studio, /productsLoaded/u);
  assert.match(studio, /jb:admin-module-change/u);
});

test("The editor provides movable layers, product collections and high-resolution social exports", () => {
  assert.ok(view.includes("creative-canvas"));
  assert.ok(view.includes("creative-layer-list"));
  assert.ok(view.includes("creative-profile"));
  assert.ok(view.includes("creative-price"));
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

test("Creative Studio selected-layer heading updates text content rather than an unused value property", () => {
  assert.match(studio, /if \("value" in input\)[\s\S]*?input\.value = normalized[\s\S]*?input\.textContent !== normalized[\s\S]*?input\.textContent = normalized/u);
  assert.match(studio, /setInput\("creative-layer-name", LAYER_LABELS\[state\.selectedLayer\]\)/u);
  assert.ok(view.includes("creative-layer-name"));
});

test("Every Creative Studio layer exposes stable identifiers and action roles for individual functional audits", () => {
  assert.match(studio, /row\.dataset\.creativeLayerId\s*=\s*id/u);
  for (const action of ["select","visibility","lock","raise","lower"]) {
    assert.ok(studio.includes('dataset.creativeLayerAction = "' + action + '"'));
  }
});

test("Saved Creative Studio designs are validated and restored with complete bounded layer state", () => {
  const start=studio.indexOf("function designs()");
  const end=studio.indexOf("function saveDesignList",start);
  const storageReader=studio.slice(start,end);
  assert.match(storageReader,/Array\.isArray\(value\)/u);
  assert.match(storageReader,/entry\s*&&\s*typeof entry === "object"\s*&&\s*!Array\.isArray\(entry\)/u);
  assert.match(storageReader,/typeof entry\.id === "string"/u);

  const loadStart=studio.indexOf("async function loadDesign(entry)");
  const loadEnd=studio.indexOf("async function removeDesign",loadStart);
  const restore=studio.slice(loadStart,loadEnd);
  assert.match(restore,/Array\.isArray\(saved\.selectedIds\)/u);
  assert.match(restore,/Object\.hasOwn\(LAYER_LABELS, id\)/u);
  assert.match(restore,/new Set\(savedOrder\)/u);
  assert.match(restore,/Object\.keys\(BASE_LAYERS\)\.filter\(id => !savedOrder\.includes\(id\)\)/u);
  assert.match(restore,/Number\.isFinite\(number\)[\s\S]*?Math\.max\(minimum, Math\.min\(maximum, number\)\)/u);
  assert.match(restore,/const savedFields = saved\.fields && typeof saved\.fields === "object" && !Array\.isArray\(saved\.fields\)/u);
});

test("The service worker precaches the editor module and its scoped stylesheet", () => {
  assert.match(worker, /"\/assets\/admin-creative-studio\.js"/u);
  assert.match(worker, /"\/assets\/admin-creative-studio\.css"/u);
  assert.match(worker, /"\/assets\/admin-creative-studio-canvas\.js"/u);
  assert.match(worker, /"\/assets\/admin-creative-studio-view\.js"/u);
});

test("Removing saved designs does not delete assets after a failed list write and reports IndexedDB cleanup failures", () => {
  const deleteStart = studio.indexOf("async function deleteAsset(key)");
  const deleteEnd = studio.indexOf("function renderSavedDesigns", deleteStart);
  const deleteAsset = studio.slice(deleteStart, deleteEnd);
  assert.match(deleteAsset, /tx\.onerror\s*=\s*\(\)\s*=>\s*reject/u);
  assert.match(deleteAsset, /tx\.onabort\s*=\s*\(\)\s*=>\s*reject/u);
  assert.doesNotMatch(deleteAsset, /catch\s*\{\s*\}/u);

  const removeStart = studio.indexOf("async function removeDesign(id)");
  const removeEnd = studio.indexOf("function startNewDesign", removeStart);
  const remove = studio.slice(removeStart, removeEnd);
  assert.match(remove, /if \(!saveDesignList\(entries\.filter\(item => item\.id !== id\)\)\) return;/u);
  assert.match(remove, /Promise\.allSettled/u);
  assert.match(remove, /Diseño eliminado, pero no se pudo limpiar/u);
});

test("Saving a design keeps the previous image keys intact when local metadata storage fails", () => {
  const saveStart = studio.indexOf("async function saveDesign()");
  const saveEnd = studio.indexOf("async function loadDesign", saveStart);
  const save = studio.slice(saveStart, saveEnd);
  assert.match(save, /const previousEntries = designs\(\)/u);
  assert.match(save, /id \+ "-photo-" \+ suffix\(\)/u);
  assert.match(save, /id \+ "-background-" \+ suffix\(\)/u);
  assert.match(save, /newAssetKeys\.push\(photoKey\)[\s\S]*?await writeAsset\(photoKey/u);
  assert.match(save, /newAssetKeys\.push\(backgroundKey\)[\s\S]*?await writeAsset\(backgroundKey/u);
  assert.match(save, /if \(!saveDesignList\([\s\S]*?Promise\.allSettled\(newAssetKeys\.map\(deleteAsset\)\)/u);
  assert.match(save, /const retainedKeys = new Set\([\s\S]*?const staleKeys = \[old\?\.photoKey, old\?\.backgroundKey\][\s\S]*?Promise\.allSettled\(staleKeys\.map\(deleteAsset\)\)/u);
});
