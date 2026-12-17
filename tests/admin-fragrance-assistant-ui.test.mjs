import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const adminHtml = readFileSync(new URL("../public/admin/index.html", import.meta.url), "utf8");
const adminJs = readFileSync(new URL("../public/assets/admin-v2.js", import.meta.url), "utf8");
const worker = readFileSync(new URL("../src/worker/index.mjs", import.meta.url), "utf8");
const adminCss = readFileSync(new URL("../public/assets/maison-jb-admin-compact.css", import.meta.url), "utf8");
const adminSw = readFileSync(new URL("../public/admin/sw.js", import.meta.url), "utf8");
const assistant = readFileSync(new URL("../public/assets/admin-fragrance-assistant.mjs", import.meta.url), "utf8");

test("Admin exposes the JBAE search only in the perfume product template", () => {
  assert.match(adminJs, /const jbaeMarkup=categoryId==="perfumes"/u);
  assert.match(adminJs, /data-jbae-query/u);
  assert.match(adminJs, /data-jbae-brand/u);
  assert.match(adminJs, /data-jbae-search/u);
  assert.ok(adminHtml.includes("jbae-first=20261215-v1"), "Admin cache must identify the JBAE-first layout");
  assert.ok(adminHtml.includes("jbae-autofill=20261217-research-evidence-b2-free-v1"), "Admin cache must refresh the commercial-family rule UI");
  assert.ok(adminHtml.includes("jbae-evidence=20261217-b2-free-v1"), "Admin must refresh the evidence-preview stylesheet");
  assert.ok(adminSw.includes('const CACHE_NAME="perfumeria-jb-admin-shell-v104"'), "PWA shell must invalidate cached Research Engine B2 assets");
  assert.ok(adminSw.includes('"/assets/admin-fragrance-assistant.mjs"'), "PWA shell must precache the research module");
  assert.ok(adminSw.includes('"/assets/maison-jb-admin-compact.css"'), "PWA shell must precache the evidence preview styles");
  assert.match(adminJs, /data-jbae-refresh/u);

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
  assert.match(adminJs, /blockedFieldLabels/u);
  assert.match(adminJs, /Alternativas devueltas por las fuentes/u);
  assert.match(adminJs, /Confianza reportada/u);
  assert.match(adminJs, /not_reported/u);
  assert.match(adminJs, /value_without_field_evidence/u);
  assert.match(adminJs, /jbae-evidence-blocked/u);

  assert.match(adminJs, /readJbaeResearchCache/u);
  assert.match(adminJs, /writeJbaeResearchCache/u);
  assert.match(adminJs, /forceRefresh/u);
  assert.match(adminJs, /data-jbae-refresh/u);
  assert.match(adminJs, /Prioridad de revisión/u);
  assert.match(adminJs, /Evidencia caducada/u);
  assert.match(adminJs, /Fuente oficial \/ primaria declarada/u);
  assert.match(assistant, /export function classifyJbaeEvidenceSource/u);
  assert.match(assistant, /export function evaluateJbaeEvidenceFreshness/u);
  assert.match(assistant, /export function readJbaeResearchCache/u);
  assert.match(assistant, /export function writeJbaeResearchCache/u);
  assert.match(assistant, /RESEARCH_CACHE_MATCH_TTL_MS = 15 \* 60 \* 1000/u);
  assert.match(assistant, /RESEARCH_CACHE_EMPTY_TTL_MS = 2 \* 60 \* 1000/u);
  assert.match(assistant, /RESEARCH_CACHE_MAX_ENTRIES = 20/u);

});

test("JBAE applies only whitelisted olfactory fields and never overwrites populated fields", () => {
  assert.match(adminJs, /buildJbaeFragranceFieldPatch\(match\)/u);
  assert.match(adminJs, /key==="description"/u);
  assert.match(adminJs, /key==="timesOfDay"\|\|key==="aromaticProfiles"/u);
  assert.match(adminJs, /options.some\(option=>option.checked\)/u);
  assert.match(adminJs, /String\(target.value\|\|""\).trim\(\)/u);
  assert.match(adminJs, /fieldEvidence=match.fieldEvidence/u);
  assert.match(adminJs, /Gourmand/u);
  assert.match(adminJs, /no añade afirmaciones de duración, intensidad o estela/u);
  assert.match(adminJs, /Se aplicaron /u);
  assert.match(adminJs, /commercialFamily:"Familia comercial"/u);
  assert.match(adminJs, /Regla comercial local/u);
  assert.match(adminJs, /contenido real del frasco en ml no se deducen/u);
  assert.match(adminJs, /buildJbaeFragranceFieldPatch\(match\)/u);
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
  assert.match(adminCss, /\.jbae-evidence-blocked\{/u);
  assert.match(adminCss, /\.jbae-evidence-summary\{/u);
  assert.match(adminCss, /grid-template-columns:minmax\\(0,1fr\\) minmax\\(0,1fr\\) auto auto/u);
});


test("JBAE is the first assistant section in step 2, before manual profile and olfactory fields", () => {
  const markupStart = adminJs.indexOf("const markup=");
  const jbaeIndex = adminJs.indexOf("    jbaeMarkup+", markupStart);
  const regularIndex = adminJs.indexOf("    regularMarkup+", markupStart);
  const profileIndex = adminJs.indexOf("    profileMarkup+", markupStart);
  assert.ok(markupStart >= 0 && jbaeIndex > markupStart);
  assert.ok(regularIndex > jbaeIndex);
  assert.ok(profileIndex > jbaeIndex);
});
