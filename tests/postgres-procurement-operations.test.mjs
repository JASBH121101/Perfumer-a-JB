import test from "node:test";
import assert from "node:assert/strict";
import { listPurchases } from "../src/platform/postgres-procurement-operations.mjs";

test("Pending supplier purchases are filtered in PostgreSQL and ordered by due date", async () => {
  const calls = [];
  const repository = {
    async queryAll(sql, values) {
      calls.push({ sql, values });
      return [];
    },
  };
  await listPurchases.call(repository, { supplierId: "supplier-1", pendingOnly: true, limit: 200 });
  assert.equal(calls.length, 1);
  assert.match(calls[0].sql, /WHERE po\.supplier_id = \? AND po\.balance_minor > 0/u);
  assert.match(calls[0].sql, /ORDER BY COALESCE\(po\.due_date, po\.purchased_at\) ASC/u);
  assert.deepEqual(calls[0].values, ["supplier-1", 200]);
});

test("A purchase can be looked up by ID without scanning the latest 200 records", async () => {
  const calls = [];
  const repository = {
    async queryAll(sql, values) {
      calls.push({ sql, values });
      return [];
    },
  };
  await listPurchases.call(repository, { purchaseId: "purchase-older-than-200", limit: 1 });
  assert.equal(calls.length, 1);
  assert.match(calls[0].sql, /WHERE po\.id = \?/u);
  assert.match(calls[0].sql, /LIMIT \?/u);
  assert.deepEqual(calls[0].values, ["purchase-older-than-200", 1]);
});
