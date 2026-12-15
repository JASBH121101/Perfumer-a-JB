import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const adminHtml = readFileSync(new URL("../public/admin/index.html", import.meta.url), "utf8");
const adminJs = readFileSync(new URL("../public/assets/admin-v2.js", import.meta.url), "utf8");
const worker = readFileSync(new URL("../src/worker/index.mjs", import.meta.url), "utf8");
const adminCss = readFileSync(new URL("../public/assets/maison-jb-admin-compact.css", import.meta.url), "utf8");

test("Admin exposes the JBAE search only in the perfume product template", () => {
  assert.match(adminJs, /const jbaeMarkup=categoryId==="perfumes"/u);
  assert.match(adminJs, /data-jbae-query/u);
  assert.match(adminJs, /data-jbae-brand/u);
  assert.match(adminJs, /data-jbae-search/u);
  assert.match(adminHtml, /jbae-fragrance-assistant=20261215-v1&jbae-source-rights=20261215-v2/u);
});

test("JBAE results require explicit selection and an editable preview before applying", () => {
  assert.match(adminJs, /result\?\.engine!=="JBAE"\|\|!Array\.isArray\(result\.matches\)/u);
  assert.match(adminJs, /data-jbae-match-index/u);
  assert.match(adminJs, /function renderJbaePreview\(match\)/u);
  assert.match(adminJs, /control\.dataset\.jbaeField=key/u);
  assert.match(adminJs, /data-jbae-apply/u);
  assert.match(adminJs, /match\.source\.license/u);
  assert.match(adminJs, /match\.source\.licenseUrl/u);
  assert.match(adminJs, /Consultar licencia/u);
  assert.match(adminJs, /match\.source\.notice/u);
  assert.match(adminJs, /previewField\.value/u);
});

test("JBAE applies only whitelisted olfactory fields and never overwrites populated fields", () => {
  assert.match(adminJs, /buildJbaeFragranceFieldPatch\(match\)/u);
  assert.match(adminJs, /const target=form\?\.elements\["attribute:"\+key\]/u);
  assert.match(adminJs, /if\(String\(target\.value\|\|""\)\.trim\(\)\)\{skipped\+\+;return;\}/u);
  assert.match(adminJs, /Se aplicaron /u);
});

test("JBAE route fails closed without its service binding and does not save product data", () => {
  assert.match(worker, /!env\?\.JBAE_FRAGRANCE \|\| typeof env\.JBAE_FRAGRANCE\.fetch !== "function"/u);
  assert.match(worker, /jbae_fragrance_unavailable/u);
  assert.match(worker, /jbae\.internal\/v1\/fragrance\/search/u);
  assert.match(worker, /return json\(\{ success: true, \.\.\.result \}\)/u);
  assert.doesNotMatch(worker.slice(worker.indexOf('pathname === "/api/admin/advisor/fragrance-search"'), worker.indexOf("const productMatch")), /saveProduct|updateProduct|repository\.save/u);
});

test("JBAE preview has responsive Dark Luxury styling and accessible status announcements", () => {
  assert.match(adminJs, /data-jbae-status role="status" aria-live="polite"/u);
  assert.match(adminCss, /\.jbae-assistant\{/u);
  assert.match(adminCss, /@media\(max-width:767px\)[\s\S]*?\.jbae-assistant__search\{grid-template-columns:minmax\(0,1fr\)\}/u);
  assert.match(adminCss, /background:#111114;color:#F3EEE9/u);
});


test("JBAE is the first assistant section in step 2, before manual profile and olfactory fields", () => {
  const jbaeStart = adminJs.indexOf("const jbaeMarkup=categoryId===\"perfumes\"");
  const markupStart = adminJs.indexOf("const markup=", jbaeStart);
  const markupEnd = adminJs.indexOf("\\n    (fields.some", markupStart);
  const block = adminJs.slice(markupStart, markupEnd > markupStart ? markupEnd : markupStart + 1200);
  assert.ok(jbaeStart >= 0 && markupStart > jbaeStart);
  assert.ok(block.indexOf("jbaeMarkup+") < block.indexOf("regularMarkup+"));
  assert.ok(block.indexOf("jbaeMarkup+") < block.indexOf("profileMarkup+"));
});
