import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("catalog navigation QA intercepts the synthetic image despite rendition query parameters", async () => {
  const audit = await readFile(new URL("../scripts/audit-catalog-product-navigation.mjs", import.meta.url), "utf8");
  assert.match(
    audit,
    /page\.route\(url => url\.origin === target\.origin && url\.pathname === "\/assets\/qa-test\.svg"/u,
  );
  assert.doesNotMatch(
    audit,
    /page\.route\("\*\*\/assets\/qa-test\.svg"/u,
    "The fixture matcher must not depend on a glob that misses query-string renditions",
  );
});

test("catalog navigation QA fixture is restricted to the local preview origin", async () => {
  const audit = await readFile(new URL("../scripts/audit-catalog-product-navigation.mjs", import.meta.url), "utf8");
  assert.match(audit, /target\.protocol !== "http:" \|\| !\["127\.0\.0\.1", "localhost"\]\.includes\(target\.hostname\)/u);
  assert.match(audit, /url\.origin === target\.origin/u);
});
