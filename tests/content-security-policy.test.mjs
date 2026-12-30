import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const publicHtml = readFileSync(new URL("../public/index.html", import.meta.url), "utf8");
const adminHtml = readFileSync(new URL("../public/admin/index.html", import.meta.url), "utf8");
const runtimeConfig = readFileSync(new URL("../public/assets/runtime-config.js", import.meta.url), "utf8");
const pagesHeaders = readFileSync(new URL("../public/_headers", import.meta.url), "utf8");

const apiOrigins = [...runtimeConfig.matchAll(/\b(?:PRODUCTION|STAGING)_API_BASE_URL\s*=\s*["'](https:\/\/[^/]+)\/api\/["']/gu)]
  .map(match => match[1]);
assert.deepEqual(
  [...new Set(apiOrigins)].sort(),
  [
    "https://perfumeria-jb-stage.jaredblancoh19.workers.dev",
    "https://perfumeria-jb-staging.jaredblancoh19.workers.dev",
  ].sort(),
  "runtime config must pin both production and staging API origins",
);

const httpCspMatch = pagesHeaders.match(/^[ \t]*Content-Security-Policy:[ \t]*(.+)$/mu);
assert.ok(httpCspMatch, "Cloudflare Pages must define an HTTP Content-Security-Policy header");

function parsePolicy(raw) {
  const directives = new Map();
  for (const chunk of raw.split(";")) {
    const values = chunk.trim().split(/\s+/u).filter(Boolean);
    if (values.length) directives.set(values[0].toLowerCase(), values.slice(1));
  }
  return { raw, directives };
}

function readPolicy(html, label) {
  const matches = [...html.matchAll(/<meta http-equiv="Content-Security-Policy" content="([^"]+)">/gu)];
  assert.equal(matches.length, 1, label + " must define exactly one CSP meta policy");
  const metaIndex = matches[0].index ?? -1;
  const firstScriptIndex = html.search(/<script\b/iu);
  const firstLinkIndex = html.search(/<link\b/iu);
  assert.ok(metaIndex >= 0 && metaIndex < firstScriptIndex, label + " CSP must precede scripts");
  assert.ok(metaIndex >= 0 && metaIndex < firstLinkIndex, label + " CSP must precede external stylesheets");
  return parsePolicy(matches[0][1]);
}

function includesDirective(directives, name, value, label) {
  assert.ok(directives.get(name)?.includes(value), label + " must allow " + value + " in " + name);
}

const httpHeaderPolicy = parsePolicy(httpCspMatch[1]);

for (const [label, html] of [["storefront", publicHtml], ["admin", adminHtml]]) {
  test(label + " CSP keeps executable scripts same-origin only", () => {
    const { directives } = readPolicy(html, label);
    assert.deepEqual(directives.get("script-src"), ["'self'"]);
    assert.ok(!directives.get("script-src")?.includes("'unsafe-inline'"));
    assert.ok(!directives.get("script-src")?.includes("'unsafe-eval'"));
    assert.ok(!/<script(?![^>]*\bsrc=)[^>]*>/iu.test(html), label + " must not add inline scripts");
  });

  test(label + " CSP permits only required style, image, font and API origins", () => {
    const { directives } = readPolicy(html, label);
    includesDirective(directives, "style-src", "'self'", label);
    includesDirective(directives, "style-src", "'unsafe-inline'", label);
    for (const apiOrigin of apiOrigins) {
      includesDirective(directives, "img-src", apiOrigin, label);
      includesDirective(directives, "connect-src", apiOrigin, label);
    }
    includesDirective(directives, "img-src", "blob:", label);
    includesDirective(directives, "img-src", "data:", label);
  });

  test(label + " CSP blocks plugins and restricts base, forms and frames", () => {
    const { directives } = readPolicy(html, label);
    assert.deepEqual(directives.get("object-src"), ["'none'"]);
    assert.deepEqual(directives.get("base-uri"), ["'self'"]);
    assert.deepEqual(directives.get("form-action"), ["'self'"]);
    assert.deepEqual(directives.get("frame-src"), ["'none'"]);
    assert.deepEqual(directives.get("default-src"), ["'self'"]);
  });
}

test("Cloudflare Pages HTTP CSP permits both configured production and staging API origins", () => {
  for (const apiOrigin of apiOrigins) {
    includesDirective(httpHeaderPolicy.directives, "img-src", apiOrigin, "Cloudflare Pages HTTP headers");
    includesDirective(httpHeaderPolicy.directives, "connect-src", apiOrigin, "Cloudflare Pages HTTP headers");
  }
});

test("Cloudflare Pages does not cache runtime API configuration across deployments", () => {
  assert.match(pagesHeaders, /\/assets\/runtime-config\.js\s+Cache-Control: no-store, max-age=0/u);
  assert.match(pagesHeaders, /\/assets\/\*\s+Cache-Control: public, max-age=86400, stale-while-revalidate=604800/u);
});

test("Cloudflare Pages applies HTTP security headers stronger than the meta fallback", () => {
  assert.match(pagesHeaders, /X-Content-Type-Options: nosniff/u);
  assert.match(pagesHeaders, /X-Frame-Options: DENY/u);
  assert.match(pagesHeaders, /Strict-Transport-Security: max-age=31536000/u);
  assert.match(pagesHeaders, /frame-ancestors 'none'/u);
});

for (const [label, html] of [["storefront", publicHtml], ["admin", adminHtml]]) {
  test(label + " avoids external Google Fonts requests under the strict CSP", () => {
    assert.equal(html.includes("fonts.googleapis.com"), false);
    assert.equal(html.includes("fonts.gstatic.com"), false);
    assert.equal(html.includes("DM+Sans"), false);
    assert.equal(html.includes("Playfair+Display"), false);
  });
}
