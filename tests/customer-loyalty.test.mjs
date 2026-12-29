import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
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
  assert.match(buildCustomerReminderMessage(customer, "75", 80), /10 días/u);
  const url = buildWhatsAppDraftUrl(customer.phone, message);
  assert.match(url, /^https:\/\/wa\.me\/50587654321\?text=/u);
  assert.equal(buildWhatsAppDraftUrl("", message), null);
  assert.throws(() => buildCustomerReminderMessage(customer, "90"), /no es válido/u);
});

test("customer-code migration backfills existing customers and enforces permanent unique format", async () => {
  const migration = await readFile(new URL("../migrations/0046_customer_loyalty_codes.sql", import.meta.url), "utf8");
  const repository = await readFile(new URL("../src/platform/postgres-catalog-repository.mjs", import.meta.url), "utf8");
  assert.match(migration, /ADD COLUMN IF NOT EXISTS customer_code TEXT/u);
  assert.match(migration, /WHERE customer_code IS NULL/u);
  assert.match(migration, /SET NOT NULL/u);
  assert.match(migration, /CREATE UNIQUE INDEX IF NOT EXISTS idx_customers_customer_code/u);
  assert.match(migration, /CREATE TABLE IF NOT EXISTS customer_code_registry/u);
  assert.match(migration, /ON DELETE SET NULL/u);
  assert.match(repository, /INSERT INTO customer_code_registry/u);
  assert.match(repository, /this\.db\.batch\(\[/u);
  assert.match(migration, /\^JB-\[0-9\]\{6\}\$/u);
  assert.match(repository, /customerCode: String\(row\.customer_code \?\? ""\)/u);
  assert.match(repository, /SELECT MAX\(so\.sold_at\).*FROM sales_orders/u);
  assert.match(repository, /this\.customerCodeFactory\(\)/u);
  const updateBlock = repository.slice(repository.indexOf("if (existing) {"), repository.indexOf("} else {", repository.indexOf("if (existing) {")));
  assert.doesNotMatch(updateBlock, /customer_code\s*=/u, "editing a customer must not replace its code");
});

test("customer directory exposes permanent codes, flexible search and manual-only WhatsApp actions", async () => {
  const html = await readFile(new URL("../public/admin/index.html", import.meta.url), "utf8");
  const script = await readFile(new URL("../public/assets/admin-v2.js", import.meta.url), "utf8");
  assert.match(html, /customer-loyalty\.css/u);
  assert.match(html, /Buscar clientes por nombre, teléfono, correo o código/u);
  assert.match(html, /El sistema nunca los envía automáticamente/u);
  assert.match(script, /codeWithoutPrefix = code\.replace\(\/\^JB\/u, ""\)/u);
  assert.match(script, /Preparar WhatsApp/u);
  assert.match(script, /target="_blank" rel="noopener noreferrer"/u);
});
