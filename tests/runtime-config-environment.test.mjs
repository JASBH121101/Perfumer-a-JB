import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const source = await readFile(new URL("../public/assets/runtime-config.js", import.meta.url), "utf8");
const productionApi = "https://perfumeria-jb-stage.jaredblancoh19.workers.dev/api/";
const stagingApi = "https://perfumeria-jb-staging.jaredblancoh19.workers.dev/api/";
const stagingPreviewHosts = [
  "feature-maison-jb-featured-p.perfumeria-jb.pages.dev",
  "feature-purchase-intake-unli.perfumeria-jb.pages.dev",
];

function resolveApi(hostname) {
  const window = { location: { hostname } };
  vm.runInNewContext(source, { window });
  return window.PERFUMERIA_CONFIG.apiBaseUrl;
}


test("storefront and Admin CSP permit the production and isolated staging API Workers", async () => {
  const hosts = [
    "https://perfumeria-jb-stage.jaredblancoh19.workers.dev",
    "https://perfumeria-jb-staging.jaredblancoh19.workers.dev",
  ];
  for (const path of ["../public/index.html", "../public/admin/index.html"]) {
    const html = await readFile(new URL(path, import.meta.url), "utf8");
    const csp = html.match(/<meta http-equiv="Content-Security-Policy"[^>]*>/u)?.[0] || "";
    assert.ok(csp, path + " must define a Content Security Policy");
    for (const directive of ["img-src", "connect-src"]) {
      const value = csp.match(new RegExp(directive + "[^;]*", "u"))?.[0] || "";
      for (const host of hosts) assert.ok(value.includes(host), path + " " + directive + " must include " + host);
    }
  }
});

test("only the exact approved Pages preview alias uses the staging API", () => {
  for (const hostname of stagingPreviewHosts) {
    assert.equal(resolveApi(hostname), stagingApi);
    assert.equal(resolveApi(hostname.toUpperCase()), stagingApi);
  }
});

test("production and all unapproved hosts retain the production API", () => {
  for (const hostname of [
    "perfumeria-jb.pages.dev",
    "jasbh121101.github.io",
    "f2556af6.perfumeria-jb.pages.dev",
    "preview.perfumeria-jb.pages.dev",
    "b73a392.perfumeria-jb.pages.dev",
    "feature-maison-jb-featured-p.perfumeria-jb.pages.dev.evil.example",
    "",
  ]) {
    assert.equal(resolveApi(hostname), productionApi, hostname || "empty hostname");
  }
});
