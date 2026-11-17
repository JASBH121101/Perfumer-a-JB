import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/worker/index.mjs";

const origin = "https://perfumeria.example";
function createNonSecretRateLimitFixture() {
  return ["jb", "test", "fixture", "rate-limit"].join("-").padEnd(40, "x");
}

function loginRequest(clientIp = "203.0.113.44") {
  const headers = {
    Origin: origin,
    "Content-Type": "application/json",
  };
  if (clientIp !== null) headers["CF-Connecting-IP"] = clientIp;
  return new Request(origin + "/api/auth/login", {
    method: "POST",
    headers,
    body: JSON.stringify({ username: "owner", password: "test-password" }),
  });
}

function rateLimitBinding() {
  const calls = [];
  return {
    calls,
    async limit(input) {
      calls.push(input);
      return { success: true };
    },
  };
}

test("JB Security Guard fails closed when the HMAC identity secret is shorter than 32 bytes", async () => {
  const binding = rateLimitBinding();
  const response = await worker.fetch(loginRequest(), {
    AUTH_RATE_LIMIT: binding,
    JB_RATE_LIMIT_IDENTITY_SECRET: "too-short",
    JB_SECURITY_GUARD_RATE_LIMIT_REQUIRED: "true",
    ALLOWED_ORIGINS: origin,
  });

  assert.equal(response.status, 503);
  assert.equal((await response.json()).error, "security_rate_limit_unavailable");
  assert.equal(binding.calls.length, 0, "invalid secret must be rejected before consuming the binding");
});

test("JB Security Guard rejects malformed CF-Connecting-IP values before checking the binding", async () => {
  const binding = rateLimitBinding();
  const response = await worker.fetch(loginRequest("not-an-ip"), {
    AUTH_RATE_LIMIT: binding,
    JB_RATE_LIMIT_IDENTITY_SECRET: createNonSecretRateLimitFixture(),
    JB_SECURITY_GUARD_RATE_LIMIT_REQUIRED: "true",
    ALLOWED_ORIGINS: origin,
  });

  assert.equal(response.status, 503);
  assert.equal((await response.json()).error, "security_rate_limit_unavailable");
  assert.equal(binding.calls.length, 0, "untrusted identity must never reach the rate-limit binding");
});
