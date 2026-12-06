import test from "node:test";
import assert from "node:assert/strict";
import {
  ANALYTICS_EVENT_TYPES,
  normalizeAnalyticsEvent,
  normalizeAnalyticsDateRange,
} from "../src/domain/jb-analytics.mjs";

const SESSION_ID = "123e4567-e89b-42d3-a456-426614174000";
const NOW = new Date("2026-12-06T12:00:00.000Z");
const ID = "223e4567-e89b-42d3-a456-426614174000";

test("analytics accepts only the documented first-party event types", () => {
  assert.deepEqual([...ANALYTICS_EVENT_TYPES].sort(), [
    "cart_add", "page_view", "product_click", "product_view", "whatsapp_click",
  ]);
  assert.throws(() => normalizeAnalyticsEvent({ type: "sale_confirmed", sessionId: SESSION_ID }), /tipo de evento/u);
});

test("normalizes a privacy-minimized page view and strips query strings", () => {
  const event = normalizeAnalyticsEvent(
    { type: "page_view", sessionId: SESSION_ID, pagePath: "/?utm_source=facebook&email=private@example.com" },
    {
      userAgent: "Mozilla/5.0 (Linux; Android 14; Mobile)",
      referer: "https://m.facebook.com/some/private/path?token=secret",
      origin: "https://perfumeria-jb.pages.dev",
      cf: { country: "ni", region: "Granada", city: "Granada" },
      now: NOW,
      idFactory: () => ID,
    },
  );
  assert.deepEqual(event, {
    id: ID,
    sessionId: SESSION_ID,
    eventType: "page_view",
    productId: null,
    pagePath: "/",
    trafficSource: "social",
    deviceType: "mobile",
    countryCode: "NI",
    region: "Granada",
    city: "Granada",
    contactChannel: null,
    createdAt: "2026-12-06T12:00:00.000Z",
  });
  assert.equal("ip" in event, false);
  assert.equal("userAgent" in event, false);
  assert.equal("referer" in event, false);
  assert.equal("coordinates" in event, false);
});

test("classifies source and device without storing raw browser metadata", () => {
  const event = normalizeAnalyticsEvent(
    { type: "whatsapp_click", sessionId: SESSION_ID, pagePath: "/producto/santal-33?source=private", contactChannel: "tigo" },
    {
      userAgent: "Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X)",
      referer: "https://perfumeria-jb.pages.dev/catalogo",
      origin: "https://perfumeria-jb.pages.dev",
      now: NOW,
      idFactory: () => ID,
    },
  );
  assert.equal(event.trafficSource, "internal");
  assert.equal(event.deviceType, "tablet");
  assert.equal(event.contactChannel, "Tigo");
  assert.equal(event.pagePath, "/producto/santal-33");

  const reducedAndroidTablet = normalizeAnalyticsEvent(
    { type: "page_view", sessionId: SESSION_ID },
    {
      userAgent: "Mozilla/5.0 (Linux; Android 14; K) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36",
      now: NOW,
      idFactory: () => ID,
    },
  );
  assert.equal(reducedAndroidTablet.deviceType, "tablet");

  const androidPhone = normalizeAnalyticsEvent(
    { type: "page_view", sessionId: SESSION_ID },
    {
      userAgent: "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/131.0.0.0 Mobile Safari/537.36",
      now: NOW,
      idFactory: () => ID,
    },
  );
  assert.equal(androidPhone.deviceType, "mobile");
});

test("classifies WhatsApp referrals as a distinct traffic source", () => {
  const event = normalizeAnalyticsEvent(
    { type: "page_view", sessionId: SESSION_ID },
    { referer: "https://wa.me/50588880000", origin: "https://perfumeria-jb.pages.dev", now: NOW, idFactory: () => ID },
  );
  assert.equal(event.trafficSource, "whatsapp");
});

test("validates product references, session UUIDs and contact-channel normalization", () => {
  assert.throws(
    () => normalizeAnalyticsEvent({ type: "product_view", sessionId: SESSION_ID }, { now: NOW }),
    /producto válido/u,
  );
  assert.throws(
    () => normalizeAnalyticsEvent({ type: "page_view", sessionId: "not-a-uuid" }, { now: NOW }),
    /sesión/u,
  );
  const event = normalizeAnalyticsEvent(
    { type: "whatsapp_click", sessionId: SESSION_ID, contactChannel: "WhatsApp Business" },
    { now: NOW, idFactory: () => ID },
  );
  assert.equal(event.contactChannel, "Otro");
});

test("rejects external paths and invalid event payloads", () => {
  const event = normalizeAnalyticsEvent(
    { type: "page_view", sessionId: SESSION_ID, pagePath: "https://malicious.example/steal" },
    { now: NOW, idFactory: () => ID },
  );
  assert.equal(event.pagePath, "/");
  assert.throws(() => normalizeAnalyticsEvent([], { now: NOW }), /evento de analítica/u);
});

test("normalizes the default rolling 30-day reporting window", () => {
  const range = normalizeAnalyticsDateRange({}, NOW);
  assert.equal(range.from, "2026-11-07");
  assert.equal(range.to, "2026-12-06");
  assert.equal(range.fromInclusive, "2026-11-07T06:00:00.000Z");
  assert.equal(range.toExclusive, "2026-12-07T06:00:00.000Z");
});

test("analytics date windows follow Nicaragua calendar days and UTC boundaries", () => {
  // 04:30Z on December 6 is still 22:30 on December 5 in Managua.
  const now = new Date("2026-12-06T04:30:00.000Z");
  const range = normalizeAnalyticsDateRange({}, now);
  assert.equal(range.from, "2026-11-06");
  assert.equal(range.to, "2026-12-05");
  assert.equal(range.fromInclusive, "2026-11-06T06:00:00.000Z");
  assert.equal(range.toExclusive, "2026-12-06T06:00:00.000Z");

  const oneDay = normalizeAnalyticsDateRange({
    from: "2026-12-05",
    to: "2026-12-05",
  }, now);
  assert.equal(oneDay.fromInclusive, "2026-12-05T06:00:00.000Z");
  assert.equal(oneDay.toExclusive, "2026-12-06T06:00:00.000Z");
  assert.throws(() => normalizeAnalyticsDateRange({ to: "2026-12-06" }, now), /período/u);
});

test("rejects malformed, reversed, and future analytics date ranges", () => {
  assert.throws(() => normalizeAnalyticsDateRange({ from: "2026-13-01" }, NOW), /período/u);
  assert.throws(() => normalizeAnalyticsDateRange({ from: "2026-12-06", to: "2026-12-01" }, NOW), /período/u);
  assert.throws(() => normalizeAnalyticsDateRange({ to: "2026-12-07" }, NOW), /período/u);
});
