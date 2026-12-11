import { readFileSync } from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/worker/index.mjs";

const origin = "https://perfumeria.example";
const identityFixture = ["local", "only", "hmac", "identity", "fixture"].join("-").padEnd(40, "x");
const ip = "203.0.113.77";

function binding(result = { success: true }) {
  const keys = [];
  return {
    keys,
    async limit(input) {
      keys.push(input.key);
      return result;
    },
  };
}

function publicEnv(extra = {}) {
  return {
    JB_RATE_LIMIT_IDENTITY_SECRET: identityFixture,
    JB_SECURITY_GUARD_PUBLIC_RATE_LIMIT_REQUIRED: "true",
    ALLOWED_ORIGINS: origin,
    ...extra,
  };
}

function request(path, { method = "GET", body, headers = {} } = {}) {
  return new Request(origin + path, {
    method,
    headers: {
      Origin: origin,
      ...(body === undefined ? {} : { "Content-Type": "application/json" }),
      "CF-Connecting-IP": ip,
      ...headers,
    },
    ...(body === undefined ? {} : { body }),
  });
}

test("catalog list and detail share one HMAC identity and one public budget", async () => {
  const catalog = binding({ success: false });
  const env = publicEnv({ CATALOG_RATE_LIMIT: catalog });

  const list = await worker.fetch(request("/api/catalog"), env);
  const detail = await worker.fetch(request("/api/catalog/example-product"), env);

  assert.equal(list.status, 429);
  assert.equal(detail.status, 429);
  assert.equal(list.headers.get("Retry-After"), "60");
  assert.equal(catalog.keys.length, 2);
  assert.equal(catalog.keys[0], catalog.keys[1]);
  assert.match(catalog.keys[0], /^[a-f0-9]{64}$/u);
  assert.equal(catalog.keys[0].includes(ip), false);
});

test("fragrance advisor is protected by its own public rate-limit binding", async () => {
  const advisor = binding({ success: false });
  const response = await worker.fetch(request("/api/advisor/fragrance", {
    method: "POST",
    body: JSON.stringify({ message: "Busco algo cítrico" }),
  }), publicEnv({ ADVISOR_RATE_LIMIT: advisor }));

  assert.equal(response.status, 429);
  assert.equal(advisor.keys.length, 1);
});

test("public media has a separate higher-threshold binding", async () => {
  const media = binding({ success: false });
  const response = await worker.fetch(request("/media/products/example.webp"), publicEnv({
    MEDIA_RATE_LIMIT: media,
  }));

  assert.equal(response.status, 429);
  assert.equal(media.keys.length, 1);
});

test("required public rate limiting fails closed when a binding is missing", async () => {
  const response = await worker.fetch(request("/api/catalog"), publicEnv());
  assert.equal(response.status, 503);
  assert.equal((await response.json()).error, "security_rate_limit_unavailable");
});

test("public rate limiting fails closed for missing HMAC secret or trusted client IP", async () => {
  const missingSecret = await worker.fetch(request("/api/catalog"), {
    JB_SECURITY_GUARD_PUBLIC_RATE_LIMIT_REQUIRED: "true",
    CATALOG_RATE_LIMIT: binding(),
  });
  assert.equal(missingSecret.status, 503);

  const missingIpRequest = new Request(origin + "/api/catalog", {
    headers: { Origin: origin },
  });
  const missingIp = await worker.fetch(missingIpRequest, publicEnv({
    CATALOG_RATE_LIMIT: binding(),
  }));
  assert.equal(missingIp.status, 503);
});

test("oversized chunked JSON is cancelled as soon as it exceeds 128 KiB", async () => {
  let cancelled = false;
  const body = new ReadableStream({
    start(controller) {
      controller.enqueue(new Uint8Array(128 * 1024 + 1));
    },
    cancel() {
      cancelled = true;
    },
  });
  const response = await worker.fetch(new Request(origin + "/api/advisor/fragrance", {
    method: "POST",
    headers: { Origin: origin, "Content-Type": "application/json" },
    body,
    duplex: "half",
  }), {});

  assert.equal(response.status, 413);
  assert.equal((await response.json()).error, "payload_too_large");
  assert.equal(cancelled, true);
});

test("chunked JSON at exactly 128 KiB passes the body-size guard", async () => {
  const prefix = '{"data":"';
  const suffix = '"}';
  const size = 128 * 1024;
  const padding = "a".repeat(size - new TextEncoder().encode(prefix + suffix).byteLength);
  const payload = prefix + padding + suffix;
  assert.equal(new TextEncoder().encode(payload).byteLength, size);

  const body = new ReadableStream({
    start(controller) {
      controller.enqueue(new TextEncoder().encode(payload));
      controller.close();
    },
  });
  const response = await worker.fetch(new Request(origin + "/api/advisor/fragrance", {
    method: "POST",
    headers: { Origin: origin, "Content-Type": "application/json" },
    body,
    duplex: "half",
  }), {});

  // The request is parsed and only then fails because this isolated test has no database binding.
  assert.equal(response.status, 503);
  assert.equal((await response.json()).error, "database_unavailable");
});


test("public order history and verified reviews require authenticated account linkage", () => {
  const worker = readFileSync(new URL("../src/worker/index.mjs", import.meta.url), "utf8");
  const customerRepository = readFileSync(new URL("../src/platform/postgres-customer-engagement-repository.mjs", import.meta.url), "utf8");
  assert.match(worker, /resolveSession\(await sha256Base64Url\(customerToken\), now\)/u);
  assert.match(worker, /createOrder\(body, \{ customerAccountId \}\)/u);
  assert.match(worker, /listCustomerOrders\(session\.accountId\)/u);
  assert.match(worker, /hasVerifiedPurchase\(session\.accountId/u);
  assert.match(worker, /customerAccountId:session\.accountId/u);
  assert.match(worker, /const customer=await app\.saveCustomer\(\{fullName,phone,email,notes:"",isActive:true\}\)/u);
  assert.doesNotMatch(worker, /customers\.find\(item=>String\(item\.email/u);
  assert.match(customerRepository, /WHERE po\.customer_account_id=\?/u);
  assert.doesNotMatch(customerRepository, /po\.customer_phone=c\.phone|po\.customer_email\)=lower\(c\.email/u);
});

test("customer authentication is protected by a dedicated public rate-limit scope", () => {
  const guard = readFileSync(new URL("../src/worker/security-guard.mjs", import.meta.url), "utf8");
  const worker = readFileSync(new URL("../src/worker/index.mjs", import.meta.url), "utf8");
  assert.match(guard, /scope:\s*"customer-auth"/u);
  assert.match(worker, /checkPublicCustomerAuthRateLimit\(request, env \|\| \{\}\)/u);
});
