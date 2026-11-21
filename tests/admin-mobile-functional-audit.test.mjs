import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const audit = await readFile(new URL("../scripts/audit-admin-mobile-functional.mjs", import.meta.url), "utf8");
const adminScript = await readFile(new URL("../public/assets/admin-v2.js", import.meta.url), "utf8");

test("Admin mobile functional audit is confined to local synthetic preview", () => {
  assert.match(audit, /127\.0\.0\.1","localhost/);
  assert.match(audit, /isolated local preview/);
  assert.match(audit, /serviceWorkers:"block"/);
  assert.match(audit, /acceptDownloads:true/);
  assert.match(audit, /Synthetic-Password-123!/);
  assert.match(audit, /Only mock auth requests may mutate/);
});

test("Functional audit covers five navigation modules, modal, forms, PDF and exports", () => {
  for (const name of ["home","catalog","sales","pdf","settings"]) assert.ok(audit.includes('"'+name+'"'));
  assert.match(audit, /44px minimum touch targets/);
  assert.match(audit, /\.admin-nav \[data-admin-nav\]/);
  assert.ok(audit.includes('.admin-nav [data-admin-nav="${section}"]'));
  assert.match(audit, /product editor opens as accessible modal/i);
  assert.match(audit, /PDF preview opens accessible design dialog/);
  assert.match(audit, /JSON backup downloads a valid schema document/);
  assert.match(audit, /CSV export downloads the expected column header/);
  assert.match(audit, /Logout clears the synthetic session/);
  assert.match(audit, /Synthetic login flow restores dashboard/);
  assert.match(audit, /External requests were observed/);
  assert.match(audit, /Runtime errors:/);
});


test("Required forms are validated only while their containing UI is visible", () => {
  assert.match(audit, /\.admin-nav \[data-admin-nav="catalog"\]'"\)\.click\(\);\\s*const categoryValid=/);
  assert.match(audit, /const contactDetails=page\.locator\("\.admin-settings-details"\);\\s*if\(!\(await contactDetails\.evaluate\(node=>node\.open\)\)\)await contactDetails\.locator\("summary"\)\.click\(\);\\s*const contactValid=/);
});

test("CSV export audit accounts for the UTF-8 BOM before checking the schema header", () => {
  assert.ok(audit.includes('csv.startsWith("\\uFEFF"+csvHeader)'));
  assert.ok(audit.includes('replace(/^\\uFEFF/u,"")'));
  assert.match(adminScript, /"\\uFEFF"\+rows\.join\("\\r\\n"\)/);
});

test("Admin mobile functional audit parses as valid Node ESM", () => {
  execFileSync(process.execPath, ["--check", fileURLToPath(new URL("../scripts/audit-admin-mobile-functional.mjs", import.meta.url))], { stdio: "pipe" });
});

test("Admin product editor formats gross margin and restores focus without recursion", () => {
  assert.match(adminScript, /function formatGrossMargin\(salePrice,cost\)/);
  assert.match(adminScript, /\(sale-purchase\)\/sale/);
  assert.match(adminScript, /function restoreProductEditorFocus\(\)\s*\{\s*const target=editorReturnFocus;/);
  assert.doesNotMatch(adminScript, /function restoreProductEditorFocus\(\)\s*\{\s*restoreProductEditorFocus\(\);/);
});
