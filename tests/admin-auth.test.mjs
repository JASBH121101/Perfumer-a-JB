import test from "node:test";
import assert from "node:assert/strict";

import {
  constantTimeEqual,
  createAdminSession,
  readSessionCookie,
  resolveAdminSession,
  updateAdminSessionPersistence,
  touchAdminSession,
  SESSION_TTL_SECONDS,
  sessionCookie,
  sha256Base64Url,
  hashPassword,
  verifyPassword,
} from "../src/platform/admin-auth.mjs";

const TEST_AUTH_PEPPER = "test-only-pepper-for-jb-perfumeria-2026-strong";

test("passwords use an individual salt and can be verified", async () => {
  const fixturePassphrase = ["Perfumeria", "JB", "Strong", "2026!"].join("-");
  const first = await hashPassword(fixturePassphrase, TEST_AUTH_PEPPER);
  const second = await hashPassword(fixturePassphrase, TEST_AUTH_PEPPER);
  assert.ok(first.startsWith("pbkdf2-sha256-peppered$100000$"));
  assert.notEqual(first, second);
  assert.equal(await verifyPassword(fixturePassphrase, first, TEST_AUTH_PEPPER), true);
  assert.equal(await verifyPassword(["Wrong", "passphrase", "2026!"].join("-"), first, TEST_AUTH_PEPPER), false);
  assert.equal(await verifyPassword("x".repeat(129), first, TEST_AUTH_PEPPER), false);
  assert.equal(first.includes(fixturePassphrase), false);
  assert.equal(await verifyPassword(fixturePassphrase, first, "a-different-pepper-that-is-long-enough"), false);
  assert.equal(await verifyPassword(fixturePassphrase, first), false);
  const eightCharacterPassword = "Abcdefg8";
  const eightCharacterHash = await hashPassword(eightCharacterPassword, TEST_AUTH_PEPPER);
  assert.equal(await verifyPassword(eightCharacterPassword, eightCharacterHash, TEST_AUTH_PEPPER), true);
  assert.equal(await verifyPassword("Abcdefg", eightCharacterHash, TEST_AUTH_PEPPER), false);
  await assert.rejects(() => hashPassword("Abcdefg", TEST_AUTH_PEPPER), /8 to 128/u);
  await assert.rejects(() => hashPassword(fixturePassphrase, "short"), /AUTH_PEPPER/u);
});

test("secure cookie helper and constant-time string comparison preserve expected attributes", () => {
  assert.equal(constantTimeEqual("same-value", "same-value"), true);
  assert.equal(constantTimeEqual("same-value", "different-value"), false);
  const cookie = sessionCookie("opaque-session-token");
  assert.match(cookie, /HttpOnly/u);
  assert.match(cookie, /Secure/u);
  assert.match(cookie, /SameSite=Strict/u);
  assert.match(cookie, /Max-Age=600/u);
  const request = new Request("https://perfumeria.example/api/auth/me", {
    headers: { Cookie: "theme=dark; jb_session=opaque-session-token" },
  });
  assert.equal(readSessionCookie(request), "opaque-session-token");
  const bearerRequest = new Request("https://perfumeria.example/api/auth/me", {
    headers: { Authorization: "Bearer " + "A".repeat(43) },
  });
  assert.equal(readSessionCookie(bearerRequest), "A".repeat(43));
  const malformed = new Request("https://perfumeria.example/api/auth/me", {
    headers: { Cookie: "jb_session=%E0%A4%A" },
  });
  assert.equal(readSessionCookie(malformed), null);
  assert.equal(SESSION_TTL_SECONDS, 10 * 60);
});

test("ordinary sessions expire after ten minutes and store only a SHA-256 token hash", async () => {
  let values;
  const database = {
    prepare() {
      return {
        bind(...params) { values = params; return this; },
        async run() { return { success: true, meta: { changes: 1 } }; },
      };
    },
  };
  const now = new Date("2026-11-14T22:00:00.000Z");
  const session = await createAdminSession(database, "owner-1", now);
  assert.equal(values[0], await sha256Base64Url(session.token));
  assert.notEqual(values[0], session.token);
  assert.equal(values[1], "owner-1");
  assert.equal(session.expiresAt, "2026-11-14T22:10:00.000Z");
  assert.equal(session.ttlSeconds, 10 * 60);
  assert.equal(session.rememberMe, false);
});

test("remembering a device changes local token persistence but never removes server expiry", async () => {
  let values;
  const database = {
    prepare() {
      return {
        bind(...params) { values = params; return this; },
        async run() { return { success: true, meta: { changes: 1 } }; },
      };
    },
  };
  const now = new Date("2026-11-22T21:00:00.000Z");
  const session = await createAdminSession(database, "owner-1", now, { rememberMe: true });
  assert.equal(session.ttlSeconds, 10 * 60);
  assert.equal(session.expiresAt, "2026-11-22T21:10:00.000Z");
  assert.equal(session.rememberMe, true);
  assert.equal(values[0], await sha256Base64Url(session.token));
  assert.equal(values[2], "2026-11-22T21:10:00.000Z");
  assert.notEqual(values[0], session.token);
});

test("session resolution hashes the browser token and returns a recent active owner", async () => {
  let params;
  const database = {
    prepare() {
      return {
        bind(...values) { params = values; return this; },
        async first() {
          return {
            id: "owner-1",
            username: "jaredbh",
            email: null,
            display_name: "Jared",
            is_active: 1,
            is_owner: 1,
            token_hash: params[0],
            expires_at: "2026-11-14T22:10:00.000Z",
            last_seen_at: "2026-11-14T21:59:00.000Z",
          };
        },
      };
    },
  };
  const request = new Request("https://perfumeria.example/api/auth/me", {
    headers: { Cookie: "jb_session=long-random-token-value" },
  });
  const session = await resolveAdminSession(database, request, new Date("2026-11-14T22:00:00.000Z"));
  assert.equal(params[0], await sha256Base64Url("long-random-token-value"));
  assert.equal(params[1], "2026-11-14T21:50:00.000Z");
  assert.equal(session.user.username, "jaredbh");
  assert.equal(session.user.displayName, "Jared");
  assert.equal(session.rememberMe, false);
  assert.equal(session.expiresAt, "2026-11-14T22:10:00.000Z");
});

test("session resolution rejects activity older than the ten-minute idle window", async () => {
  const database = {
    prepare() {
      return {
        bind() { return this; },
        async first() {
          return {
            id: "owner-1",
            username: "jaredbh",
            email: null,
            display_name: "Jared",
            is_active: 1,
            is_owner: 1,
            token_hash: "stored-hash",
            expires_at: "2026-11-14T22:10:00.000Z",
            last_seen_at: "2026-11-14T21:49:59.999Z",
          };
        },
      };
    },
  };
  const request = new Request("https://perfumeria.example/api/auth/me", {
    headers: { Cookie: "jb_session=long-random-token-value" },
  });
  assert.equal(await resolveAdminSession(database, request, new Date("2026-11-14T22:00:00.000Z")), null);
});

test("explicit activity extends the server-side idle window by exactly ten minutes", async () => {
  const writes = [];
  const database = {
    prepare(sql) {
      return {
        bind(...values) { writes.push({ sql, values }); return this; },
        async run() { return { success: true, meta: { changes: 1 } }; },
      };
    },
  };
  const now = new Date("2026-11-22T21:00:00.000Z");
  assert.equal(await touchAdminSession(database, "token-hash", now), true);
  assert.deepEqual(writes[0].values, [
    now.toISOString(),
    "2026-11-22T21:10:00.000Z",
    "token-hash",
    "2026-11-22T20:50:00.000Z",
    now.toISOString(),
  ]);
});

test("remember-session preference always retains a ten-minute server-side expiry", async () => {
  const writes = [];
  const database = {
    prepare(sql) {
      return {
        bind(...values) { writes.push({ sql, values }); return this; },
        async run() { return { success: true, meta: { changes: 1 } }; },
      };
    },
  };
  const now = new Date("2026-11-22T21:00:00.000Z");
  assert.equal(await updateAdminSessionPersistence(database, "token-hash", true, now), true);
  assert.deepEqual(writes[0].values, ["2026-11-22T21:10:00.000Z", now.toISOString(), "token-hash"]);
  assert.equal(await updateAdminSessionPersistence(database, "token-hash", false, now), true);
  assert.deepEqual(writes[1].values, ["2026-11-22T21:10:00.000Z", now.toISOString(), "token-hash"]);
});
