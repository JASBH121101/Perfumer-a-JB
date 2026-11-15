import { optimizeProductImage } from "./product-image-optimizer.js";
const $ = selector => document.querySelector(selector);
const apiBaseUrl = String(globalThis.PERFUMERIA_CONFIG?.apiBaseUrl ?? "").trim();
const API_ROOT = apiBaseUrl
  ? new URL(apiBaseUrl.endsWith("/") ? apiBaseUrl : apiBaseUrl + "/")
  : new URL("../api/", import.meta.url);
const API_NOT_CONFIGURED = location.hostname.endsWith(".github.io") && !apiBaseUrl;
const API_SETUP_MESSAGE = "GitHub Pages muestra la interfaz, pero la API segura de Neon/R2 todavía no está conectada. No ingresés tu contraseña hasta que se habilite el servicio de API.";
const templateFields = {
  perfumes: [
    ["classification","Tipo de producto","select",["Original","Inspiración","Genérico"]],
    ["brand","Marca comercial","text"],["inspiredBy","Fragancia de referencia","text"],
    ["concentration","Concentración","select",["EDT","EDP","Parfum","Extrait"]],
    ["volumeMl","Contenido (ml)","number"],["audience","Público","select",["Mujer","Hombre","Unisex"]],
    ["olfactoryFamily","Familia olfativa","select",["Floral","Amaderada","Cítrica","Oriental","Aromática","Dulce","Fresca","Chipre","Cuero","Otra"]],
    ["olfactoryNotes","Notas olfativas","textarea"]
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
async function uploadPhoto(file,index,total) {
  if (API_NOT_CONFIGURED) throw new Error(API_SETUP_MESSAGE);
  const optimized=await optimizeProductImage(file);
  const saving=optimized.sourceSize>0
    ? Math.max(0,Math.round((1-optimized.outputSize/optimized.sourceSize)*100))
    : 0;
  const optimizationNote=optimized.optimized
    ? formatFileSize(optimized.sourceSize)+" → "+formatFileSize(optimized.outputSize)+" · WebP 90 % · "+optimized.width+"×"+optimized.height+" px · "+saving+" % menos"
    : "Original conservado · "+formatFileSize(file.size)+(optimized.reason==="already-optimized"?" · ya optimizada":" · no se degradó");
  message("#editor-message","Preparando foto "+index+" de "+total+"… "+optimizationNote);
  const form = new FormData();
  form.append("file", optimized.file, optimized.file.name);
  const endpoint = new URL("admin/photos", API_ROOT);
  const token = sessionStorage.getItem("jb_session_token");
  const response = await fetch(endpoint, {
    method:"POST", body:form, credentials:"include",
    headers:{Accept:"application/json", ...(token ? {Authorization:"Bearer " + token} : {})}
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.message || "No se pudo cargar la fotografía.");
  return result.image;
}
function renderImagePreview(files=[]) {
  const names = [...editingImages.map(image => image.alt || image.path), ...[...files].map(file => file.name)];
  const hint="WebP de alta calidad (90 %), máximo 2200 px, sin recortar ni deformar. Si la conversión no mejora el archivo, se conserva el original.";
  $("#image-preview").textContent = names.length ? "Fotografías: " + names.join(" · ") + ". "+hint : "Podés agregar hasta 6 imágenes (JPG, PNG, WebP o AVIF; máximo 5 MB cada una). "+hint;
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
    <td>${escapeHtml(product.productType)}</td><td>${escapeHtml(formatPrices(product))}</td>
    <td><span class="pill-status ${product.status==="published"?"published":""}">${product.status==="published"?"Publicado":"Borrador"}</span></td>
    <td><div class="table-actions"><button data-edit="${escapeHtml(product.id)}">Editar</button><button data-delete="${escapeHtml(product.id)}">Eliminar</button></div></td>
  </tr>`).join("") || '<tr><td colspan="5" class="muted">Todavía no hay productos registrados.</td></tr>';
  $("#products-table").querySelectorAll("[data-edit]").forEach(button=>button.addEventListener("click",()=>openEditor(data.products.find(item=>item.id===button.dataset.edit))));
  $("#products-table").querySelectorAll("[data-delete]").forEach(button=>button.addEventListener("click",()=>removeProduct(button.dataset.delete)));
}
function renderCategories() {
  $("#catalog-category").innerHTML='<option value="">Sin categoría comercial</option>'+data.categories.map(category=>`<option value="${escapeHtml(category.id)}">${escapeHtml(category.name)}</option>`).join("");
  $("#category-list").innerHTML=data.categories.map(category=>`<li><span>${escapeHtml(category.name)}</span><span>${category.isActive?"Activa":"Inactiva"} <button data-toggle-category="${escapeHtml(category.id)}" data-active="${category.isActive?"false":"true"}">${category.isActive?"Desactivar":"Activar"}</button></span></li>`).join("");
  $("#category-list").querySelectorAll("[data-toggle-category]").forEach(button=>button.addEventListener("click",()=>toggleCategory(button.dataset.toggleCategory,button.dataset.active==="true")));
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
function renderTemplateFields(categoryId, values={}) {
  const fields=templateFields[categoryId]||[];
  $("#attribute-fields").innerHTML='<p class="eyebrow field-wide">DETALLES DE LA FRAGANCIA</p>'+fields.map(([key,label,type,options])=>{
    const value=values[key]??"";
    if(type==="select") return `<label>${escapeHtml(label)}<select name="attribute:${key}"><option value="">Seleccionar</option>${options.map(option=>`<option value="${escapeHtml(option)}" ${value===option?"selected":""}>${escapeHtml(option)}</option>`).join("")}</select></label>`;
    if(type==="textarea") return `<label>${escapeHtml(label)}<textarea name="attribute:${key}" rows="2">${escapeHtml(value)}</textarea></label>`;
    return `<label>${escapeHtml(label)}<input name="attribute:${key}" type="${type}" ${type==="number"?'step="any" min="0"':""} value="${escapeHtml(value)}"></label>`;
  }).join("");
}
function renderProductTypes(categoryId, selected) {
  $("#product-type").innerHTML=(productTypes[categoryId]||[]).map(type=>`<option value="${type}" ${selected===type?"selected":""}>${type.replaceAll("_"," ")}</option>`).join("");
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
  editingImages = Array.isArray(product?.images) ? [...product.images] : [];
  renderImagePreview();
  $("#editor-title").textContent=product?"Editar producto":"Nuevo producto";
  const categoryId=product?.categoryId||"perfumes";
  form.elements.name.value=product?.name||"";
  form.elements.categoryId.value=categoryId;
  form.elements.description.value=product?.description||"";
  form.elements.status.value=product?.status||"draft";
  form.elements.tags.value=(product?.tags||[]).join(", ");
  form.elements.sortOrder.value=Number.isInteger(product?.sortOrder)?product.sortOrder:data.products.length;
  form.elements.isFeatured.checked=Boolean(product?.isFeatured);
  renderProductTypes(categoryId,product?.productType||productTypes[categoryId][0]);
  renderTemplateFields(categoryId,product?.attributes||{});
  renderPrices(product?.prices||{},product?.price?.currency);
  $("#catalog-category").value=product?.catalogCategoryId||"";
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
$("#export-json").addEventListener("click",exportCatalogJSON);
$("#export-csv").addEventListener("click",exportCatalogCSV);
$("#new-product").addEventListener("click",()=>openEditor());
$("#cancel-editor").addEventListener("click",()=>{$("#product-editor").hidden=true;editingId=null;});
$("#template-category").addEventListener("change",event=>{
  const categoryId=event.target.value;renderProductTypes(categoryId);renderTemplateFields(categoryId); 
});
$("#product-images").addEventListener("change",event=>renderImagePreview(event.target.files));
$("#product-form").addEventListener("submit",async event=>{
  event.preventDefault(); if(busy)return; busy=true;
  const form=event.currentTarget; const values=new FormData(form); const attributes={}; const prices={};
  for(const [key,value] of values.entries()){
    if(key.startsWith("attribute:")&&value!==""){const field=key.slice(10);attributes[field]=field==="volumeMl"||field==="pieceCount"?Number(value):value;}

  }
  const priceCurrency=String(values.get("priceCurrency")||"");
  const priceAmount=values.get("priceAmount");
  if(priceCurrency&&priceAmount!=="") prices[priceCurrency]=Number(priceAmount);
  const payload={name:values.get("name"),categoryId:values.get("categoryId"),catalogCategoryId:values.get("catalogCategoryId")||null,productType:values.get("productType"),description:values.get("description"),status:values.get("status"),isFeatured:values.get("isFeatured")==="on",sortOrder:Math.max(0,Number(values.get("sortOrder")||0)),attributes,prices,tags:String(values.get("tags")||"").split(",").map(item=>item.trim()).filter(Boolean),images:[...editingImages]};
  const selectedFiles=[...($("#product-images").files||[])];
  if(selectedFiles.length + editingImages.length > 6){message("#editor-message","Podés tener como máximo 6 imágenes por producto.",true);busy=false;return;}
  message("#editor-message","Guardando fotografías y producto…");
  const uploaded=[];
  try{
    for(const file of selectedFiles) {
      if(file.size>5*1024*1024) throw new Error("Cada imagen debe pesar como máximo 5 MB.");
      uploaded.push(await uploadPhoto(file,uploaded.length+1,selectedFiles.length));
    }
    payload.images.push(...uploaded);
    const url=editingId?"/api/admin/products/"+encodeURIComponent(editingId):"/api/admin/products";
    await api(url,{method:editingId?"PUT":"POST",body:JSON.stringify(payload)});
    $("#product-editor").hidden=true;editingId=null;editingImages=[];await refresh();message("#admin-message","Producto guardado correctamente.");
  }catch(error){
    await Promise.all(uploaded.map(image=>api("/api/admin/photos/"+encodeURIComponent(image.key),{method:"DELETE"}).catch(()=>null)));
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