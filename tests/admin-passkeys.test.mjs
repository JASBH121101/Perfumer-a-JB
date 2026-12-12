import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { getPasskeyRpContext } from "../src/platform/admin-passkeys.mjs";

const request = origin => new Request("https://perfumeria-jb-stage.example.workers.dev/api/auth/passkeys/registration-options", {
  method: "POST",
  headers: { Origin: origin, "Content-Type": "application/json" },
});

test("Passkey relying party is bound to an explicitly allowed HTTPS origin", () => {
  const context = getPasskeyRpContext(request("https://perfumeria-jb.pages.dev"), {});
  assert.equal(context.origin, "https://perfumeria-jb.pages.dev");
  assert.equal(context.rpID, "perfumeria-jb.pages.dev");
  assert.equal(context.rpName, "MAISON JB");
});

test("Passkey relying party accepts configured origins and local secure development only", () => {
  const configured = getPasskeyRpContext(request("https://admin.example.test"), {
    ALLOWED_ORIGINS: "https://admin.example.test",
  });
  assert.equal(configured.rpID, "admin.example.test");
  assert.throws(
    () => getPasskeyRpContext(request("https://attacker.example"), {}),
    error => error.code === "passkey_origin_rejected",
  );
  assert.throws(
    () => getPasskeyRpContext(request("http://attacker.example"), { ALLOWED_ORIGINS: "http://attacker.example" }),
    error => error.code === "passkey_secure_context_required",
  );
});

test("Passkey migration stores public keys, origin/RP binding, counters and one-use expiring challenges", async () => {
  const migration = await readFile(
    new URL("../migrations/0039_admin_webauthn_passkeys.sql", import.meta.url),
    "utf8",
  );
  assert.match(migration, /CREATE TABLE IF NOT EXISTS admin_webauthn_credentials/u);
  assert.match(migration, /public_key_base64url TEXT NOT NULL/u);
  assert.match(migration, /counter BIGINT NOT NULL/u);
  assert.match(migration, /origin TEXT NOT NULL/u);
  assert.match(migration, /rp_id TEXT NOT NULL/u);
  assert.match(migration, /CREATE TABLE IF NOT EXISTS admin_webauthn_challenges/u);
  assert.match(migration, /purpose IN \('registration', 'authentication'\)/u);
  assert.match(migration, /expires_at TEXT NOT NULL/u);
  assert.match(migration, /used_at TEXT/u);
});

test("Passkey implementation requires user verification and consumes challenges atomically", async () => {
  const source = await readFile(new URL("../src/platform/admin-passkeys.mjs", import.meta.url), "utf8");
  assert.match(source, /requireUserVerification: true/u);
  assert.match(source, /SET used_at = \?/u);
  assert.match(source, /used_at IS NULL AND expires_at > \?/u);
  assert.match(source, /expectedOrigin: rp\.origin/u);
  assert.match(source, /expectedRPID: rp\.rpID/u);
  assert.match(source, /verifyRegistrationResponse/u);
  assert.match(source, /verifyAuthenticationResponse/u);
  assert.match(source, /const sessionPredicate = sessionTokenHash === null/u);
  assert.match(source, /session_token_hash IS NULL/u);
  assert.match(source, /session_token_hash = \\?/u);
  assert.match(source, /AND counter = \\?/u);
  assert.match(source, /credentialDeviceType/u);
});
