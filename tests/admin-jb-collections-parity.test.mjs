import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";

const html = await readFile(new URL("../public/admin/index.html", import.meta.url), "utf8");
const orders = await readFile(new URL("../public/assets/admin-public-orders.js", import.meta.url), "utf8");
const navigation = await readFile(new URL("../public/assets/admin-navigation.js", import.meta.url), "utf8");
const styles = await readFile(new URL("../public/assets/maison-jb-admin-compact.css", import.meta.url), "utf8");

test("JB Collections sidebar quick logout delegates to MAISON JB's existing secure logout flow", () => {
  assert.match(html, /class="admin-nav-footer"/u);
  assert.match(html, /data-admin-nav-logout/u);
  assert.match(html, /id="logout-button"/u);
  assert.match(navigation, /data-admin-nav-logout[\s\S]*?dashboard\.querySelector\("#logout-button"\)\?\.click\(\)/u);
});

test("pending public orders appear in both the sidebar badge and the home KPI", () => {
  assert.match(html, /data-admin-pending-orders-count hidden/u);
  assert.match(html, /id="stat-pending-orders"/u);
  assert.match(orders, /PENDING_ADMIN_ORDER_STATUSES = new Set\(\["received", "reviewing"\]\)/u);
  assert.match(orders, /api\/admin\/public-orders\?limit=100/u);
  assert.match(orders, /data-admin-pending-orders-count/u);
  assert.match(orders, /stat-pending-orders/u);
});

test("new actionable orders can play a brief sound after a user gesture without changing server configuration", () => {
  assert.match(orders, /document\.addEventListener\("pointerdown", unlockPendingOrderSound, \{ once: true, capture: true \}\)/u);
  assert.match(orders, /window\.setInterval\([\s\S]*?60_000/u);
  assert.match(orders, /hasPendingOrderSnapshot[\s\S]*?playPendingOrderSound\(\)/u);
  assert.match(orders, /window\.AudioContext \|\| window\.webkitAudioContext/u);
});

test("the final stylesheet layer keeps the open mobile drawer opaque and above the dimmed page", () => {
  assert.match(html, /maison-jb-admin-compact\.css[^"]*jb-collections-parity=20261231-v1/u);
  assert.match(styles, /#admin-nav-backdrop:not\(\[hidden\]\)\s*\{[\s\S]*?background:rgba\(12,8,10,\.82\)!important/u);
  assert.match(styles, /#admin-nav-backdrop:not\(\[hidden\]\)[\s\S]*?backdrop-filter:blur\(3px\)/u);
  assert.match(styles, /\.admin-body \.admin-nav\s*\{[\s\S]*?z-index:120!important/u);
});

test("the JB Collections layout stays adapted to MAISON JB's four core home indicators", () => {
  assert.match(html, /id="stat-products"/u);
  assert.match(html, /id="stat-published"/u);
  assert.match(html, /id="stat-drafts"/u);
  assert.match(html, /id="stat-pending-orders"/u);
  assert.match(styles, /\.admin-body \.admin-home-kpis\s*\{[\s\S]*?repeat\(4,minmax\(0,1fr\)\)/u);
});
