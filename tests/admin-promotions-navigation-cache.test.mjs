import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const [html, serviceWorker] = await Promise.all([
  readFile(new URL("../public/admin/index.html", import.meta.url), "utf8"),
  readFile(new URL("../public/admin/sw.js", import.meta.url), "utf8"),
]);

test("Promotions navigation and permission modules invalidate their previous browser cache URLs", () => {
  assert.ok(
    html.includes("../assets/admin-navigation.js?v=20261231-promotions-navigation-cache-v1&security-panel="),
    "the route table change must ship under a new navigation module URL",
  );
  assert.ok(
    html.includes("../assets/admin-staff-management.js?v=20261231-promotions-rbac-cache-v1"),
    "the route permission change must ship under a new staff module URL",
  );
});

test("Admin PWA shell advances its cache namespace and refreshes all promotion navigation modules", () => {
  assert.ok(serviceWorker.includes('const CACHE_NAME="perfumeria-jb-admin-shell-v126"'));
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
