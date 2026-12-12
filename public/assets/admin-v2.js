import { serializeOlfactoryNotes } from "./olfactory-notes.js?v=20261205-olfactory-notes-v1";

const OLFACTORY_NOTE_FIELDS = new Set(["topNotes", "heartNotes", "baseNotes"]);

let productImageFramingUiPromise = null;
async function frameAdminProductImage(image, frameElement, { timeoutMs = 0 } = {}) {
  if (!productImageFramingUiPromise) {
    productImageFramingUiPromise = import("./product-image-framing-ui.js?v=20261205-seasonal-photo-fill-v1").catch(error => {
      productImageFramingUiPromise = null;
      throw error;
    });
  }
  const { applyProductImageFraming } = await productImageFramingUiPromise;
  const controller = timeoutMs > 0 && typeof AbortController === "function"
    ? new AbortController()
    : null;
  const timeout = controller
    ? setTimeout(() => controller.abort(), timeoutMs)
    : null;
  const fetcher = controller
    ? (url, options = {}) => fetch(url, { ...options, signal: controller.signal })
    : fetch;
  try {
    return await applyProductImageFraming(image, {
      frameElement,
      source: image.currentSrc || image.src,
      fetcher,
    });
  } finally {
    if (timeout !== null) clearTimeout(timeout);
  }
}
let productImageOptimizerPromise = null;
async function optimizeProductImageFile(file) {
  if (!productImageOptimizerPromise) {
    productImageOptimizerPromise = import("./product-image-optimizer.js").catch(error => {
      productImageOptimizerPromise = null;
      throw error;
    });
  }
  const { optimizeProductImage } = await productImageOptimizerPromise;
  return optimizeProductImage(file);
}
let catalogPdfModulePromise = null;
async function loadCatalogPdfModule() {
  catalogPdfModulePromise ||= import("./catalog-pdf.js?v=20261210-maison-jb-brand-v1").catch(error => {
    catalogPdfModulePromise = null;
    throw error;
  });
  return catalogPdfModulePromise;
}
let catalogTransferModulePromise = null;
async function loadCatalogTransferModule() {
  catalogTransferModulePromise ||= import("./catalog-transfer.js?v=20261122-transfer-v2");
  return catalogTransferModulePromise;
}
import {
  formatCatalogPrice,
  getCurrencySymbol,
  getConcentrationLabel,
  getInspirationLabel,
  isInspirationClassification,
  getProductTypeLabel,
  getTemplateCategories,
  getActiveTemplateTypeOptions,
  parseProductTags,
  isCategoryActive,
} from "./catalog-options.js?v=20261208-product-template-schema-v1";
import { buildInventoryKpiGroups, buildInventoryTypeBreakdown, buildInventoryAudienceBreakdown, buildInventoryCapitalByType, buildInventoryStockAlerts, getProductUnitEconomics } from "./inventory-metrics.js?v=20261212-inventory-current-value-v1";
import { readAdminSessionToken, saveAdminSessionToken, clearAdminSessionToken, isAdminSessionRemembered, setAdminSessionRememberedPreference, switchAdminSessionPersistence } from "./admin-session.js?v=20261122-remember-me-v2";
import { bindDayFirstDateInput, setDayFirstDateInputValue, readDayFirstDateInputValue, setDayFirstDateMinimum, formatFinanceEventDate } from "./admin-date-format.js?v=20261204-date-segments-v1";
document.querySelectorAll('[data-date-format="dmy"]').forEach(bindDayFirstDateInput);
const $ = selector => document.querySelector(selector);
const apiBaseUrl = String(globalThis.PERFUMERIA_CONFIG?.apiBaseUrl ?? "").trim();
const API_ROOT = apiBaseUrl
  ? new URL(apiBaseUrl.endsWith("/") ? apiBaseUrl : apiBaseUrl + "/")
  : new URL("../api/", import.meta.url);
const API_NOT_CONFIGURED = !apiBaseUrl;
const API_SETUP_MESSAGE = "La API segura de Neon/R2 no está configurada para este entorno. No ingresés tu contraseña hasta que el servicio de API esté conectado."
const templateFields = {
  perfumes: [
    ["classification","Clasificación comercial","select",["Original","Inspiración","Genérico"]],
    ["commercialFamily","Familia comercial","select",["Árabe","Diseñador","Nicho"]],
    ["brand","Marca comercial","text"],["inspiredBy","Perfume de referencia","text"],["inspiredBrand","Marca original","text"],
    ["concentration","Concentración","select",["Parfum","Extrait","EDP","EDT","EDC","Eau Fraîche","Aceite perfumado"]],
    ["volumeMl","Contenido (ml)","number"],["audience","Público objetivo","select",["Mujer","Hombre","Unisex"]],
    ["olfactoryFamily","Familia olfativa específica","text"],
    ["topNotes","Notas de salida","textarea"],["heartNotes","Notas de corazón","textarea"],["baseNotes","Notas de fondo","textarea"],
    ["characterTraits","Carácter del aroma","text"],
    ["intensityLevel","Intensidad","select",["Suave","Moderada","Intensa","Muy intensa"]],
    ["projectionLevel","Proyección","select",["Cercana","Moderada","Alta","Muy alta"]],
    ["sillageLevel","Estela","select",["Baja","Moderada","Alta","Muy alta"]],
    ["timesOfDay","Ocasión / momento","text"],["climateTags","Clima recomendado","text"]
  ],
  "body-mist":[
    ["brand","Marca comercial","text"],["aroma","Aroma","text"],["volumeMl","Contenido (ml)","number"],
    ["audience","Público objetivo","select",["Mujer","Hombre","Unisex"]],
    ["olfactoryFamily","Familia olfativa","select",["Floral","Frutal","Cítrica","Dulce","Fresca","Amaderada","Otra"]],
    ["characterTraits","Carácter del aroma","text"],
    ["intensityLevel","Intensidad","select",["Suave","Moderada","Intensa","Muy intensa"]],
    ["projectionLevel","Proyección","select",["Cercana","Moderada","Alta","Muy alta"]],
    ["sillageLevel","Estela","select",["Baja","Moderada","Alta","Muy alta"]],
    ["timesOfDay","Ocasión / momento","text"],["climateTags","Clima recomendado","text"]
  ],
  sets:[["brand","Marca comercial","text"],["contents","Productos incluidos","textarea"],["pieceCount","Cantidad de piezas","number"],["audience","Público objetivo","select",["Mujer","Hombre","Unisex"]]],
  decants:[["parentFragranceId","ID del perfume de origen","text"],["volumeMl","Contenido del decant (ml)","number"]],
  "general-products":[
    ["brand","Marca","text"],["model","Modelo","text"],
    ["condition","Condición","select",["Nuevo","Usado","Reacondicionado"]],
    ["color","Color","text"],["size","Talla / tamaño","text"],["material","Material","text"],
    ["dimensions","Dimensiones","text"],["weight","Peso (kg)","number"],
    ["capacity","Capacidad / contenido","text"],["warrantyMonths","Garantía (meses)","number"],
    ["manufacturerCountry","País de fabricación","text"],["details","Detalles adicionales","textarea"]
  ]
};
const productTypes = {
  perfumes:["perfume","traditional_attar","concentrated_perfume_oil","attar_labelled_perfume_oil","attar_oil","travel_spray","manufacturer_sample"],
  "body-mist":["body_mist","body_spray"],sets:["perfume_set"],decants:["decant"],
  "general-products":["physical_product","clothing","cosmetic","accessory","electronics","home_goods","footwear"]
};
let data = { products:[], categories:[], currencies:[], productTemplates:[], settings:{} };
let canReadFinancialData = false;
let customers = [];
let customersLoaded = false;
let customersLoadingPromise = null;
let editingCustomerId = null;
let saleCart = [];
let creditOverview = [];
let creditOrders = [];
let suppliers = [];
let purchases = [];
let pendingPurchases = [];
let purchaseHistoryMode = "all";
let purchaseCart = [];
let inventoryIntelligence = [];
let operatingExpenses = [];
let operatingExpensesLoaded = false;
let operatingExpensesLoadingPromise = null;
let editingSupplierId = null;
let activeSupplierId = null;
let activePurchaseId = null;
let procurementInitialized = false;
let activeCreditOrderId = null;
let activeCustomerProfileId = null;
let editingId = null;
let editingCuratedCollectionId = "";
let editorReturnFocus = null;
let productEditorHistoryOpen = false;
let productEditorBackRestorePending = false;
let busy = false;
let editingImages = [];
const MAX_PRODUCT_IMAGES = 6;
const IMAGE_UPLOAD_CONCURRENCY = 3;
const imageUploadQueue = [];
let activeImageUploads = 0;
const escapeHtml = value => String(value ?? "").replace(/[&<>"']/gu, char => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" })[char]);
async function api(path, options = {}) {
  if (API_NOT_CONFIGURED) throw new Error(API_SETUP_MESSAGE);
  const route = String(path).replace("/api/", "");
  const endpoint = new URL(route, API_ROOT);
  const token = readAdminSessionToken();
  const pathRequiresAccess = /^\/api\/(?:auth\/(?:setup|login|logout|me|remember)|admin\/)/u.test(String(path));
  const response = await fetch(endpoint, {
    ...options,
    credentials: pathRequiresAccess ? "include" : "omit",
    headers: {
      Accept:"application/json",
      ...(options.body ? {"Content-Type":"application/json"} : {}),
      ...(token ? {Authorization:"Bearer " + token} : {}),
      ...(options.headers || {}),
    },
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 401) clearAdminSessionToken();
    const error = new Error(result.message || "La operación no pudo completarse.");
    error.status = response.status;
    throw error;
  }
  if (typeof result.sessionToken === "string") {
    result._sessionRemembered = saveAdminSessionToken(result.sessionToken, result.rememberMe === true);
  }
  return result;
}
function message(selector, text, error = false) { const node=$(selector); node.textContent=text; node.style.color=error?"#a34436":""; }
function confirmAdminRecordReview(title, rows) {
  const dialog=$("#admin-record-review-dialog"), host=$("#admin-record-review-content");
  if(!dialog||!host)return Promise.resolve(window.confirm(title+"\n\n"+rows.map(row=>row[0]+": "+row[1]).join("\n")));
  $("#admin-record-review-title").textContent=title;
  host.innerHTML='<dl>'+rows.map(([label,value])=>'<div><dt>'+escapeHtml(label)+'</dt><dd>'+escapeHtml(value==null||value===""?"—":value)+'</dd></div>').join("")+'</dl>';
  return new Promise(resolve=>{
    const finish=value=>{dialog.removeEventListener("close",onClose);dialog.close(value?"confirm":"cancel");resolve(value);};
    const onClose=()=>{cleanup();resolve(dialog.returnValue==="confirm");};
    const cleanup=()=>{dialog.removeEventListener("close",onClose);$("#admin-record-review-confirm")?.removeEventListener("click",onConfirm);$("#admin-record-review-close")?.removeEventListener("click",onCancel);};
    const onConfirm=()=>{cleanup();dialog.close("confirm");resolve(true);};
    const onCancel=()=>{cleanup();dialog.close("cancel");resolve(false);};
    dialog.addEventListener("close",onClose,{once:true});
    $("#admin-record-review-confirm")?.addEventListener("click",onConfirm,{once:true});
    $("#admin-record-review-close")?.addEventListener("click",onCancel,{once:true});
    dialog.showModal();
  });
}

function renderRememberControls() {
  const enabled = isAdminSessionRemembered();
  const loginControl = $("#login-remember-me");
  const settingsControl = $("#remember-session-setting");
  if (loginControl) loginControl.checked = enabled;
  if (settingsControl) settingsControl.checked = enabled;
}
function showDashboard() { $("#setup-panel").hidden=true; $("#login-panel").hidden=true; $("#dashboard").hidden=false; renderRememberControls(); $("#dashboard").dispatchEvent(new CustomEvent("jb:admin-session-ready")); }
function showLogin() { $("#setup-panel").hidden=true; $("#login-panel").hidden=false; $("#dashboard").hidden=true; renderRememberControls(); }
function showSetup() { $("#setup-panel").hidden=false; $("#login-panel").hidden=true; $("#dashboard").hidden=true; }
async function checkSetup() {
  const result = await api("/api/auth/setup-status");
  if (result.setupRequired) showSetup();
  else showLogin();
}
function formatFileSize(bytes) {
  const size=Number(bytes)||0;
  return size>=1024*1024?(size/(1024*1024)).toFixed(2)+" MB":Math.max(1,Math.round(size/1024))+" KB";
}
async function uploadPhoto(file,index,total,{onProgress,onStage,item}={}) {
  if (API_NOT_CONFIGURED) throw new Error(API_SETUP_MESSAGE);
  onStage?.("processing");
  const optimized=await optimizeProductImageFile(file);
  const saving=optimized.sourceSize>0
    ? Math.max(0,Math.round((1-optimized.outputSize/optimized.sourceSize)*100))
    : 0;
  item.optimizationNote=optimized.optimized
    ? formatFileSize(optimized.sourceSize)+" → "+formatFileSize(optimized.outputSize)+" · WebP 90 % · "+optimized.width+"×"+optimized.height+" px · "+saving+" % menos"
    : "Original conservado · "+formatFileSize(file.size)+(optimized.reason==="already-optimized"?" · ya optimizada":" · no se degradó");
  const form = new FormData();
  form.append("file", optimized.file, optimized.file.name);
  const endpoint = new URL("admin/photos", API_ROOT);
  const token = readAdminSessionToken();
  onStage?.("uploading");
  return new Promise((resolve,reject)=>{
    const xhr=new XMLHttpRequest();
    item.xhr=xhr;
    xhr.open("POST",endpoint.href,true);
    xhr.withCredentials=true;
    xhr.setRequestHeader("Accept","application/json");
    if(token)xhr.setRequestHeader("Authorization","Bearer "+token);
    xhr.upload.addEventListener("progress",event=>{
      if(!event.lengthComputable)return;
      onProgress?.(Math.max(0,Math.min(100,Math.round(event.loaded/event.total*100))));
    });
    xhr.onload=()=>{
      item.xhr=null;
      let result={};
      try{result=JSON.parse(xhr.responseText||"{}");}catch{}
      if(xhr.status>=200&&xhr.status<300&&result.image?.path){onProgress?.(100);resolve(result.image);return;}
      const error=new Error(result.message||"No se pudo cargar la fotografía (HTTP "+xhr.status+").");
      error.status=xhr.status;
      reject(error);
    };
    xhr.onerror=()=>{item.xhr=null;reject(new Error("Se interrumpió la conexión al subir "+file.name+". Podés reintentar sin volver a seleccionarla."));};
    xhr.onabort=()=>{item.xhr=null;reject(new Error("La subida de "+file.name+" fue cancelada."));};
    xhr.ontimeout=()=>{item.xhr=null;reject(new Error("La subida de "+file.name+" superó el tiempo de espera."));};
    xhr.timeout=120000;
    xhr.send(form);
  });
}
function imageItemSource(item){
  if(item.kind==="new")return item.previewUrl||"";
  const path=String(typeof item==="string"?item:(item.image?.path||item.path)||"");
  if(!path)return "";
  try{return new URL(path,API_ROOT.origin).href;}catch{return "";}
}
function updateImageItemProgress(item){
  const card=$("#product-image-gallery")?.querySelector('[data-image-item-id="'+item.id+'"]');
  if(!card)return;
  const progress=Math.max(0,Math.min(100,Math.round(Number(item.uploadProgress)||0)));
  const fill=card.querySelector("[data-upload-fill]");
  const label=card.querySelector("[data-upload-label]");
  const bar=card.querySelector("[data-upload-bar]");
  if(fill)fill.style.width=progress+"%";
  if(bar){bar.setAttribute("aria-valuenow",String(progress));bar.setAttribute("aria-valuetext",item.uploadStage==="processing"?"Optimizando":progress+"%");}
  if(label)label.textContent=item.uploadState==="queued"?"En cola":item.uploadStage==="processing"?"Optimizando imagen…":item.uploadState==="failed"?"Error · reintentar":item.uploadState==="done"?"100 % · subida":progress+" %";
}
function updateImageUploadSummary(){
  const status=$("#image-upload-status");
  if(!status)return;
  const queued=editingImages.filter(item=>item.uploadState==="queued").length;
  const failed=editingImages.filter(item=>item.kind==="new"&&item.uploadState==="failed").length;
  const active=activeImageUploads;
  const done=editingImages.filter(item=>item.uploadState==="done").length;
  if(active||queued)status.textContent="Subiendo fotografías: "+active+" en curso · "+queued+" en cola. Podés seguir completando la ficha.";
  else if(failed)status.textContent=failed+" fotografía(s) pendientes. Usá Reintentar subidas o guardá para volver a intentarlo.";
  else if(done)status.textContent=done+" fotografía(s) optimizadas y listas para guardar.";
  else status.textContent="";
  const retry=$("#retry-photo-uploads");
  if(retry){retry.hidden=failed===0;retry.disabled=active>0||queued>0;}
}
function renderImagePreview(){
  const gallery=$("#product-image-gallery"),summary=$("#image-summary");
  if(!gallery||!summary)return;
  gallery.replaceChildren();
  const count=editingImages.length;
  summary.textContent=count
    ? count+" de "+MAX_PRODUCT_IMAGES+" fotografías · la primera será la portada"
    : "Podés agregar hasta 6 imágenes (JPG, PNG, WebP o AVIF; máximo 5 MB cada una).";
  editingImages.forEach((item,index)=>{
    const card=document.createElement("figure");
    card.className="product-image-card";
    card.dataset.imageItemId=item.id;
    const visual=document.createElement("div");
    visual.className="product-image-card-visual";
    const image=document.createElement("img");
    image.src=imageItemSource(item);
    image.alt="Fotografía "+(index+1)+" del producto";
    image.loading="lazy";
    image.dataset.productImageFrame="";
    image.onerror=()=>{image.classList.add("is-broken");};
    const badge=document.createElement("span");
    badge.className="product-image-cover"+(index===0?" is-active":"");
    badge.textContent=index===0?"PORTADA":String(index+1);
    const caption=document.createElement("figcaption");
    caption.textContent=(item.name||item.file?.name||item.image?.alt||"Fotografía "+(index+1))+(item.optimizationNote?" · "+item.optimizationNote:"");
    const progress=document.createElement("div");
    progress.className="product-image-progress";
    progress.hidden=!["queued","uploading","failed","done"].includes(item.uploadState);
    const bar=document.createElement("div");
    bar.className="product-image-progress-track";
    bar.dataset.uploadBar="";
    bar.setAttribute("role","progressbar");
    bar.setAttribute("aria-valuemin","0");
    bar.setAttribute("aria-valuemax","100");
    bar.setAttribute("aria-valuenow",String(item.uploadProgress||0));
    const fill=document.createElement("span");
    fill.className="product-image-progress-fill";
    fill.dataset.uploadFill="";
    fill.style.width=(item.uploadProgress||0)+"%";
    bar.append(fill);
    const label=document.createElement("small");
    label.dataset.uploadLabel="";
    label.className="product-image-progress-label";
    progress.append(bar,label);
    const controls=document.createElement("div");
    controls.className="product-image-controls";
    for(const [text,offset,disabled] of [["↑",-1,index===0],["↓",1,index===count-1]]){
      const button=document.createElement("button");
      button.type="button";button.textContent=text;button.disabled=disabled;
      button.dataset.moveImage=String(offset);button.title=offset<0?"Mover antes":"Mover después";
      controls.append(button);
    }
    const remove=document.createElement("button");
    remove.type="button";remove.textContent="Quitar";remove.dataset.removeImage="true";
    controls.append(remove);
    visual.append(image);
    card.append(visual,badge,caption,progress,controls);
    gallery.append(card);
    void frameAdminProductImage(image,visual).catch(()=>null);
    if(item.uploadState)updateImageItemProgress(item);
  });
  updateImageUploadSummary();
}
function deleteNewSessionImage(item){
  if(item.uploadedThisSession&&item.image?.key){
    void api("/api/admin/photos/"+encodeURIComponent(item.image.key),{method:"DELETE"}).catch(()=>null);
  }
}
function removeImageItem(id){
  const index=editingImages.findIndex(item=>item.id===id);
  if(index<0)return;
  const [item]=editingImages.splice(index,1);
  item.cancelRequested=true;
  try{item.xhr?.abort();}catch{}
  if(item.previewUrl)URL.revokeObjectURL(item.previewUrl);
  deleteNewSessionImage(item);
  renderImagePreview();
}
function moveImageItem(id,offset){
  const from=editingImages.findIndex(item=>item.id===id),to=from+offset;
  if(from<0||to<0||to>=editingImages.length)return;
  const [item]=editingImages.splice(from,1);
  editingImages.splice(to,0,item);
  renderImagePreview();
}
function enqueueImageUpload(item,{retry=false}={}){
  if(item.kind!=="new"||!item.file)return Promise.resolve({ok:true});
  if(item.uploadPromise)return item.uploadPromise;
  if(item.uploadState==="failed"&&!retry)return Promise.resolve({ok:false,error:item.uploadError});
  item.uploadState="queued";item.uploadProgress=0;item.uploadStage="queued";item.uploadError="";
  let resolveTask;
  const promise=new Promise(resolve=>{resolveTask=resolve;});
  item.uploadPromise=promise;
  imageUploadQueue.push({item,resolve:resolveTask});
  renderImagePreview();
  pumpImageUploadQueue();
  return promise;
}
function pumpImageUploadQueue(){
  while(activeImageUploads<IMAGE_UPLOAD_CONCURRENCY&&imageUploadQueue.length){
    const job=imageUploadQueue.shift(),item=job.item;
    if(!editingImages.includes(item)||item.cancelRequested){
      item.uploadPromise=null;job.resolve({ok:false,cancelled:true});continue;
    }
    activeImageUploads++;item.uploadState="uploading";item.uploadStage="processing";item.uploadProgress=0;
    renderImagePreview();
    void uploadPhoto(item.file,editingImages.indexOf(item)+1,editingImages.length,{
      item,
      onStage:stage=>{if(editingImages.includes(item)){item.uploadStage=stage;updateImageItemProgress(item);updateImageUploadSummary();}},
      onProgress:percent=>{if(editingImages.includes(item)){item.uploadProgress=percent;updateImageItemProgress(item);}},
    }).then(image=>{
      if(!editingImages.includes(item)){if(image?.key)void api("/api/admin/photos/"+encodeURIComponent(image.key),{method:"DELETE"}).catch(()=>null);return {ok:false,cancelled:true};}
      item.kind="existing";item.image=image;item.uploadedThisSession=true;item.uploadState="done";item.uploadProgress=100;
      if(item.previewUrl){URL.revokeObjectURL(item.previewUrl);delete item.previewUrl;}
      delete item.file;delete item.uploadError;
      return {ok:true,image};
    }).catch(error=>{
      if(editingImages.includes(item)){item.uploadState="failed";item.uploadStage="failed";item.uploadError=error.message;}
      return {ok:false,error};
    }).finally(()=>{
      activeImageUploads=Math.max(0,activeImageUploads-1);
      item.uploadPromise=null;item.xhr=null;
      if(editingImages.includes(item)){renderImagePreview();}
      job.resolve({ok:item.kind==="existing",error:item.uploadError});
      pumpImageUploadQueue();
    });
  }
  updateImageUploadSummary();
}
async function uploadAllProductImages(){
  const pending=editingImages.filter(item=>item.kind==="new"&&item.file);
  if(pending.length)await Promise.all(pending.map(item=>enqueueImageUpload(item,{retry:true})));
  const failed=editingImages.filter(item=>item.kind==="new"&&item.file);
  if(failed.length)throw new Error(failed.length+" fotografía(s) no se pudieron subir. Revisá el porcentaje y usá Reintentar subidas.");
  return editingImages.filter(item=>item.kind==="existing"&&item.image?.path).map(item=>item.image);
}
async function discardNewProductImages(){
  const items=[...editingImages];
  editingImages=[];
  for(const item of items){
    item.cancelRequested=true;
    try{item.xhr?.abort();}catch{}
    if(item.previewUrl)URL.revokeObjectURL(item.previewUrl);
    deleteNewSessionImage(item);
  }
  for(const job of imageUploadQueue.splice(0)){
    job.item.uploadState="cancelled";
    job.item.uploadPromise=null;
    job.resolve({ok:false,cancelled:true});
  }
  const imageInput=$("#product-images");
  if(imageInput)imageInput.value="";
  renderImagePreview();
}
function handleProductImageSelection(files){
  const selected=[...files];
  if(!selected.length)return;
  if(editingImages.length+selected.length>MAX_PRODUCT_IMAGES){
    message("#editor-message","Podés guardar hasta 6 fotografías por producto. Quitá alguna antes de agregar más.",true);
    return;
  }
  const acceptedTypes=["image/jpeg","image/png","image/webp","image/avif"];
  const invalid=selected.find(file=>!acceptedTypes.includes(file.type)||file.size<1||file.size>5*1024*1024);
  if(invalid){
    message("#editor-message",!acceptedTypes.includes(invalid.type)
      ?"Formato no compatible en "+invalid.name+". Usá JPG, PNG, WebP o AVIF."
      :" "+invalid.name+" supera el límite de 5 MB o está vacío.",true);
    return;
  }
  const added=selected.map(file=>({
    id:crypto.randomUUID(),kind:"new",file,name:file.name,
    previewUrl:URL.createObjectURL(file),uploadState:"queued",uploadProgress:0,
  }));
  editingImages.push(...added);
  renderImagePreview();
  added.forEach(item=>void enqueueImageUpload(item));
}

async function verifySession() {
  if (API_NOT_CONFIGURED) {
    showLogin();
    $("#login-form").querySelectorAll("input,button").forEach(control => { control.disabled = true; });
    message("#login-message",API_SETUP_MESSAGE,true);
    return;
  }
  try {
    const result = await api("/api/auth/me");
    if (result.user) { showDashboard(); await refresh(); return; }
  } catch (error) {
    console.error("Admin session initialization failed:", error instanceof Error ? error.message : String(error));
    if (error?.status === 401) clearAdminSessionToken();
  }
  try {
    await checkSetup();
  } catch(error) {
    showLogin();
    const detail = error instanceof Error ? error.message : "Error de conexión desconocido.";
    message("#login-message","No se pudo comprobar el estado del acceso: " + detail,true);
  }
}
function toDateTimeLocal(value) {
  if (!value) return "";
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "";
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}
function fromDateTimeLocal(value) {
  if (!value) return null;
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) throw new Error("Revisá la fecha y la hora programadas.");
  return date.toISOString();
}
function syncStorefrontCampaignFields() {
  const campaignId = $("#storefront-campaign").value;
  const isCustom = campaignId === "custom";
  const noCampaign = campaignId === "none";
  $("#storefront-custom-campaign-field").hidden = !isCustom;
  $("#storefront-custom-campaign-name").required = isCustom;
  $("#storefront-campaign-enabled").disabled = noCampaign;
  if (noCampaign) $("#storefront-campaign-enabled").checked = false;
  $("#storefront-campaign-start").disabled = noCampaign;
  $("#storefront-campaign-end").disabled = noCampaign;
}
function renderCatalogSettings() {
  const select=$("#catalog-primary-currency");
  const currencies=(Array.isArray(data.currencies)?data.currencies:[]).filter(item=>item?.enabled!==false);
  const current=String(data.settings?.primaryCurrency||"USD").toUpperCase();
  select.innerHTML=currencies.map(item=>'<option value="'+escapeHtml(item.code)+'">'+escapeHtml(getCurrencySymbol(item.code)+' · '+item.name)+'</option>').join("");
  select.value=currencies.some(item=>item.code===current)?current:(currencies[0]?.code||"");
  select.disabled=currencies.length===0;
  $("#save-catalog-settings").disabled=currencies.length===0;
  $("#catalog-photos-enabled").checked=data.settings?.photosEnabled!==false;
  $("#inventory-low-stock-threshold").value=String(data.settings?.stockLowThreshold ?? 3);
  const facetVisibility = ["auto", "show", "hide"].includes(data.settings?.catalogFacetVisibility)
    ? data.settings.catalogFacetVisibility : "auto";
  $("#catalog-facet-visibility").value = facetVisibility;
}
function renderCurrencySettings() {
  const settings=data.currencySettings||{baseCurrency:"NIO",usdToNioRate:null};
  const enabled=new Set((data.currencies||[]).filter(item=>item?.enabled!==false).map(item=>String(item.code).toUpperCase()));
  const base=String(settings.baseCurrency||"NIO").toUpperCase(),select=$("#accounting-base-currency");
  select.value=enabled.has(base)?base:(enabled.has("NIO")?"NIO":"USD");
  select.disabled=!enabled.has("NIO")&&!enabled.has("USD");
  $("#save-currency-settings").disabled=select.disabled;
  $("#usd-to-nio-rate").value=settings.usdToNioRate==null?"":String(settings.usdToNioRate);
  $("#currency-settings-summary").textContent=settings.usdToNioRate==null?"Tasa sin configurar. No se realizarán conversiones entre $ y C$.":"Tasa vigente guardada: 1 $ = C$"+Number(settings.usdToNioRate).toLocaleString("es-NI",{minimumFractionDigits:2,maximumFractionDigits:6});
}
function renderCuratedCollections() {
  const settings = data.settings?.storefront || {};
  const collections = Array.isArray(settings.curatedCollections) ? settings.curatedCollections : [];
  const select = $("#curated-collection-products");
  const list = $("#curated-collections-list");
  if (!select || !list) return;
  const products = Array.isArray(data.products) ? data.products : [];
  const fragment = document.createDocumentFragment();
  for (const product of products) {
    const option = document.createElement("option");
    option.value = String(product.id ?? "");
    const status = String(product.status ?? "").toLowerCase();
    const statusLabel = ["active", "published"].includes(status) ? "Publicado" : "Borrador / inactivo";
    option.textContent = String(product.name ?? "Producto") + " · " + statusLabel;
    option.disabled = !option.value;
    fragment.append(option);
  }
  select.replaceChildren(fragment);
  list.replaceChildren();
  for (const collection of collections) {
    const item = document.createElement("li");
    item.className = "curated-collection-item";
    const copy = document.createElement("span");
    copy.textContent = String(collection.name || "Colección") + " · " + (collection.productIds?.length || 0) + " productos";
    const actions = document.createElement("span");
    actions.className = "curated-collection-actions";
    for (const [label, action, className] of [
      ["Editar", "edit", "button button-outline"],
      ["Eliminar", "delete", "button button-outline"],
    ]) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = className;
      button.textContent = label;
      button.dataset["curated" + action[0].toUpperCase() + action.slice(1)] = collection.id;
      actions.append(button);
    }
    item.append(copy, actions);
    list.append(item);
  }
  if (!collections.length) {
    const empty = document.createElement("li");
    empty.className = "muted";
    empty.textContent = "Todavía no hay colecciones curadas.";
    list.append(empty);
  }
}
function renderStorefrontSettings() {
  const settings = data.settings?.storefront || {
    template: "luxury", campaignId: "none", customCampaignName: "",
    campaignEnabled: false, startsAt: null, endsAt: null, curatedCollections: [],
  };
  $("#storefront-template").value = settings.template || "luxury";
  $("#storefront-campaign").value = settings.campaignId || "none";
  $("#storefront-custom-campaign-name").value = settings.customCampaignName || "";
  $("#storefront-campaign-enabled").checked = settings.campaignEnabled === true;
  $("#storefront-campaign-start").value = toDateTimeLocal(settings.startsAt);
  $("#storefront-campaign-end").value = toDateTimeLocal(settings.endsAt);
  renderCuratedCollections();
  syncStorefrontCampaignFields();
}
async function refresh() {
  const result=await api("/api/admin/bootstrap-data");
  data=result;
  canReadFinancialData=result.canReadFinancialData===true;
  document.querySelectorAll("[data-financial-only]").forEach(element=>{element.hidden=!canReadFinancialData;});
  renderProducts(); renderCategories(); renderPdfFilters(); renderContactsAdmin(); renderStats(); renderInventorySummary(); renderInventoryTypeChart(); renderInventoryAudienceChart(); renderInventoryCapitalChart(); syncDashboardInsightsVisibility(); renderInventoryStockAlerts(); renderCatalogSettings(); renderCurrencySettings(); renderStorefrontSettings();
  initializeSalesForm();
  initializeOperatingExpenses();
  initializeCashRegister();
  initializeProcurement();
  await Promise.all([
    refreshStockMovements(),
    ensureCustomersLoaded().catch(() => { renderCustomerSummary(); }),
    refreshCreditPortfolio().catch(() => { renderCreditPortfolioUnavailable(); }),
    refreshDashboardFinanceSummary().catch(() => { renderDashboardFinanceUnavailable(); }),
    refreshProcurement().catch(() => {
      const host=$("#suppliers-list-summary");
      if(host)host.textContent="Proveedores y compras requieren la migración 0009 y la API actualizada.";
    }),
    refreshInventoryIntelligence().catch(() => {
      const details=$("#inventory-intelligence");if(details)details.hidden=true;
    }),
    refreshInventoryRotation().catch(error => {
      const quality=$("#inventory-rotation-quality");
      if(quality)quality.textContent="No se pudo calcular la rotación: "+error.message;
    })
  ]);
}

function supplierCurrencyOptions(selected = "") {
  const select=$("#supplier-currency");
  const purchaseCurrency=$("#purchase-currency");
  const currencies=(data.currencies||[]).filter(item=>item?.enabled!==false);
  if(select)select.innerHTML=currencies.map(item=>'<option value="'+escapeHtml(item.code)+'">'+escapeHtml(getCurrencySymbol(item.code)+' · '+item.name)+'</option>').join("");
  if(select)select.value=currencies.some(item=>item.code===selected)?selected:(currencies[0]?.code||"");
  if(purchaseCurrency){
    purchaseCurrency.innerHTML=currencies.map(item=>'<option value="'+escapeHtml(item.code)+'">'+escapeHtml(getCurrencySymbol(item.code))+'</option>').join("");
    purchaseCurrency.value=currencies.some(item=>item.code===selected)?selected:(currencies[0]?.code||"");
  }
}
function renderSuppliers() {
  const host=$("#suppliers-list"),summary=$("#suppliers-list-summary");
  if(!host)return;
  const query=normalizeProductSearch($("#suppliers-search")?.value||"");
  const typeFilter=$("#suppliers-type-filter")?.value||"all";
  const statusFilter=$("#suppliers-status-filter")?.value||"all";
  const sort=$("#suppliers-sort")?.value||"name-asc";
  const collator=new Intl.Collator("es-NI",{sensitivity:"base",numeric:true});
  const visible=suppliers.filter(item=>{
    if(typeFilter!=="all"&&item.supplierType!==typeFilter)return false;
    if(statusFilter==="active"&&!item.isActive)return false;
    if(statusFilter==="inactive"&&item.isActive)return false;
    const searchText=[item.name,item.contactName,item.phone,item.city,item.country,item.email].map(normalizeProductSearch).join(" ");
    return !query||searchText.includes(query);
  }).sort((a,b)=>collator.compare(a.name||"",b.name||"")*(sort==="name-desc"?-1:1));
  if(summary)summary.textContent=visible.length+" de "+suppliers.length+" proveedores";
  const typeLabels={inspired:"Inspiraciones",arabic:"Árabes",designer:"Diseñador",niche:"Nicho",wholesale:"Mayorista",other:"Otro"};
  host.innerHTML=visible.map(item=>'<li class="supplier-list-item"><span class="supplier-list-copy"><strong>'+escapeHtml(item.name)+'</strong><small>'+escapeHtml(typeLabels[item.supplierType]||"Otro")+' · '+escapeHtml([item.city,item.country].filter(Boolean).join(", ")||"Ubicación no indicada")+'</small><small>'+escapeHtml(item.phone||item.email||"Sin contacto")+' · '+Number(item.purchaseCount||0)+' compras</small></span><span class="supplier-list-actions"><button type="button" data-supplier-profile="'+escapeHtml(item.id)+'">Expediente</button><button type="button" data-supplier-edit="'+escapeHtml(item.id)+'">Editar</button><button type="button" data-supplier-toggle="'+escapeHtml(item.id)+'" data-active="'+(item.isActive?"false":"true")+'">'+(item.isActive?"Desactivar":"Activar")+'</button></span></li>').join("")||'<li class="muted">No hay proveedores que coincidan.</li>';
  host.querySelectorAll("[data-supplier-edit]").forEach(button=>button.addEventListener("click",()=>editSupplier(button.dataset.supplierEdit)));
  host.querySelectorAll("[data-supplier-profile]").forEach(button=>button.addEventListener("click",()=>void openSupplierProfile(button.dataset.supplierProfile)));
  host.querySelectorAll("[data-supplier-toggle]").forEach(button=>button.addEventListener("click",()=>void toggleSupplier(button.dataset.supplierToggle,button.dataset.active==="true")));
  const active=suppliers.filter(item=>item.isActive).length;
  const count=$("#procurement-summary-count");if(count)count.textContent=active+" activos · "+suppliers.length+" total";
}
function resetSupplierForm() {
  const form=$("#supplier-form");if(!form)return;
  form.reset();$("#supplier-id").value="";$("#supplier-country").value="Nicaragua";$("#supplier-active").checked=true;
  editingSupplierId=null;$("#supplier-form-title").textContent="Registrar proveedor";
  $("#supplier-save").textContent="Guardar proveedor";$("#supplier-cancel-edit").hidden=true;
}
function editSupplier(id) {
  const item=suppliers.find(row=>String(row.id)===String(id));if(!item)return;
  editingSupplierId=String(item.id);
  $("#supplier-id").value=item.id;$("#supplier-name").value=item.name;
  $("#supplier-contact-name").value=item.contactName||"";$("#supplier-phone").value=item.phone||"";
  $("#supplier-email").value=item.email||"";$("#supplier-country").value=item.country||"Nicaragua";
  $("#supplier-city").value=item.city||"";$("#supplier-type").value=item.supplierType||"other";
  supplierCurrencyOptions(item.currencyCode);$("#supplier-payment-terms").value=item.paymentTerms||"";
  $("#supplier-notes").value=item.notes||"";$("#supplier-active").checked=item.isActive!==false;
  $("#supplier-form-title").textContent="Editar proveedor";$("#supplier-save").textContent="Guardar cambios";
  $("#supplier-cancel-edit").hidden=false;$("#supplier-form").scrollIntoView({behavior:"smooth",block:"start"});
  $("#supplier-name").focus({preventScroll:true});
}
async function toggleSupplier(id,isActive) {
  try{
    const result=await api("/api/admin/suppliers/"+encodeURIComponent(id)+"/status",{method:"PATCH",body:JSON.stringify({isActive})});
    if(!result.success)throw new Error("No se confirmó el cambio de estado");
    await refreshProcurement();
    message("#supplier-message",isActive?"Proveedor activado.":"Proveedor desactivado.");
  }catch(error){message("#supplier-message",error.message,true);}
}
function renderPurchaseCart() {
  const host=$("#purchase-cart-items");if(!host)return;
  const currency=$("#purchase-currency")?.value||"NIO";
  const subtotal=purchaseCart.reduce((sum,item)=>sum+item.unitCost*item.quantity,0);
  const discount=Math.max(0,Number($("#purchase-discount")?.value)||0);
  const total=Math.max(0,subtotal-discount);
  const count=$("#purchase-cart-count");if(count)count.textContent=purchaseCart.length+" productos";
  host.innerHTML=purchaseCart.map(item=>'<li><span><strong>'+escapeHtml(item.productName)+'</strong><small>'+item.quantity+' × '+formatMoney(item.unitCost,currency)+'</small></span><strong>'+formatMoney(item.quantity*item.unitCost,currency)+'</strong><button type="button" data-purchase-remove="'+escapeHtml(item.productId)+'" aria-label="Quitar '+escapeHtml(item.productName)+'">Quitar</button></li>').join("")||'<li class="muted">Agregá los productos de la compra.</li>';
  host.querySelectorAll("[data-purchase-remove]").forEach(button=>button.addEventListener("click",()=>{purchaseCart=purchaseCart.filter(item=>item.productId!==button.dataset.purchaseRemove);renderPurchaseCart();}));
  $("#purchase-subtotal").textContent=purchaseCart.length?formatMoney(subtotal,currency):"—";
  $("#purchase-discount-preview").textContent=purchaseCart.length?formatMoney(discount,currency):"—";
  $("#purchase-total").textContent=purchaseCart.length?formatMoney(total,currency):"—";
  const converted=convertPurchaseAmount(total,String(currency).toUpperCase());
  $("#purchase-base-total").textContent=purchaseCart.length&&converted!==null?formatMoney(converted,data.currencySettings?.baseCurrency||"NIO"):(purchaseCart.length?"Tasa pendiente":"—");
  renderPurchaseFxSummary();
  const payment=$("#purchase-initial-payment");
  if(payment){payment.max=String(total);if(Number(payment.value)>total)payment.value=String(total);}
}
function purchaseConversion(currency) {
  const settings=data.currencySettings||{};
  const base=String(settings.baseCurrency||"NIO").toUpperCase();
  if(currency===base)return 1;
  const rate=Number(settings.usdToNioRate);
  if(!Number.isFinite(rate)||rate<=0)return null;
  if(base==="NIO"&&currency==="USD")return rate;
  if(base==="USD"&&currency==="NIO")return 1/rate;
  return null;
}
function convertPurchaseAmount(amount,currency) {
  const conversion=purchaseConversion(currency);
  return conversion===null?null:Number(amount)*conversion;
}
function renderPurchaseFxSummary() {
  const host=$("#purchase-fx-summary");if(!host)return;
  const currency=String($("#purchase-currency")?.value||"NIO").toUpperCase();
  const base=String(data.currencySettings?.baseCurrency||"NIO").toUpperCase();
  const conversion=purchaseConversion(currency);
  if(conversion===null) {
    host.textContent="Falta configurar 1 $ = C$… en Ajustes. No se puede registrar esta entrada hasta definir la tasa.";
    return;
  }
  if(currency===base) {
    host.textContent="Compra e inventario en "+getCurrencySymbol(base)+". No requiere conversión.";
    return;
  }
  const rate=Number(data.currencySettings?.usdToNioRate);
  host.textContent="Tasa guardada: 1 $ = C$"+rate.toLocaleString("es-NI",{minimumFractionDigits:2,maximumFractionDigits:6})+". La factura "+getCurrencySymbol(currency)+" se conservará y el costo de inventario se guardará en "+getCurrencySymbol(base)+".";
}
function syncPurchaseProductOptions() {
  const currency=$("#purchase-currency")?.value||"";
  const select=$("#purchase-product");if(!select)return;
  const selected=select.value;
  const products=data.products||[];
  select.innerHTML='<option value="">Seleccionar producto</option>'+products.map(item=>'<option value="'+escapeHtml(item.id)+'">'+escapeHtml(item.name)+'</option>').join("");
  if(products.some(item=>String(item.id)===selected))select.value=selected;
  const product=products.find(item=>String(item.id)===String(select.value));
  if(product&&String(product.purchaseCostCurrencyCode||product.price?.currency||"").toUpperCase()===String(currency).toUpperCase()) {
    $("#purchase-unit-cost").value=String(product.purchaseCost??0);
  } else {
    $("#purchase-unit-cost").value="";
  }
}
function syncPurchaseSupplier() {
  const supplier=suppliers.find(item=>String(item.id)===$("#purchase-supplier")?.value);
  const currency=$("#purchase-currency");
  if(!currency)return;
  if(!supplier){currency.disabled=false;syncPurchaseProductOptions();renderPurchaseCart();return;}
  currency.value=supplier.currencyCode;
  currency.disabled=true;
  syncPurchaseProductOptions();
  renderPurchaseCart();
}
function renderPurchases() {
  const host=$("#purchase-history-table");if(!host)return;
  const visiblePurchases=purchaseHistoryMode==="pending"?pendingPurchases:purchases;
  const isPendingView=purchaseHistoryMode==="pending";
  const count=$("#purchase-history-count");
  if(count)count.textContent=isPendingView
    ?visiblePurchases.length+(visiblePurchases.length===1?" cuenta pendiente":" cuentas pendientes")
    :purchases.length+" compras";
  const heading=$("#supplier-history-heading");
  if(heading)heading.textContent=isPendingView?"Cuentas pendientes de proveedores":"Historial de compras";
  const title=$("#purchase-history-title");
  if(title)title.textContent=isPendingView?"Cuentas pendientes de proveedores":"Compras a proveedores";
  const eyebrow=$("#purchase-history-eyebrow");
  if(eyebrow)eyebrow.textContent=isPendingView?"POR PAGAR":"HISTORIAL";
  const context=$("#purchase-history-context");
  if(context)context.hidden=!isPendingView;
  const payableHost=$("#purchase-payables-summary");
  if(payableHost){
    const balances=new Map();
    for(const purchase of pendingPurchases)if(Number(purchase.balance)>0)balances.set(purchase.currency,(balances.get(purchase.currency)||0)+Number(purchase.balance));
    payableHost.innerHTML=[...balances.entries()].sort(([a],[b])=>a.localeCompare(b)).map(([currency,balance])=>'<article><span>Por pagar · '+escapeHtml(getCurrencySymbol(currency))+'</span><strong>'+formatMoney(balance,currency)+'</strong></article>').join("")||'<p class="muted">No hay saldos pendientes con proveedores.</p>';
  }
  host.innerHTML=visiblePurchases.map(item=>{
    const detail=item.items.map(line=>escapeHtml(line.productName)+" × "+Number(line.quantity)).join(", ");
    const statusLabel=item.status==="reserved"?"Apartada · pendiente de retiro":"Recibida · stock ingresado";
    const paymentStatusLabel=Number(item.balance)>0?"Saldo pendiente":"Liquidada";
    const conversion=item.baseCurrency&&item.baseCurrency!==item.currency
      ? '<small class="purchase-fx-history">Inventario: '+formatMoney(item.baseTotal,item.baseCurrency)+' · Tasa '+Number(item.exchangeRate).toLocaleString("es-NI",{maximumFractionDigits:10})+'</small>'
      : '<small class="purchase-fx-history">Inventario en '+escapeHtml(getCurrencySymbol(item.baseCurrency||item.currency))+'</small>';
    const receiveAction=item.status==="reserved"
      ?'<button type="button" class="button button-outline purchase-receive-open" data-purchase-receive="'+escapeHtml(item.id)+'">Registrar recepción</button>'
      :"";
    const paymentAction=Number(item.balance)>0?"Registrar abono":"Ver pagos";
    return '<tr><td data-label="Fecha">'+escapeHtml(item.purchasedAt)+'</td><td data-label="Proveedor">'+escapeHtml(item.supplierName)+'</td><td data-label="Detalle">'+detail+'<small class="purchase-status">'+escapeHtml(statusLabel)+'</small><small class="purchase-status">'+escapeHtml(paymentStatusLabel)+'</small>'+conversion+'</td><td data-label="Total">'+formatMoney(item.total,item.currency)+'</td><td data-label="Pagado">'+formatMoney(item.paid,item.currency)+'</td><td data-label="Pendiente">'+formatMoney(item.balance,item.currency)+'</td><td data-label="Acciones"><div class="purchase-history-actions">'+receiveAction+'<button type="button" class="button button-outline purchase-payment-open" data-purchase-payment="'+escapeHtml(item.id)+'">'+paymentAction+'</button></div></td></tr>';
  }).join("")||'<tr><td colspan="7" class="muted">'+(isPendingView?"No hay cuentas pendientes de pago.":"Todavía no hay compras registradas.")+'</td></tr>';
  host.querySelectorAll("[data-purchase-payment]").forEach(button=>button.addEventListener("click",()=>void openPurchasePayment(button.dataset.purchasePayment)));
  host.querySelectorAll("[data-purchase-receive]").forEach(button=>button.addEventListener("click",()=>void openPurchaseReceive(button.dataset.purchaseReceive)));
}
async function refreshProcurement() {
  const [supplierResult,purchaseResult,pendingResult]=await Promise.all([
    api("/api/admin/suppliers"),
    api("/api/admin/purchases?limit=100"),
    api("/api/admin/purchases?pendingOnly=true&limit=200"),
  ]);
  suppliers=Array.isArray(supplierResult.suppliers)?supplierResult.suppliers:[];
  purchases=Array.isArray(purchaseResult.purchases)?purchaseResult.purchases:[];
  pendingPurchases=Array.isArray(pendingResult.purchases)?pendingResult.purchases:[];
  const supplierSelect=$("#purchase-supplier");
  const current=supplierSelect?.value||"";
  if(supplierSelect){
    const active=suppliers.filter(item=>item.isActive);
    supplierSelect.innerHTML='<option value="">Seleccionar proveedor</option>'+active.map(item=>'<option value="'+escapeHtml(item.id)+'">'+escapeHtml(item.name)+'</option>').join("");
    supplierSelect.value=active.some(item=>String(item.id)===current)?current:"";
  }
  supplierCurrencyOptions($("#supplier-currency")?.value||data.settings?.primaryCurrency||data.currencies?.[0]?.code||"NIO");
  renderSuppliers();renderPurchases();syncPurchaseSupplier();
}
async function refreshInventoryIntelligence() {
  const result=await api("/api/admin/inventory/intelligence");
  inventoryIntelligence=Array.isArray(result.products)?result.products:[];
  const details=$("#inventory-intelligence");if(!details)return;
  const active=inventoryIntelligence.filter(item=>item.status!=="healthy").length;
  const count=$("#inventory-intelligence-count");
  if(count)count.textContent=active+" alertas · "+inventoryIntelligence.length+" productos";
  const host=$("#inventory-intelligence-table"),summary=$("#inventory-intelligence-summary");
  if(summary){
    const out=inventoryIntelligence.filter(item=>item.status==="out").length;
    const low=inventoryIntelligence.filter(item=>item.status==="low").length;
    const reorder=inventoryIntelligence.reduce((sum,item)=>sum+Number(item.suggestedReorder||0),0);
    summary.innerHTML='<article><span>Agotados</span><strong>'+out+'</strong></article><article><span>Stock bajo</span><strong>'+low+'</strong></article><article><span>Reposición · 14 días</span><strong>'+reorder+'</strong></article>';
  }
  if(host)host.innerHTML=inventoryIntelligence.map(item=>{
    const stockStatus=item.status==="out"?"Agotado":item.status==="low"?"Stock bajo":"Normal";
    const coverage=item.coverageDays===null?"Sin rotación":Number(item.coverageDays).toLocaleString("es-NI",{maximumFractionDigits:1})+" días";
    const lastCost=item.lastPurchaseCost===null?"—":formatMoney(item.lastPurchaseCost,item.lastPurchaseCurrency||item.currency);
    return '<tr><td data-label="Producto"><strong>'+escapeHtml(item.productName)+'</strong><small class="inventory-intelligence-status '+escapeHtml(item.status)+'">'+stockStatus+'</small></td><td data-label="Stock">'+Number(item.stock).toLocaleString("es-NI")+'</td><td data-label="Vendidos · 30 días">'+Number(item.unitsSold30d).toLocaleString("es-NI")+'</td><td data-label="Cobertura">'+coverage+'</td><td data-label="Reponer">'+Number(item.suggestedReorder||0).toLocaleString("es-NI")+'</td><td data-label="Último proveedor">'+escapeHtml(item.lastSupplierName||"—")+'</td><td data-label="Último costo">'+lastCost+'</td></tr>';
  }).join("")||'<tr><td colspan="7" class="muted">Todavía no hay productos en el inventario.</td></tr>';

  details.hidden=inventoryIntelligence.length===0;
}
let inventoryRotationRequest = 0;
async function refreshInventoryRotation() {
  const selector = $("#inventory-rotation-days");
  if (!selector) return;
  if (selector.dataset.rotationBound !== "true") {
    selector.dataset.rotationBound = "true";
    selector.addEventListener("change", () => void refreshInventoryRotation());
  }
  const days = [30, 60, 90].includes(Number(selector.value)) ? Number(selector.value) : 30;
  const requestId = ++inventoryRotationRequest;
  const result = await api("/api/admin/inventory/rotation?days=" + days);
  if (requestId !== inventoryRotationRequest) return;
  const report = result.rotation || {}, summary = report.summary || {};
  const summaryHost = $("#inventory-rotation-summary"), tableHost = $("#inventory-rotation-table");
  const qualityHost = $("#inventory-rotation-quality"), details = $("#inventory-intelligence");
  if (!summaryHost || !tableHost || !qualityHost || !details) return;
  const number = value => Number(value || 0).toLocaleString("es-NI", { maximumFractionDigits: 2 });
  const turnover = summary.rotationRate == null ? "—" : number(summary.rotationRate) + "×";
  const perTurn = summary.daysPerTurn == null ? "—" : number(summary.daysPerTurn) + " días";
  const card = (label, value, hint = "") => '<article><span>' + escapeHtml(label) + '</span><strong>' +
    escapeHtml(value) + '</strong>' + (hint ? '<small>' + escapeHtml(hint) + '</small>' : '') + '</article>';
  if (!report.historyAvailable) {
    summaryHost.innerHTML = card("Rotación", "Sin historial", "No hay movimientos suficientes");
    tableHost.innerHTML = '<tr><td colspan="7" class="muted">La rotación estará disponible cuando el historial de existencias tenga movimientos registrados.</td></tr>';
  } else {
    summaryHost.innerHTML = card("Rotación general", turnover, "Vueltas en " + days + " días") +
      card("Stock promedio", number(summary.averageStockUnits) + " u.") +
      card("Unidades vendidas", number(summary.unitsSold) + " u.") +
      card("Días por vuelta", perTurn);
    const labels = { high: "Alta", moderate: "Moderada", low: "Baja", no_sales: "Sin ventas", no_stock: "Sin stock promedio", unavailable: "No calculable" };
    const items = Array.isArray(report.items) ? report.items : [];
    tableHost.innerHTML = items.map(item => {
      const rate = item.rotationRate == null ? "—" : number(item.rotationRate) + "×";
      const daysText = item.daysPerTurn == null ? "—" : number(item.daysPerTurn) + " días";
      const status = labels[item.status] || "No disponible";
      return '<tr><td data-label="Producto"><strong>' + escapeHtml(item.productName) + '</strong></td>' +
        '<td data-label="Stock actual">' + number(item.currentStock) + '</td>' +
        '<td data-label="Stock promedio">' + number(item.averageStockUnits) + '</td>' +
        '<td data-label="Unidades vendidas">' + number(item.unitsSold) + '</td>' +
        '<td data-label="Rotación"><strong>' + escapeHtml(rate) + '</strong></td>' +
        '<td data-label="Días por vuelta">' + escapeHtml(daysText) + '</td>' +
        '<td data-label="Comportamiento"><span class="inventory-rotation-status is-' + escapeHtml(item.status || "unknown") + '">' + escapeHtml(status) + '</span></td></tr>';
    }).join("") || '<tr><td colspan="7" class="muted">No hay ventas o existencias con movimientos trazables en este período.</td></tr>';
  }
  const dateLabel = report.historyStartDate ? new Date(report.historyStartDate).toLocaleDateString("es-NI") : "sin fecha disponible";
  const actualDays = Number(report.effectiveDays || 0).toLocaleString("es-NI", { maximumFractionDigits: 2 });
  let quality = report.historyAvailable
    ? "Período analizado: " + actualDays + " de " + days + " días. Historial desde " + dateLabel + "."
    : "No existe historial suficiente para calcular la rotación con precisión.";
  if (report.historyLimited && report.historyAvailable) quality += " El cálculo se limita al historial disponible; no se estiman movimientos anteriores.";
  const untracked = Number(report.dataQuality?.untrackedProducts || 0);
  if (untracked > 0) quality += " Atención: " + untracked + " producto(s) con stock positivo no tienen movimientos asociados; los totales pueden estar incompletos.";
  qualityHost.textContent = quality;
  details.hidden = !inventoryIntelligence.length && !report.items?.length && !report.historyAvailable;
}
async function openSupplierProfile(id) {
  activeSupplierId=String(id);
  const dialog=$("#supplier-profile-dialog");
  $("#supplier-profile-summary").innerHTML='<p class="muted">Cargando resumen…</p>';
  $("#supplier-profile-purchases").innerHTML="";
  try{
    const result=await api("/api/admin/suppliers/"+encodeURIComponent(activeSupplierId)+"/profile");
    const profile=result.profile,supplier=profile.supplier;
    $("#supplier-profile-title").textContent=supplier.name;
    $("#supplier-profile-contact").textContent=[supplier.contactName,supplier.phone,supplier.email,[supplier.city,supplier.country].filter(Boolean).join(", ")].filter(Boolean).join(" · ");
    $("#supplier-profile-summary").innerHTML=(profile.summary||[]).map(row=>'<article class="supplier-profile-currency"><h3>'+escapeHtml(getCurrencySymbol(row.currency))+'</h3><div class="supplier-profile-metrics"><div><span>Comprado</span><strong>'+formatMoney(row.purchased,row.currency)+'</strong></div><div><span>Pagado</span><strong>'+formatMoney(row.paid,row.currency)+'</strong></div><div><span>Pendiente</span><strong>'+formatMoney(row.outstanding,row.currency)+'</strong></div><div><span>Órdenes</span><strong>'+Number(row.orderCount)+'</strong></div></div><small>Última compra: '+escapeHtml(row.lastPurchaseAt||"—")+'</small></article>').join("")||'<p class="muted">Este proveedor todavía no tiene compras.</p>';
    $("#supplier-profile-purchases").innerHTML=(profile.purchases||[]).map(order=>{
      const items=order.items.map(item=>'<li>'+escapeHtml(item.productName)+' · '+Number(item.quantity)+' × '+formatMoney(item.unitCost,order.currency)+'</li>').join("");
      const paymentKindLabels={reservation:"Apartado / reserva",pickup:"Pago al retirar",installment:"Abono adicional"};
      const payments=(order.payments||[]).map(payment=>{
        const snapshot=payment.baseAmount!==null&&payment.baseAmount!==undefined
          ?' · Contable '+formatMoney(payment.baseAmount,payment.baseCurrency)+' · tasa '+Number(payment.exchangeRateToBase).toLocaleString("es-NI",{maximumFractionDigits:10})
          :' · Sin snapshot contable';
        return '<li><span><strong>'+escapeHtml(paymentKindLabels[payment.paymentKind]||"Pago")+'</strong><small>'+escapeHtml(payment.paidAt)+' · '+escapeHtml(payment.paymentMethod)+escapeHtml(snapshot)+'</small></span><strong>'+formatMoney(payment.amount,order.currency)+'</strong></li>';
      }).join("");
      return '<article class="supplier-profile-purchase"><div><strong>'+escapeHtml(order.invoiceNumber||"Compra sin factura")+'</strong><small>'+escapeHtml(order.purchasedAt)+' · '+order.items.length+' productos</small></div><strong>'+formatMoney(order.total,order.currency)+'</strong><small>Pagado '+formatMoney(order.paid,order.currency)+' · Pendiente '+formatMoney(order.balance,order.currency)+'</small><details class="supplier-profile-purchase-details"><summary>Ver productos y pagos</summary><ul>'+items+'</ul><ul class="purchase-payment-history">'+(payments||'<li class="muted">Sin abonos registrados</li>')+'</ul></details></article>';
    }).join("")||'<p class="muted">Sin historial de compras.</p>';
    if(typeof dialog.showModal==="function")dialog.showModal();else dialog.hidden=false;
  }catch(error){message("#supplier-message",error.message,true);}
}
async function openPurchaseReceive(id) {
  const order=[...purchases,...pendingPurchases].find(item=>String(item.id)===String(id));
  if(!order||order.status!=="reserved")return;
  activePurchaseId=String(order.id);
  const lines=(order.items||[]).map(item=>escapeHtml(item.productName)+" × "+Number(item.quantity)).join(", ");
  $("#purchase-receive-title").textContent="Recibir · "+order.supplierName;
  $("#purchase-receive-summary").textContent="Compra "+(order.invoiceNumber||"sin factura")+" · "+lines+". Al confirmar se ingresará este detalle al inventario.";
  setDayFirstDateInputValue($("#purchase-receive-date"),currentLocalDate());
  $("#purchase-receive-message").textContent="";
  const dialog=$("#purchase-receive-dialog");
  if(typeof dialog.showModal==="function")dialog.showModal();else dialog.hidden=false;
}
async function openPurchasePayment(id) {
  const order=[...purchases,...pendingPurchases].find(item=>String(item.id)===String(id));if(!order)return;
  activePurchaseId=String(order.id);
  $("#purchase-payment-title").textContent="Abonos · "+order.supplierName;
  $("#purchase-payment-summary").textContent="Total "+formatMoney(order.total,order.currency)+" · Pendiente "+formatMoney(order.balance,order.currency);
  $("#purchase-payment-amount").max=String(order.balance);$("#purchase-payment-amount").value="";
  $("#purchase-payment-kind").value=order.status==="reserved"?"pickup":"installment";
  $("#purchase-payment-form").hidden=Number(order.balance)<=0;
  setDayFirstDateInputValue($("#purchase-payment-date"),currentLocalDate());
  $("#purchase-payment-history").innerHTML='<li class="muted">Cargando pagos…</li>';
  const dialog=$("#purchase-payment-dialog");
  try{
    const result=await api("/api/admin/purchases/"+encodeURIComponent(order.id)+"/payments");
    const paymentKindLabels={reservation:"Apartado / reserva",pickup:"Pago al retirar",installment:"Abono adicional"};
    $("#purchase-payment-history").innerHTML=(result.payments||[]).map(payment=>{
      const snapshot=payment.baseAmount!==null&&payment.baseAmount!==undefined
        ?'<small>Contable: '+formatMoney(payment.baseAmount,payment.baseCurrency)+' · tasa '+Number(payment.exchangeRateToBase).toLocaleString("es-NI",{maximumFractionDigits:10})+'</small>'
        :'<small>Sin snapshot contable histórico</small>';
      return '<li><span><strong>'+escapeHtml(paymentKindLabels[payment.paymentKind]||"Pago")+'</strong><small>'+escapeHtml(payment.paidAt)+' · '+escapeHtml(payment.paymentMethod)+snapshot+'</small></span><strong>'+formatMoney(payment.amount,payment.currency)+'</strong></li>';
    }).join("")||'<li class="muted">No hay pagos registrados.</li>';
    if(typeof dialog.showModal==="function")dialog.showModal();else dialog.hidden=false;
  }catch(error){message("#purchase-payment-message",error.message,true);}
}
function syncPurchaseStatusControls() {
  const status=String($("#purchase-status")?.value||"received");
  const kind=$("#purchase-initial-payment-kind");
  if(kind&&kind.dataset.touched!=="true")kind.value=status==="reserved"?"reservation":"installment";
  const submit=$("#purchase-submit");
  if(submit)submit.textContent=status==="reserved"?"Registrar apartado":"Registrar compra y entrada de stock";
  const list=$("#purchase-cart-items");
  if(list&&purchaseCart.length===0)list.innerHTML='<li class="muted">'+(status==="reserved"?"Agregá los productos que vas a retirar.":"Agregá los productos de la compra.")+'</li>';
}
function initializeProcurement() {
  if(procurementInitialized)return;
  const supplierForm=$("#supplier-form"),purchaseForm=$("#purchase-form");
  if(!supplierForm||!purchaseForm)return;
  procurementInitialized=true;
  $("#catalog-suppliers-view")?.addEventListener("jb:supplier-purchase-filter",async event=>{
    purchaseHistoryMode=event.detail?.filter==="pending"?"pending":"all";
    // Update the view identity synchronously so keyboard and visual QA never observes stale history context.
    const pendingView=purchaseHistoryMode==="pending";
    const heading=$("#supplier-history-heading");
    if(heading)heading.textContent=pendingView?"Cuentas pendientes de proveedores":"Historial de compras";
    const title=$("#purchase-history-title");
    if(title)title.textContent=pendingView?"Cuentas pendientes de proveedores":"Compras a proveedores";
    const eyebrow=$("#purchase-history-eyebrow");
    if(eyebrow)eyebrow.textContent=pendingView?"CUENTAS PENDIENTES":"HISTORIAL";
    const context=$("#purchase-history-context");
    if(context)context.hidden=!pendingView;
    if(purchaseHistoryMode==="pending"){
      try{
        const result=await api("/api/admin/purchases?pendingOnly=true&limit=200",{cache:"no-store"});
        pendingPurchases=Array.isArray(result.purchases)?result.purchases:[];
      }catch(error){
        pendingPurchases=[];
        const count=$("#purchase-history-count");
        if(count)count.textContent="No se pudieron cargar las cuentas pendientes.";
        return;
      }
    }
    renderPurchases();
  });
  // The dashboard can become visible before its async bootstrap finishes. Preserve a
  // pending-view request made during that window and apply it as soon as procurement
  // handlers are ready, instead of silently losing the navigation event.
  if ($("#admin-panel-catalog")?.dataset.supplierPurchaseFilter === "pending") {
    queueMicrotask(() => $("#catalog-suppliers-view")?.dispatchEvent(new CustomEvent("jb:supplier-purchase-filter", {
      detail: { filter: "pending" },
    })));
  }
  supplierForm.addEventListener("submit",async event=>{
    event.preventDefault();
    const button=$("#supplier-save");button.disabled=true;
    const payload={
      name:$("#supplier-name").value,contactName:$("#supplier-contact-name").value,
      phone:$("#supplier-phone").value,email:$("#supplier-email").value,
      country:$("#supplier-country").value,city:$("#supplier-city").value,
      supplierType:$("#supplier-type").value,currencyCode:$("#supplier-currency").value,
      paymentTerms:$("#supplier-payment-terms").value,notes:$("#supplier-notes").value,
      isActive:$("#supplier-active").checked
    };
    try{
      const route=editingSupplierId?"/api/admin/suppliers/"+encodeURIComponent(editingSupplierId):"/api/admin/suppliers";
      const result=await api(route,{method:editingSupplierId?"PUT":"POST",body:JSON.stringify(payload)});
      if(!result.success||!result.supplier)throw new Error("La API no confirmó el proveedor.");
      resetSupplierForm();await refreshProcurement();message("#supplier-message","Proveedor guardado correctamente.");
    }catch(error){message("#supplier-message",error.message,true);}
    finally{button.disabled=false;}
  });
  $("#supplier-cancel-edit").addEventListener("click",resetSupplierForm);
  $("#suppliers-search").addEventListener("input",renderSuppliers);
  ["#suppliers-type-filter","#suppliers-status-filter","#suppliers-sort"].forEach(selector=>$(selector)?.addEventListener("change",renderSuppliers));
  $("#purchase-supplier").addEventListener("change",syncPurchaseSupplier);
  $("#purchase-currency").addEventListener("change",()=>{syncPurchaseProductOptions();renderPurchaseCart();});
  $("#purchase-product").addEventListener("change",syncPurchaseProductOptions);
  $("#purchase-discount").addEventListener("input",renderPurchaseCart);
  $("#purchase-initial-payment").addEventListener("input",renderPurchaseCart);
  $("#purchase-status").addEventListener("change",syncPurchaseStatusControls);
  $("#purchase-initial-payment-kind").addEventListener("change",event=>{event.currentTarget.dataset.touched="true";});
  $("#purchase-add-item").addEventListener("click",()=>{
    const productId=$("#purchase-product").value,product=data.products.find(item=>String(item.id)===String(productId));
    const quantity=Number($("#purchase-quantity").value),unitCost=Number($("#purchase-unit-cost").value);
    if(!product||!Number.isSafeInteger(quantity)||quantity<1||quantity>100000||!Number.isFinite(unitCost)||unitCost<0){
      message("#purchase-message","Revisá el producto, la cantidad y el costo unitario.",true);return;
    }
    const existing=purchaseCart.find(item=>item.productId===productId);
    if(existing){existing.quantity+=quantity;existing.unitCost=unitCost;}
    else purchaseCart.push({productId,productName:product.name,quantity,unitCost});
    $("#purchase-quantity").value="1";renderPurchaseCart();message("#purchase-message",product.name+" añadido a la compra.");
  });
  purchaseForm.addEventListener("submit",async event=>{
    event.preventDefault();
    if(!purchaseCart.length){message("#purchase-message","Agregá al menos un producto recibido.",true);return;}
    const selectedCurrency=String($("#purchase-currency").value||"").toUpperCase();
    if(purchaseConversion(selectedCurrency)===null){message("#purchase-message","Configurá la tasa $/C$ en Ajustes antes de registrar esta compra.",true);return;}
    const button=$("#purchase-submit");button.disabled=true;
    const payload={
      supplierId:$("#purchase-supplier").value,currency:$("#purchase-currency").value,
      status:$("#purchase-status").value,initialPaymentKind:$("#purchase-initial-payment-kind").value,
      purchasedAt:readDayFirstDateInputValue($("#purchase-date")),invoiceNumber:$("#purchase-invoice").value,
      items:purchaseCart.map(item=>({productId:item.productId,quantity:item.quantity,unitCost:item.unitCost})),
      discount:Number($("#purchase-discount").value||0),initialPayment:Number($("#purchase-initial-payment").value||0),
      paymentMethod:$("#purchase-initial-payment-method").value,dueDate:readDayFirstDateInputValue($("#purchase-due-date")),
      notes:$("#purchase-notes").value
    };
    try{
      const result=await api("/api/admin/purchases",{method:"POST",body:JSON.stringify(payload)});
      if(!result.success||!result.purchase)throw new Error("La API no confirmó la compra.");
      purchaseCart=[];purchaseForm.reset();$("#purchase-quantity").value="1";
      setDayFirstDateInputValue($("#purchase-date"),currentLocalDate());
      $("#purchase-discount").value="0";$("#purchase-initial-payment").value="0";
      $("#purchase-status").value="received";
      $("#purchase-initial-payment-kind").dataset.touched="";
      await refresh();await refreshProcurement();
      if(payload.status==="received")await refreshInventoryIntelligence();
      renderPurchaseCart();syncPurchaseStatusControls();
      message("#purchase-message",payload.status==="reserved"
        ?"Apartado registrado. El abono quedó guardado y el inventario no se modificó."
        :"Compra registrada. Se sumó el stock y se actualizó el costo de compra.");
    }catch(error){message("#purchase-message",error.message,true);}
    finally{button.disabled=false;}
  });
  $("#purchase-receive-form").addEventListener("submit",async event=>{
    event.preventDefault();if(!activePurchaseId)return;
    const button=$("#purchase-receive-submit");button.disabled=true;
    try{
      const result=await api("/api/admin/purchases/"+encodeURIComponent(activePurchaseId)+"/receive",{
        method:"POST",
        body:JSON.stringify({receivedAt:readDayFirstDateInputValue($("#purchase-receive-date"))})
      });
      if(!result.success||!result.purchase||result.purchase.status!=="received")throw new Error("La API no confirmó la recepción.");
      $("#purchase-receive-dialog").close();
      await refresh();await refreshProcurement();await refreshInventoryIntelligence();
      message("#purchase-history-message","Recepción registrada. El stock y el costo de inventario se actualizaron una sola vez.");
    }catch(error){message("#purchase-receive-message",error.message,true);}
    finally{button.disabled=false;}
  });
  $("#purchase-payment-form").addEventListener("submit",async event=>{
    event.preventDefault();if(!activePurchaseId)return;
    const amount=Number($("#purchase-payment-amount").value);
    const button=event.currentTarget.querySelector('button[type="submit"]');button.disabled=true;
    try{
      const result=await api("/api/admin/purchases/"+encodeURIComponent(activePurchaseId)+"/payments",{method:"POST",body:JSON.stringify({
        amount,paymentKind:$("#purchase-payment-kind").value,
        paidAt:readDayFirstDateInputValue($("#purchase-payment-date")),paymentMethod:$("#purchase-payment-method").value
      })});
      if(!result.success)throw new Error("La API no confirmó el abono.");
      $("#purchase-payment-dialog").close();await refreshProcurement();
      message("#purchase-message","Abono registrado. La cuenta pendiente se actualizó.");
    }catch(error){message("#purchase-payment-message",error.message,true);}
    finally{button.disabled=false;}
  });
  $("#supplier-profile-close").addEventListener("click",()=>$("#supplier-profile-dialog").close());
  $("#purchase-payment-close").addEventListener("click",()=>$("#purchase-payment-dialog").close());
  $("#purchase-receive-close").addEventListener("click",()=>$("#purchase-receive-dialog").close());
  setDayFirstDateInputValue($("#purchase-date"),currentLocalDate());
  $("#purchase-quantity").value="1";
  $("#purchase-discount").value="0";$("#purchase-initial-payment").value="0";
  supplierCurrencyOptions(data.settings?.primaryCurrency||data.currencies?.[0]?.code||"NIO");
  syncPurchaseStatusControls();renderPurchaseCart();
}

function renderStats() {
  $("#stat-products").textContent=data.products.length;
  $("#stat-published").textContent=data.products.filter(item=>item.status==="published").length;
  $("#stat-drafts").textContent=data.products.filter(item=>item.status==="draft").length;
}
function renderInventorySummary() {
  const host=$("#inventory-summary-cards");
  if(!host)return;
  const card=host.closest(".inventory-dashboard");
  if(!canReadFinancialData){host.innerHTML="";if(card)card.hidden=true;return;}
  const groups=buildInventoryKpiGroups(data.products);
  if(card)card.hidden=false;
  const numberFormat=new Intl.NumberFormat("es-NI");
  host.innerHTML=groups.map(group=>{
    const unvaluedNote=group.unvaluedProducts.length
      ? '<p class="inventory-kpi-unvalued">Costo de compra pendiente: '+group.unvaluedProducts.map(item=>escapeHtml(item.name)+' ('+numberFormat.format(item.units)+' u.)').join(", ")+'.</p>'
      : "";
    return '<article class="inventory-currency-group" aria-label="Indicadores de inventario en '+escapeHtml(getCurrencySymbol(group.currency))+'">'+
      '<div class="inventory-kpi-heading"><h3>'+escapeHtml(getCurrencySymbol(group.currency))+'</h3><span>'+group.products.toLocaleString("es-NI")+' productos con stock</span></div>'+
      '<div class="inventory-kpi-grid">'+group.metrics.map(metric=>'<article class="inventory-kpi-card '+(metric.key==="profit"?"is-profit":"")+'"><span>'+
        escapeHtml(metric.label)+'</span><strong>'+(metric.valueType==="count"?Number(metric.value||0).toLocaleString("es-NI"):formatMoney(metric.value,group.currency))+'</strong></article>').join("")+'</div>'+
      unvaluedNote+'</article>';
  }).join("");
}
const inventoryTypeColorClasses = Object.freeze({
  niche: "is-niche",
  arabic: "is-arabic",
  designer: "is-designer",
  inspiration: "is-inspiration",
  other: "is-other",
});
function renderInventoryTypeChart() {
  const host = $("#inventory-type-chart");
  if (!host) return;

  const summary = buildInventoryTypeBreakdown(data.products);
  const card=host.closest(".inventory-type-card");
  if (!summary.totalUnits || !summary.segments.length) { host.innerHTML=""; if(card)card.hidden=true; return; }
  if(card)card.hidden=false;

  const circumference = 2 * Math.PI * 48;
  let offset = 0;
  const circles = summary.segments.map(segment => {
    const length = circumference * segment.share;
    const dashArray = length.toFixed(2) + " " + Math.max(0, circumference - length).toFixed(2);
    const dashOffset = (-offset).toFixed(2);
    offset += length;
    const colorClass = inventoryTypeColorClasses[segment.key] || inventoryTypeColorClasses.other;
    return '<circle class="inventory-type-segment ' + colorClass + '" cx="90" cy="90" r="48" fill="none" stroke-width="18" stroke-dasharray="' + dashArray + '" stroke-dashoffset="' + dashOffset + '"></circle>';
  }).join("");

  const numberFormat = new Intl.NumberFormat("es-NI");
  const percentFormat = new Intl.NumberFormat("es-NI", { maximumFractionDigits: 1 });
  const legend = summary.segments.map(segment => {
    const colorClass = inventoryTypeColorClasses[segment.key] || inventoryTypeColorClasses.other;
    const productLabel = segment.products === 1 ? "producto" : "productos";
    const percent = percentFormat.format(segment.share * 100) + "%";
    return '<li class="inventory-type-legend-item">' +
      '<span class="inventory-type-legend-swatch ' + colorClass + '" aria-hidden="true"></span>' +
      '<span class="inventory-type-legend-name">' + escapeHtml(segment.label) + '</span>' +
      '<span class="inventory-type-legend-count">' + numberFormat.format(segment.units) + ' u. · ' + numberFormat.format(segment.products) + ' ' + productLabel + '</span>' +
      '<strong class="inventory-type-legend-percent">' + percent + '</strong>' +
      '</li>';
  }).join("");

  const description = summary.segments.map(segment =>
    segment.label + ": " + numberFormat.format(segment.units) + " unidades (" + percentFormat.format(segment.share * 100) + "%)"
  ).join("; ");
  const accessibleSummary = "Distribución de " + numberFormat.format(summary.totalUnits) +
    " unidades de inventario. " + description + ".";
  host.innerHTML =
    '<div class="inventory-type-chart-layout">' +
      '<svg class="inventory-type-donut" viewBox="0 0 180 180" role="img" aria-label="' + escapeHtml(accessibleSummary) + '">' +
        '<circle cx="90" cy="90" r="48" fill="none" stroke="var(--line)" stroke-width="18"></circle>' +
        circles +
        '<text class="inventory-type-total-label" x="90" y="82" text-anchor="middle">UNIDADES</text>' +
        '<text class="inventory-type-total-value" x="90" y="105" text-anchor="middle">' + numberFormat.format(summary.totalUnits) + '</text>' +
        '<text class="inventory-type-total-caption" x="90" y="120" text-anchor="middle">EN STOCK</text>' +
      '</svg>' +
      '<ul class="inventory-type-legend">' + legend + '</ul>' +
    '</div>' +
    '<p class="inventory-type-accessible-summary">' + escapeHtml(accessibleSummary) + '</p>';
}


const inventoryAudienceColorClasses = Object.freeze({
  men: "is-men",
  women: "is-women",
  unisex: "is-unisex",
  unclassified: "is-unclassified",
});

function renderInventoryAudienceChart() {
  const host = $("#inventory-audience-chart");
  if (!host) return;

  const summary = buildInventoryAudienceBreakdown(data.products);
  const card=host.closest(".inventory-audience-card");
  if (!summary.totalUnits || !summary.segments.length) { host.innerHTML=""; if(card)card.hidden=true; return; }
  if(card)card.hidden=false;

  const circumference = 2 * Math.PI * 48;
  let offset = 0;
  const circles = summary.segments.map(segment => {
    const length = circumference * segment.share;
    const dashArray = length.toFixed(2) + " " + Math.max(0, circumference - length).toFixed(2);
    const dashOffset = (-offset).toFixed(2);
    offset += length;
    const colorClass = inventoryAudienceColorClasses[segment.key] || inventoryAudienceColorClasses.unclassified;
    return '<circle class="inventory-audience-segment ' + colorClass + '" cx="90" cy="90" r="48" fill="none" stroke-width="18" stroke-dasharray="' + dashArray + '" stroke-dashoffset="' + dashOffset + '"></circle>';
  }).join("");

  const numberFormat = new Intl.NumberFormat("es-NI");
  const percentFormat = new Intl.NumberFormat("es-NI", { maximumFractionDigits: 1 });
  const legend = summary.segments.map(segment => {
    const colorClass = inventoryAudienceColorClasses[segment.key] || inventoryAudienceColorClasses.unclassified;
    const productLabel = segment.products === 1 ? "producto" : "productos";
    const percent = percentFormat.format(segment.share * 100) + "%";
    return '<li class="inventory-audience-legend-item">' +
      '<span class="inventory-audience-legend-swatch ' + colorClass + '" aria-hidden="true"></span>' +
      '<span class="inventory-audience-legend-name">' + escapeHtml(segment.label) + '</span>' +
      '<span class="inventory-audience-legend-count">' + numberFormat.format(segment.units) + ' u. · ' + numberFormat.format(segment.products) + ' ' + productLabel + '</span>' +
      '<strong class="inventory-audience-legend-percent">' + percent + '</strong>' +
      '</li>';
  }).join("");

  const description = summary.segments.map(segment => {
    const unitLabel = segment.units === 1 ? "unidad" : "unidades";
    return segment.label + ": " + numberFormat.format(segment.units) + " " + unitLabel +
      " (" + percentFormat.format(segment.share * 100) + "%)";
  }).join("; ");
  const accessibleSummary = "Distribución de " + numberFormat.format(summary.totalUnits) +
    " unidades por género. " + description + ".";
  host.innerHTML =
    '<div class="inventory-audience-chart-layout">' +
      '<svg class="inventory-audience-donut" viewBox="0 0 180 180" role="img" aria-label="' + escapeHtml(accessibleSummary) + '">' +
        '<circle cx="90" cy="90" r="48" fill="none" stroke="var(--line)" stroke-width="18"></circle>' +
        circles +
        '<text class="inventory-audience-total-label" x="90" y="82" text-anchor="middle">UNIDADES</text>' +
        '<text class="inventory-audience-total-value" x="90" y="105" text-anchor="middle">' + numberFormat.format(summary.totalUnits) + '</text>' +
        '<text class="inventory-audience-total-caption" x="90" y="120" text-anchor="middle">EN STOCK</text>' +
      '</svg>' +
      '<ul class="inventory-audience-legend">' + legend + '</ul>' +
    '</div>' +
    '<p class="inventory-audience-accessible-summary">' + escapeHtml(accessibleSummary) + '</p>';
}


function renderInventoryCapitalChart() {
  const host = $("#inventory-capital-chart");
  if (!host) return;

  const card=host.closest(".inventory-capital-card");
  if(!canReadFinancialData){host.innerHTML="";if(card)card.hidden=true;return;}
  const groups = buildInventoryCapitalByType(data.products);
  if (!groups.length) { host.innerHTML=""; if(card)card.hidden=true; return; }
  if(card)card.hidden=false;

  const numberFormat = new Intl.NumberFormat("es-NI");
  const percentFormat = new Intl.NumberFormat("es-NI", { maximumFractionDigits: 1 });
  host.innerHTML = groups.map(group => {
    const circumference = 2 * Math.PI * 48;
    let offset = 0;
    const circles = group.segments.filter(segment => segment.investment > 0).map(segment => {
      const length = circumference * segment.share;
      const dashArray = length.toFixed(2) + " " + Math.max(0, circumference - length).toFixed(2);
      const dashOffset = (-offset).toFixed(2);
      offset += length;
      const colorClass = inventoryTypeColorClasses[segment.key] || inventoryTypeColorClasses.other;
      return '<circle class="inventory-type-segment ' + colorClass + '" cx="90" cy="90" r="48" fill="none" stroke-width="18" stroke-dasharray="' + dashArray + '" stroke-dashoffset="' + dashOffset + '"></circle>';
    }).join("");

    const totalLabel = formatMoney(group.totalInvestment, group.currency);
    const centerFontSize = totalLabel.length > 13 ? 11 : totalLabel.length > 10 ? 13 : 16;
    const description = group.segments.map(segment =>
      segment.label + ": " + formatMoney(segment.investment, group.currency) +
      " (" + percentFormat.format(segment.share * 100) + "%)"
    ).join("; ");
    const accessibleSummary = "Valor actual del inventario en " + group.currency + ": " +
      totalLabel + ". " + description + ".";

    const legend = group.segments.map(segment => {
      const colorClass = inventoryTypeColorClasses[segment.key] || inventoryTypeColorClasses.other;
      const productLabel = segment.products === 1 ? "producto" : "productos";
      return '<li class="inventory-capital-legend-item">' +
        '<span class="inventory-type-legend-swatch ' + colorClass + '" aria-hidden="true"></span>' +
        '<span class="inventory-capital-legend-name">' + escapeHtml(segment.label) + '</span>' +
        '<span class="inventory-capital-legend-count">' + numberFormat.format(segment.units) + ' u. · ' + numberFormat.format(segment.products) + ' ' + productLabel + '</span>' +
        '<strong class="inventory-capital-legend-amount">' + escapeHtml(formatMoney(segment.investment, group.currency)) + '</strong>' +
        '<span class="inventory-capital-legend-percent">' + percentFormat.format(segment.share * 100) + '%</span>' +
        '</li>';
    }).join("");

    const unvaluedNote = group.unvaluedProducts
      ? '<p class="inventory-capital-unvalued">' + numberFormat.format(group.unvaluedProducts) +
        ' producto(s), ' + numberFormat.format(group.unvaluedUnits) +
        ' unidad(es), sin costo de compra positivo válido. No se incluyen en el valor actual hasta registrar su costo de adquisición.</p>'
      : "";

    const chart = group.totalInvestment > 0
      ? '<svg class="inventory-capital-donut" viewBox="0 0 180 180" role="img" aria-label="' + escapeHtml(accessibleSummary) + '">' +
          '<circle cx="90" cy="90" r="48" fill="none" stroke="var(--line)" stroke-width="18"></circle>' +
          circles +
          '<text class="inventory-type-total-label" x="90" y="82" text-anchor="middle">VALOR</text>' +
          '<text class="inventory-capital-total-value" x="90" y="105" text-anchor="middle" style="font-size:' + centerFontSize + 'px">' + escapeHtml(totalLabel) + '</text>' +
          '<text class="inventory-type-total-caption" x="90" y="120" text-anchor="middle">ACTUAL</text>' +
        '</svg>'
      : '<div class="inventory-capital-no-value" role="img" aria-label="No hay costos de compra registrados para valorar el inventario">Sin costo valorado</div>';

    return '<article class="inventory-capital-currency-group" aria-label="Valor actual por tipo en ' + escapeHtml(getCurrencySymbol(group.currency)) + '">' +
      '<div class="inventory-capital-group-heading">' +
        '<div><h3>' + escapeHtml(getCurrencySymbol(group.currency)) + '</h3><span>Valor actual</span></div>' +
        '<strong>' + escapeHtml(totalLabel) + '</strong>' +
      '</div>' +
      '<div class="inventory-capital-chart-layout">' +
        chart +
        '<ul class="inventory-capital-legend">' + legend + '</ul>' +
      '</div>' +
      '<p class="inventory-capital-meta">' + numberFormat.format(group.totalUnits) + ' unidades · ' +
        numberFormat.format(group.totalProducts) + ' productos con existencias · ' +
        numberFormat.format(group.valuedProducts) + ' valorados</p>' +
      unvaluedNote +
    '</article>';
  }).join("");
}


function syncDashboardInsightsVisibility(){
  const details=$("#inventory-insights");
  if(!details)return;
  const cards=[...details.querySelectorAll(".admin-home-chart-grid>.admin-card")];
  const visibleCount=cards.filter(card=>!card.hidden).length;
  details.hidden=visibleCount===0;
  const count=$("#inventory-insights-count");
  if(count)count.textContent=visibleCount?visibleCount+" gráficos":"Ver gráficos";
}
function renderInventoryStockAlerts() {
  const host = $("#inventory-stock-alerts");
  if (!host) return;
  const summary = buildInventoryStockAlerts(data.products, data.settings?.stockLowThreshold ?? 3);
  if (!summary.totalAlerts) {
    host.innerHTML = '<div class="inventory-stock-alerts-empty"><span aria-hidden="true">✓</span><p>Sin alertas de inventario. Todos los productos tienen más de ' + summary.threshold + ' unidades.</p></div>';
    return;
  }
  const items = summary.items.map(item => {
    const exhausted = item.status === "out_of_stock";
    const badge = exhausted ? "Agotado" : "Stock bajo";
    const label = exhausted ? "Reposición urgente" : "Revisar reposición";
    const quantityLabel = item.stockQuantity === 1 ? "1 unidad" : item.stockQuantity + " unidades";
    return '<li class="inventory-stock-alert-item ' + (exhausted ? "is-out" : "is-low") + '">' +
      '<span class="inventory-stock-alert-indicator" aria-hidden="true">' + (exhausted ? "!" : "↓") + '</span>' +
      '<div class="inventory-stock-alert-content"><strong>' + escapeHtml(item.name) + '</strong>' +
      '<span class="inventory-stock-alert-meta">' + escapeHtml(badge) + ' · ' + escapeHtml(quantityLabel) + ' · ' + escapeHtml(label) + '</span></div>' +
      '<span class="inventory-stock-alert-quantity">' + Number(item.stockQuantity).toLocaleString("es-NI") + '</span>' +
      '</li>';
  }).join("");
  host.innerHTML =
    '<div class="inventory-stock-alert-summary" aria-live="polite">' +
      '<span class="inventory-stock-alert-count is-out">' + summary.outOfStock + ' agotados</span>' +
      '<span class="inventory-stock-alert-count is-low">' + summary.lowStock + ' con stock bajo</span>' +
    '</div>' +
    '<ul class="inventory-stock-alert-list">' + items + '</ul>' +
    '<p class="inventory-stock-alert-note">Stock bajo: ' + summary.threshold + ' unidades o menos. Las alertas no modifican existencias.</p>';
}

function renderStockMovements(rows) {
  const body=$("#stock-movements-table");
  const details=$("#stock-movement-details");
  if(!body||!details)return;
  const entries=Array.isArray(rows)?rows:[];
  details.hidden=entries.length===0;
  const count=$("#stock-movements-count");
  if(count)count.textContent=entries.length.toLocaleString("es-NI")+" movimientos";
  const labels={initial:"Stock inicial",adjustment:"Ajuste",sale:"Venta",sale_reversal:"Reintegro",purchase:"Compra recibida",product_removed:"Producto retirado"};
  body.innerHTML=entries.map(item=>{
    const change=Number(item.quantityChange)||0;
    const sign=change>0?"+":"";
    return '<tr><td data-label="Fecha">'+escapeHtml(new Date(item.createdAt).toLocaleString("es-NI"))+'</td>'+
      '<td data-label="Producto">'+escapeHtml(item.productName)+'</td><td data-label="Movimiento">'+escapeHtml(labels[item.type]||item.type)+'</td>'+
      '<td data-label="Variación">'+sign+change+'</td><td data-label="Antes">'+(Number(item.quantityBefore)||0)+'</td>'+
      '<td data-label="Después">'+(Number(item.quantityAfter)||0)+'</td><td data-label="Motivo">'+escapeHtml(item.reason)+'</td></tr>';
  }).join("");
}
async function refreshStockMovements() {
  const host=$("#stock-movements-table");
  if(!host)return;
  try{
    const result=await api("/api/admin/stock-movements");
    renderStockMovements(Array.isArray(result.movements)?result.movements:[]);
    message("#stock-movements-message","");
  }catch(error){
    const details=$("#stock-movement-details");
    if(details){details.hidden=false;details.open=true;}
    host.innerHTML="";
    message("#stock-movements-message",error.message,true);
  }
}
function formatPrices(product) {
  const prices=product.prices||{};
  return Object.entries(prices).map(([currency,amount])=>formatCatalogPrice(amount,currency)).join(" · ") || "—";
}
function normalizeProductSearch(value){
  return String(value??"").normalize("NFD").replace(/[\u0300-\u036f]/gu,"").toLocaleLowerCase("es-NI").trim();
}
function getVisibleProducts(){
  const query=normalizeProductSearch($("#product-search")?.value||"");
  const stockFilter=$("#product-stock-filter")?.value||"all";
  const statusFilter=$("#product-status-filter")?.value||"all";
  const sort=$("#product-sort")?.value||"name-asc";
  const threshold=Math.max(1,Number(data.settings?.stockLowThreshold)||3);
  const collator=new Intl.Collator("es-NI",{sensitivity:"base",numeric:true});
  const filtered=data.products.filter(product=>{
    const stock=Math.max(0,Number(product.stockQuantity)||0);
    if(statusFilter!=="all"&&product.status!==statusFilter)return false;
    if(stockFilter==="available"&&stock<=0)return false;
    if(stockFilter==="low"&&(stock<=0||stock>threshold))return false;
    if(stockFilter==="out"&&stock>0)return false;
    if(query){
      const searchText=[product.name,product.sku,product.slug,product.attributes?.brand,product.productType,getProductTypeLabel(product.productType)]
        .map(normalizeProductSearch).join(" ");
      if(!searchText.includes(query))return false;
    }
    return true;
  });
  if(sort==="name-asc")filtered.sort((a,b)=>collator.compare(a.name||"",b.name||""));
  else if(sort==="name-desc")filtered.sort((a,b)=>collator.compare(b.name||"",a.name||""));
  else if(sort==="stock-desc")filtered.sort((a,b)=>(Number(b.stockQuantity)||0)-(Number(a.stockQuantity)||0));
  else if(sort==="stock-asc")filtered.sort((a,b)=>(Number(a.stockQuantity)||0)-(Number(b.stockQuantity)||0));
  return filtered;
}
function renderProducts() {
  const visibleProducts=getVisibleProducts();
  const summary=$("#product-list-summary");
  if(summary){
    summary.textContent=data.products.length
      ? "Mostrando "+visibleProducts.length.toLocaleString("es-NI")+" de "+data.products.length.toLocaleString("es-NI")+" productos"
      : "Todavía no hay productos registrados.";
  }
  $("#products-table").innerHTML=visibleProducts.map(product=>{
    const economics=getProductUnitEconomics(product);
    const {currency,unitProfit}=economics;
    const unitMargin=economics.grossMargin===null?"—":new Intl.NumberFormat("es-NI",{style:"percent",minimumFractionDigits:1,maximumFractionDigits:1}).format(economics.grossMargin);
    const stock=Math.max(0,Number(product.stockQuantity)||0);
    const threshold=Math.max(1,Number(data.settings?.stockLowThreshold)||3);
    const stockClass=stock===0?"is-out":stock<=threshold?"is-low":"is-ok";
    const stockLabel=stock===0?"Agotado":stock<=threshold?"Stock bajo":"En stock";
    const firstImage=Array.isArray(product.images)?product.images[0]:"";
    const photoUrl=firstImage?imageItemSource(firstImage):"";
    const imageMarkup=photoUrl
      ? '<img class="product-list-thumbnail" data-product-image src="'+escapeHtml(photoUrl)+'" alt="" loading="lazy">'
      : '<span class="product-list-thumbnail is-placeholder" aria-hidden="true">JB</span>';
    return '<tr>'+
      '<td data-label="Producto"><div class="product-list-identity">'+imageMarkup+'<span class="product-list-copy"><strong>'+escapeHtml(product.name)+'</strong>'+
        (product.isFeatured?'<span class="pill-status featured">Destacado</span>':"")+
        '<small>'+escapeHtml(product.sku||product.slug||"Sin SKU")+'</small></span></div></td>'+
      '<td data-label="Tipo">'+escapeHtml(getProductTypeLabel(product.productType))+'</td>'+
      '<td data-label="Precio">'+escapeHtml(formatPrices(product))+'</td>'+
      '<td data-label="Stock"><span class="product-stock-value">'+stock.toLocaleString("es-NI")+'</span><span class="product-stock-state '+stockClass+'">'+stockLabel+'</span></td>'+
      '<td data-label="Ganancia / unidad">'+formatMoney(unitProfit,currency)+'</td>'+
      '<td data-label="Margen bruto">'+unitMargin+'</td>'+
      '<td data-label="Estado"><span class="pill-status '+(product.status==="published"?"published":"")+'">'+(product.status==="published"?"Publicado":product.status==="inactive"?"No publicado":"Borrador")+'</span></td>'+
      '<td data-label="Acciones"><div class="table-actions"><button type="button" data-edit="'+escapeHtml(product.id)+'">Editar</button><button type="button" data-delete="'+escapeHtml(product.id)+'">Eliminar</button></div></td>'+
    '</tr>';
  }).join("") || (data.products.length
    ? '<tr><td colspan="8" class="muted">No hay productos que coincidan con esos filtros.</td></tr>'
    : '<tr><td colspan="8" class="muted">Todavía no hay productos registrados. Usá «Nuevo producto» para comenzar.</td></tr>');
  $("#products-table").querySelectorAll("[data-product-image]").forEach(image=>{
    image.addEventListener("error",()=>{
      const placeholder=document.createElement("span");
      placeholder.className="product-list-thumbnail is-placeholder";
      placeholder.setAttribute("aria-hidden","true");
      placeholder.textContent="JB";
      image.replaceWith(placeholder);
    },{once:true});
  });
  $("#products-table").querySelectorAll("[data-edit]").forEach(button=>button.addEventListener("click",()=>openEditor(data.products.find(item=>item.id===button.dataset.edit))));
  $("#products-table").querySelectorAll("[data-delete]").forEach(button=>button.addEventListener("click",()=>removeProduct(button.dataset.delete)));
}
["#product-search","#product-stock-filter","#product-status-filter","#product-sort"].forEach(selector=>{
  const control=$(selector);
  if(!control)return;
  control.addEventListener(selector==="#product-search"?"input":"change",renderProducts);
});

function renderCategories() {
  const templateSelect=$("#category-template");
  const departmentLabels={beauty:"BEAUTY",fashion:"FASHION",lifestyle:"LIFESTYLE"};
  const departmentOptions=[{id:"",label:"Sin departamento"},{id:"beauty",label:"BEAUTY"},{id:"fashion",label:"FASHION"},{id:"lifestyle",label:"LIFESTYLE"}];
  if(templateSelect){
    const existingValue=templateSelect.value;
    const availableTemplates=(data.productTemplates||[]).filter(template=>template?.isActive!==false);
    const fallbackTemplates=[
      {id:"perfumes",name:"Perfumes"},
      {id:"body-mist",name:"Body mist"},
      {id:"sets",name:"Sets"},
      {id:"decants",name:"Decants"},
      {id:"general-products",name:"Productos generales"},
    ];
    const templates=availableTemplates.length?availableTemplates:fallbackTemplates;
    templateSelect.innerHTML=templates.map(template=>'<option value="'+escapeHtml(template.id)+'">'+escapeHtml(template.name||template.id)+'</option>').join("");
    templateSelect.value=templates.some(template=>String(template.id)===existingValue)
      ?existingValue
      :templates.some(template=>template.id==="general-products")?"general-products":String(templates[0]?.id||"");
  }
  const query=normalizeProductSearch($("#category-search")?.value||"");
  const statusFilter=$("#category-status-filter")?.value||"all";
  const sort=$("#category-sort")?.value||"name-asc";
  const collator=new Intl.Collator("es-NI",{sensitivity:"base",numeric:true});
  const categories=data.categories.filter(category=>{
    if(statusFilter==="active"&&!category.isActive)return false;
    if(statusFilter==="inactive"&&category.isActive)return false;
    return !query||normalizeProductSearch(category.name).includes(query);
  }).sort((a,b)=>collator.compare(a.name||"",b.name||"")*(sort==="name-desc"?-1:1));
  $("#category-list").innerHTML=categories.map(category=>{const department=departmentLabels[category.departmentId]||"Sin departamento";const options=departmentOptions.map(option=>'<option value="'+option.id+'"'+(option.id===String(category.departmentId||"")?" selected":"")+'>'+option.label+'</option>').join("");return `<li><span>${escapeHtml(category.name)} <small class="muted">· ${department}</small></span><span><select data-category-department="${escapeHtml(category.id)}" aria-label="Departamento de ${escapeHtml(category.name)}">${options}</select> ${category.isActive?"Activa":"Inactiva"} <button data-toggle-category="${escapeHtml(category.id)}" data-active="${category.isActive?"false":"true"}">${category.isActive?"Desactivar":"Activar"}</button></span></li>`;}).join("")
    || '<li class="muted">'+(data.categories.length?"No hay categorías que coincidan.":"Todavía no hay categorías registradas.")+'</li>';
  $("#category-list").querySelectorAll("[data-category-department]").forEach(select=>select.addEventListener("change",()=>updateCategoryDepartment(select.dataset.categoryDepartment,select.value||null)));
  $("#category-list").querySelectorAll("[data-toggle-category]").forEach(button=>button.addEventListener("click",()=>toggleCategory(button.dataset.toggleCategory,button.dataset.active==="true")));
}
function renderTemplateCategories(selectedCatalogCategoryId=null,preferredTemplateId="perfumes") {
  const select=$("#template-category");
  const options=getTemplateCategories(data.categories,selectedCatalogCategoryId,data.productTemplates);
  select.innerHTML=options.map(category=>'<option value="'+escapeHtml(category.catalogCategoryId)+'" data-template-id="'+escapeHtml(category.templateId)+'">'+escapeHtml(category.name)+(category.active?"":" · inactiva (solo edición)")+'</option>').join("")
    || '<option value="">No hay categorías activas</option>';
  select.disabled=options.length===0;
  const selected=options.find(item=>item.catalogCategoryId===String(selectedCatalogCategoryId||""))
    ||options.find(item=>item.active&&item.templateId===preferredTemplateId)
    ||options.find(item=>item.active)
    ||options[0];
  if(selected){
    select.value=selected.catalogCategoryId;
    $("#catalog-category").value=selected.catalogCategoryId;
    $("#template-category-id").value=selected.templateId;
  }
  const save=$("#product-form button[type=submit]");
  if(save)save.disabled=options.length===0;
  return options;
}
function syncTemplateCategoryFields() {
  const select=$("#template-category");
  const selectedOption=select.selectedOptions[0];
  const categoryId=selectedOption?.dataset.templateId||"";
  const selectedCatalogCategoryId=selectedOption?.value||"";
  const selectedProductType=$("#product-type")?.value;
  $("#template-category-id").value=categoryId;
  $("#catalog-category").value=selectedCatalogCategoryId;
  renderTemplateFields(categoryId);
  renderProductTypes(categoryId,selectedProductType);
}

function resetContactForm() {
  const form=$("#contact-form");
  form.reset();
  $("#contact-id").value="";
  $("#contact-public").checked=true;
  $("#save-contact").textContent="Agregar contacto";
  $("#cancel-contact-edit").hidden=true;
}
function editBusinessContact(contact) {
  const form=$("#contact-form");
  form.elements.id.value=contact.id;
  form.elements.label.value=contact.label||"";
  form.elements.phone.value=contact.phone||"";
  form.elements.isPrimary.checked=Boolean(contact.isPrimary);
  form.elements.showPublic.checked=contact.showPublic!==false;
  $("#save-contact").textContent="Guardar cambios";
  $("#cancel-contact-edit").hidden=false;
  form.scrollIntoView({behavior:"smooth",block:"center"});
}
function renderContactsAdmin() {
  const list=$("#contact-list");
  if(!list)return;
  const contacts=Array.isArray(data.contacts)?data.contacts:[];
  list.innerHTML=contacts.map(contact=>`<li>
    <span><strong>${escapeHtml(contact.label)}</strong><br><span class="muted">+${escapeHtml(contact.phone)} · ${contact.showPublic?"Visible":"Oculto"}${contact.isPrimary?" · Principal":""}</span></span>
    <span class="contact-actions"><button type="button" data-edit-contact="${escapeHtml(contact.id)}">Editar</button><button type="button" data-delete-contact="${escapeHtml(contact.id)}">Eliminar</button></span>
  </li>`).join("")||'<li class="muted">Todavía no hay números configurados. Agregá tu WhatsApp para que los clientes puedan consultarte.</li>';
  list.querySelectorAll("[data-edit-contact]").forEach(button=>{
    button.addEventListener("click",()=>editBusinessContact(contacts.find(item=>String(item.id)===button.dataset.editContact)));
  });
  list.querySelectorAll("[data-delete-contact]").forEach(button=>{