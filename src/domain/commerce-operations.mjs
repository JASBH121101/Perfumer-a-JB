const isRecord = value => value !== null && typeof value === "object" && !Array.isArray(value);
const id = value => { const v=String(value??"").trim(); if(!/^[A-Za-z0-9._:-]{1,128}$/u.test(v)) throw new TypeError("Identificador no válido"); return v; };
const int = (value,label,min=1,max=1000000) => { const v=Number(value); if(!Number.isSafeInteger(v)||v<min||v>max) throw new TypeError(label+" no válida"); return v; };

export function normalizeBundleComponents(input, bundleProductId) {
  if(!Array.isArray(input)||input.length<1||input.length>20) throw new TypeError("Un combo debe contener entre 1 y 20 componentes");
  const parent=id(bundleProductId);
  const items=input.map(item=>{
    if(!isRecord(item)) throw new TypeError("Componente no válido");
    const productId=id(item.productId);
    if(productId===parent) throw new TypeError("Un combo no puede incluirse a sí mismo");
    return {productId,quantity:int(item.quantity,"Cantidad",1,100)};
  });
  if(new Set(items.map(x=>x.productId)).size!==items.length) throw new TypeError("No se permiten componentes duplicados");
  return items;
}

export function calculateBundleStockLimit(components, stockByProduct) {
  if(!Array.isArray(components)||components.length===0) throw new TypeError("El combo no tiene componentes");
  return Math.min(...components.map(component=>{
    const productId=id(component.productId), quantity=int(component.quantity,"Cantidad",1,100);
    const stock=Number(stockByProduct?.[productId]??0);
    if(!Number.isSafeInteger(stock)||stock<0) throw new TypeError("Existencia de componente no válida");
    return Math.floor(stock/quantity);
  }));
}

const transitions=Object.freeze({
 requested:["under_review","rejected"],
 under_review:["approved","rejected"],
 approved:["received","closed"],
 received:["resolved"],
 rejected:["closed"],
 resolved:[],
 closed:[]
});
export function transitionAfterSalesCase(record,{status,note=""}={}) {
  if(!isRecord(record)||!transitions[record.status]) throw new TypeError("Caso posventa no válido");
  if(!transitions[record.status].includes(status)) throw new TypeError("Transición posventa no permitida");
  const adminNote=String(note??"").trim();
  if(adminNote.length>1000) throw new TypeError("La nota posventa admite hasta 1000 caracteres");
  return {...record,status,adminNote};
}

export function normalizeAfterSalesSettlement(input) {
  if(!isRecord(input)) throw new TypeError("Liquidación posventa no válida");
  const settlementType=String(input.settlementType??"");
  if(!["cash_refund","transfer_refund","store_credit","exchange"].includes(settlementType)) throw new TypeError("Tipo de liquidación no permitido");
  const amountMinor=int(input.amountMinor,"Importe",0,Number.MAX_SAFE_INTEGER);
  const currencyCode=String(input.currencyCode??"").trim().toUpperCase();
  if(!/^[A-Z]{3}$/u.test(currencyCode)) throw new TypeError("Moneda no válida");
  return {caseId:id(input.caseId),settlementType,amountMinor,currencyCode,reference:String(input.reference??"").trim().slice(0,160)};
}
