import test from "node:test";import assert from "node:assert/strict";
import {DEFAULT_CURRENCY_SETTINGS,normalizeCurrencySettings} from "../src/domain/currency-settings.mjs";
const currencies=[{code:"USD",enabled:true},{code:"NIO",enabled:true}];
test("currency settings default to NIO with no fabricated rate",()=>assert.deepEqual(normalizeCurrencySettings({}, {enabledCurrencies:currencies}),{...DEFAULT_CURRENCY_SETTINGS}));
test("currency settings accept both base currencies and a manual USD-to-NIO rate",()=>{
 assert.deepEqual(normalizeCurrencySettings({baseCurrency:"usd",usdToNioRate:"36.500001"},{enabledCurrencies:currencies}),{baseCurrency:"USD",usdToNioRate:36.500001});
 assert.deepEqual(normalizeCurrencySettings({baseCurrency:"NIO",usdToNioRate:36.5},{enabledCurrencies:currencies}),{baseCurrency:"NIO",usdToNioRate:36.5});
});
test("currency settings allow an unconfigured rate",()=>assert.equal(normalizeCurrencySettings({baseCurrency:"NIO",usdToNioRate:""},{enabledCurrencies:currencies}).usdToNioRate,null));
test("currency settings reject unsupported or disabled base currencies",()=>{
 assert.throws(()=>normalizeCurrencySettings({baseCurrency:"EUR"},{enabledCurrencies:currencies}),/USD o NIO/u);
 assert.throws(()=>normalizeCurrencySettings({baseCurrency:"USD"},{enabledCurrencies:[{code:"NIO",enabled:true}]}),/habilitada/u);
});
test("currency settings reject invalid exchange rates",()=>{for(const usdToNioRate of [0,-1,100001,"36.1234567","abc","1e3"])assert.throws(()=>normalizeCurrencySettings({baseCurrency:"NIO",usdToNioRate},{enabledCurrencies:currencies}),/tasa/u);});
test("currency settings reject malformed payloads and currency lists",()=>{
 assert.throws(()=>normalizeCurrencySettings(null,{enabledCurrencies:currencies}),/objeto/u);
 assert.throws(()=>normalizeCurrencySettings({},{enabledCurrencies:"USD"}),/lista/u);
});
