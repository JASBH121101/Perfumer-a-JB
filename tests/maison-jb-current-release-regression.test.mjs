import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const storefront = await readFile(new URL("../public/index.html", import.meta.url), "utf8");
const admin = await readFile(new URL("../public/admin/index.html", import.meta.url), "utf8");

test("MAISON JB availability filter defaults to the inclusive Todas option", () => {
  const selector = storefront.match(/<select id="availability-filter"[\s\S]*?<\/select>/u)?.[0] || "";
  assert.ok(selector, "Availability selector must exist");
  assert.match(selector, /<option value="" selected>Todas<\/option>/u);
  assert.ok(selector.indexOf('<option value="" selected>Todas</option>') < selector.indexOf('<option value="available">'));
});

test("MAISON JB Admin loads the current evidence-aware JBAE assistant asset", () => {
  const script = admin.match(/<script[^>]+admin-v2\.js[^>]*>/u)?.[0] || "";
  assert.ok(script, "Admin application script must exist");
  assert.match(script, /jbae-autofill=20261217-research-evidence-v1&jbae-local-cache=20261217-b2-local-cache-v1/u);
  assert.match(script, /jbae-fragrance-assistant=20261217-commercial-family-rules-v1/u);
});
