import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { webAuthnSettings } from "../src/platform/admin-passkeys.mjs";

const read = path => readFile(new URL(path, import.meta.url), "utf8");

test("admin Passkeys use pinned SimpleWebAuthn and explicit relying-party configuration", async () => {
  const packageJson = JSON.parse(await read("../package.json"));
  const workerConfig = await read("../wrangler.api.toml");
  const stagingWorkerConfig = await read("../wrangler.staging.toml");
  assert.equal(packageJson.dependencies["@simplewebauthn/server"], "14.2.0");

  // Production remains pinned to its own origin; preview origins live only in Staging.
  assert.match(workerConfig, /WEBAUTHN_RP_ID\s*=\s*"perfumeria-jb\.pages\.dev"/u);
  assert.match(workerConfig, /WEBAUTHN_ORIGIN\s*=\s*"https:\/\/perfumeria-jb\.pages\.dev"/u);
  assert.match(workerConfig, /ALLOWED_ORIGINS\s*=\s*"https:\/\/jasbh121101\.github\.io,https:\/\/perfumeria-jb\.pages\.dev/u);
  assert.doesNotMatch(workerConfig, /feature-maison-jb-featured-p|feature-purchase-intake-unli/u);

  assert.match(stagingWorkerConfig, /WEBAUTHN_RP_ID\s*=\s*"perfumeria-jb\.pages\.dev"/u);
  assert.match(stagingWorkerConfig, /WEBAUTHN_ORIGIN\s*=\s*"https:\/\/feature-maison-jb-featured-p\.perfumeria-jb\.pages\.dev"/u);
  assert.match(stagingWorkerConfig, /ALLOWED_ORIGINS\s*=\s*"https:\/\/feature-maison-jb-featured-p\.perfumeria-jb\.pages\.dev,https:\/\/feature-purchase-intake-unli\.perfumeria-jb\.pages\.dev,https:\/\/jasbh121101\.github\.io/u);
});

test("WebAuthn accepts the configured Pages RP and the exact GitHub Pages RP only", () => {
  const env = {
    WEBAUTHN_RP_ID: "perfumeria-jb.pages.dev",
    WEBAUTHN_ORIGIN: "https://perfumeria-jb.pages.dev",
  };
  const request = origin => new Request("https://worker.example/api/auth/passkeys/login/options", {
    method: "POST",
    headers: { Origin: origin },
  });

  assert.deepEqual(
    webAuthnSettings(request("https://perfumeria-jb.pages.dev"), env),
    { rpID: "perfumeria-jb.pages.dev", origin: "https://perfumeria-jb.pages.dev" },
  );
  assert.deepEqual(
    webAuthnSettings(request("https://jasbh121101.github.io"), env),
    { rpID: "jasbh121101.github.io", origin: "https://jasbh121101.github.io" },
  );

  for (const origin of [
    "https://another-user.github.io",
    "https://jasbh121101.github.io.evil.example",
    "http://jasbh121101.github.io",
    "https://perfumeria-jb.pages.dev.evil.example",
    "https://nested.perfumeria-jb.pages.dev",
  ]) {
    assert.throws(
      () => webAuthnSettings(request(origin), env),
      error => error.code === "passkey_origin_rejected" && error.status === 403,
      "must reject the unapproved WebAuthn origin " + origin,
    );
  }
});

test("WebAuthn accepts the exact MAISON JB Pages preview under the configured parent RP", () => {
  const previewOrigin = "https://feature-maison-jb-featured-p.perfumeria-jb.pages.dev";
  const env = {
    WEBAUTHN_RP_ID: "perfumeria-jb.pages.dev",
    WEBAUTHN_ORIGIN: previewOrigin,
  };
  const request = origin => new Request("https://worker.example/api/auth/passkeys/login/options", {
    method: "POST",
    headers: { Origin: origin },
  });

  assert.deepEqual(
    webAuthnSettings(request(previewOrigin), env),
    { rpID: "perfumeria-jb.pages.dev", origin: previewOrigin },
  );

  for (const origin of [
    "https://another-preview.pages.dev",
    "https://feature-maison-jb-featured-p.perfumeria-jb.pages.dev.evil.example",
    "http://feature-maison-jb-featured-p.perfumeria-jb.pages.dev",
  ]) {
    assert.throws(
      () => webAuthnSettings(request(origin), env),
      error => error.code === "passkey_origin_rejected" && error.status === 403,
      "must reject the unapproved preview origin " + origin,
    );
  }
});

test("WebAuthn accepts only exact additional Pages Preview origins in ALLOWED_ORIGINS", () => {
  const configuredOrigin = "https://feature-maison-jb-featured-p.perfumeria-jb.pages.dev";
  const secondPreview = "https://feature-purchase-intake-unli.perfumeria-jb.pages.dev";
  const env = {
    WEBAUTHN_RP_ID: "perfumeria-jb.pages.dev",
    WEBAUTHN_ORIGIN: configuredOrigin,
    ALLOWED_ORIGINS: [
      configuredOrigin,
      secondPreview,
      "https://jasbh121101.github.io",
    ].join(","),
  };
  const request = origin => new Request("https://worker.example/api/auth/passkeys/login/options", {
    method: "POST",
    headers: { Origin: origin },
  });

  assert.deepEqual(
    webAuthnSettings(request(secondPreview), env),
    { rpID: "perfumeria-jb.pages.dev", origin: secondPreview },
  );

  for (const unapproved of [
    "https://another-preview.perfumeria-jb.pages.dev",
    "https://feature-purchase-intake-unli.perfumeria-jb.pages.dev.evil.example",
    "http://feature-purchase-intake-unli.perfumeria-jb.pages.dev",
  ]) {
    assert.throws(
      () => webAuthnSettings(request(unapproved), env),
      error => error.code === "passkey_origin_rejected" && error.status === 403,
      "must reject the unapproved WebAuthn origin " + unapproved,
    );
  }
});

test("WebAuthn rejects a malformed configured relying-party origin", () => {
  const request = new Request("https://worker.example/api/auth/passkeys/login/options", {
    method: "POST",
    headers: { Origin: "https://perfumeria-jb.pages.dev" },
  });
  assert.throws(
    () => webAuthnSettings(request, {
      WEBAUTHN_RP_ID: "perfumeria-jb.pages.dev",
      WEBAUTHN_ORIGIN: "https://perfumeria-jb.pages.dev/unexpected-path",
    }),
    error => error.code === "passkeys_not_configured" && error.status === 503,
  );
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
  assert.match(browser, /Las llaves de acceso están vinculadas al dominio donde se registran/u);
  assert.match(browser, /response\.redirected/u);
  assert.match(browser, /admin_api_intercepted/u);
  assert.match(browser, /admin_api_network_or_access/u);
  assert.match(browser, /CORS.*Cloudflare Access/u);
  assert.match(browser, /content-type/u);
  assert.match(browser, /saveAdminSessionToken\(result\.sessionToken, rememberMe\)/u);
  assert.match(browser, /readAdminSessionToken\(\) !== result\.sessionToken/u);
  assert.match(browser, /await api\("\/api\/auth\/me"\)/u);
  assert.ok(browser.indexOf('await api("/api/auth/me")') < browser.indexOf("window.location.reload()"));
  assert.match(browser, /clearAdminSessionToken\(\);[\s\S]*?La llave fue verificada/u);
  assert.match(browser, /window\.confirm/u);
});
