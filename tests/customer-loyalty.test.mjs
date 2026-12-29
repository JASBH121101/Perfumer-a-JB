import test from "node:test";
import assert from "node:assert/strict";
import { generateCustomerCode, isValidCustomerCode } from "../src/domain/customer-codes.mjs";
import {
  normalizeCustomerCodeSearch,
  getCustomerInactivityDays,
  getCustomerReminderStage,
  buildCustomerReminderMessage,
  buildWhatsAppDraftUrl,
} from "../public/assets/customer-loyalty.mjs";

test("customer codes use the permanent JB- plus six random digit format", () => {
  const cryptoProvider = { getRandomValues(values) { values[0] = 847291; return values; } };
  assert.equal(generateCustomerCode({ cryptoProvider }), "JB-847291");
  assert.equal(isValidCustomerCode("jb-847291"), true);
  assert.equal(isValidCustomerCode("JB-84729"), false);
  assert.equal(isValidCustomerCode("JB-8472910"), false);
  const zeroProvider = { getRandomValues(values) { values[0] = 0; return values; } };
  assert.equal(generateCustomerCode({ cryptoProvider: zeroProvider }), "JB-000000");
});

test("customer code search ignores case, spaces and punctuation", () => {
  assert.equal(normalizeCustomerCodeSearch("JB-847291"), "JB847291");
  assert.equal(normalizeCustomerCodeSearch("jb 847291"), "JB847291");
  assert.equal(normalizeCustomerCodeSearch("847291"), "847291");
  assert.equal(normalizeCustomerCodeSearch("JB-84"), "JB84");
});

test("customer inactivity is calculated by calendar day, with 30/60/75/90 day stages", () => {
  const now = new Date(2026, 11, 28, 17, 30);
  assert.equal(getCustomerInactivityDays("2026-11-28", now), 30);
  assert.equal(getCustomerInactivityDays("2026-10-29", now), 60);
  assert.equal(getCustomerInactivityDays("2026-10-14", now), 75);
  assert.equal(getCustomerInactivityDays("2026-09-29", now), 90);
  assert.equal(getCustomerInactivityDays(null, now), null);
  assert.equal(getCustomerReminderStage(29), null);
  assert.equal(getCustomerReminderStage(30), "30");
  assert.equal(getCustomerReminderStage(60), "60");
  assert.equal(getCustomerReminderStage(75), "75");
  assert.equal(getCustomerReminderStage(90), "expired");
});

test("manual WhatsApp reminders are prefilled only and use Nicaraguan local phone normalization", () => {
  const customer = { fullName: "María López", phone: "8765-4321" };
  const message = buildCustomerReminderMessage(customer, "75");
  assert.match(message, /María/u);
  assert.match(message, /15 días/u);
  const url = buildWhatsAppDraftUrl(customer.phone, message);
  assert.match(url, /^https:\/\/wa\.me\/50587654321\?text=/u);
  assert.equal(buildWhatsAppDraftUrl("", message), null);
  assert.throws(() => buildCustomerReminderMessage(customer, "90"), /no es válido/u);
});
