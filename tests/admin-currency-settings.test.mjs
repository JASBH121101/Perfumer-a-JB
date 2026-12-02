import test from "node:test";import assert from "node:assert/strict";import{readFile}from"node:fs/promises";
const [html,script,worker,preview,sw]=await Promise.all(["../public/admin/index.html","../public/assets/admin-v2.js","../src/worker/index.mjs","../scripts/performance-preview-server.mjs","../public/admin/sw.js"].map(path=>readFile(new URL(path,import.meta.url),"utf8")));
test("currency preferences have a dedicated settings view",()=>{
 assert.match(html,/data-operation-open="currency"/u);assert.match(html,/data-operation-view="currency"[^>]*hidden/u);
 for(const id of["currency-settings-form","accounting-base-currency","usd-to-nio-rate","currency-settings-summary","save-currency-settings","currency-settings-message"])assert.match(html,new RegExp('id="'+id+'"'));
 assert.match(script,/function renderCurrencySettings\\(\\)/u);assert.match(script,/renderCurrencySettings\\(\\)/u);assert.match(script,/\\/api\\/admin\\/currency-settings/u);assert.match(script,/data\\.currencySettings/u);assert.match(html,/Moneda de referencia/u);
});
test("currency settings are owner-authenticated and same-origin protected",()=>{
 const start=worker.indexOf("async function handleAdmin("),route=worker.indexOf('pathname === "/api/admin/currency-settings" && request.method === "PUT"',start),guard=worker.indexOf("assertSameOrigin(request,url,env)",route);
 assert.ok(start>=0&&route>start&&guard>route);assert.match(worker.slice(route,worker.indexOf('if (pathname === "/api/admin/storefront-settings"',route)),/application\\.updateCurrencySettings/u);
});
test("currency settings are isolated in the synthetic QA preview",()=>{
 assert.match(preview,/pathname==="\\/api\\/admin\\/currency-settings"/u);assert.match(preview,/normalizeCurrencySettings/u);assert.match(preview,/currencySettings: \\{ \\.\\.\\.currencySettings \\}/u);assert.match(sw,/perfumeria-jb-admin-shell-v54/u);
});
