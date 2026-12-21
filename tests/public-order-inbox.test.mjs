import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const worker = readFileSync(new URL("../src/worker/index.mjs", import.meta.url), "utf8");
const orderRepository = readFileSync(new URL("../src/platform/postgres-public-order-repository.mjs", import.meta.url), "utf8");
const reservationRepository = readFileSync(new URL("../src/platform/postgres-inventory-reservation-repository.mjs", import.meta.url), "utf8");
const adminHtml = readFileSync(new URL("../public/admin/index.html", import.meta.url), "utf8");
const adminNavigation = readFileSync(new URL("../public/assets/admin-navigation.js", import.meta.url), "utf8");
const adminModule = readFileSync(new URL("../public/assets/admin-public-orders.js", import.meta.url), "utf8");
const audit = readFileSync(new URL("../scripts/audit-admin-mobile-functional.mjs", import.meta.url), "utf8");
const preview = readFileSync(new URL("../scripts/performance-preview-server.mjs", import.meta.url), "utf8");

test("admin public order inbox exposes authenticated list, detail and same-origin status routes", () => {
  assert.ok(worker.includes('pathname === "/api/admin/public-orders" && request.method === "GET"'));
  assert.ok(worker.includes("publicOrderDetailMatch && request.method === \"GET\""));
  assert.ok(worker.includes("publicOrderStatusMatch && request.method === \"PATCH\""));
  assert.ok(worker.includes("assertSameOrigin(request, url, env)"));
  assert.ok(orderRepository.includes("async listOrders({ limit = 50, status = null } = {})"));
  assert.ok(orderRepository.includes("async transitionOrder(orderId, input = {})"));
  assert.ok(orderRepository.includes("INSERT INTO public_order_events"));
});

test("acceptance creates the inventory reservation atomically and protects delivery/cancellation", () => {
  assert.ok(reservationRepository.includes("async acceptOrderWithReservation(orderId"));
  assert.ok(reservationRepository.includes("UPDATE public_orders SET status = 'accepted'"));
  assert.ok(reservationRepository.includes("INSERT INTO inventory_reservations"));
  assert.ok(worker.includes("inventory_commit_required"));
  assert.ok(worker.includes("inventory_release_required"));
  assert.ok(worker.includes("return_pending_required"));
});

test("Admin includes the orders module, customer detail, event history and verified return controls", () => {
  assert.ok(adminHtml.includes('data-admin-nav="orders"'));
  assert.ok(adminHtml.includes('data-admin-panel="orders"'));
  assert.ok(adminHtml.includes('id="public-order-detail"'));
  assert.ok(adminHtml.includes('admin-public-orders.js'));
  assert.ok(adminNavigation.includes('"orders"'));
  assert.ok(adminModule.includes("jb:admin-session-ready"));
  assert.ok(adminModule.includes("readAdminSessionToken"));
  assert.ok(adminModule.includes("verificationReference"));
  assert.ok(adminModule.includes("return-pending"));
  assert.ok(adminModule.includes("inventory-reservations/"));
});

test("Admin mobile audit covers persisted request, atomic acceptance and verified inventory return", () => {
  assert.ok(audit.includes("/api/public/orders"));
  assert.ok(audit.includes("qa-admin-inbox-order-20261208-001"));
  assert.ok(audit.includes('await fillPerfume("QA Admin Inbox Product");'));
  assert.ok(audit.includes('await navigateModule("security");\n  await openOperationView("security","account");'));
  assert.ok(audit.includes('/QA Admin Inbox Product/u'));
  assert.ok(audit.includes("items:[{productId,quantity:1}]"));
  assert.ok(audit.includes("Accepting a public order atomically"));
  assert.ok(audit.includes("QA-RETURN-VERIFIED-001"));
  assert.ok(audit.includes("No unexpected public API writes") || audit.includes("allowedSyntheticWrite"));
});


test("QA preview simulates the public order inbox and reservation lifecycle without external persistence", () => {
  for (const marker of [
    'pathname === "/api/public/orders"',
    'pathname === "/api/admin/public-orders"',
    'publicOrderDetailMatch',
    'syntheticPublicOrderStatusMatch',
    'syntheticReservationActionMatch',
    'action === "restock" ? "Devolución física verificada y repuesta"',
    'syntheticPublicOrders',
    'syntheticReservationSequence',
    'reservation_commit',
    'order_return',
    'isSyntheticAdminRequest(request)',
  ]) assert.ok(preview.includes(marker), "Missing isolated QA preview behavior: " + marker);
  assert.match(preview, /syntheticPublicOrders = \[\]/u, "Preview reset must clear prior synthetic requests");
  assert.match(audit, /await openProductsView\(\);[\s\S]*?data-edit="qa-product-1"/u);
});
