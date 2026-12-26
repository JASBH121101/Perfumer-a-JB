import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  DEFAULT_AFTER_SALES_POLICY,
  normalizeAfterSalesPolicy,
} from "../src/domain/after-sales-policy.mjs";
import { PostgresAfterSalesPolicyRepository } from "../src/platform/postgres-after-sales-policy-repository.mjs";

test("after-sales policy defaults to a private draft with no invented legal terms", () => {
  assert.deepEqual(normalizeAfterSalesPolicy(), DEFAULT_AFTER_SALES_POLICY);
  assert.equal(normalizeAfterSalesPolicy().isPublished, false);
});

test("after-sales policy validates optional day windows and bounded terms", () => {
  const policy = normalizeAfterSalesPolicy({
    returnWindowDays: "7",
    returnTerms: "Producto sin uso y con empaque.",
    exchangeWindowDays: "",
    exchangeTerms: "",
    warrantyWindowDays: 30,
    warrantyTerms: "Defectos de fabricación.",
    contactInstructions: "Contactanos por WhatsApp.",
  });
  assert.equal(policy.returnWindowDays, 7);
  assert.equal(policy.exchangeWindowDays, null);
  assert.equal(policy.warrantyWindowDays, 30);
  assert.throws(() => normalizeAfterSalesPolicy({ returnWindowDays: 0 }), /1 y 365/u);
  assert.throws(() => normalizeAfterSalesPolicy({ exchangeWindowDays: 366 }), /1 y 365/u);
  assert.throws(() => normalizeAfterSalesPolicy({ warrantyWindowDays: 1.5 }), /1 y 365/u);
  assert.throws(() => normalizeAfterSalesPolicy({ returnTerms: "x".repeat(1501) }), /1500/u);
});

test("published after-sales policy requires conditions for each category", () => {
  assert.throws(() => normalizeAfterSalesPolicy({ isPublished: true }), /devoluciones/u);
  const policy = normalizeAfterSalesPolicy({
    isPublished: true,
    returnTerms: "Condiciones de devolución.",
    exchangeTerms: "Condiciones de cambios.",
    warrantyTerms: "Condiciones de garantía.",
  });
  assert.equal(policy.isPublished, true);
  assert.throws(() => normalizeAfterSalesPolicy({ isPublished: "true" }), /verdadero o falso/u);
});

class PolicyDatabase {
  constructor(row = null) { this.row = row; this.statements = []; }
  prepare(sql) {
    const database = this;
    let values = [];
    return {
      bind(...args) { values = args; return this; },
      async first() {
        database.statements.push({ sql, values });
        if (sql.includes("INSERT INTO storefront_after_sales_policy")) {
          const [returnDays, returnTerms, exchangeDays, exchangeTerms, warrantyDays, warrantyTerms,
            contactInstructions, isPublished, updatedBy, updatedAt] = values;
          database.row = {
            return_window_days: returnDays, return_terms: returnTerms,
            exchange_window_days: exchangeDays, exchange_terms: exchangeTerms,
            warranty_window_days: warrantyDays, warranty_terms: warrantyTerms,
            contact_instructions: contactInstructions, is_published: isPublished,
            updated_by: updatedBy, updated_at: updatedAt,
          };
          return database.row;
        }
        if (sql.includes("is_published = TRUE") && database.row?.is_published !== true) return null;
        return database.row;
      },
    };
  }
}

test("after-sales policy repository keeps drafts private and returns published policy only", async () => {
  const database = new PolicyDatabase({
    return_window_days: 7, return_terms: "Devolución con empaque.",
    exchange_window_days: 10, exchange_terms: "Cambio sujeto a revisión.",
    warranty_window_days: 30, warranty_terms: "Garantía por defectos.",
    contact_instructions: "Escribinos por WhatsApp.", is_published: false,
    updated_at: "2026-12-09T12:00:00.000Z",
  });
  const repository = new PostgresAfterSalesPolicyRepository(database);
  assert.equal(await repository.getPublicPolicy(), null);
  const adminPolicy = await repository.getAdminPolicy();
  assert.equal(adminPolicy.returnWindowDays, 7);
  database.row.is_published = true;
  assert.equal((await repository.getPublicPolicy()).isPublished, true);
  assert.match(database.statements.at(-1).sql, /is_published = TRUE/u);
});

test("after-sales policy repository saves one normalized record with actor and server timestamp", async () => {
  const database = new PolicyDatabase();
  const repository = new PostgresAfterSalesPolicyRepository(database, {
    clock: () => new Date("2026-12-09T12:00:00.000Z"),
  });
  const saved = await repository.savePolicy({
    returnWindowDays: 7, returnTerms: "Devolución con empaque.",
    exchangeWindowDays: 10, exchangeTerms: "Cambio sujeto a revisión.",
    warrantyWindowDays: 30, warrantyTerms: "Garantía por defectos.",
    contactInstructions: "Escribinos por WhatsApp.", isPublished: true,
  }, { actorId: "admin-1" });
  assert.equal(saved.isPublished, true);
  assert.equal(saved.updatedAt, "2026-12-09T12:00:00.000Z");
  const statement = database.statements[0];
  assert.match(statement.sql, /ON CONFLICT \(id\) DO UPDATE/u);
  assert.equal(statement.values[8], "admin-1");
});

test("after-sales policy migration constrains terms, windows and single active record", async () => {
  const migration = await readFile(new URL("../migrations/0026_storefront_after_sales_policy.sql", import.meta.url), "utf8");
  assert.match(migration, /PRIMARY KEY DEFAULT 1 CHECK \(id = 1\)/u);
  assert.match(migration, /return_window_days BETWEEN 1 AND 365/u);
  assert.match(migration, /exchange_window_days BETWEEN 1 AND 365/u);
  assert.match(migration, /warranty_window_days BETWEEN 1 AND 365/u);
  assert.match(migration, /is_published BOOLEAN NOT NULL DEFAULT FALSE/u);
});

test("after-sales policy routes keep editing private and public response limited to published policy", async () => {
  const worker = await readFile(new URL("../src/worker/index.mjs", import.meta.url), "utf8");
  const adminGuard = worker.indexOf("const session = await requireAdmin(request, database, now)");
  const adminRoute = worker.indexOf('if (pathname === "/api/admin/after-sales-policy" && request.method === "PUT")');
  const publicRoute = worker.indexOf('if (url.pathname === "/api/public/after-sales-policy" && request.method === "GET")');
  assert.ok(adminRoute > adminGuard);
  assert.ok(publicRoute > 0 && publicRoute < worker.indexOf('if (url.pathname.startsWith("/api/admin/"))'));
  assert.match(worker.slice(adminRoute, adminRoute + 350), /assertSameOrigin\(request, url, env\)/u);
});

test("Admin editor and public page expose the policy without embedding customer data", async () => {
  const admin = await readFile(new URL("../public/admin/index.html", import.meta.url), "utf8");
  const adminScript = await readFile(new URL("../public/assets/admin-after-sales-policy.js", import.meta.url), "utf8");
  const publicPage = await readFile(new URL("../public/politicas-posventa.html", import.meta.url), "utf8");
  const publicScript = await readFile(new URL("../public/assets/after-sales-policy-public.js", import.meta.url), "utf8");
  assert.match(admin, /id="after-sales-policy-form"/u);
  assert.match(adminScript, /api\/admin\/after-sales-policy/u);
  assert.match(publicPage, /<h1>Cambios, devoluciones y garantía<\/h1>/u);
  assert.match(publicScript, /public\/after-sales-policy/u);
  assert.match(publicScript, /textContent/u);
  assert.doesNotMatch(publicScript, /innerHTML/u);
});


test("public after-sales page contains the MAISON JB policy as an offline-safe fallback", async () => {
  const publicPage = await readFile(new URL("../public/politicas-posventa.html", import.meta.url), "utf8");
  const publicScript = await readFile(new URL("../public/assets/after-sales-policy-public.js", import.meta.url), "utf8");
  assert.match(publicPage, /Cambios, devoluciones y garantía/u);
  assert.match(publicPage, /sin caja ni sello exterior de fábrica/u);
  assert.match(publicPage, /comprobar el funcionamiento del atomizador/u);
  assert.match(publicPage, /no realiza cambios voluntarios por arrepentimiento/u);
  assert.match(publicPage, /rayones superficiales/u);
  assert.match(publicPage, /WhatsApp/u);
  assert.match(publicPage, /treinta \(30\) días hábiles/u);
  assert.match(publicPage, /diez \(10\) días hábiles/u);
  assert.match(publicScript, /if \(!host \|\| !policy\) return/u);
  assert.match(publicScript, /must never replace it with an empty or generic error message/u);
  assert.doesNotMatch(publicScript, /innerHTML/u);
});
