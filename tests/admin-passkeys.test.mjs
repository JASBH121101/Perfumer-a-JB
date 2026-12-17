import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = path => readFile(new URL(path, import.meta.url), "utf8");

test("admin Passkeys use pinned SimpleWebAuthn and explicit relying-party configuration", async () => {
  const packageJson = JSON.parse(await read("../package.json"));
  const workerConfig = await read("../wrangler.api.toml");
  assert.equal(packageJson.dependencies["@simplewebauthn/server"], "14.2.0");
  assert.match(workerConfig, /WEBAUTHN_RP_ID\s*=\s*"perfumeria-jb\.pages\.dev"/u);
  assert.match(workerConfig, /WEBAUTHN_ORIGIN\s*=\s*"https:\/\/perfumeria-jb\.pages\.dev"/u);
});

test("WebAuthn registration and authentication require verified platform user presence", async () => {
  const source = await read("../src/platform/admin-passkeys.mjs");
  assert.match(source, /authenticatorAttachment:\s*"platform"/u);
  assert.match(source, /residentKey:\s*"required"/u);
  assert.match(source, /userVerification:\s*"required"/u);
  assert.equal((source.match(/requireUserVerification:\s*true/gu) ?? []).length, 2);
  assert.match(source, /expectedChallenge:\s*challenge\s*=>\s*assertChallenge/u);
  assert.match(source, /expectedOrigin:\s*origin/u);
  assert.match(source, /expectedRPID:\s*rpID/u);
});

test("WebAuthn challenges are hashed, short-lived and consumed atomically", async () => {
  const source = await read("../src/platform/admin-passkeys.mjs");
  const migration = await read("../migrations/0002_admin_passkeys.sql");
  assert.match(source, /CHALLENGE_TTL_SECONDS\s*=\s*5\s*\*\s*60/u);
  assert.match(source, /sha256Base64Url\(options\.challenge\)/u);
  assert.match(source, /sha256Base64Url\(flowId\)/u);
  assert.match(source, /DELETE FROM admin_webauthn_challenges[\s\S]*?RETURNING challenge_hash/u);
  assert.match(source, /session_token_hash/u);
  assert.match(migration, /challenge_hash TEXT NOT NULL/u);
  assert.match(migration, /expires_at TEXT NOT NULL/u);
  assert.doesNotMatch(migration, /challenge TEXT NOT NULL/u);
});

test("Worker protects Passkey management with an admin session and rate-limits login ceremonies", async () => {
  const worker = await read("../src/worker/index.mjs");
  assert.match(worker, /\/api\/auth\/passkeys\/register\/options/u);
  assert.match(worker, /\/api\/auth\/passkeys\/register\/verify/u);
  assert.match(worker, /\/api\/auth\/passkeys\/login\/options/u);
  assert.match(worker, /\/api\/auth\/passkeys\/login\/verify/u);
  assert.match(worker, /requireAdmin\(request, database, now\)/u);
  assert.match(worker, /url\.pathname === "\/api\/auth\/passkeys\/login\/options"/u);
  assert.match(worker, /url\.pathname === "\/api\/auth\/passkeys\/login\/verify"/u);
  assert.match(worker, /url\.pathname\.match\(\/\^\\\/api\\\/auth\\\/passkeys\\\/\(\[\^\/\]\+\)\$\/u\)/u);
  assert.match(worker, /checkOwnerAuthRateLimit\(request, env \|\| \{\}, rateLimitPath\)/u);
});

test("admin UI exposes Passkey sign-in and account credential management", async () => {
  const html = await read("../public/admin/index.html");
  const browser = await read("../public/assets/admin-passkeys.js");
  assert.match(html, /id="passkey-login-button"/u);
  assert.match(html, /id="admin-passkey-register"/u);
  assert.match(html, /id="admin-passkeys-list"/u);
  assert.match(html, /admin-passkeys\.js/u);
  assert.match(browser, /navigator\.credentials\.create/u);
  assert.match(browser, /navigator\.credentials\.get/u);
  assert.match(browser, /saveAdminSessionToken\(result\.sessionToken, rememberMe\)/u);
  assert.match(browser, /readAdminSessionToken\(\) !== result\.sessionToken/u);
  assert.match(browser, /await api\("\/api\/auth\/me"\)/u);
  assert.ok(browser.indexOf('await api("/api/auth/me")') < browser.indexOf("window.location.reload()"));
  assert.match(browser, /clearAdminSessionToken\(\);[\s\S]*?La llave fue verificada/u);
  assert.match(browser, /window\.confirm/u);
});
