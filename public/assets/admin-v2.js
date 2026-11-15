import { optimizeProductImage } from "./product-image-optimizer.js";
import {
  getConcentrationLabel,
  getInspirationLabel,
  isInspirationClassification,
  getProductTypeLabel,
  getTemplateCategories,
  parseProductTags,
  isCategoryActive,
} from "./catalog-options.js?v=20261115-custom-categories-v1";
const $ = selector => document.querySelector(selector);
const apiBaseUrl = String(globalThis.PERFUMERIA_CONFIG?.apiBaseUrl ?? "").trim();
const API_ROOT = apiBaseUrl
  ? new URL(apiBaseUrl.endsWith("/") ? apiBaseUrl : apiBaseUrl + "/")
  : new URL("../api/", import.meta.url);
const API_NOT_CONFIGURED = location.hostname.endsWith(".github.io") && !apiBaseUrl;
const API_SETUP_MESSAGE = "GitHub Pages muestra la interfaz, pero la API segura de Neon/R2 todavía no está conectada. No ingresés tu contraseña hasta que se habilite el servicio de API.";
const templateFields = {
  perfumes: [
    ["classification","Clasificación comercial","select",["Original","Inspiración","Genérico"]],
    ["commercialFamily","Familia comercial","select",["Árabe","Diseñador","Nicho"]],
    ["brand","Marca comercial","text"],["inspiredBy","Perfume de referencia","text"],["inspiredBrand","Marca original","text"],
    ["concentration","Concentración","select",["Parfum","Extrait","EDP","EDT","EDC","Eau Fraîche","Aceite perfumado"]],
    ["volumeMl","Contenido (ml)","number"],["audience","Público","select",["Mujer","Hombre","Unisex"]],
    ["olfactoryFamily","Familia olfativa específica","text"],
    ["topNotes","Notas de salida","textarea"],["heartNotes","Notas de corazón","textarea"],["baseNotes","Notas de fondo","textarea"]
  ],
  "body-mist":[["brand","Marca comercial","text"],["aroma","Aroma","text"],["volumeMl","Contenido (ml)","number"],["audience","Público","select",["Mujer","Hombre","Unisex"]],["olfactoryFamily","Familia olfativa","select",["Floral","Frutal","Cítrica","Dulce","Fresca","Amaderada","Otra"]]],
  sets:[["brand","Marca comercial","text"],["contents","Productos incluidos","textarea"],["pieceCount","Cantidad de piezas","number"],["audience","Público","select",["Mujer","Hombre","Unisex"]]],
  decants:[["parentFragranceId","ID del perfume de origen","text"],["volumeMl","Contenido del decant (ml)","number"]]
};
const productTypes = {
  perfumes:["perfume","traditional_attar","concentrated_perfume_oil","attar_labelled_perfume_oil","attar_oil","travel_spray","manufacturer_sample"],
  "body-mist":["body_mist","body_spray"],sets:["perfume_set"],decants:["decant"]
};
let data = { products:[], categories:[], currencies:[], settings:{} };
let editingId = null;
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
  const token = sessionStorage.getItem("jb_session_token");
  const pathRequiresAccess = /^\/api\/(?:auth\/(?:setup|login|logout|me)|admin\/)/u.test(String(path));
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
  if (!response.ok) throw new Error(result.message || "La operación no pudo completarse.");
  if (typeof result.sessionToken === "string") sessionStorage.setItem("jb_session_token", result.sessionToken);
  return result;
}
function message(selector, text, error = false) { const node=$(selector); node.textContent=text; node.style.color=error?"#a34436":""; }
function showDashboard() { $("#setup-panel").hidden=true; $("#login-panel").hidden=true; $("#dashboard").hidden=false; }
function showLogin() { $("#setup-panel").hidden=true; $("#login-panel").hidden=false; $("#dashboard").hidden=true; }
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
  const optimized=await optimizeProductImage(file);
  const saving=optimized.sourceSize>0
    ? Math.max(0,Math.round((1-optimized.outputSize/optimized.sourceSize)*100))
    : 0;
  item.optimizationNote=optimized.optimized
    ? formatFileSize(optimized.sourceSize)+" → "+formatFileSize(optimized.outputSize)+" · WebP 90 % · "+optimized.width+"×"+optimized.height+" px · "+saving+" % menos"
    : "Original conservado · "+formatFileSize(file.size)+(optimized.reason==="already-optimized"?" · ya optimizada":" · no se degradó");
  const form = new FormData();
  form.append("file", optimized.file, optimized.file.name);
  const endpoint = new URL("admin/photos", API_ROOT);
  const token = sessionStorage.getItem("jb_session_token");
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
    const image=document.createElement("img");
    image.src=imageItemSource(item);
    image.alt="Fotografía "+(index+1)+" del producto";
    image.loading="lazy";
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
    card.append(image,badge,caption,progress,controls);
    gallery.append(card);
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
  const existingToken = sessionStorage.getItem("jb_session_token");
  if (existingToken) {
    try {
      const result = await api("/api/auth/me");
      if (result.user) { showDashboard(); await refresh(); return; }
    } catch {
      sessionStorage.removeItem("jb_session_token");
    }
  }
  try {
    await checkSetup();
  } catch(error) {
    showLogin();
    const detail = error instanceof Error ? error.message : "Error de conexión desconocido.";
    message("#login-message","No se pudo comprobar el estado del acceso: " + detail,true);
  }
}
async function refresh() {
  const result=await api("/api/admin/bootstrap-data");
  data=result;
  renderProducts(); renderCategories(); renderContactsAdmin(); renderStats();
}
function renderStats() {
  $("#stat-products").textContent=data.products.length;
  $("#stat-published").textContent=data.products.filter(item=>item.status==="published").length;
  $("#stat-drafts").textContent=data.products.filter(item=>item.status==="draft").length;
}
function formatPrices(product) {
  const prices=product.prices||{};
  return Object.entries(prices).map(([currency,amount])=>new Intl.NumberFormat("es-NI",{style:"currency",currency}).format(amount)).join(" · ") || "—";
}
function renderProducts() {
  $("#products-table").innerHTML=data.products.map(product=>`<tr>
    <td><strong>${escapeHtml(product.name)}</strong>${product.isFeatured?'<br><span class="pill-status published">Destacado</span>':""}<br><span class="muted">${escapeHtml(product.sku||product.slug||"")}</span></td>
    <td>${escapeHtml(getProductTypeLabel(product.productType))}</td><td>${escapeHtml(formatPrices(product))}</td>
    <td><span class="pill-status ${product.status==="published"?"published":""}">${product.status==="published"?"Publicado":"Borrador"}</span></td>
    <td><div class="table-actions"><button data-edit="${escapeHtml(product.id)}">Editar</button><button data-delete="${escapeHtml(product.id)}">Eliminar</button></div></td>
  </tr>`).join("") || '<tr><td colspan="5" class="muted">Todavía no hay productos registrados.</td></tr>';
  $("#products-table").querySelectorAll("[data-edit]").forEach(button=>button.addEventListener("click",()=>openEditor(data.products.find(item=>item.id===button.dataset.edit))));
  $("#products-table").querySelectorAll("[data-delete]").forEach(button=>button.addEventListener("click",()=>removeProduct(button.dataset.delete)));
}
function renderCategories() {
  $("#category-list").innerHTML=data.categories.map(category=>`<li><span>${escapeHtml(category.name)}</span><span>${category.isActive?"Activa":"Inactiva"} <button data-toggle-category="${escapeHtml(category.id)}" data-active="${category.isActive?"false":"true"}">${category.isActive?"Desactivar":"Activar"}</button></span></li>`).join("");
  $("#category-list").querySelectorAll("[data-toggle-category]").forEach(button=>button.addEventListener("click",()=>toggleCategory(button.dataset.toggleCategory,button.dataset.active==="true")));
}
function renderTemplateCategories(selectedCatalogCategoryId=null,preferredTemplateId="perfumes") {
  const select=$("#template-category");
  const options=getTemplateCategories(data.categories,selectedCatalogCategoryId);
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
    button.addEventListener("click",()=>deleteBusinessContact(button.dataset.deleteContact));
  });
}
async function deleteBusinessContact(id) {
  if(!confirm("¿Eliminar este contacto de WhatsApp?"))return;
  try{
    await api("/api/admin/contacts/"+encodeURIComponent(id),{method:"DELETE"});
    await refresh();
    if($("#contact-id").value===id)resetContactForm();
    message("#contact-message","Contacto eliminado.");
  }catch(error){message("#contact-message",error.message,true);}
}
function renderTemplateField([key,label,type,options],values={}){
  const isInspirationField=key==="inspiredBy"||key==="inspiredBrand";
  if(isInspirationField&&!isInspirationClassification(values.classification))return "";
  if(key==="commercialFamily"&&values.classification!=="Original")return "";
  const value=values[key]??"";
  const isCommercialFamily=key==="commercialFamily";
  const required=isInspirationField||isCommercialFamily?' required aria-required="true"':"";
  const placeholder=key==="inspiredBy"?' placeholder="Ej. Sauvage"':key==="inspiredBrand"?' placeholder="Ej. Dior"':"";
  const requiredMark=isInspirationField||isCommercialFamily?' <span class="required-mark" aria-hidden="true">*</span>':"";
  if(type==="select") return `<label>${escapeHtml(label)}${requiredMark}<select name="attribute:${key}"${required}><option value="">Seleccionar</option>${options.map(option=>`<option value="${escapeHtml(option)}" ${value===option?"selected":""}>${escapeHtml(key==="classification"&&option==="Inspiración"?"Inspiración olfativa":key==="concentration"?getConcentrationLabel(option):option)}</option>`).join("")}</select></label>`;
  if(type==="textarea") return `<label>${escapeHtml(label)}${requiredMark}<textarea name="attribute:${key}" rows="3"${required}>${escapeHtml(value)}</textarea></label>`;
  return `<label>${escapeHtml(label)}${requiredMark}<input name="attribute:${key}" type="${type}" ${type==="number"?'step="any" min="0"':""}${required}${placeholder} value="${escapeHtml(value)}"></label>`;
}
function renderTemplateFields(categoryId, values={}){
  const fields=templateFields[categoryId]||[];
  // Keep the product subtype in the payload without showing a duplicate selector.
  const presentation=productTypes[categoryId]?.length
    ? '<input type="hidden" name="productType" id="product-type" value="'+escapeHtml(values.productType||productTypes[categoryId][0])+'">'
    : "";
  const profileKeys=new Set(["olfactoryFamily","topNotes","heartNotes","baseNotes"]);
  const legacyKeys=new Set(["olfactoryNotes"]);
  const regularFields=fields.filter(([key])=>!profileKeys.has(key)&&!legacyKeys.has(key));
  const regularMarkup=regularFields.map(field=>renderTemplateField(field,values)).join("");
  const profileFields=fields.filter(([key])=>profileKeys.has(key));
  const profileMarkup=profileFields.length
    ? `<section class="field-wide olfactory-profile" aria-labelledby="olfactory-profile-title">
        <div class="olfactory-profile-heading">
          <p class="eyebrow">PERFIL OLFATIVO</p>
          <h3 id="olfactory-profile-title">Perfil y notas olfativas</h3>
        </div>
        <div class="olfactory-profile-fields">
          ${profileFields.map(field=>renderTemplateField(field,values)).join("")}
        </div>
      </section>`
    : "";
  return $("#attribute-fields").innerHTML=
    '<p class="eyebrow field-wide">DETALLES DE LA FRAGANCIA</p>'+
    presentation+
    regularMarkup+
    profileMarkup+
    (fields.some(([key])=>key==="inspiredBy")&&isInspirationClassification(values.classification)
      ?'<p class="field-wide muted inspiration-help">Indicá el perfume y la marca originales para mostrar “Inspirado en…” en el catálogo público.</p>':"")+
    (fields.some(([key])=>key==="concentration")
      ?'<p class="field-wide muted concentration-note">Elegí la denominación que aparece en la etiqueta del fabricante.</p>':"");
}
function collectTemplateAttributeValues(){
  const values={};
  $("#attribute-fields").querySelectorAll('[name^="attribute:"]').forEach(field=>{
    values[field.name.slice(10)]=field.value;
  });
  return values;
}
let inspirationDraftValues={};
let commercialFamilyDraftValue="";
function refreshInspirationFields(){
  const categoryId=$("#template-category-id").value||$("#template-category").selectedOptions[0]?.dataset.templateId||"perfumes";
  const selectedProductType=$("#product-type")?.value;
  const values=collectTemplateAttributeValues();
  if(values.inspiredBy!==undefined)inspirationDraftValues.inspiredBy=values.inspiredBy;
  if(values.inspiredBrand!==undefined)inspirationDraftValues.inspiredBrand=values.inspiredBrand;
  if(values.commercialFamily!==undefined)commercialFamilyDraftValue=values.commercialFamily;
  if(values.classification==="Original")values.commercialFamily=values.commercialFamily??commercialFamilyDraftValue;
  if(isInspirationClassification(values.classification)){
    values.inspiredBy=values.inspiredBy??inspirationDraftValues.inspiredBy??"";
    values.inspiredBrand=values.inspiredBrand??inspirationDraftValues.inspiredBrand??"";
  }
  renderTemplateFields(categoryId,values);
  renderProductTypes(categoryId,selectedProductType);
}
function renderProductTypes(categoryId, selected) {
  const input=$("#product-type");
  if(!input)return;
  const values=productTypes[categoryId]||[];
  input.value=values.includes(selected)?selected:(values[0]||"");
}

function renderPrices(prices={},preferredCurrency=null) {
  const savedPrice=Object.entries(prices).find(([,amount])=>amount!==null&&amount!==undefined);
  const selectedCurrency=data.currencies.some(currency=>currency.code===preferredCurrency)
    ? preferredCurrency
    : savedPrice?.[0] || data.settings?.primaryCurrency || data.currencies[0]?.code || "";
  const amount=prices[selectedCurrency]??(savedPrice?.[0]===selectedCurrency?savedPrice[1]:"");
  const options=data.currencies.map(currency=>`<option value="${escapeHtml(currency.code)}" ${currency.code===selectedCurrency?"selected":""}>${escapeHtml(currency.name)} (${escapeHtml(currency.code)})</option>`).join("");
  $("#price-fields").innerHTML='<p class="eyebrow field-wide">PRECIO DEL PRODUCTO</p>'+
    `<label>Moneda<select name="priceCurrency" required>${options}</select></label>`+
    `<label>Precio<input name="priceAmount" type="number" min="0" step="0.01" value="${escapeHtml(amount)}" placeholder="0.00" required></label>`;
}
function openEditor(product=null) {
  editingId=product?.id??null;
  const form=$("#product-form");
  form.reset();
  editingImages = Array.isArray(product?.images) ? product.images.map(image=>{
    const normalized=typeof image==="string"?{path:image,alt:"Fotografía guardada"}:{...image};
    return {id:crypto.randomUUID(),kind:"existing",image:normalized,name:normalized.alt||normalized.path||"Imagen guardada"};
  }) : [];
  renderImagePreview();
  $("#editor-title").textContent=product?"Editar producto":"Nuevo producto";
  const preferredTemplateId=product?.categoryId||"perfumes";
  inspirationDraftValues={inspiredBy:product?.attributes?.inspiredBy||"",inspiredBrand:product?.attributes?.inspiredBrand||""};
  commercialFamilyDraftValue=product?.attributes?.commercialFamily||"";
  renderTemplateCategories(product?.catalogCategoryId||null,preferredTemplateId);
  renderCategories();
  const categoryId=$("#template-category").selectedOptions[0]?.dataset.templateId||preferredTemplateId;
  form.elements.name.value=product?.name||"";
  form.elements.categoryId.value=categoryId;
  form.elements.description.value=product?.description||"";
  form.elements["attribute:availability"].value=product?.attributes?.availability||"Disponible";
  form.elements.status.value=product?.status||"draft";
  form.elements.tags.value=(product?.tags||[]).join("\n");
  form.elements.sortOrder.value=Number.isInteger(product?.sortOrder)?product.sortOrder:data.products.length;
  form.elements.isFeatured.checked=Boolean(product?.isFeatured);
  const attributes={...(product?.attributes||{})};
  if(categoryId==="perfumes"&&attributes.olfactoryNotes&&!attributes.topNotes&&!attributes.heartNotes&&!attributes.baseNotes){
    attributes.topNotes=attributes.olfactoryNotes;
  }
  renderTemplateFields(categoryId,attributes);
  renderProductTypes(categoryId,product?.productType||productTypes[categoryId]?.[0]);
  renderPrices(product?.prices||{},product?.price?.currency);
  $("#product-editor").hidden=false;
  $("#product-editor").scrollIntoView({behavior:"smooth",block:"start"});
  message("#editor-message","");
}
async function removeProduct(id) {
  if(!confirm("¿Eliminar este producto? Esta acción no se puede deshacer.")) return;
  try { await api("/api/admin/products/"+encodeURIComponent(id),{method:"DELETE"}); await refresh(); message("#admin-message","Producto eliminado."); }
  catch(error){message("#admin-message",error.message,true);}
}
async function toggleCategory(id,isActive) {
  try { await api("/api/admin/categories/"+encodeURIComponent(id)+"/status",{method:"PATCH",body:JSON.stringify({isActive})}); await refresh(); }
  catch(error){message("#admin-message",error.message,true);}
}
document.querySelectorAll("[data-visibility-target]").forEach(button=>{
  button.addEventListener("click",()=>{
    const input=document.getElementById(button.dataset.visibilityTarget);
    if(!input)return;
    const show=input.type==="password";
    input.type=show?"text":"password";
    button.textContent=show?"Ocultar":"Mostrar";
    button.setAttribute("aria-pressed",String(show));
  });
});
$("#setup-form").addEventListener("submit",async event=>{
  event.preventDefault();
  const formElement=event.currentTarget;
  const form=new FormData(formElement);
  message("#setup-message","Creando acceso…");
  try {
    await api("/api/auth/setup",{method:"POST",body:JSON.stringify({
      displayName:form.get("displayName"),
      username:form.get("username"),
      password:form.get("password"),
      passwordConfirmation:form.get("passwordConfirmation")
    })});
    formElement.querySelectorAll('input[type="password"]').forEach(input => { input.value = ""; });
    showDashboard();
    await refresh();
  } catch(error) { message("#setup-message",error.message,true); }
});
$("#login-form").addEventListener("submit",async event=>{
  event.preventDefault();
  const formElement=event.currentTarget;
  const form=new FormData(formElement);
  message("#login-message","Verificando acceso…");
  try {
    await api("/api/auth/login",{method:"POST",body:JSON.stringify({username:form.get("username"),password:form.get("password")})});
    const passwordInput=formElement.querySelector('input[name="password"]');
    if(passwordInput) passwordInput.value="";
    showDashboard();
    await refresh();
  }
  catch(error){message("#login-message",error.message,true);}
});
$("#logout-button").addEventListener("click",async()=>{
  try{await api("/api/auth/logout",{method:"POST",body:"{}"});}catch{}
  sessionStorage.removeItem("jb_session_token");
  showLogin();
});
function downloadCatalogFile(filename, content, type) {
  const blob=new Blob([content],{type});
  const url=URL.createObjectURL(blob);
  const link=document.createElement("a");
  link.href=url;
  link.download=filename;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
function exportAvailableProductsPDF() {
  const mode=$("#pdf-export-mode")?.value||"all";
  const published=data.products.filter(product=>product.status==="published");
  const isOnOrder=product=>String(product.attributes?.availability||"Disponible").toLocaleLowerCase("es")==="bajo pedido";
  const products=published.filter(product=>{
    if(mode==="available")return !isOnOrder(product);
    if(mode==="on-order")return isOnOrder(product);
    return true;
  }).slice().sort((a,b)=>Number(Boolean(b.isFeatured))-Number(Boolean(a.isFeatured))
    ||Number(a.sortOrder??0)-Number(b.sortOrder??0)
    ||String(a.name||"").localeCompare(String(b.name||""),"es"));
  if(!products.length){
    message("#admin-message",mode==="available"?"No hay productos publicados marcados como disponibles.":mode==="on-order"?"No hay productos publicados marcados como bajo pedido.":"No hay productos publicados para exportar.",true);
    return;
  }
  const printWindow=window.open("","_blank");
  if(!printWindow){
    message("#admin-message","El navegador bloqueó la ventana del PDF. Permití las ventanas emergentes para este sitio e intentá de nuevo.",true);
    return;
  }
  const date=new Date().toLocaleDateString("es-NI",{year:"numeric",month:"long",day:"numeric"});
  const logoUrl=new URL("../assets/logo-perfumeria-jb.svg",location.href).href;
  const money=product=>{
    const prices=product.prices||{};
    const entries=Array.isArray(prices)
      ?prices.filter(item=>item&&item.currency&&Number.isFinite(Number(item.amount))).map(item=>[item.currency,Number(item.amount)])
      :Object.entries(prices).filter(([currency,amount])=>/^[A-Z]{3}$/u.test(currency)&&Number.isFinite(Number(amount)));
    if(!entries.length&&product.price?.currency&&Number.isFinite(Number(product.price.amount)))entries.push([product.price.currency,Number(product.price.amount)]);
    return entries.map(([currency,amount])=>new Intl.NumberFormat("es-NI",{style:"currency",currency}).format(Number(amount))).join(" · ")||"Consultar";
  };
  const labelMap={brand:"Marca",concentration:"Concentración",contentMl:"Contenido",audience:"Público",olfactoryFamily:"Familia olfativa",olfactoryFamilySpecific:"Familia olfativa",topNotes:"Notas de salida",heartNotes:"Notas de corazón",baseNotes:"Notas de fondo"};
  const renderProductCards=items=>items.map(product=>{
    const attributes=product.attributes||{};
    const image=(product.images||[]).map(imageItemSource).find(Boolean);
    const inspiration=getInspirationLabel(attributes);
    const isInspiration=attributes.classification==="Inspiración";
    const details=Object.entries(labelMap)
      .filter(([key])=>attributes[key]!==null&&attributes[key]!==undefined&&String(attributes[key]).trim()!=="")
      .map(([key,label])=>"<span><b>"+escapeHtml(label)+":</b> "+escapeHtml(attributes[key])+"</span>")
      .join("");
    const imageMarkup=image
      ?'<img class="product-image" src="'+escapeHtml(image)+'" alt="'+escapeHtml(product.name)+'">'
      :'<div class="product-image product-placeholder">JB</div>';
    const category=data.categories.find(item=>String(item.id)===String(product.catalogCategoryId));
    const availability=isOnOrder(product)?"Bajo pedido":"Disponible";
    return '<article class="product-card"><div class="product-visual">'+imageMarkup+'</div><div class="product-copy">'
      +'<p class="category">'+escapeHtml(isInspiration?"Esencias de Inspiración JB":category?.name||getProductTypeLabel(product.productType)||"Fragancia")+'</p>'
      +'<h2>'+escapeHtml(product.name)+'</h2>'
      +(attributes.brand?'<p class="brand">'+escapeHtml(attributes.brand)+'</p>':"")
      +(inspiration?'<p class="inspiration">'+escapeHtml(inspiration)+'</p>':"")
      +(product.description?'<p class="description">'+escapeHtml(product.description)+'</p>':"")
      +'<p class="availability">'+availability+'</p>'
      +(details?'<div class="details">'+details+'</div>':"")
      +'<p class="price">'+escapeHtml(money(product))+'</p></div></article>';
  }).join("");
  const inspirationProducts=products.filter(product=>product.attributes?.classification==="Inspiración");
  const standardProducts=products.filter(product=>product.attributes?.classification!=="Inspiración");
  const cards=(standardProducts.length?renderProductCards(standardProducts):"")
    +(inspirationProducts.length?'<section class="inspiration-collection"><h2 class="collection-title">Esencias de Inspiración JB</h2><div class="grid">'+renderProductCards(inspirationProducts)+'</div></section>':"");
  const modeLabel=mode==="available"?"Productos disponibles":mode==="on-order"?"Productos bajo pedido":"Catálogo completo";
  const availableCount=products.filter(product=>!isOnOrder(product)).length;
  const onOrderCount=products.length-availableCount;
  const documentHtml='<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
    +'<title>Catálogo Perfumería JB</title><style>'
    +'@page{size:A4;margin:14mm}*{box-sizing:border-box}body{margin:0;color:#251e18;background:#fff;font:10pt/1.45 Arial,sans-serif}'
    +'.header{display:flex;align-items:center;gap:14px;border-bottom:2px solid #b28b56;padding:0 0 12px;margin-bottom:18px}.logo{width:54px;height:54px;object-fit:contain}'
    +'.header-copy{flex:1}.eyebrow{margin:0 0 4px;color:#9a7747;font-size:8pt;letter-spacing:.2em;font-weight:700}h1{margin:0;font:500 25pt/1.1 Georgia,serif}.date{color:#776d62;font-size:8pt;text-align:right}'
    +'.intro{margin:0 0 18px;color:#70665c;font-size:9pt}.grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:13px}'
    +'.product-card{display:grid;grid-template-columns:34% 1fr;gap:10px;border:1px solid #e8dfd4;padding:9px;break-inside:avoid;page-break-inside:avoid;min-height:150px}'
    +'.product-visual{min-width:0;min-height:130px;background:#f6f2ec;display:grid;place-items:center}.product-image{display:block;width:100%;height:130px;object-fit:contain}.product-placeholder{font:24pt Georgia,serif;color:#9a7747}'
    +'.product-copy{min-width:0}.category{margin:0 0 3px;color:#9a7747;font-size:7pt;letter-spacing:.12em;text-transform:uppercase}h2{font:500 14pt/1.15 Georgia,serif;margin:0 0 4px}'
    +'.brand{font-weight:700;font-size:8pt;margin:0 0 4px}.inspiration{font-size:8pt;color:#80613a;margin:3px 0}.description{font-size:8pt;color:#70665c;margin:5px 0}'
    +'.availability{display:inline-block;margin:4px 0;padding:2px 6px;background:#f3eee6;color:#735a38;font-size:7pt;font-weight:700}.details{display:grid;gap:2px;margin-top:6px;font-size:7.2pt;color:#655b51}.price{font-size:12pt;font-weight:700;color:#76552e;margin:8px 0 0}'
    +'.footer{border-top:1px solid #e8dfd4;margin-top:18px;padding-top:8px;color:#81766b;font-size:7.5pt;display:flex;justify-content:space-between}'
    +'@media screen{body{max-width:900px;margin:24px auto;padding:20px}}@media print{.product-card{break-inside:avoid}.footer{position:fixed;bottom:0;left:0;right:0;background:#fff}}'
    +'</style></head><body><header class="header"><img class="logo" src="'+escapeHtml(logoUrl)+'" alt="Perfumería JB">'
    +'<div class="header-copy"><p class="eyebrow">SELECCIÓN JB</p><h1>Catálogo de fragancias</h1></div>'
    +'<div class="date">'+escapeHtml(date)+'<br>'+products.length+' productos</div></header>'
    +'<p class="intro">'+escapeHtml(modeLabel)+' · '+availableCount+' disponibles · '+onOrderCount+' bajo pedido.</p><main class="grid">'+cards+'</main>'
    +'<footer class="footer"><span>Perfumería JB · Esencia que te define</span><span>Catálogo actualizado · '+escapeHtml(date)+'</span></footer></body></html>';
  printWindow.addEventListener("load",async()=>{
    const images=[...printWindow.document.images];
    await Promise.all(images.map(image=>typeof image.decode==="function"?image.decode().catch(()=>null):Promise.resolve()));
    printWindow.focus();
    printWindow.print();
  },{once:true});
  printWindow.document.open();
  printWindow.document.write(documentHtml);
  printWindow.document.close();
  message("#admin-message",products.length+" productos preparados para exportar a PDF.");
}
function exportCatalogJSON() {
  const date=new Date().toISOString();
  const documentData={
    format:"com.jb.perfumeria.catalog-export",
    schemaVersion:1,
    metadata:{application:"Perfumería JB",exportedAt:date,productCount:data.products.length},
    catalog:{products:data.products,categories:data.categories,brands:[],settings:{...data.settings,currencies:data.currencies,contacts:data.contacts}}
  };
  downloadCatalogFile("perfumeria-jb-respaldo-"+date.slice(0,10)+".json",JSON.stringify(documentData,null,2)+"\n","application/json;charset=utf-8");
  message("#admin-message","Respaldo JSON descargado.");
}
function exportCatalogCSV() {
  const columns=["id","sku","name","slug","categoryId","catalogCategoryId","productType","description","status","isFeatured","sortOrder","priceAmount","priceCurrency","tags","images"];
  const quote=value=>{
    const text=Array.isArray(value)?JSON.stringify(value):value==null?"":String(value);
    return /[,"\r\n]/u.test(text)?'"'+text.replace(/"/gu,'""')+'"':text;
  };
  const rows=[columns.join(",")];
  for(const product of data.products){
    const price=product.price||{};
    const row={...product,priceAmount:price.amount,priceCurrency:price.currency,tags:product.tags||[],images:(product.images||[]).map(image=>image.path)};
    rows.push(columns.map(column=>quote(row[column])).join(","));
  }
  downloadCatalogFile("perfumeria-jb-productos-"+new Date().toISOString().slice(0,10)+".csv","\uFEFF"+rows.join("\r\n")+"\r\n","text/csv;charset=utf-8");
  message("#admin-message","Exportación CSV descargada.");
}
$("#export-pdf").addEventListener("click",exportAvailableProductsPDF);
$("#export-json").addEventListener("click",exportCatalogJSON);
$("#export-csv").addEventListener("click",exportCatalogCSV);
$("#new-product").addEventListener("click",()=>openEditor());
$("#cancel-editor").addEventListener("click",()=>{
  void discardNewProductImages();
  $("#product-editor").hidden=true;editingId=null;
});
$("#template-category").addEventListener("change",()=>syncTemplateCategoryFields());
$("#attribute-fields").addEventListener("change",event=>{
  if(event.target.name==="attribute:classification")refreshInspirationFields();
});
$("#product-images").addEventListener("change",event=>{
  const selected=[...event.target.files||[]];
  event.target.value="";
  handleProductImageSelection(selected);
});
$("#retry-photo-uploads").addEventListener("click",()=>{
  editingImages.filter(item=>item.kind==="new"&&item.file&&item.uploadState==="failed")
    .forEach(item=>void enqueueImageUpload(item,{retry:true}));
});
$("#product-image-gallery").addEventListener("click",event=>{
  const card=event.target.closest("[data-image-item-id]");
  if(!card)return;
  if(event.target.closest("[data-move-image]"))moveImageItem(card.dataset.imageItemId,Number(event.target.closest("[data-move-image]").dataset.moveImage));
  else if(event.target.closest("[data-remove-image]"))removeImageItem(card.dataset.imageItemId);
});
$("#product-form").addEventListener("submit",async event=>{
  event.preventDefault(); if(busy)return; busy=true;
  const form=event.currentTarget; const values=new FormData(form); const attributes={}; const prices={};
  for(const [key,value] of values.entries()){
    if(key.startsWith("attribute:")){
      const field=key.slice(10);
      if(value!==""||["topNotes","heartNotes","baseNotes"].includes(field)){
        attributes[field]=field==="volumeMl"||field==="pieceCount"?Number(value):value;
      }
    }
  }
  const priceCurrency=String(values.get("priceCurrency")||"");
  const priceAmount=values.get("priceAmount");
  if(priceCurrency&&priceAmount!=="") prices[priceCurrency]=Number(priceAmount);
  const payload={name:values.get("name"),categoryId:values.get("categoryId"),catalogCategoryId:values.get("catalogCategoryId")||null,productType:values.get("productType"),description:values.get("description"),status:values.get("status"),isFeatured:values.get("isFeatured")==="on",sortOrder:Math.max(0,Number(values.get("sortOrder")||0)),attributes,prices,tags:parseProductTags(values.get("tags")||""),images:[]};
  if(!payload.categoryId||!payload.catalogCategoryId){message("#editor-message","Seleccioná un tipo con una categoría de catálogo activa antes de guardar.",true);busy=false;return;}
  message("#editor-message","Esperando las fotografías seleccionadas…");
  try{
    payload.images=await uploadAllProductImages();
    const url=editingId?"/api/admin/products/"+encodeURIComponent(editingId):"/api/admin/products";
    await api(url,{method:editingId?"PUT":"POST",body:JSON.stringify(payload)});
    editingImages.forEach(item=>{item.uploadedThisSession=false;});
    $("#product-editor").hidden=true;editingId=null;editingImages=[];$("#product-images").value="";renderImagePreview();await refresh();message("#admin-message","Producto guardado correctamente.");
  }catch(error){
    message("#editor-message",error.message,true);
  }
  finally{busy=false;}
});
$("#contact-form").addEventListener("submit",async event=>{
  event.preventDefault();
  const formElement=event.currentTarget;
  const form=new FormData(formElement);
  const id=String(form.get("id")||"");
  const payload={
    label:form.get("label"),
    phone:form.get("phone"),
    isPrimary:form.get("isPrimary")==="on",
    showPublic:form.get("showPublic")==="on"
  };
  message("#contact-message","Guardando contacto…");
  try{
    await api(id?"/api/admin/contacts/"+encodeURIComponent(id):"/api/admin/contacts",{
      method:id?"PUT":"POST",body:JSON.stringify(payload)
    });
    resetContactForm();
    await refresh();
    message("#contact-message","Contacto guardado. La tienda mostrará los contactos habilitados.");
  }catch(error){message("#contact-message",error.message,true);}
});
$("#cancel-contact-edit").addEventListener("click",resetContactForm);
$("#category-form").addEventListener("submit",async event=>{
  event.preventDefault();const input=$("#category-name");const name=input.value.trim();if(!name)return;
  try{await api("/api/admin/categories",{method:"POST",body:JSON.stringify({name})});input.value="";await refresh();message("#admin-message","Categoría creada.");}
  catch(error){message("#admin-message",error.message,true);}
});
verifySession();