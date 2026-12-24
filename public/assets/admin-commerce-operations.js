import { readAdminSessionToken } from "./admin-session.js?v=20261122-remember-me-v2";

const $ = selector => document.querySelector(selector);
const dashboard = $("#dashboard");
const panel = $("#admin-panel-orders");
const API_BASE_URL = String(globalThis.PERFUMERIA_CONFIG?.apiBaseUrl ?? "").trim();
const API_ROOT = API_BASE_URL
  ? new URL(API_BASE_URL.endsWith("/") ? API_BASE_URL : API_BASE_URL + "/")
  : new URL("../api/", import.meta.url);
const API_NOT_CONFIGURED = !API_BASE_URL;
const state = { products: [], bundles: [], orders: [], cases: [], loadingOrder: false };
const CASE_LABELS = Object.freeze({
  requested:"Solicitado",under_review:"En revisión",approved:"Aprobado",rejected:"Rechazado",
  received:"Recibido",resolved:"Resuelto",closed:"Cerrado",
});
const CASE_TRANSITIONS = Object.freeze({
  requested:["under_review","rejected"],under_review:["approved","rejected"],
  approved:["received","closed"],received:["resolved"],rejected:["closed"],
  resolved:[],closed:[],
});
const SETTLEMENT_LABELS = Object.freeze({
  cash_refund:"Reembolso en efectivo",transfer_refund:"Reembolso por transferencia",
  store_credit:"Saldo a favor",exchange:"Cambio de producto",
});

function node(tag,className="",value="") {
  const element=document.createElement(tag);
  if (className) element.classList.add(...String(className).split(/\s+/u).filter(Boolean));
  if(value!==undefined&&value!==null) element.textContent=String(value);
  return element;
}
function message(target,text,kind="") {
  const element=$(target);
  if(!element)return;
  element.textContent=text;
  element.dataset.state=kind;
}
function apiPath(path){return String(path).replace(/^\/api\//u,"");}
async function adminApi(path,options={}) {
  if(API_NOT_CONFIGURED) throw new Error("La API segura no está configurada en este entorno.");
  const endpoint=new URL(apiPath(path),API_ROOT);
  const token=readAdminSessionToken();
  const response=await fetch(endpoint,{
    ...options,credentials:"include",
    headers:{
      Accept:"application/json",
      ...(options.body?{"Content-Type":"application/json"}:{}),
      ...(token?{Authorization:"Bearer "+token}:{}),
      ...(options.headers||{}),
    },
  });
  const result=await response.json().catch(()=>({}));
  if(!response.ok) throw new Error(result.message||"La operación no pudo completarse.");
  return result;
}
function option(select,value,label) {
  const item=node("option","",label);item.value=value;select.append(item);
}
function renderProducts() {
  const bundleSelect=$("#commerce-bundle-product");
  const componentHost=$("#commerce-component-options");
  if(!bundleSelect||!componentHost)return;
  const selected=bundleSelect.value;
  bundleSelect.replaceChildren();
  option(bundleSelect,"","Seleccioná el producto que representa el combo");
  for(const product of state.products) option(bundleSelect,product.id,product.name+(product.sku?" · "+product.sku:""));
  if(state.products.some(product=>product.id===selected))bundleSelect.value=selected;
  renderComponentChoices();
}
function renderComponentChoices() {
  const host=$("#commerce-component-options");
  const bundleId=$("#commerce-bundle-product")?.value||"";
  if(!host)return;
  host.replaceChildren();
  const candidates=state.products.filter(product=>product.id!==bundleId&&!product.isBundle);
  if(!candidates.length){host.append(node("p","muted","No hay productos publicados disponibles para componentes."));return;}
  for(const product of candidates){
    const row=node("label","commerce-component-row");
    const check=node("input");check.type="checkbox";check.value=product.id;check.dataset.productId=product.id;
    const details=node("span","commerce-component-name",product.name);
    if(product.sku)details.append(node("small","muted","SKU "+product.sku));
    const quantity=node("input","commerce-component-quantity");
    quantity.type="number";quantity.min="1";quantity.max="100";quantity.step="1";quantity.value="1";
    quantity.setAttribute("aria-label","Unidades de "+product.name+" por combo");
    row.append(check,details,quantity);host.append(row);
  }
}
function renderBundles() {
  const host=$("#commerce-bundle-list");if(!host)return;
  host.replaceChildren();
  if(!state.bundles.length){host.append(node("p","muted","Todavía no hay combos configurados."));return;}
  for(const bundle of state.bundles){
    const card=node("article","commerce-operation-item");
    const heading=node("div","commerce-operation-item__heading");
    heading.append(node("strong","",bundle.name),node("span","commerce-stock-limit",bundle.stockLimit+" combos disponibles"));
    card.append(heading);
    const detail=node("p","muted",bundle.components.map(item=>item.quantity+" × "+item.name).join(" · "));
    card.append(detail);
    const actions=node("div","commerce-operation-actions");
    const toggle=node("button","button button-outline",bundle.isActive?"Desactivar combo":"Activar combo");
    toggle.type="button";toggle.dataset.bundleProductId=bundle.bundleProductId;toggle.dataset.bundleActive=String(!bundle.isActive);
    actions.append(toggle);card.append(actions);host.append(card);
  }
}
async function loadBundles() {
  const result=await adminApi("/api/admin/commerce/bundles");
  state.bundles=result.bundles||[];renderBundles();
}
async function loadProducts() {
  const result=await adminApi("/api/admin/commerce/products");
  state.products=result.products||[];renderProducts();
}
function renderOrderItems(order) {
  const host=$("#commerce-after-sales-items");if(!host)return;
  host.replaceChildren();
  const items=Array.isArray(order?.items)?order.items:[];
  for(const item of items){
    if(!item.productId)continue;
    const row=node("label","commerce-component-row");
    const check=node("input");check.type="checkbox";check.value=item.productId;check.dataset.productId=item.productId;
    const label=node("span","commerce-component-name",item.name||item.productName||"Artículo");
    label.append(node("small","muted","Comprado: "+Number(item.quantity)));
    const quantity=node("input","commerce-component-quantity");quantity.type="number";quantity.min="1";
    quantity.max=String(Math.max(1,Number(item.quantity)||1));quantity.value="1";
    quantity.dataset.maxQuantity=quantity.max;quantity.setAttribute("aria-label","Cantidad a gestionar de "+label.textContent);
    row.append(check,label,quantity);host.append(row);
  }
  if(!host.children.length)host.append(node("p","muted","Este pedido no tiene artículos disponibles para una gestión posventa."));
}
async function loadOrders() {
  const select=$("#commerce-after-sales-order");if(!select)return;
  const result=await adminApi("/api/admin/public-orders?limit=100");
  state.orders=(result.orders||[]).filter(order=>["delivered","completed"].includes(order.status));
  const selected=select.value;
  select.replaceChildren();option(select,"","Seleccioná un pedido entregado");
  for(const order of state.orders){
    const label=(order.customerName||order.customer_name||"Cliente")+" · "+String(order.id).slice(0,10)+" · "+order.status;
    option(select,order.id,label);
  }
  if(state.orders.some(order=>order.id===selected))select.value=selected;
  if(select.value)await loadOrderItems(select.value);
  else renderOrderItems(null);
}
async function loadOrderItems(orderId) {
  if(!orderId){renderOrderItems(null);return;}
  state.loadingOrder=true;
  const result=await adminApi("/api/admin/public-orders/"+encodeURIComponent(orderId));
  renderOrderItems(result.order);
  state.loadingOrder=false;
}
function formatMoney(minor,currencyCode) {
  try{return new Intl.NumberFormat("es-NI",{style:"currency",currency:currencyCode||"NIO"}).format(Number(minor)/100);}
  catch{return (Number(minor)/100).toFixed(2)+" "+currencyCode;}
}
function renderCases() {
  const host=$("#commerce-after-sales-list");if(!host)return;
  host.replaceChildren();
  if(!state.cases.length){host.append(node("p","muted","No hay casos posventa registrados."));return;}
  for(const record of state.cases){
    const card=node("article","commerce-operation-item commerce-after-sales-case");
    const heading=node("div","commerce-operation-item__heading");
    heading.append(node("strong","",record.caseNumber+" · "+(record.customerName||"Cliente")),node("span","commerce-case-status",CASE_LABELS[record.status]||record.status));
    card.append(heading);
    card.append(node("p","",record.caseType+" · "+record.reason));
    const itemText=(record.items||[]).map(item=>item.quantity+" × "+item.name).join(" · ");
    card.append(node("p","muted",itemText));
    if(record.adminNote)card.append(node("p","muted","Nota: "+record.adminNote));
    const settlements=record.settlements||[];
    for(const item of settlements){
      card.append(node("p","commerce-settlement-line",
        (SETTLEMENT_LABELS[item.type]||item.type)+" · "+formatMoney(item.amountMinor,item.currencyCode)+(item.reference?" · "+item.reference:"")));
    }
    const actions=node("div","commerce-case-actions");
    const canWriteAfterSales = dashboard?.dataset.canWriteOrders === "true";
    const next=CASE_TRANSITIONS[record.status]||[];
    if(canWriteAfterSales&&next.length){
      const form=node("form","commerce-case-transition");
      const select=node("select");select.name="status";select.setAttribute("aria-label","Nuevo estado del caso");
      for(const status of next)option(select,status,CASE_LABELS[status]||status);
      const note=node("input");note.name="note";note.maxLength=1000;
      const submit=node("button","button button-outline","Actualizar estado");submit.type="submit";
      form.dataset.caseId=record.id;form.append(select,note,submit);actions.append(form);
    }
    if(canWriteAfterSales&&["approved","received"].includes(record.status)){
      const form=node("form","commerce-case-settlement");
      form.dataset.caseId=record.id;
      const type=node("select");type.name="settlementType";type.setAttribute("aria-label","Tipo de liquidación");
      for(const [value,label] of Object.entries(SETTLEMENT_LABELS))option(type,value,label);
      const amount=node("input");amount.name="amount";amount.type="number";amount.min="0.01";amount.step="0.01";amount.required=true;
      const reference=node("input");reference.name="reference";reference.maxLength=160;
      const submit=node("button","button button-outline","Registrar liquidación");submit.type="submit";
      form.append(type,amount,reference,submit);actions.append(form);
    }
    if(actions.children.length)card.append(actions);
    host.append(card);
  }
}
async function loadCases() {
  const result=await adminApi("/api/admin/after-sales?status=all&limit=100");
  state.cases=result.cases||[];renderCases();
}
async function refreshBundles() {
  try {
    message("#commerce-bundles-message","Actualizando combos…");
    await Promise.all([loadProducts(),loadBundles()]);
    message("#commerce-bundles-message","Combos actualizados.","success");
  } catch(error) {
    message("#commerce-bundles-message",error.message||"No se pudieron actualizar los combos.","error");
  }
}
async function refreshAfterSales() {
  try {
    message("#commerce-operations-message","Actualizando casos…");
    await Promise.all([loadOrders(),loadCases()]);
    message("#commerce-operations-message","Casos de posventa actualizados.","success");
  } catch(error) {
    message("#commerce-operations-message",error.message||"No se pudieron actualizar los casos de posventa.","error");
  }
}
$("#commerce-bundle-product")?.addEventListener("change",renderComponentChoices);
$("#commerce-bundle-form")?.addEventListener("submit",async event=>{
  event.preventDefault();
  const form=event.currentTarget;
  const components=[...form.querySelectorAll("[data-product-id]:checked")].map(check=>{
    const quantity=check.closest(".commerce-component-row")?.querySelector(".commerce-component-quantity")?.value;
    return {productId:check.dataset.productId,quantity:Number(quantity)};
  });
  const button=form.querySelector('button[type="submit"]');if(button)button.disabled=true;
  try{
    if(components.length===0)throw new Error("Seleccioná al menos un producto componente.");
    await adminApi("/api/admin/commerce/bundles",{method:"POST",body:JSON.stringify({
      bundleProductId:$("#commerce-bundle-product").value,components,
    })});
    message("#commerce-bundles-message","Combo guardado. La disponibilidad se calcula según el componente con menor existencia.","success");
    form.reset();renderProducts();await loadBundles();
  }catch(error){message("#commerce-bundles-message",error.message||"No se pudo guardar el combo.","error");}
  finally{if(button)button.disabled=false;}
});
$("#commerce-bundle-list")?.addEventListener("click",async event=>{
  const button=event.target.closest("[data-bundle-product-id]");if(!button)return;
  button.disabled=true;
  try{
    await adminApi("/api/admin/commerce/bundles/"+encodeURIComponent(button.dataset.bundleProductId)+"/status",{
      method:"PATCH",body:JSON.stringify({isActive:button.dataset.bundleActive==="true"}),
    });
    await loadBundles();message("#commerce-bundles-message","Estado del combo actualizado.","success");
  }catch(error){message("#commerce-bundles-message",error.message||"No se pudo cambiar el combo.","error");}
  finally{button.disabled=false;}
});
$("#commerce-after-sales-order")?.addEventListener("change",event=>{
  loadOrderItems(event.currentTarget.value).catch(error=>message("#commerce-operations-message",error.message,"error"));
});
$("#commerce-after-sales-form")?.addEventListener("submit",async event=>{
  event.preventDefault();
  const form=event.currentTarget,data=new FormData(form);
  const items=[...form.querySelectorAll("[data-product-id]:checked")].map(check=>({
    productId:check.dataset.productId,
    quantity:Number(check.closest(".commerce-component-row")?.querySelector(".commerce-component-quantity")?.value||1),
  }));
  const button=form.querySelector('button[type="submit"]');if(button)button.disabled=true;
  try{
    if(!items.length)throw new Error("Seleccioná al menos un artículo.");
    await adminApi("/api/admin/after-sales",{method:"POST",body:JSON.stringify({
      publicOrderId:String(data.get("publicOrderId")||""),caseType:String(data.get("caseType")||""),
      reason:String(data.get("reason")||"").trim(),items,
    })});
    message("#commerce-operations-message","Caso posventa registrado.","success");
    form.reset();renderOrderItems(null);await loadCases();
  }catch(error){message("#commerce-operations-message",error.message||"No se pudo registrar el caso.","error");}
  finally{if(button)button.disabled=false;}
});
$("#commerce-after-sales-list")?.addEventListener("submit",async event=>{
  const transition=event.target.closest(".commerce-case-transition");
  const settlement=event.target.closest(".commerce-case-settlement");
  if(!transition&&!settlement)return;
  event.preventDefault();
  const form=event.target,data=new FormData(form),caseId=form.dataset.caseId;
  const button=form.querySelector('button[type="submit"]');if(button)button.disabled=true;
  try{
    if(transition){
      await adminApi("/api/admin/after-sales/"+encodeURIComponent(caseId)+"/status",{
        method:"PATCH",body:JSON.stringify({status:String(data.get("status")||""),note:String(data.get("note")||"").trim()}),
      });
      message("#commerce-operations-message","Estado del caso actualizado.","success");
    }else{
      const amount=Number(data.get("amount"));
      if(!Number.isFinite(amount)||amount<=0)throw new Error("Ingresá un importe mayor que cero.");
      const record=state.cases.find(item=>item.id===caseId);
      await adminApi("/api/admin/after-sales/"+encodeURIComponent(caseId)+"/settlements",{
        method:"POST",body:JSON.stringify({
          settlementType:String(data.get("settlementType")||""),
          amountMinor:Math.round(amount*100),currencyCode:record?.currencyCode||"NIO",
          reference:String(data.get("reference")||"").trim(),
        }),
      });
      message("#commerce-operations-message","Liquidación registrada.","success");
    }
    await loadCases();
  }catch(error){message("#commerce-operations-message",error.message||"No se pudo completar la operación.","error");}
  finally{if(button)button.disabled=false;}
});
$("#commerce-operations-refresh")?.addEventListener("click",refreshBundles);
$("#commerce-after-sales-refresh")?.addEventListener("click",refreshAfterSales);
dashboard?.addEventListener("jb:admin-module-change",event=>{
  const route=event.detail?.route;
  if(route==="catalog") void refreshBundles();
  if(route==="orders"||route==="logistics") void refreshAfterSales();
});
dashboard?.addEventListener("jb:admin-session-ready",()=>{
  const route=dashboard.dataset.activeRoute;
  if(route==="catalog") void refreshBundles();
  if(route==="orders"||route==="logistics") void refreshAfterSales();
});
if(!dashboard?.hidden){
  const route=dashboard?.dataset.activeRoute;
  if(route==="catalog") void refreshBundles();
  if(route==="orders"||route==="logistics") void refreshAfterSales();
}
