import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../public/assets/admin-pending-orders.js", import.meta.url), "utf8");
const orders = await readFile(new URL("../public/assets/admin-public-orders.js", import.meta.url), "utf8");

test("Pending-order monitor uses the canonical authenticated Admin API", () => {
  assert.match(orders, /initializeAdminPendingOrders\(\{[\s\S]*?adminApi,[\s\S]*?apiConfigured: !API_NOT_CONFIGURED/u);
  assert.match(source, /adminApi\("\/api\/admin\/public-orders\?limit=100"\)/u);
  assert.doesNotMatch(source, /readAdminSessionToken|Authorization:|fetch\(/u);
});

test("Only newly received or reviewing orders count as pending", () => {
  assert.match(source, /new Set\(\["received", "reviewing"\]\)/u);
  assert.match(source, /filter\(order => PENDING_ADMIN_ORDER_STATUSES\.has/u);
  assert.match(source, /\[\.\.\.currentIds\]\.some\(id => !previousPendingOrderIds\.has\(id\)\)/u);
});

test("The sidebar badge and home KPI stay synchronized with a capped badge", () => {
  assert.match(source, /data-admin-pending-orders-count/u);
  assert.match(source, /stat-pending-orders/u);
  assert.match(source, /safeCount > 99 \? "99\+"/u);
  assert.match(source, /badge\.hidden = safeCount === 0/u);
});

test("Polling and focus refresh are automatic while sound requires a user gesture", () => {
  assert.match(source, /setInterval\([\s\S]*?60_000/u);
  assert.match(source, /windowRef\.addEventListener\("focus"/u);
  assert.match(source, /documentRef\.addEventListener\("pointerdown", unlockSound, \{ once: true, capture: true \}\)/u);
  assert.match(source, /AudioContextConstructor/u);
});
