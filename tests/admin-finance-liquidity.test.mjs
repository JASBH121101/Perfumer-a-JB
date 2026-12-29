import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const adminMarkup = readFileSync(new URL("../public/admin/index.html", import.meta.url), "utf8");
const liquidityModule = readFileSync(new URL("../public/assets/admin-finance-liquidity.js", import.meta.url), "utf8");
const liquidityCss = readFileSync(new URL("../public/assets/admin-finance-liquidity.css", import.meta.url), "utf8");

test("finance summary includes the read-only liquidity distribution panel", () => {
  assert.match(adminMarkup, /id="finance-liquidity-panel"/u);
  assert.match(adminMarkup, /id="finance-liquidity-refresh"/u);
  assert.match(adminMarkup, /id="finance-liquidity-content"/u);
  assert.match(adminMarkup, /admin-finance-liquidity\.js\?v=/u);
  assert.match(adminMarkup, /admin-finance-liquidity\.css\?v=/u);
});

test("liquidity panel reads cash register and bank account ledgers without writing financial records", () => {
  assert.match(liquidityModule, /\/api\/admin\/cash-register\/session/u);
  assert.match(liquidityModule, /\/api\/admin\/bank-accounts/u);
  assert.match(liquidityModule, /jb:admin-surface-change/u);
  assert.doesNotMatch(liquidityModule, /method:\s*["'](?:POST|PUT|PATCH|DELETE)["']/u);
});

test("liquidity chart keeps currencies separate and labels ledger limitations", () => {
  assert.match(liquidityModule, /currency/u);
  assert.match(liquidityModule, /cashPercent/u);
  assert.match(liquidityModule, /bankPercent/u);
  assert.match(liquidityModule, /Saldo de caja/u);
  assert.match(liquidityModule, /Saldo bancario/u);
  assert.match(adminMarkup, /no se incluye porque aún no existe una ubicación independiente registrada/u);
  assert.match(liquidityCss, /conic-gradient/u);
  assert.match(liquidityCss, /max-width: 520px/u);
});

test("liquidity summary preserves negative cash or bank balances and suppresses misleading percentages", () => {
  assert.match(liquidityModule, /Number\.isFinite\(amount\) \? amount : 0/u);
  assert.doesNotMatch(liquidityModule, /amount >= 0 \? amount : 0/u);
  assert.match(liquidityModule, /distributionAvailable = total > 0 && cashAmount >= 0 && bankAmount >= 0/u);
  assert.match(liquidityModule, /Saldo esperado de caja · faltante/u);
  assert.match(liquidityModule, /finance-liquidity-chart-unavailable/u);
  assert.match(liquidityModule, /cashPercent === null \? 'N\/D'/u);
  assert.match(liquidityCss, /\.finance-liquidity-chart-unavailable\s*\{/u);
});
