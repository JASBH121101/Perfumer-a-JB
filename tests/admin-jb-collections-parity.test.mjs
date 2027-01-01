import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";

const html = await readFile(new URL("../public/admin/index.html", import.meta.url), "utf8");
const orders = await readFile(new URL("../public/assets/admin-public-orders.js", import.meta.url), "utf8");
const monitor = await readFile(new URL("../public/assets/admin-pending-orders.js", import.meta.url), "utf8");
const navigation = await readFile(new URL("../public/assets/admin-navigation.js", import.meta.url), "utf8");
const styles = await readFile(new URL("../public/assets/admin-jb-collections-parity.css", import.meta.url), "utf8");

test("JB Collections sidebar logout delegates to the existing secure flow", () => {
  assert.match(html, /class="admin-nav-footer"/u);
  assert.match(html, /data-admin-nav-logout/u);
  assert.match(html, /id="logout-button"/u);
  assert.match(navigation, /data-admin-nav-logout[\s\S]*?dashboard\.querySelector\("#logout-button"\)\?\.click\(\)/u);
});

test("Pending public orders appear in the sidebar badge and the home KPI", () => {
  assert.match(html, /data-admin-pending-orders-count hidden/u);
  assert.match(html, /id="stat-pending-orders"/u);
  assert.match(monitor, /PENDING_ADMIN_ORDER_STATUSES = new Set\(\["received", "reviewing"\]\)/u);
  assert.match(monitor, /adminApi\("\/api\/admin\/public-orders\?limit=100"\)/u);
  assert.match(monitor, /data-admin-pending-orders-count/u);
  assert.match(monitor, /stat-pending-orders/u);
  assert.match(orders, /initializeAdminPendingOrders\([\s\S]*?adminApi[\s\S]*?!API_NOT_CONFIGURED/u);
});

test("New actionable orders use an audio alert after a user gesture without duplicating authentication", () => {
  assert.match(monitor, /addEventListener\("pointerdown", unlockSound, \{ once: true, capture: true \}\)/u);
  assert.match(monitor, /setInterval\([\s\S]*?60_000/u);
  assert.match(monitor, /hasPendingOrderSnapshot[\s\S]*?playSound\(\)/u);
  assert.match(monitor, /windowRef\.AudioContext \|\| windowRef\.webkitAudioContext/u);
  assert.doesNotMatch(monitor, /readAdminSessionToken|Authorization:|fetch\(/u);
});

test("Parity stylesheet loads after the compact Admin stylesheet", () => {
  const compactPosition = html.indexOf("maison-jb-admin-compact.css");
  const parityPosition = html.indexOf("admin-jb-collections-parity.css");
  assert.ok(compactPosition >= 0 && parityPosition > compactPosition);
  assert.match(styles, /#admin-nav-backdrop:not\(\[hidden\]\)\s*\{[\s\S]*?background:rgba\(12,8,10,\.82\)!important/u);
  assert.match(styles, /#admin-nav-backdrop:not\(\[hidden\]\)[\s\S]*?backdrop-filter:blur\(3px\)/u);
  assert.match(styles, /\.admin-body \.admin-nav\s*\{[\s\S]*?z-index:120!important/u);
});

test("JB Collections home layout remains adapted to the four core indicators", () => {
  for (const id of ["stat-products", "stat-published", "stat-drafts", "stat-pending-orders"]) {
    assert.match(html, new RegExp("id=\"" + id + "\"", "u"));
  }
  assert.match(styles, /\.admin-body \.admin-home-kpis\s*\{[\s\S]*?repeat\(4,minmax\(0,1fr\)\)/u);
});
