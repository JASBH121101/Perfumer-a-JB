import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const [html, serviceWorker] = await Promise.all([
  readFile(new URL("../public/admin/index.html", import.meta.url), "utf8"),
  readFile(new URL("../public/admin/sw.js", import.meta.url), "utf8"),
]);

test("Promotions navigation and permission modules invalidate their previous browser cache URLs", () => {
  assert.match(
    html,
    /admin-navigation\\.js\\?v=20261231-promotions-navigation-cache-v1&security-panel=/u,
    "the route table change must ship under a new navigation module URL",
  );
  assert.match(
    html,
    /admin-staff-management\\.js\\?v=20261231-promotions-rbac-cache-v1/u,
    "the route permission change must ship under a new staff module URL",
  );
});

test("Admin PWA shell advances its cache namespace and refreshes all promotion navigation modules", () => {
  assert.match(serviceWorker, /const CACHE_NAME="perfumeria-jb-admin-shell-v125"/u);
  for (const asset of [
    "admin-navigation.js",
    "admin-staff-management.js",
    "admin-route-access.mjs",
    "admin-promotions.js",
  ]) {
    assert.ok(serviceWorker.includes('"/assets/' + asset + '"'), "PWA shell precaches " + asset);
    assert.ok(
      serviceWorker.includes('cache.delete("/assets/' + asset + '")'),
      "PWA install refreshes " + asset,
    );
  }
});
