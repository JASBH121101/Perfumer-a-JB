import {readAdminSessionToken} from "./admin-session.js?v=20261122-remember-me-v2";
const $=selector=>document.querySelector(selector), dashboard=$("#dashboard");
const API_BASE_URL=String(globalThis.PERFUMERIA_CONFIG?.apiBaseUrl??"").trim();
const API_ROOT=API_BASE_URL?new URL(API_BASE_URL.endsWith("/")?API_BASE_URL:API_BASE_URL+"/"):new URL("../api/",import.meta.url);
const API_NOT_CONFIGURED=!API_BASE_URL;
const state={branches:[],warehouses:[],products:[],stock:[],transfers:[]};
const el=(tag,className="",value="")=>{const node=document.createElement(tag);if(className)node.className=className;if(value!==undefined&&value!==null)node.textContent=String(value);return node;};
const msg=(value,kind="")=>{const target=$("#location-operations-message");if(target){target.textContent=value;target.dataset.state=kind;}};
async function api(path,options={}) {
 if(API_NOT_CONFIGURED)throw new Error("La API segura no está configurada en este entorno.");
 const pathPart=String(path).replace(/^\/api\//u,""),endpoint=new URL(pathPart,API_ROOT),token=readAdminSessionToken();
 const response=await fetch(endpoint,{...options,credentials:"include",headers:{Accept:"application/json",...(options.body?{"Content-Type":"application/json"}:{}),...(token?{Authorization:"Bearer "+token}:{}),...(options.headers||{})}});
 const result=await response.json().catch(()=>({}));
 if(!response.ok)throw new Error(result.message||"No se pudo completar la operación.");
 return result;
}
function opt(select,value,label){const item=el("option","",label);item.value=value;select.append(item);}
function fillSelect(selector,items,placeholder,label){const select=$(selector);if(!select)return;const selected=select.value;select.replaceChildren();opt(select,"",placeholder);for(const item of items)opt(select,item.id,label(item));if(items.some(x=>x.id===selected))select.value=selected;}
function renderBranches(){
 const host=$("#location-branch-list");if(host){host.replaceChildren();if(!state.branches.length)host.append(el("p","muted","No hay sucursales registradas."));for(const item of state.branches){const row=el("article","location-row");row.append(el("strong","",item.name+" · "+item.code),el("span","muted",item.address||"Sin dirección"),el("span","location-state",item.isActive?"Activa":"Inactiva"));host.append(row);}}
 fillSelect("#location-warehouse-branch",state.branches,"Seleccioná una sucursal",x=>x.name+" · "+x.code);
}
function renderWarehouses(){
 const host=$("#location-warehouse-list");if(host){host.replaceChildren();if(!state.warehouses.length)host.append(el("p","muted","No hay bodegas registradas."));for(const item of state.warehouses){const row=el("article","location-row");row.append(el("strong","",item.name+" · "+item.code),el("span","muted",item.branchName+(item.isPrimary?" · Principal":"")),el("span","location-state",item.isActive?"Activa":"Inactiva"));host.append(row);}}
 const label=x=>x.name+" · "+x.branchName+(x.isPrimary?" · Principal":"");
 fillSelect("#location-stock-warehouse",state.warehouses,"Todas las bodegas",label);
 fillSelect("#location-transfer-source",state.warehouses.filter(x=>x.isActive),"Bodega de origen",label);
 fillSelect("#location-transfer-destination",state.warehouses.filter(x=>x.isActive),"Bodega de destino",label);
}
function renderStock(){
 const host=$("#location-stock-list");if(!host)return;host.replaceChildren();
 if(!state.stock.length){host.append(el("p","muted","No hay existencias registradas para esta ubicación."));return;}
 for(const item of state.stock){const row=el("article","location-stock-row");row.append(el("strong","",item.productName),el("span","",String(item.quantity)+" en existencia"),el("span","",String(item.reservedQuantity)+" reservadas"),el("strong","location-stock-available",String(item.availableQuantity)+" disponibles"));host.append(row);}
}
function renderTransferProducts(){
 const host=$("#location-transfer-products");if(!host)return;host.replaceChildren();
 for(const product of state.products){const row=el("label","location-transfer-product"),check=el("input"),qty=el("input");check.type="checkbox";check.value=product.id;check.dataset.productId=product.id;qty.type="number";qty.min="1";qty.max="1000000";qty.step="1";qty.value="1";qty.className="location-transfer-quantity";qty.setAttribute("aria-label","Cantidad de "+product.name);row.append(check,el("span","",product.name+(product.sku?" · "+product.sku:"")),qty);host.append(row);}
 if(!state.products.length)host.append(el("p","muted","No hay productos publicados disponibles."));
}
function renderTransfers(){
 const host=$("#location-transfer-list");if(!host)return;host.replaceChildren();
 if(!state.transfers.length){host.append(el("p","muted","Todavía no hay transferencias registradas."));return;}
 const labels={draft:"Borrador",in_transit:"En tránsito",received:"Recibida",cancelled:"Cancelada"};
 for(const item of state.transfers){
  const card=el("article","location-transfer-card"),head=el("div","location-transfer-heading");
  head.append(el("strong","",item.transferNumber),el("span","location-state",labels[item.status]||item.status));card.append(head);
  card.append(el("p","muted",item.sourceWarehouseName+" → "+item.destinationWarehouseName));
  for(const line of item.items){const detail=el("div","location-transfer-line");detail.append(el("span","",line.quantity+" × "+line.productName),el("span","muted","Recibido: "+line.receivedQuantity));card.append(detail);}
  if(item.note)card.append(el("p","muted",item.note));
  const actions=el("div","location-transfer-actions");
  if(item.status==="draft"){const btn=el("button","button button-outline","Despachar");btn.type="button";btn.dataset.action="dispatch";btn.dataset.id=item.id;actions.append(btn);const cancel=el("button","button button-outline","Cancelar");cancel.type="button";cancel.dataset.action="cancel";cancel.dataset.id=item.id;actions.append(cancel);}
  if(item.status==="in_transit"){const btn=el("button","button button-dark","Confirmar recepción");btn.type="button";btn.dataset.action="receive";btn.dataset.id=item.id;actions.append(btn);}
  if(actions.children.length)card.append(actions);host.append(card);
 }
}
async function refresh(){
 try{
  msg("Actualizando sucursales, bodegas y existencias…");
  const [branches,warehouses,products,transfers]=await Promise.all([
   api("/api/admin/locations/branches"),api("/api/admin/locations/warehouses"),
   api("/api/admin/commerce/products"),api("/api/admin/locations/transfers")
  ]);
  state.branches=branches.branches||[];state.warehouses=warehouses.warehouses||[];state.products=products.products||[];state.transfers=transfers.transfers||[];
  renderBranches();renderWarehouses();renderTransferProducts();renderTransfers();
  await loadStock();msg("Gestión de ubicaciones actualizada.","success");
 }catch(error){msg(error.message||"No se pudo actualizar la gestión.","error");}
}
async function loadStock(){
 const warehouseId=$("#location-stock-warehouse")?.value||"";
 const result=await api("/api/admin/locations/stock"+(warehouseId?"?warehouseId="+encodeURIComponent(warehouseId):""));
 state.stock=result.stock||[];renderStock();
}
$("#location-branch-form")?.addEventListener("submit",async event=>{
 event.preventDefault();const form=event.currentTarget,data=new FormData(form),button=form.querySelector('button[type="submit"]');button.disabled=true;
 try{await api("/api/admin/locations/branches",{method:"POST",body:JSON.stringify({code:data.get("code"),name:data.get("name"),address:data.get("address"),phone:data.get("phone")})});form.reset();await refresh();msg("Sucursal registrada.","success");}
 catch(error){msg(error.message,"error");}finally{button.disabled=false;}
});
$("#location-warehouse-form")?.addEventListener("submit",async event=>{
 event.preventDefault();const form=event.currentTarget,data=new FormData(form),button=form.querySelector('button[type="submit"]');button.disabled=true;
 try{await api("/api/admin/locations/warehouses",{method:"POST",body:JSON.stringify({branchId:data.get("branchId"),code:data.get("code"),name:data.get("name"),address:data.get("address"),isPrimary:data.get("isPrimary")==="on"})});form.reset();await refresh();msg("Bodega registrada.","success");}
 catch(error){msg(error.message,"error");}finally{button.disabled=false;}
});
$("#location-transfer-form")?.addEventListener("submit",async event=>{
 event.preventDefault();const form=event.currentTarget,data=new FormData(form),button=form.querySelector('button[type="submit"]');
 const items=[...form.querySelectorAll("[data-product-id]:checked")].map(check=>({productId:check.dataset.productId,quantity:Number(check.closest(".location-transfer-product")?.querySelector("input[type=number]")?.value||1)}));
 button.disabled=true;
 try{if(!items.length)throw new Error("Seleccioná al menos un producto.");await api("/api/admin/locations/transfers",{method:"POST",body:JSON.stringify({sourceWarehouseId:data.get("sourceWarehouseId"),destinationWarehouseId:data.get("destinationWarehouseId"),note:String(data.get("note")||"").trim(),items})});form.reset();await refresh();msg("Transferencia creada en borrador. El stock se descuenta al despachar.","success");}
 catch(error){msg(error.message,"error");}finally{button.disabled=false;}
});
$("#location-stock-warehouse")?.addEventListener("change",()=>loadStock().catch(error=>msg(error.message,"error")));
$("#location-transfer-list")?.addEventListener("click",async event=>{
 const button=event.target.closest("button[data-action]");if(!button)return;button.disabled=true;
 try{const id=encodeURIComponent(button.dataset.id),action=button.dataset.action;
  if(action==="dispatch")await api("/api/admin/locations/transfers/"+id+"/dispatch",{method:"POST"});
  if(action==="cancel")await api("/api/admin/locations/transfers/"+id+"/cancel",{method:"POST"});
  if(action==="receive")await api("/api/admin/locations/transfers/"+id+"/receive",{method:"POST",body:JSON.stringify({})});
  await refresh();msg(action==="dispatch"?"Transferencia despachada.":action==="receive"?"Recepción confirmada.":"Transferencia cancelada.","success");
 }catch(error){msg(error.message,"error");}finally{button.disabled=false;}
});
$("#location-operations-refresh")?.addEventListener("click",refresh);
dashboard?.addEventListener("jb:admin-module-change",event=>{if(event.detail?.module==="orders")refresh();});
dashboard?.addEventListener("jb:admin-session-ready",()=>{if(dashboard.dataset.activeModule==="orders")refresh();});
if(dashboard?.dataset.activeModule==="orders"&&!dashboard.hidden)refresh();
