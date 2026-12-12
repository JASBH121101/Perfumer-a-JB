import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

import { getPasskeyContext, PasskeyAuthError } from "../src/platform/passkey-auth.mjs";

const read = path => readFile(new URL("../" + path, import.meta.url), "utf8");

test("Passkey RP context accepts only explicitly configured secure storefront origins", () => {
  const env = { WEBAUTHN_RP_IDS: "perfumeria-jb.pages.dev,localhost" };
  const accepted = getPasskeyContext(new Request("https://api.example.test/options", {
    headers: { Origin: "https://perfumeria-jb.pages.dev" },
  }), env);
  assert.deepEqual(accepted, {
    origin: "https://perfumeria-jb.pages.dev",
    rpID: "perfumeria-jb.pages.dev",
  });

  const local = getPasskeyContext(new Request("http://localhost:8788/options", {
    headers: { Origin: "http://localhost:8788" },
  }), env);
  assert.equal(local.rpID, "localhost");
});

test("Passkey RP context rejects missing, untrusted and insecure non-local origins", () => {
  const env = { WEBAUTHN_RP_IDS: "perfumeria-jb.pages.dev,localhost" };
  for (const origin of [undefined, "https://attacker.example", "http://perfumeria-jb.pages.dev"]) {
    const request = new Request("https://api.example.test/options", {
      headers: origin ? { Origin: origin } : {},
    });
    assert.throws(
      () => getPasskeyContext(request, env),
      error => error instanceof PasskeyAuthError && [403, 503].includes(error.status),
    );
  }
});

test("Passkey persistence schema stores public credential material and expiring one-time challenges", async () => {
  const migration = await read("migrations/0039_admin_passkeys.sql");
  assert.match(migration, /CREATE TABLE IF NOT EXISTS admin_passkey_credentials/u);
  assert.match(migration, /public_key TEXT NOT NULL/u);
  assert.match(migration, /ALTER TABLE admin_passkey_credentials/u);
  assert.match(migration, /ADD COLUMN IF NOT EXISTS rp_id TEXT/u);
  assert.match(migration, /sign_count BIGINT NOT NULL DEFAULT 0/u);
  assert.match(migration, /credential_name TEXT NOT NULL DEFAULT/u);
  assert.match(migration, /SET rp_id = 'perfumeria-jb.pages.dev'/u);
  assert.match(migration, /sign_count|credential_name/u);
  assert.match(migration, /CREATE INDEX IF NOT EXISTS idx_admin_passkey_credentials_rp/u);
  assert.match(migration, /ALTER TABLE admin_passkey_credentials/u);
  assert.doesNotMatch(migration, /DROP TABLE|DROP COLUMN/u);
  assert.match(migration, /CREATE TABLE IF NOT EXISTS admin_passkey_challenges/u);
  assert.match(migration, /purpose TEXT NOT NULL CHECK \(purpose IN \('registration', 'authentication'\)\)/u);
  assert.match(migration, /expires_at TEXT NOT NULL/u);
  assert.match(migration, /consumed_at TEXT/u);
  assert.doesNotMatch(migration, /fingerprint|biometric_template|private_key|face_template/iu);
});

test("WebAuthn verification is bound to single-use challenge, exact origin/RP and user verification", async () => {
  const service = await read("src/platform/passkey-auth.mjs");
  assert.match(service, /CHALLENGE_TTL_MS = 5 \* 60 \* 1000/u);
  assert.match(service, /sha256Base64Url\(challenge\)/u);
  assert.match(service, /consumed_at IS NULL/u);
  assert.match(service, /expires_at > \?/u);
  assert.match(service, /expectedChallenge: challenge/u);
  assert.match(service, /expectedOrigin: context\.origin/u);
  assert.match(service, /expectedRPID: context\.rpID/u);
  assert.match(service, /requireUserVerification: true/u);
  assert.match(service, /sign_count = \? RETURNING credential_id/u);
  assert.match(service, /createAdminSession\(database, stored\.user_id/u);
});

test("Worker exposes owner-gated registration and verification routes plus rate-limited discoverable login", async () => {
  const worker = await read("src/worker/index.mjs");
  assert.match(worker, /url\.pathname === "\/api\/auth\/passkeys\/login\/options"/u);
  assert.match(worker, /url\.pathname === "\/api\/auth\/passkeys\/login\/verify"/u);
  assert.match(worker, /url\.pathname === "\/api\/auth\/passkeys\/register\/options"/u);
  assert.match(worker, /url\.pathname === "\/api\/auth\/passkeys\/register\/verify"/u);
  assert.match(worker, /url\.pathname === "\/api\/auth\/passkeys" && request\.method === "GET"/u);
  assert.match(worker, /requirePasskeyOwner\(request, database, now\)/u);
  assert.match(worker, /url\.pathname === "\/api\/auth\/passkeys\/login\/options" \|\|/u);
  assert.match(worker, /url\.pathname === "\/api\/auth\/passkeys\/login\/verify"/u);
});

test("PWA exposes native platform Passkey enrollment and fallback password login", async () => {
  const html = await read("public/admin/index.html");
  const client = await read("public/assets/admin-passkeys.js");
  const serviceWorker = await read("public/admin/sw.js");
  assert.match(html, /id="passkey-login-button"/u);
  assert.match(html, /id="admin-passkey-register"/u);
  assert.match(html, /id="admin-passkey-list"/u);
  assert.match(html, /admin-passkeys\.js\?v=/u);
  assert.match(html, /id="login-form"/u);
  assert.match(client, /navigator\.credentials\.get/u);
  assert.match(client, /navigator\.credentials\.create/u);
  assert.match(client, /saveAdminSessionToken\(result\.sessionToken/u);
  assert.match(client, /window\.location\.reload\(\)/u);
  assert.doesNotMatch(client, /jb:admin-session-ready.*refreshCredentials/u);
  assert.doesNotMatch(client, /jb:admin-passkeys-updated.*refreshCredentials/u);
  assert.match(client, /Revocar Passkey/u);
  assert.match(serviceWorker, /perfumeria-jb-admin-shell-v85/u);
  assert.ok(serviceWorker.includes('"/assets/admin-passkeys.js"'));
});
