import test from "node:test";
import assert from "node:assert/strict";
import {
  DELIVERY_STATUSES,
  DELIVERY_TRANSITIONS,
  DeliveryRuleError,
  normalizeDeliveryCarrier,
  normalizeDeliveryZone,
  resolveDeliveryQuote,
  transitionDelivery,
  isDeliveryTerminal,
} from "../src/domain/order-deliveries.mjs";
import { readFile } from "node:fs/promises";

const zoneInput = () => ({
  name: "Granada",
  coverage: ["Granada", "Diriá", "Diriomo"],
  active: true,
  rates: [
    { currencyCode: "NIO", amountMinor: 5000 },
    { currencyCode: "USD", amountMinor: 200 },
  ],
});

test("delivery zones normalize coverage and retain independent rates per currency", () => {
  const zone = normalizeDeliveryZone(zoneInput());
  assert.deepEqual(zone.coverage, ["Granada", "Diriá", "Diriomo"]);
  assert.deepEqual(zone.rates, [
    { currencyCode: "NIO", amountMinor: 5000 },
    { currencyCode: "USD", amountMinor: 200 },
  ]);
  assert.equal(zone.active, true);
  assert.throws(() => normalizeDeliveryZone({ ...zoneInput(), coverage: ["Granada", " granada "] }), /unique/u);
  assert.throws(() => normalizeDeliveryZone({ ...zoneInput(), rates: [{ currencyCode: "NIO", amountMinor: -1 }] }), /safe integer/u);
});

test("delivery area matching is normalized but does not infer unconfigured destinations", () => {
  const zone = { id: "zone-1", ...normalizeDeliveryZone(zoneInput()) };
  const quote = resolveDeliveryQuote({ destinationArea: " granada " }, { zone, orderCurrencyCode: "NIO" });
  assert.equal(quote.quotedFeeMinor, 5000);
  assert.equal(quote.zoneId, "zone-1");
  assert.equal(quote.currencyCode, "NIO");
  assert.throws(
    () => resolveDeliveryQuote({ destinationArea: "Managua" }, { zone, orderCurrencyCode: "NIO" }),
    error => error instanceof DeliveryRuleError && error.code === "delivery_manual_quote_required",
  );
  const usdQuote = resolveDeliveryQuote({ destinationArea: "Granada" }, { zone, orderCurrencyCode: "USD" });
  assert.equal(usdQuote.quotedFeeMinor, 200);
  assert.throws(
    () => resolveDeliveryQuote({ destinationArea: "Granada" }, { zone, orderCurrencyCode: "EUR" }),
    error => error instanceof DeliveryRuleError && error.code === "delivery_manual_quote_required",
  );
});

test("manual quotes require an explicit amount and reason and never convert currencies", () => {
  const zone = { id: "zone-1", ...normalizeDeliveryZone(zoneInput()) };
  assert.throws(
    () => resolveDeliveryQuote({ destinationArea: "Managua", manualQuote: true, quotedFeeMinor: 900 }, { zone, orderCurrencyCode: "NIO" }),
    /reason/u,
  );
  const quote = resolveDeliveryQuote({
    destinationArea: "Managua",
    manualQuote: true,
    quotedFeeMinor: 12345,
    manualQuoteReason: "Tarifa confirmada manualmente con operador",
  }, { zone, orderCurrencyCode: "NIO" });
  assert.equal(quote.quotedFeeMinor, 12345);
  assert.equal(quote.zoneId, null);
  assert.equal(quote.zoneNameSnapshot, "Cotización manual");
  assert.equal(quote.currencyCode, "NIO");
  assert.equal(quote.manualQuote, true);
});

test("pickup quotes use zero delivery cost and do not require an address or zone", () => {
  const quote = resolveDeliveryQuote({ deliveryMethod: "pickup" }, { zone: null, carrier: null, orderCurrencyCode: "NIO" });
  assert.equal(quote.deliveryMethod, "pickup");
  assert.equal(quote.destinationArea, "Recogida en punto acordado");
  assert.equal(quote.quotedFeeMinor, 0);
  assert.equal(quote.zoneNameSnapshot, "Recogida");
});

test("carrier configuration accepts a complete bounded day range only", () => {
  const carrier = normalizeDeliveryCarrier({
    name: "Operador local",
    active: true,
    estimatedMinDays: 1,
    estimatedMaxDays: 3,
  });
  assert.deepEqual([carrier.estimatedMinDays, carrier.estimatedMaxDays], [1, 3]);
  assert.throws(() => normalizeDeliveryCarrier({ name: "Operador local", estimatedMinDays: 4, estimatedMaxDays: 2 }), /range/u);
  assert.throws(() => normalizeDeliveryCarrier({ name: "Operador local", estimatedMinDays: 1 }), /range/u);
});

test("delivery lifecycle rejects illegal transitions and requires safe public messages", () => {
  const initial = { id: "delivery-1", status: "quoted", events: [] };
  const assigned = transitionDelivery(initial, {
    toStatus: "assigned",
    actor: { type: "admin", id: "owner" },
    reason: "Operador asignado",
    publicMessage: "Entrega asignada al operador",
    isPublic: true,
  }, {
    idFactory: () => "event-1",
    clock: () => new Date("2026-12-08T23:00:00.000Z"),
  });
  assert.equal(assigned.status, "assigned");
  assert.equal(assigned.events[0].sequence, 1);
  assert.equal(assigned.events[0].isPublic, true);
  assert.throws(() => transitionDelivery(initial, { toStatus: "delivered", actor: { type: "admin" } }), /Invalid delivery transition/u);
  assert.throws(() => transitionDelivery(initial, {
    toStatus: "assigned", actor: { type: "admin" }, isPublic: true,
  }), /public message/u);
  assert.throws(() => transitionDelivery(initial, {
    toStatus: "assigned", actor: { type: "customer" },
  }), /admin or system/u);
});

test("delivery statuses and terminal states remain explicit", () => {
  assert.deepEqual(DELIVERY_STATUSES, Object.keys(DELIVERY_TRANSITIONS));
  assert.equal(isDeliveryTerminal("delivered"), true);
  assert.equal(isDeliveryTerminal("returned"), true);
  assert.equal(isDeliveryTerminal("quoted"), false);
  assert.throws(() => isDeliveryTerminal("unknown"), /Unknown/u);
});

test("delivery migration stores snapshots and public events without customer PII fields", async () => {
  const migration = await readFile(new URL("../migrations/0024_order_deliveries.sql", import.meta.url), "utf8");
  assert.match(migration, /CREATE TABLE IF NOT EXISTS delivery_zones/u);
  assert.match(migration, /CREATE TABLE IF NOT EXISTS delivery_zone_rates/u);
  assert.match(migration, /CREATE TABLE IF NOT EXISTS delivery_carriers/u);
  assert.match(migration, /CREATE TABLE IF NOT EXISTS order_deliveries/u);
  assert.match(migration, /tracking_reference TEXT NOT NULL UNIQUE/u);
  assert.match(migration, /zone_name_snapshot TEXT NOT NULL/u);
  assert.match(migration, /quoted_fee_minor BIGINT NOT NULL/u);
  assert.match(migration, /CREATE TABLE IF NOT EXISTS delivery_events/u);
  assert.match(migration, /is_public BOOLEAN NOT NULL/u);
  assert.doesNotMatch(migration, /customer_phone|delivery_address|customer_email/u);
});

test("pickup can be marked delivered after preparation without a courier dispatch", () => {
  const preparing = {
    id: "pickup-1",
    deliveryMethod: "pickup",
    status: "preparing",
    events: [],
  };
  const delivered = transitionDelivery(preparing, {
    toStatus: "delivered",
    actor: { type: "admin", id: "owner" },
    reason: "Cliente retiró el pedido",
    publicMessage: "Tu pedido fue entregado en el punto acordado.",
    isPublic: true,
  }, {
    idFactory: () => "pickup-event-1",
    clock: () => new Date("2026-12-08T23:10:00.000Z"),
  });
  assert.equal(delivered.status, "delivered");
  assert.equal(delivered.events[0].toStatus, "delivered");
});

test("Worker exposes authenticated delivery management and privacy-limited public tracking", async () => {
  const worker = await readFile(new URL("../src/worker/index.mjs", import.meta.url), "utf8");
  const adminClient = await readFile(new URL("../public/assets/admin-public-orders.js", import.meta.url), "utf8");
  assert.match(worker, /\/api\/admin\/delivery-zones/u);
  assert.match(worker, /\/api\/admin\/delivery-carriers/u);
  assert.ok(worker.includes("orderDeliveryQuoteMatch = pathname.match("));
  assert.ok(worker.includes("deliveryStatusMatch = pathname.match("));
  assert.match(worker, /\/api\/public\/deliveries\/track/u);
  assert.match(worker, /body\.toStatus === "delivered" && reservation\?\.status !== "committed"/u);
  assert.match(worker, /body\.toStatus === "return_pending" && reservation\?\.status !== "return_pending"/u);
  assert.match(worker, /body\.toStatus === "returned" && reservation\?\.status !== "restocked"/u);
  assert.match(worker, /delivery_quote_required/u);
  assert.match(worker, /delivery_dispatch_required/u);
  assert.match(worker, /delivery_completion_required/u);
  assert.match(worker, /body\.toStatus === "in_transit" && delivery\?\.status !== "dispatched"/u);
  assert.match(worker, /body\.toStatus === "delivered" && delivery\?\.status !== "delivered"/u);
  assert.match(worker, /checkPublicOrderRateLimit\(request, env \|\| \{\}\)/u);
  const trackingStart = worker.indexOf("const publicTrackingMatch");
  const trackingEnd = worker.indexOf('if (url.pathname === "/api/advisor/fragrance"', trackingStart);
  const trackingHandler = worker.slice(trackingStart, trackingEnd);
  assert.ok(trackingStart >= 0 && trackingEnd > trackingStart);
  assert.match(trackingHandler, /trackingReference: delivery\.trackingReference/u);
  assert.doesNotMatch(trackingHandler, /customerPhone|customerEmail|deliveryAddress|\.customer\./u);
  assert.match(adminClient, /\/api\/admin\/public-orders\/.*\/delivery/u);
  assert.match(adminClient, /delivery-status-form/u);
  assert.match(adminClient, /seguimiento/u);
});

test("delivery quote rejects unsupported delivery methods and non-boolean manual flags", () => {
  assert.throws(
    () => resolveDeliveryQuote({ deliveryMethod: "drone", destinationArea: "Granada" }, { zone: null, orderCurrencyCode: "NIO" }),
    /Delivery method/u,
  );
  assert.throws(
    () => resolveDeliveryQuote({ destinationArea: "Granada", manualQuote: "yes" }, { zone: null, orderCurrencyCode: "NIO" }),
    /boolean/u,
  );
});

test("public delivery event messages reject phone numbers and email addresses", () => {
  const delivery = { id: "delivery-2", status: "quoted", events: [] };
  const base = { toStatus: "assigned", actor: { type: "admin" }, isPublic: true };
  assert.throws(() => transitionDelivery(delivery, {
    ...base, publicMessage: "Contactame al +505 8888-1234 para coordinar",
  }), /phone numbers or email/u);
  assert.throws(() => transitionDelivery(delivery, {
    ...base, publicMessage: "Escribí a cliente@example.com",
  }), /phone numbers or email/u);
  assert.throws(() => transitionDelivery(delivery, {
    toStatus: "assigned", actor: { type: "admin" }, publicMessage: "Tu entrega está en camino", isPublic: "true",
  }), /visibility must be a boolean/u);
});

test("Admin delivery settings exposes zone and carrier CRUD while preserving inactive records", async () => {
  const moduleSource = await readFile(new URL("../public/assets/admin-delivery-settings.js", import.meta.url), "utf8");
  const ordersSource = await readFile(new URL("../public/assets/admin-public-orders.js", import.meta.url), "utf8");
  const adminHtml = await readFile(new URL("../public/admin/index.html", import.meta.url), "utf8");
  assert.match(moduleSource, /delivery-zones/u);
  assert.match(moduleSource, /delivery-carriers/u);
  assert.match(moduleSource, /method: id \? "PATCH" : "POST"/u);
  assert.match(moduleSource, /form\.dataset\.editActive === "true"/u);
  assert.match(moduleSource, /active: !item\.active/u);
  assert.match(moduleSource, /data-zone-action/u);
  assert.match(moduleSource, /data-carrier-action/u);
  assert.match(moduleSource, /deliverySettings/u);
  assert.match(ordersSource, /deliverySettings\.zones\.filter/u);
  assert.match(ordersSource, /deliverySettings\.carriers\.filter/u);
  assert.ok(ordersSource.includes("admin-delivery-settings.js?v=20261209-delivery-settings-v7"));
  assert.match(ordersSource, /Costo de entrega/u);
  assert.match(ordersSource, /Total estimado/u);
  assert.ok(
    ordersSource.indexOf("await deliverySettings.load({ force: true });") < ordersSource.indexOf("renderDetail(currentOrder, currentReservation, currentDelivery);"),
    "Delivery zones and carriers must load before rendering the order quote form",
  );
  assert.match(ordersSource, /quoteLines\.join/u);
  assert.match(ordersSource, /awaiting_customer_acceptance.*return Boolean\(delivery\)/u);
  assert.match(ordersSource, /value === "in_transit".*delivery\?\.status === "dispatched"/u);
  assert.match(ordersSource, /value === "delivered".*delivery\?\.status === "delivered"/u);
  assert.match(adminHtml, /id="delivery-zone-form"/u);
  assert.match(adminHtml, /id="delivery-carrier-form"/u);
  assert.match(adminHtml, /id="delivery-settings"/u);
});


test("Dynamically rendered public-order status forms submit through their own handler after detail replacement", async () => {
  const ordersSource = await readFile(new URL("../public/assets/admin-public-orders.js", import.meta.url), "utf8");
  const formCreate = ordersSource.indexOf('form.id = "public-order-status-form"');
  const directHandler = ordersSource.indexOf('form.addEventListener("submit"', formCreate);
  const transition = ordersSource.indexOf("await transitionOrder(form)", directHandler);
  assert.ok(formCreate >= 0, "The order detail must render the status form");
  assert.ok(directHandler > formCreate, "The dynamically created status form must own its submit listener");
  assert.ok(transition > directHandler, "The direct handler must execute the validated status transition");
  assert.match(ordersSource.slice(directHandler, transition + 100), /event\.preventDefault\(\)/u);
  assert.match(ordersSource.slice(directHandler, transition + 100), /event\.stopPropagation\(\)/u);
  assert.doesNotMatch(ordersSource, /if \(event\.target\.id === "public-order-status-form"\)/u);
});
