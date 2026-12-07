import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/worker/index.mjs";
import { HttpError, createErrorResponse, decodePathSegment, resolveRequestId } from "../src/worker/http-errors.mjs";

const origin = "https://perfumeria.example";

test("HTTP error mapping keeps expected client errors distinct from server failures", async () => {
  const validation = createErrorResponse(new TypeError("Dato inválido"));
  assert.equal(validation.response.status, 400);
  assert.equal((await validation.response.json()).error, "validation_failed");
  assert.equal(validation.shouldLog, false);

  const conflict = createErrorResponse(new HttpError(409, "conflict", "Conflicto"));
  assert.equal(conflict.response.status, 409);
  assert.equal((await conflict.response.json()).error, "conflict");
  assert.equal(conflict.shouldLog, false);

  const unexpected = createErrorResponse(new Error("private diagnostic"));
  assert.equal(unexpected.response.status, 500);
  const body = await unexpected.response.json();
  assert.equal(body.error, "internal_error");
  assert.equal(body.message, "The request could not be completed");
  assert.equal(JSON.stringify(body).includes("private diagnostic"), false);
  assert.equal(unexpected.shouldLog, true);
});

test("path segment decoding rejects malformed encoding, separators, and control characters", () => {
  assert.equal(decodePathSegment("product-123"), "product-123");
  assert.equal(decodePathSegment("products%2Fimage.webp", { allowSlash: true }), "products/image.webp");
  assert.throws(() => decodePathSegment("%E0%A4%A"), error => error instanceof HttpError && error.code === "invalid_path_parameter");
  assert.throws(() => decodePathSegment("product%2Fadmin"), error => error instanceof HttpError && error.status === 400);
  assert.throws(() => decodePathSegment("product%00admin"), error => error instanceof HttpError && error.status === 400);
});

test("request IDs reuse a valid Cloudflare Ray and safely generate a fallback", () => {
  const ray = "a1b2c3d4e5f60708-MGA";
  assert.equal(resolveRequestId(new Request(origin, { headers: { "CF-Ray": ray } })), ray);
  const fallback = resolveRequestId(new Request(origin, { headers: { "CF-Ray": "not a valid ray" } }));
  assert.match(fallback, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu);
});

test("Worker returns a request ID and logs unexpected errors without leaking their message", async () => {
  const originalError = console.error;
  const logs = [];
  console.error = message => logs.push(String(message));
  try {
    const ray = "a1b2c3d4e5f60708-MGA";
    const request = new Request(origin + "/api/health", { headers: { "CF-Ray": ray } });
    const env = {
      DB: {
        prepare() {
          return { async first() { throw new Error("sensitive SQL diagnostic"); } };
        },
      },
    };
    const response = await worker.fetch(request, env);
    assert.equal(response.status, 500);
    assert.equal(response.headers.get("X-Request-Id"), ray);
    const payload = await response.json();
    assert.equal(payload.error, "internal_error");
    assert.equal(JSON.stringify(payload).includes("sensitive SQL diagnostic"), false);
    assert.equal(logs.length, 1);
    const event = JSON.parse(logs[0]);
    assert.equal(event.event, "perfumeria_api_error");
    assert.equal(event.requestId, ray);
    assert.equal(event.path, "/api/health");
    assert.equal(event.method, "GET");
    assert.equal(event.errorName, "Error");
    assert.equal(logs[0].includes("sensitive SQL diagnostic"), false);
  } finally {
    console.error = originalError;
  }
});

test("malformed encoded catalog slugs return a controlled 400 instead of an internal error", async () => {
  const request = new Request(origin + "/api/catalog/%E0%A4%A");
  const response = await worker.fetch(request, { DB: { prepare() {} } });
  assert.equal(response.status, 400);
  assert.equal((await response.json()).error, "invalid_path_parameter");
});
