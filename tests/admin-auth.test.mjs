import test from "node:test";
import assert from "node:assert/strict";
import {
  constantTimeEqual,
  createAdminSession,
  readSessionCookie,
  resolveAdminSession,
  sessionCookie,
  sha256Base64Url,
} from "../src/platform/admin-auth.mjs";

test("private access key comparison and secure session cookie helpers handle expected values", () => {
  const key = "a-random-private-key-with-more-than-32-chars";
  assert.equal(constantTimeEqual(key, key), true);
  assert.equal(constantTimeEqual(key, "different-private-key-value-that-is-over-32"), false);
  const cookie = sessionCookie("opaque-session-token");
  assert.match(cookie, /HttpOnly/u);
  assert.match(cookie, /Secure/u);
  assert.match(cookie, /SameSite=Strict/u);
  const request = new Request("https://perfumeria.example/api/auth/me", {
    headers: { Cookie: "theme=dark; jb_session=opaque-session-token" },
  });
  assert.equal(readSessionCookie(request), "opaque-session-token");
  const malformedCookie = new Request("https://perfumeria.example/api/auth/me", {
    headers: { Cookie: "jb_session=%E0%A4%A" },
  });
  assert.equal(readSessionCookie(malformedCookie), null);
});

test("session creation stores only a token hash and sets a 12-hour expiry", async () => {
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
  assert.equal(session.expiresAt, "2026-11-15T10:00:00.000Z");
});

test("session lookup resolves only an active stored owner and hashes the cookie token", async () => {
  let params;
  const database = {
    prepare() {
      return {
        bind(...values) { params = values; return this; },
        async first() {
          return {
            id: "owner-1", username: "steven.jb", email: null, display_name: "Owner",
            is_active: 1, token_hash: params[0], expires_at: params[1],
          };
        },
      };
    },
  };
  const request = new Request("https://perfumeria.example/api/auth/me", {
    headers: { Cookie: "jb_session=long-random-token-value" },
  });
  const result = await resolveAdminSession(database, request, new Date("2026-11-14T22:00:00.000Z"));
  assert.equal(params[0], await sha256Base64Url("long-random-token-value"));
  assert.notEqual(params[0], "long-random-token-value");
  assert.equal(result.user.id, "owner-1");\n  assert.equal(result.user.username, "steven.jb");
  assert.equal(result.user.displayName, "Owner");
});
