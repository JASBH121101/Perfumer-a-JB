import test from "node:test";
import assert from "node:assert/strict";
import { normalizeProductPromotion, normalizeProductPromotions, getProductPromotionStatus, applyProductPromotions, getProductPromotionCurrencyOptions, getProductPromotionFamilyOptions } from "../src/domain/product-promotions.mjs";
const now=new Date("2026-12-30T12:00:00.000Z");
const base={id:"promo-12345678",name:"Oferta MAISON JB",targetType:"product",targetId:"p-1",discountType:"percentage",discountValue:20,startsAt:"2026-12-30T00:00:00.000Z",endsAt:"2027-01-10T00:00:00.000Z"};
test("promotion states include active, scheduled, paused and expired",()=>{
 assert.equal(getProductPromotionStatus(normalizeProductPromotion(base),now),"active");
 assert.equal(getProductPromotionStatus(normalizeProductPromotion({...base,startsAt:"2027-01-01T00:00:00Z"}),now),"scheduled");
 assert.equal(getProductPromotionStatus(normalizeProductPromotion({...base,paused:true}),now),"paused");
 assert.equal(getProductPromotionStatus(normalizeProductPromotion({...base,startsAt:"2026-10-01T00:00:00Z",endsAt:"2026-12-01T00:00:00Z"}),now),"expired");
});
test("product-level promotion takes precedence over parent category promotion",()=>{
 const category=normalizeProductPromotion({...base,id:"promo-category-01",targetType:"category",targetId:"cat-root",discountValue:10});
 const individual=normalizeProductPromotion({...base,id:"promo-product-01",discountValue:25});
 const product={id:"p-1",catalogCategoryId:"cat-child",prices:[{currency:"NIO",amount:800}]};
 const categories=[{id:"cat-root",parentCategoryId:null},{id:"cat-child",parentCategoryId:"cat-root"}];
 assert.equal(applyProductPromotions([product],[category],{categories,now})[0].promotion.prices[0].amount,720);
 const preferred=applyProductPromotions([product],[category,individual],{categories,now})[0];
 assert.equal(preferred.promotion.id,individual.id);assert.equal(preferred.promotion.prices[0].amount,600);
});
test("commercial-family promotions match the catalog family and outrank category offers",()=>{
 const category=normalizeProductPromotion({...base,id:"promo-category-02",targetType:"category",targetId:"cat-root",discountValue:10});
 const family=normalizeProductPromotion({...base,id:"promo-family-01",targetType:"commercial_family",targetId:"nicho",discountValue:20});
 const product={id:"p-1",catalogCategoryId:"cat-child",attributes:{commercialFamily:"Nicho"},prices:[{currency:"NIO",amount:800}]};
 const categories=[{id:"cat-root",parentCategoryId:null},{id:"cat-child",parentCategoryId:"cat-root"}];
 const preferred=applyProductPromotions([product],[category,family],{categories,now})[0];
 assert.equal(preferred.promotion.id,family.id);
 assert.equal(preferred.promotion.prices[0].amount,640);
 const individual=normalizeProductPromotion({...base,id:"promo-product-02",discountValue:30});
 const mostSpecific=applyProductPromotions([product],[category,family,individual],{categories,now})[0];
 assert.equal(mostSpecific.promotion.id,individual.id);
 assert.equal(mostSpecific.promotion.prices[0].amount,560);
 const otherFamily={...product,id:"p-2",attributes:{commercialFamily:"Diseñador"}};
 assert.equal(applyProductPromotions([otherFamily],[family],{now})[0].promotion,undefined);
});
test("family options come only from real catalog commercial families",()=>{
 assert.deepEqual(getProductPromotionFamilyOptions([
  {attributes:{commercialFamily:"Nicho"}},
  {attributes:{commercialFamily:"Árabe"}},
  {attributes:{commercialFamily:"Inspiración"}},
  {attributes:{commercialFamily:""}},
  {},
 ]),["Árabe","Nicho"]);
 assert.throws(()=>normalizeProductPromotion({...base,targetType:"commercial_family",targetId:"Genérico"}),/tipo de fragancia válido/u);
 assert.throws(()=>normalizeProductPromotion({...base,targetType:"commercial_family",targetId:"Nicho",discountType:"fixed_price",currencyCode:"NIO"}),/producto individual/u);
});
test("fixed price discounts only the configured currency and requires a lower price",()=>{
 const promo=normalizeProductPromotion({...base,discountType:"fixed_price",discountValue:650,currencyCode:"NIO"});
 const product={id:"p-1",prices:[{currency:"NIO",amount:800},{currency:"USD",amount:20}]};
 const result=applyProductPromotions([product],[promo],{now})[0];
 assert.deepEqual(result.promotion.prices,[
  {currency:"NIO",regularAmount:800,amount:650,savings:150,percentage:18.8,discounted:true},
  {currency:"USD",regularAmount:20,amount:20,savings:0,percentage:0,discounted:false},
 ]);
 assert.equal(applyProductPromotions([{...product,prices:[{currency:"NIO",amount:600}]}],[promo],{now})[0].promotion,undefined);
});
test("promotion validation rejects category fixed prices, excessive discounts and duplicate IDs",()=>{
 assert.throws(()=>normalizeProductPromotion({...base,targetType:"category",discountType:"fixed_price",currencyCode:"NIO"}),/producto individual/u);
 assert.equal(normalizeProductPromotion({...base,discountValue:90}).discountValue,90);
 assert.throws(()=>normalizeProductPromotion({...base,discountValue:90.01}),/90%/u);
 assert.throws(()=>normalizeProductPromotions([base,base]),/duplicados/u);
});

test("promotion currency options include keyed maps and array prices",()=>{
 assert.deepEqual(getProductPromotionCurrencyOptions([
  {prices:{NIO:800,USD:20}},
  {prices:[{currency:"EUR",amount:10},{currency:"USD",amount:3}]},
  {price:{currency:"CAD",amount:5}},
  {prices:{invalid:1,"NO!":2}},
 ]),["CAD","EUR","NIO","USD"]);
});
