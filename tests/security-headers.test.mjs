import test from "node:test";
import assert from "node:assert/strict";
import { applyCloudflareWorkerSecurityHeaders } from "../src/security/jb-security-guard/cloudflare-worker-security-headers.js";
import worker from "../src/worker/index.mjs";

const API_ORIGIN = "https://perfumeria.example";
const TEST_RATE_LIMIT_SECRET = ["unit", "test", "rate", "limit", "fixture", "key", "material"].join("-");

test("Worker security headers cover API errors and retain JSON no-store", async () => {
  const response = await worker.fetch(new Request(API_ORIGIN + "/api/not-a-route"), {});
  assert.equal(response.status, 404);
  assert.equal(response.headers.get("X-Content-Type-Options"), "nosniff");
  assert.equal(response.headers.get("X-Frame-Options"), "SAMEORIGIN");
  assert.equal(response.headers.get("Referrer-Policy"), "same-origin");
  assert.equal(response.headers.get("Permissions-Policy"), "camera=(), microphone=(), geolocation=()");
  assert.equal(response.headers.get("Strict-Transport-Security"), "max-age=31536000");
  assert.equal(response.headers.get("Cache-Control"), "no-store");
});

test("Worker security headers are also applied to allowed CORS preflight responses", async () => {
  const allowedOrigin = "https://jasbh121101.github.io";
  const request = new Request(API_ORIGIN + "/api/auth/login", {
    method: "OPTIONS",
    headers: {
      Origin: allowedOrigin,
      "Access-Control-Request-Method": "POST",
      "Access-Control-Request-Headers": "content-type",
    },
  });
  const response = await worker.fetch(request, { ALLOWED_ORIGINS: allowedOrigin });
  assert.equal(response.status, 204);
  assert.equal(response.headers.get("Access-Control-Allow-Origin"), allowedOrigin);
  assert.equal(response.headers.get("X-Content-Type-Options"), "nosniff");
  assert.equal(response.headers.get("Strict-Transport-Security"), "max-age=31536000");
});

test("security headers do not advertise HSTS on an HTTP request", () => {
  const response = applyCloudflareWorkerSecurityHeaders(
    new Response("ok", { headers: { "X-Powered-By": "test-runtime" } }),
    new Request("http://localhost:8788/api/health"),
  );
  assert.equal(response.headers.get("Strict-Transport-Security"), null);
  assert.equal(response.headers.get("X-Powered-By"), null);
  assert.equal(response.headers.get("X-Content-Type-Options"), "nosniff");
});

test("security headers preserve explicit application policies and existing HSTS", () => {
  const response = applyCloudflareWorkerSecurityHeaders(
    new Response("ok", {
      headers: {
        "Content-Security-Policy": "default-src 'none'",
        "Permissions-Policy": "camera=()",
        "Strict-Transport-Security": "max-age=86400",
      },
    }),
    new Request(API_ORIGIN + "/api/health"),
  );
  assert.equal(response.headers.get("Content-Security-Policy"), "default-src 'none'");
  assert.equal(response.headers.get("Permissions-Policy"), "camera=()");
  assert.equal(response.headers.get("Strict-Transport-Security"), "max-age=86400");
});

test("security headers reject invalid adapter inputs", () => {
  assert.throws(() => applyCloudflareWorkerSecurityHeaders({}, new Request(API_ORIGIN)), /Fetch API Response/u);
  assert.throws(() => applyCloudflareWorkerSecurityHeaders(new Response("ok"), null), /request URL/u);
});

test("Worker security headers cover rejected preflight and static fallback responses", async () => {
  const rejectedPreflight = await worker.fetch(new Request(API_ORIGIN + "/api/auth/login", {
    method: "OPTIONS",
    headers: {
      Origin: "https://attacker.example",
      "Access-Control-Request-Method": "POST",
    },
  }), {});
  assert.equal(rejectedPreflight.status, 403);
  assert.equal(rejectedPreflight.headers.get("X-Content-Type-Options"), "nosniff");
  assert.equal(rejectedPreflight.headers.get("Strict-Transport-Security"), "max-age=31536000");
  assert.equal(rejectedPreflight.headers.get("Access-Control-Allow-Origin"), null);

  const staticFallback = await worker.fetch(new Request(API_ORIGIN + "/not-an-api-route"), {});
  assert.equal(staticFallback.status, 404);
  assert.equal(staticFallback.headers.get("X-Content-Type-Options"), "nosniff");
  assert.equal(staticFallback.headers.get("X-Frame-Options"), "SAMEORIGIN");
});

test("Worker security headers are applied to JB Security Guard rate-limit responses", async () => {
  const response = await worker.fetch(new Request(API_ORIGIN + "/api/auth/login", {
    method: "POST",
    headers: {
      Origin: API_ORIGIN,
      "Content-Type": "application/json",
      "CF-Connecting-IP": "203.0.113.88",
    },
    body: JSON.stringify({ username: "owner", password: "not-a-real-password" }),
  }), {
    AUTH_RATE_LIMIT: { async limit() { return { success: false }; } },
    JB_RATE_LIMIT_IDENTITY_SECRET: TEST_RATE_LIMIT_SECRET,
    JB_SECURITY_GUARD_RATE_LIMIT_REQUIRED: "true",
  });
  assert.equal(response.status, 429);
  assert.equal(response.headers.get("Retry-After"), "60");
  assert.equal(response.headers.get("X-Content-Type-Options"), "nosniff");
  assert.equal(response.headers.get("Strict-Transport-Security"), "max-age=31536000");
});
