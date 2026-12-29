import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createCatalogApplication } from "../src/application/catalog-application.mjs";

function memoryRepository() {
  const state = { customers: [] };
  return {
    state,
    async listProducts() { return []; },
    async listCategories() { return []; },
    async listEnabledCurrencies() { return []; },
    async listFieldDefinitions() { return []; },
    async getCatalogSettings() { return { primaryCurrency: "NIO", photosEnabled: true }; },
    async listBusinessContacts() { return []; },
    async listCustomers() { return structuredClone(state.customers); },
    async saveCustomer(customer) {
      const index = state.customers.findIndex(item => item.id === customer.id);
      if (index < 0) state.customers.push(structuredClone(customer));
      else state.customers[index] = structuredClone(customer);
      return structuredClone(customer);
    },
    async setCustomerActive(id, isActive) {
      const customer = state.customers.find(item => item.id === id);
      if (!customer) return null;
      customer.isActive = isActive;
      return structuredClone(customer);
    },
  };
}

test("Customer application creates and normalizes validated customer details", async () => {
  const repository = memoryRepository();
  const app = createCatalogApplication({ repository, idFactory: () => "customer-1" });
  const customer = await app.saveCustomer({
    fullName: "  María   López  ",
    phone: "+505 8765-4321",
    email: "MARIA@example.com",
    notes: "Cliente de Granada",
  });
  assert.deepEqual(customer, {
    id: "customer-1",
    fullName: "María López",
    phone: "+50587654321",
    email: "maria@example.com",
    notes: "Cliente de Granada",
    isActive: true,
  });
  assert.equal((await app.listCustomers()).length, 1);
});

test("Customer application rejects invalid names, phone numbers, email addresses and oversized notes", async () => {
  const app = createCatalogApplication({ repository: memoryRepository(), idFactory: () => "customer-1" });
  const valid = { fullName: "María López" };
  await assert.rejects(() => app.saveCustomer({ ...valid, fullName: "A" }), /nombre debe contener/u);
  await assert.rejects(() => app.saveCustomer({ ...valid, phone: "1234" }), /teléfono debe contener/u);
  await assert.rejects(() => app.saveCustomer({ ...valid, phone: "87AB4321" }), /teléfono debe contener/u);
  await assert.rejects(() => app.saveCustomer({ ...valid, email: "not-an-email" }), /correo electrónico/u);
  await assert.rejects(() => app.saveCustomer({ ...valid, notes: "x".repeat(501) }), /500 caracteres/u);
});

test("Customer application updates existing records and permits reversible deactivation", async () => {
  const repository = memoryRepository();
  const app = createCatalogApplication({ repository, idFactory: () => "customer-1" });
  const original = await app.saveCustomer({ fullName: "María López" });
  const updated = await app.saveCustomer({ id: original.id, fullName: "María López García", isActive: true });
  assert.equal(updated.id, original.id);
  assert.equal(updated.fullName, "María López García");
  assert.equal((await app.setCustomerActive(original.id, false)).isActive, false);
  assert.equal((await app.listCustomers()).length, 1, "deactivation must preserve the customer record");
  assert.equal(await app.setCustomerActive("missing", false), null);
  await assert.rejects(() => app.saveCustomer({ id: "missing", fullName: "No existe" }), /ya no existe/u);
});

test("Customer migration creates a reversible directory without writing credit balances", async () => {
  const sql = await readFile(new URL("../migrations/0006_credit_customers.sql", import.meta.url), "utf8");
  assert.match(sql, /CREATE TABLE IF NOT EXISTS customers/u);
  assert.match(sql, /full_name TEXT NOT NULL/u);
  assert.match(sql, /is_active SMALLINT NOT NULL DEFAULT 1 CHECK \(is_active IN \(0, 1\)\)/u);
  assert.match(sql, /idx_customers_active_name/u);
  assert.match(sql, /idx_customers_phone/u);
  assert.match(sql, /no credit sales or balances are written here/u);
});

test("Customer module is linked to dashboard and authenticated admin API routes", async () => {
  const html = await readFile(new URL("../public/admin/index.html", import.meta.url), "utf8");
  const navigation = await readFile(new URL("../public/assets/admin-navigation.js", import.meta.url), "utf8");
  const script = await readFile(new URL("../public/assets/admin-v2.js", import.meta.url), "utf8");
  const worker = await readFile(new URL("../src/worker/index.mjs", import.meta.url), "utf8");
  assert.match(navigation, /"credits"/u);
  assert.match(html, /data-admin-nav="credits"/u);
  assert.match(html, /data-admin-panel="credits"/u);
  assert.match(html, /id="dashboard-active-customers"/u);
  assert.match(script, /api\("\/api\/admin\/customers"\)/u);
  assert.match(worker, /\/api\/admin\/customers/u);
  assert.match(html, /id="customer-loyalty-reminders-list"/u);
  assert.match(script, /buildWhatsAppDraftUrl/u);
  assert.match(script, /normalizeCustomerCodeSearch/u);
  assert.match(html, /La ganancia se calcula una vez sobre la venta neta/u);
  assert.match(html, /Los recordatorios de WhatsApp se preparan manualmente y solo se envían cuando vos los confirmás/u);
});
