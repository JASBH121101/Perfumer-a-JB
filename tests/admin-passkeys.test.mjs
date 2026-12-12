import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { isSecurePasskeyOrigin } from "../src/platform/admin-passkeys.mjs";

const read = path => readFile(new URL("../" + path, import.meta.url), "utf8");

test("WebAuthn origins require HTTPS except local development", () => {
  assert.equal(isSecurePasskeyOrigin("https://perfumeria-jb.pages.dev"), true);
  assert.equal(isSecurePasskeyOrigin("https://jasbh121101.github.io"), true);
  assert.equal(isSecurePasskeyOrigin("http://localhost:8788"), true);
  assert.equal(isSecurePasskeyOrigin("http://127.0.0.1:8788"), true);
  assert.equal(isSecurePasskeyOrigin("http://perfumeria-jb.pages.dev"), false);
  assert.equal(isSecurePasskeyOrigin("https://secure.example"), true);
  assert.equal(isSecurePasskeyOrigin("not-an-origin"), false);
});

test("Passkey schema persists public credentials and one-time origin-bound challenges only", async () => {
  const migration = await read("migrations/0039_admin_passkeys_webauthn.sql");
  assert.match(migration, /admin_passkeys/u);
  assert.match(migration, /public_key BYTEA NOT NULL/u);
  assert.match(migration, /signature_counter BIGINT/u);
  assert.match(migration, /admin_webauthn_challenges/u);
  assert.match(migration, /consumed_at TEXT/u);
  assert.match(migration, /origin TEXT NOT NULL/u);
  assert.match(migration, /rp_id TEXT NOT NULL/u);
  assert.doesNotMatch(migration, /fingerprint_template|biometric_data|private_key/iu);
});

test("Worker connects passkey ceremonies behind owner authentication and rate limiting", async () => {
  const worker = await read("src/worker/index.mjs");
  const routes = await read("src/platform/admin-passkeys.mjs");
  assert.match(worker, /handleAdminPasskeyRequest/u);
  assert.match(worker, /url\.pathname\.startsWith\("\/api\/auth\/passkeys\/"\)/u);
  assert.match(worker, /url\.pathname\.startsWith\("\/api\/admin\/passkeys\/"\)/u);
  assert.match(routes, /requireUserVerification: true/u);
  assert.match(routes, /expectedChallenge: challenge\.challenge/u);
  assert.match(routes, /expectedOrigin: challenge\.origin/u);
  assert.match(routes, /expectedRPID: challenge\.rp_id/u);
  assert.match(routes, /consumed_at IS NULL AND expires_at > \?/u);
  assert.match(routes, /userHandle/u);
});

test("Admin PWA exposes passkey controls without replacing password fallback", async () => {
  const html = await read("public/admin/index.html");
  const client = await read("public/assets/admin-passkeys.js");
  const packageJson = JSON.parse(await read("package.json"));
  assert.match(html, /id="admin-passkey-login"/u);
  assert.match(html, /id="admin-passkey-register-form"/u);
  const serviceWorker = await read("public/admin/sw.js");
  assert.match(serviceWorker, /perfumeria-jb-admin-shell-v85/u);
  assert.match(serviceWorker, /"\/assets\/admin-passkeys\.js"/u);
  assert.match(html, /Iniciar sesión con contraseña/u);
  assert.match(client, /navigator\.credentials\.get/u);
  assert.match(client, /navigator\.credentials\.create/u);
  assert.match(client, /jb:admin-passkey-authenticated/u);
  assert.equal(packageJson.dependencies["@simplewebauthn/server"], "14.2.0");
});
