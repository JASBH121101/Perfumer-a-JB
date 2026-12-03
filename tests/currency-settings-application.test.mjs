import test from "node:test";import assert from "node:assert/strict";
import {createCatalogApplication} from "../src/application/catalog-application.mjs";
function repositoryFactory(){
 const state={currencySettings:{baseCurrency:"NIO",usdToNioRate:null}};
 return {state,async listProducts(){return[];},async listCategories(){return[];},async listEnabledCurrencies(){return[{code:"USD",enabled:true},{code:"NIO",enabled:true}];},async listFieldDefinitions(){return[];},async listBusinessContacts(){return[];},async getCatalogSettings(){return{primaryCurrency:"USD",photosEnabled:true,stockLowThreshold:3};},async getCurrencySettings(){return structuredClone(state.currencySettings);},async saveCurrencySettings(settings){state.currencySettings=structuredClone(settings);return structuredClone(settings);}};
}
test("Admin saves accounting base and manually configured USD-to-NIO rate",async()=>{
 const repository=repositoryFactory(),app=createCatalogApplication({repository});
 const saved=await app.updateCurrencySettings({baseCurrency:"USD",usdToNioRate:"36.5"});
 assert.deepEqual(saved,{baseCurrency:"USD",usdToNioRate:36.5});assert.deepEqual(repository.state.currencySettings,saved);
});
test("Admin rejects a base currency that is disabled",async()=>{
 const repository=repositoryFactory();repository.listEnabledCurrencies=async()=>[{code:"NIO",enabled:true}];
 const app=createCatalogApplication({repository});
 await assert.rejects(app.updateCurrencySettings({baseCurrency:"USD",usdToNioRate:36.5}),/habilitada/u);
});
test("Bootstrap keeps accounting currency settings separate from catalog reference currency",async()=>{
 const repository=repositoryFactory(),bootstrap=await createCatalogApplication({repository}).getAdminBootstrapData();
 assert.deepEqual(bootstrap.currencySettings,repository.state.currencySettings);assert.equal(bootstrap.settings.primaryCurrency,"USD");
});
