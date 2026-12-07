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


test("Neon batch preserves both the operation and rollback failures", async () => {
  const operationError = new Error("write failed");
  const rollbackError = new Error("rollback failed");
  const client = {
    async query(sql) {
      if (sql === "BROKEN") throw operationError;
      if (sql === "ROLLBACK") throw rollbackError;
      return { rows: [], rowCount: 0 };
    },
  };
  const db = new NeonDatabase(client);
  await assert.rejects(
    () => db.batch([{ sql: "BROKEN", values: [] }]),
    error => {
      assert.ok(error instanceof AggregateError);
      assert.equal(error.errors[0], operationError);
      assert.equal(error.errors[1], rollbackError);
      assert.equal(error.cause, operationError);
      return true;
    },
  );
});

test("Neon batch validates transaction results before commit and rolls back failed invariants", async () => {
  const calls = [];
  const client = {
    async query(sql, values = []) {
      calls.push(sql);
      if (sql === "DEDUCT STOCK") return { rows: [], rowCount: 0 };
      return { rows: [], rowCount: 1 };
    },
  };
  const db = new NeonDatabase(client);
  await assert.rejects(
    () => db.batch(
      [{ sql: "INSERT ORDER", values: [] }, { sql: "DEDUCT STOCK", values: [] }],
      {
        validateResults(results) {
          if (results[1].meta.changes !== 1) throw new Error("inventory conflict");
        },
      },
    ),
    /inventory conflict/u,
  );
  assert.deepEqual(calls, ["BEGIN", "INSERT ORDER", "DEDUCT STOCK", "ROLLBACK"]);
});
