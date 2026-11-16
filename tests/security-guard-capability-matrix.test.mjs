import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const integrationDoc = readFileSync(new URL("../docs/SECURITY-GUARD-INTEGRATION.md", import.meta.url), "utf8");
const wranglerConfig = readFileSync(new URL("../wrangler.api.toml", import.meta.url), "utf8");

test("Security Guard capability matrix records every upstream module", () => {
  for (const moduleName of [
    "cloudflare-worker-rate-limit.js",
    "rate-limit-contract.js",
    "security-headers.js",
    "upload-inspector.js",
    "auth-protection.js",
    "distributed-auth-protection.js",
    "distributed-rate-limit.js",
    "origin-protection.js",
    "csrf-protection.js",
    "account-recovery.js",
    "security-bridge.js",
    "node-server-hardening.js",
    "cloudflare-pages-rate-limit.js",
  ]) {
    assert.ok(integrationDoc.includes("`" + moduleName + "`"), "missing disposition for " + moduleName);
  }
});

test("documented auth rate limit matches the actual Wrangler binding", () => {
  assert.match(wranglerConfig, /10 requests per minute/u);
  assert.match(wranglerConfig, /simple\s*=\s*\{\s*limit\s*=\s*10,\s*period\s*=\s*60\s*\}/u);
});
