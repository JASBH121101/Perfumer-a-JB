const apiBaseUrl = String(globalThis.PERFUMERIA_CONFIG?.apiBaseUrl ?? "").trim();
const API_ROOT = apiBaseUrl
  ? new URL(apiBaseUrl.endsWith("/") ? apiBaseUrl : apiBaseUrl + "/")
  : new URL("../api/", import.meta.url);
const $ = selector => document.querySelector(selector);
const escapeHtml = value => String(value ?? "").replace(/[&<>"']/gu, char => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" })[char]);
const state = { promotions: [], products: [], categories: [], families: [], currencies: [], editingId: "" };

async function api(method = "GET", body = null) {
  if (typeof globalThis.MAISON_JB_ADMIN_API === "function") {
    return globalThis.MAISON_JB_ADMIN_API("/api/admin/promotions", { method, ...(body ? { body: JSON.stringify(body) } : {}) });
  }
  if (!apiBaseUrl) throw new Error("La API segura de Neon no está configurada para este entorno.");
  const response = await fetch(new URL("admin/promotions", API_ROOT), {
    method, credentials: "include",
    headers: { Accept: "application/json", ...(body ? { "Content-Type": "application/json" } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || result.success === false) throw new Error(result.message || "No se pudo completar la operación.");
  return result;
}
function asLocalInput(value) {
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16) : "";
}
function formatDate(value) {
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? new Intl.DateTimeFormat("es-NI",{dateStyle:"medium",timeStyle:"short"}).format(date) : "Fecha no válida";
}
function getStatus(item, now = Date.now()) {
  if (item.paused === true) return "paused";
  const start = new Date(item.startsAt).getTime(), end = new Date(item.endsAt).getTime();
  if (!Number.isFinite(start) || !Number.isFinite(end)) return "invalid";
  if (end <= now) return "expired";
  if (start > now) return "scheduled";
  return "active";
}
function statusLabel(status) {
  return ({active:"Activa",scheduled:"Programada",paused:"Pausada",expired:"Finalizada",invalid:"Revisar"})[status] || "Revisar";
}
function targetName(item) {
  if (item.targetType === "commercial_family") return state.families.find(family => family === item.targetId) || "Tipo de fragancia no disponible";
  const source = item.targetType === "product" ? state.products : state.categories;
  return source.find(entry => String(entry.id) === String(item.targetId))?.name || "Destino no disponible";
}
function targetTypeLabel(type) {
  return type === "product" ? "Producto individual"
    : type === "commercial_family" ? "Tipo de fragancia"
    : "Categoría del catálogo";
}
function discountLabel(item) {
  return item.discountType === "fixed_price"
    ? "Precio " + item.currencyCode + " " + Number(item.discountValue).toLocaleString("es-NI",{maximumFractionDigits:2})
    : Number(item.discountValue).toLocaleString("es-NI",{maximumFractionDigits:2}) + "% de descuento";
}
function syncTargetOptions(selected = "") {
  const type = $("#promotion-target-type").value, select = $("#promotion-target-id");
  const label = $("#promotion-target-label");
  const entries = type === "category"
    ? state.categories.filter(item => item.isActive !== false)
    : type === "commercial_family"
      ? state.families.map(family => ({ id: family, name: family }))
      : state.products;
  const emptyLabel = type === "category" ? "No hay categorías activas"
    : type === "commercial_family" ? "No hay tipos de fragancia en el catálogo"
    : "No hay productos disponibles";
  if (label) label.textContent = type === "category" ? "Categoría del catálogo"
    : type === "commercial_family" ? "Tipo de fragancia"
    : "Producto individual";
  select.replaceChildren(new Option(entries.length ? "Seleccionar…" : emptyLabel, ""));
  select.disabled = entries.length === 0;
  entries.forEach(item => select.add(new Option(item.name, String(item.id))));
  if (entries.some(item => String(item.id) === String(selected))) select.value = String(selected);
}
function syncDiscountControls() {
  const type = $("#promotion-target-type").value, select = $("#promotion-discount-type");
  const fixedOption = select.querySelector('option[value="fixed_price"]');
  if (fixedOption) fixedOption.disabled = type !== "product";
  if (type !== "product" && select.value === "fixed_price") select.value = "percentage";
  const fixed = select.value === "fixed_price";
  $("#promotion-currency-field").hidden = !fixed;
  $("#promotion-currency").required = fixed;
  $("#promotion-currency").disabled = !fixed;
  $("#promotion-value-label").textContent = fixed ? "Precio promocional" : "Descuento (%)";
  $("#promotion-discount-value").max = fixed ? "999999999" : "90";
}
function syncCurrencies(selected = "") {
  const select = $("#promotion-currency");
  const codes = [...new Set(state.currencies.length ? state.currencies : ["NIO"])]
    .map(code => String(code).trim().toUpperCase()).filter(code => /^[A-Z]{3}$/u.test(code)).sort();
  select.replaceChildren(new Option("Elegir opción",""), ...(codes.length ? codes : ["NIO"]).map(code => new Option(code,code)));
  select.value = codes.includes(selected) ? selected : "";
}
function resetForm() {
  state.editingId = "";
  $("#promotion-form").reset();
  $("#promotion-editor-title").textContent = "Crear promoción";
  $("#promotion-save").textContent = "Guardar promoción";
  $("#promotion-cancel").hidden = true;
  $("#promotion-target-type").value = "product";
  $("#promotion-discount-type").value = "percentage";
  syncTargetOptions(); syncDiscountControls(); syncCurrencies();
  $("#promotion-message").textContent = "";
}
function editForm(item) {
  state.editingId = item.id;
  $("#promotion-id").value = item.id;
  $("#promotion-name").value = item.name;
  $("#promotion-target-type").value = item.targetType;
  syncTargetOptions(item.targetId);
  $("#promotion-discount-type").value = item.discountType;
  $("#promotion-discount-value").value = item.discountValue;
  syncCurrencies(item.currencyCode);
  $("#promotion-currency").value = item.currencyCode || $("#promotion-currency").value;
  $("#promotion-starts-at").value = asLocalInput(item.startsAt);
  $("#promotion-ends-at").value = asLocalInput(item.endsAt);
  $("#promotion-paused").checked = item.paused === true;
  syncDiscountControls();
  $("#promotion-editor-title").textContent = "Editar promoción";
  $("#promotion-save").textContent = "Guardar cambios";
  $("#promotion-cancel").hidden = false;
  $("#promotion-editor").open = true;
  $("#promotion-name").focus();
}
function render() {
  const counts = {active:0,scheduled:0,paused:0,expired:0};
  state.promotions.forEach(item => { const value=getStatus(item); if(value in counts) counts[value]++; });
  Object.entries(counts).forEach(([key,value]) => {
    const node=document.querySelector('[data-promotion-count="'+key+'"]'); if(node) node.textContent=String(value);
  });
  const host=$("#promotion-list");
  host.innerHTML=[...state.promotions].sort((a,b)=>new Date(a.startsAt)-new Date(b.startsAt)).map(item=>{
    const status=getStatus(item);
    const kind=targetTypeLabel(item.targetType);
    return '<article class="promotion-row"><div class="promotion-row__main"><strong>'+escapeHtml(item.name)+'</strong>'+
      '<small>'+kind+' · '+escapeHtml(targetName(item))+'</small><small>'+escapeHtml(discountLabel(item))+'</small>'+
      '<small>'+escapeHtml(formatDate(item.startsAt))+' → '+escapeHtml(formatDate(item.endsAt))+'</small></div>'+
      '<div class="promotion-row__actions"><span class="promotion-status promotion-status--'+status+'">'+statusLabel(status)+'</span>'+
      '<button type="button" data-promotion-edit="'+escapeHtml(item.id)+'">Editar</button>'+
      '<button type="button" data-promotion-pause="'+escapeHtml(item.id)+'">'+(item.paused?"Reactivar":"Pausar")+'</button>'+
      '<button type="button" data-promotion-delete="'+escapeHtml(item.id)+'">Eliminar</button></div></article>';
  }).join("") || '<p class="muted">Todavía no hay promociones registradas.</p>';
  host.querySelectorAll("[data-promotion-edit]").forEach(button=>button.addEventListener("click",()=>{
    const item=state.promotions.find(entry=>entry.id===button.dataset.promotionEdit); if(item)editForm(item);
  }));
  host.querySelectorAll("[data-promotion-pause]").forEach(button=>button.addEventListener("click",()=>{
    void saveAll(state.promotions.map(item=>item.id===button.dataset.promotionPause?{...item,paused:!item.paused,updatedAt:new Date().toISOString()}:item));
  }));
  host.querySelectorAll("[data-promotion-delete]").forEach(button=>button.addEventListener("click",()=>{
    const item=state.promotions.find(entry=>entry.id===button.dataset.promotionDelete);
    if(item&&window.confirm('¿Eliminar la promoción "'+item.name+'" ?')) void saveAll(state.promotions.filter(entry=>entry.id!==item.id));
  }));
}
async function saveAll(promotions) {
  try {
    const result=await api("PUT",{promotions});
    state.promotions=Array.isArray(result.promotions)?result.promotions:[];
    render(); $("#promotion-message").textContent="Promociones guardadas correctamente."; return true;
  } catch(error) {
    $("#promotion-message").textContent=error.message||"No se pudo guardar la promoción."; return false;
  }
}
async function refresh() {
  const host=$("#promotion-list"); host.innerHTML='<p class="muted">Actualizando…</p>';
  try {
    const result=await api("GET");
    state.promotions=Array.isArray(result.promotions)?result.promotions:[];
    state.products=Array.isArray(result.products)?result.products:[];
    state.categories=Array.isArray(result.categories)?result.categories:[];
    state.families=Array.isArray(result.families)?result.families:[];
    state.currencies=Array.isArray(result.currencies)?result.currencies:[];
    syncTargetOptions();syncCurrencies();render();
  } catch(error) {
    host.innerHTML='<p class="form-message" role="alert">'+escapeHtml(error.message)+'</p>';
  }
}
$("#promotion-target-type")?.addEventListener("change",()=>{syncTargetOptions();syncDiscountControls();});
$("#promotion-discount-type")?.addEventListener("change",syncDiscountControls);
$("#promotion-cancel")?.addEventListener("click",resetForm);
$("#promotion-refresh")?.addEventListener("click",()=>void refresh());
$("#promotion-form")?.addEventListener("submit",async event=>{
  event.preventDefault();
  const startValue=$("#promotion-starts-at").value,endValue=$("#promotion-ends-at").value;
  let startsAt,endsAt;
  try { startsAt=new Date(startValue).toISOString();endsAt=new Date(endValue).toISOString(); }
  catch { $("#promotion-message").textContent="Revisá las fechas de inicio y finalización.";return; }
  const id=state.editingId||"promo-"+crypto.randomUUID();
  const current=state.promotions.find(item=>item.id===id);
  const promotion={
    id,name:$("#promotion-name").value.trim(),targetType:$("#promotion-target-type").value,targetId:$("#promotion-target-id").value,
    discountType:$("#promotion-discount-type").value,discountValue:Number($("#promotion-discount-value").value),
    currencyCode:$("#promotion-discount-type").value==="fixed_price"?$("#promotion-currency").value:"",
    startsAt,endsAt,paused:$("#promotion-paused").checked,
    createdAt:current?.createdAt||new Date().toISOString(),updatedAt:new Date().toISOString(),
  };
  const next=state.editingId?state.promotions.map(item=>item.id===id?promotion:item):[...state.promotions,promotion];
  if(await saveAll(next))resetForm();
});
resetForm();
void refresh();
