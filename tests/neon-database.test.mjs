import test from "node:test";
import assert from "node:assert/strict";
import { NeonDatabase, toPostgresSql } from "../src/platform/neon-database.mjs";

test("Neon adapter converts D1 placeholders to PostgreSQL parameters",()=>{
  assert.equal(toPostgresSql("SELECT * FROM products WHERE id = ? AND status = ?"),"SELECT * FROM products WHERE id = $1 AND status = $2");
  assert.equal(toPostgresSql("SELECT name COLLATE NOCASE FROM catalog_categories"),"SELECT name FROM catalog_categories");
});

test("Neon adapter maps first, all and run operations",async()=>{
  const calls=[];
  const client={async query(sql,values){calls.push({sql,values});return{rows:[{ok:1}],rowCount:1};}};
  const db=new NeonDatabase(client);
  assert.deepEqual(await db.prepare("SELECT ? AS ok").bind(1).first(),{ok:1});
  assert.deepEqual((await db.prepare("SELECT ? AS ok").bind(2).all()).results,[{ok:1}]);
  assert.equal((await db.prepare("DELETE FROM products WHERE id = ?").bind("p1").run()).meta.changes,1);
  assert.deepEqual(calls.map(item=>item.values),[[1],[2],["p1"]]);
});

test("Neon batch wraps writes in a transaction and rolls back on error",async()=>{
  const calls=[];
  const client={async query(sql,values=[]){calls.push(sql);if(sql==="BROKEN")throw new Error("query failed");return{rows:[],rowCount:1};}};
  const db=new NeonDatabase(client);
  await db.batch([{sql:"UPDATE products SET status = $1",values:["published"]}]);
  assert.deepEqual(calls,["BEGIN","UPDATE products SET status = $1","COMMIT"]);
  calls.length=0;
  await assert.rejects(()=>db.batch([{sql:"BROKEN",values:[]}]),/query failed/u);
  assert.deepEqual(calls,["BEGIN","BROKEN","ROLLBACK"]);
});


test("Neon batch preserves the original failure and records a rollback failure", async () => {
  const originalError = new Error("statement failed");
  const rollbackError = new Error("rollback failed");
  const calls = [];
  const client = {
    async query(sql) {
      calls.push(sql);
      if (sql === "BROKEN") throw originalError;
      if (sql === "ROLLBACK") throw rollbackError;
      return { rows: [], rowCount: 0 };
    },
  };
  const db = new NeonDatabase(client);
  const originalConsoleError = console.error;
  const logs = [];
  console.error = value => logs.push(value);
  try {
    await assert.rejects(
      () => db.batch([{ sql: "BROKEN", values: [] }]),
      error => error === originalError,
    );
  } finally {
    console.error = originalConsoleError;
  }
  assert.deepEqual(calls, ["BEGIN", "BROKEN", "ROLLBACK"]);
  assert.equal(logs.length, 1);
  assert.deepEqual(JSON.parse(logs[0]), {
    level: "error",
    event: "neon_transaction_rollback_failed",
    originalErrorName: "Error",
    rollbackErrorName: "Error",
  });
});
