import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/worker/index.mjs";

class AuthD1 {
  constructor() {
    this.sessions = [];
    this.failures = [];
  }

  prepare(sql) {
    const database = this;
    let values = [];
    return {
      bind(...args) { values = args; return this; },
      async first() {
        if (sql.includes("FROM auth_login_attempts")) {
          return database.failures.find(row => row.username === values[0]) ?? null;
        }
        if (sql.includes("FROM admin_users")) {
          return {
            id: "owner-1",
            username: "steven.jb",
            email: null,
            display_name: "Owner",
            is_active: 1,
          };
        }
        return null;
      },
      async run() {
        if (sql.includes("INSERT INTO auth_sessions")) {
          database.sessions.push({
            token_hash: values[0],
            user_id: values[1],
            expires_at: values[2],
          });
          return { success: true, meta: { changes: 1 } };
        }
        if (sql.includes("DELETE FROM auth_login_attempts")) {
          database.failures = database.failures.filter(row => row.username !== values[0]);
          return { success: true, meta: { changes: 1 } };
        }
        if (sql.includes("INSERT INTO auth_login_attempts")) {
          database.failures = database.failures.filter(row => row.username !== values[0]);
          database.failures.push({
            username: values[0],
            failed_attempts: values[1],
            locked_until: values[2],
          });
          return { success: true, meta: { changes: 1 } };
        }
        return { success: true, meta: { changes: 1 } };
      },
    };
  }
}

test("worker does not expose a fake production database when D1 is missing", async () => {
  const response = await worker.fetch(new Request("https://perfumeria.example/api/health"), {});
  assert.equal(response.status, 503);
  assert.equal((await response.json()).error, "database_unavailable");
});

test("worker returns JSON 404 for an unknown API route", async () => {
  const response = await worker.fetch(new Request("https://perfumeria.example/api/not-a-route"), {});
  assert.equal(response.status, 404);
  assert.equal((await response.json()).error, "api_route_not_found");
});

test("owner bootstrap rejects a foreign origin before accepting credentials", async () => {
  const database = {
    prepare() { throw new Error("database should not be queried for a foreign origin"); },
  };
  const response = await worker.fetch(new Request("https://perfumeria.example/api/auth/bootstrap", {
    method: "POST",
    headers: {
      Origin: "https://attacker.example",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ displayName: "Owner", username: "steven.jb" }),
  }), {
    DB: database,
    BOOTSTRAP_TOKEN: "bootstrap-token-with-more-than-32-random-chars",
    ADMIN_ACCESS_KEY: "owner-access-key-with-more-than-32-random-chars",
  });
  assert.equal(response.status, 403);
  assert.equal((await response.json()).error, "origin_rejected");
});

test("owner login uses the private Worker secret and stores only a hashed session token", async () => {
  const database = new AuthD1();
  const accessKey = "owner-access-key-with-more-than-32-random-chars";
  const request = new Request("https://perfumeria.example/api/auth/login", {
    method: "POST",
    headers: {
      Origin: "https://perfumeria.example",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ username: "Steven.JB", accessKey }),
  });
  const response = await worker.fetch(request, { DB: database, ADMIN_ACCESS_KEY: accessKey });
  assert.equal(response.status, 200);
  assert.match(response.headers.get("Set-Cookie"), /HttpOnly; Secure; SameSite=Strict/u);
  assert.equal(database.sessions.length, 1);
  assert.equal(database.sessions[0].user_id, "owner-1");
  assert.equal(database.sessions[0].token_hash.length, 43);
  assert.notEqual(database.sessions[0].token_hash, accessKey);
  assert.equal(database.failures.length, 0);
});

test("owner login rejects wrong private key and never creates a session", async () => {
  const database = new AuthD1();
  const response = await worker.fetch(new Request("https://perfumeria.example/api/auth/login", {
    method: "POST",
    headers: {
      Origin: "https://perfumeria.example",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      email: "owner@example.com",
      accessKey: "wrong-owner-access-key-value-over-32-chars",
    }),
  }), {
    DB: database,
    ADMIN_ACCESS_KEY: "right-owner-access-key-value-over-32-chars",
  });
  assert.equal(response.status, 401);
  assert.equal((await response.json()).error, "invalid_credentials");
  assert.equal(database.sessions.length, 0);
  assert.equal(database.failures[0].failed_attempts, 1);
});

test("public catalogue is unavailable until a D1 binding is explicitly configured", async () => {
  const response = await worker.fetch(new Request("https://perfumeria.example/api/catalog"), {});
  assert.equal(response.status, 503);
  assert.equal((await response.json()).error, "database_unavailable");
});

test("owner bootstrap requires a private Worker access key secret", async () => {
  const database = {
    prepare() { throw new Error("bootstrap must not touch D1 without required secrets"); },
  };
  const response = await worker.fetch(new Request("https://perfumeria.example/api/auth/bootstrap", {
    method: "POST",
    headers: {
      Origin: "https://perfumeria.example",
      "Content-Type": "application/json",
      "X-Bootstrap-Token": "bootstrap-token-with-more-than-32-random-chars",
    },
    body: JSON.stringify({ displayName: "Owner", username: "steven.jb" }),
  }), { DB: database, BOOTSTRAP_TOKEN: "bootstrap-token-with-more-than-32-random-chars" });
  assert.equal(response.status, 503);
  assert.equal((await response.json()).error, "admin_access_not_configured");
});

test("owner bootstrap creates a single owner without storing either private secret", async () => {
  const statements = [];
  const database = {
    prepare(sql) {
      let values = [];
      return {
        bind(...args) { values = args; return this; },
        async run() {
          statements.push({ sql, values });
          return { success: true, meta: { changes: 1 } };
        },
      };
    },
  };
  const bootstrapToken = "bootstrap-token-with-more-than-32-random-chars";
  const adminAccessKey = "owner-access-key-with-more-than-32-random-chars";
  const response = await worker.fetch(new Request("https://perfumeria.example/api/auth/bootstrap", {
    method: "POST",
    headers: {
      Origin: "https://perfumeria.example",
      "Content-Type": "application/json",
      "X-Bootstrap-Token": bootstrapToken,
    },
    body: JSON.stringify({ displayName: "Owner", username: "steven.jb" }),
  }), {
    DB: database,
    BOOTSTRAP_TOKEN: bootstrapToken,
    ADMIN_ACCESS_KEY: adminAccessKey,
  });
  assert.equal(response.status, 201);
  assert.equal(statements.length, 1);
  assert.match(statements[0].sql, /WHERE NOT EXISTS \(SELECT 1 FROM admin_users\)/u);
  assert.equal(statements[0].values[1], "steven.jb");\n  assert.equal(statements[0].values[2], null);
  assert.equal(statements[0].values.includes(bootstrapToken), false);
  assert.equal(statements[0].values.includes(adminAccessKey), false);
  const payload = await response.json();\n  assert.equal(payload.owner.displayName, "Owner");\n  assert.equal(payload.owner.username, "steven.jb");
});
