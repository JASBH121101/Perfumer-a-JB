import { serializeOlfactoryNotes } from "./olfactory-notes.js?v=20261205-olfactory-notes-v1";
import { AROMATIC_PROFILE_OPTIONS, normalizeAromaticProfiles } from "./aromatic-profiles.mjs?v=20261217-spanish-taxonomy-v1";
import { normalizeJbaeFragranceMatch, buildJbaeFragranceFieldPatch, RESEARCH_ENGINE_VERSION } from "./admin-fragrance-assistant.mjs?v=20261222-audience-terminology-v1&deadcode-cleanup=20261231-v1";
import { createJbaeResearchCache, isJbaeResearchCacheReusable } from "./jbae-research-cache.mjs?v=20261217-indexeddb-b2-v2";
import { initializeAdminProductDuplicateAdvisor } from "./admin-product-duplicate-advisor.mjs?v=20261221-jb-collection-adapt-v1";
import { filterCreditAccounts, groupCreditOrdersByCustomer } from "./credit-portfolio.mjs?v=20261223-credit-accounts-v1";
import { normalizeCustomerCodeSearch, getCustomerInactivityDays, getCustomerReminderStage, buildCustomerReminderMessage, buildWhatsAppDraftUrl } from "./customer-loyalty.mjs?v=20261228-customer-codes-reminders-v1";

const OLFACTORY_NOTE_FIELDS = new Set(["topNotes", "heartNotes", "baseNotes"]);

let productImageFramingUiPromise = null;
async function frameAdminProductImage(image, frameElement, { timeoutMs = 0, maxZoom } = {}) {
  if (!productImageFramingUiPromise) {
    productImageFramingUiPromise = import("./product-image-framing-ui.js?v=20261213-centered-subject-normalization-v1").catch(error => {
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
      ...(Number.isFinite(Number(maxZoom)) ? { maxZoom: Number(maxZoom) } : {}),
    });
  } finally {
    if (timeout !== null) clearTimeout(timeout);
  }
}
let productImageOptimizerPromise = null;
let productImageBackgroundRemovalPromise = null;
let productImageStudioModulePromise = null;
async function loadProductImageStudioModule(){
  if(!productImageStudioModulePromise){
    productImageStudioModulePromise=import("./product-image-studio.js?v=20261215-template-picker-v1&bottle-framing=20261215-v1").catch(error=>{
      productImageStudioModulePromise=null;
      throw error;
    });
  }
  return productImageStudioModulePromise;
}
async function removeProductBackground(file) {
  if (!productImageBackgroundRemovalPromise) {
    productImageBackgroundRemovalPromise = import("./product-image-background-removal.js?v=20261222-white-cream-edge-v7").catch(error => {
      productImageBackgroundRemovalPromise = null;
      throw error;
    });
  }
  const { removeProductImageBackground } = await productImageBackgroundRemovalPromise;
  return removeProductImageBackground(file);
}
async function fetchStudioPhotoFile(path,name){
  const source=String(path||"");
  if(!source)throw new Error("No se pudo localizar la fotografía original.");
  const url=new URL(source,API_ROOT.origin);
  const response=await fetch(url.href,{credentials:"omit",cache:"no-store"});
  if(!response.ok)throw new Error("No se pudo leer la fotografía guardada (HTTP "+response.status+").");
  const blob=await response.blob();
  const mime=String(blob.type||"").toLowerCase();
  if(!["image/jpeg","image/png","image/webp","image/avif"].includes(mime)||blob.size<1||blob.size>5*1024*1024){
    throw new Error("La fotografía debe ser JPG, PNG, WebP o AVIF y pesar como máximo 5 MB.");
  }
  const safeName=String(name||"fotografia-producto.webp").replace(/[^a-z0-9._-]+/giu,"-");
  return new File([blob],safeName.includes(".")?safeName:safeName+".webp",{type:mime});
}
async function prepareProductImageStudio(item){
  if(!item||item.studioPreparing||item.studioBusy||item.studioCutoutFile)return;
  item.studioPreparing=true;
  item.studioError="";
  item.studioNote="Analizando el frasco y preparando una recomendación local…";
  renderImagePreview();
  try{
    const isNew=item.kind==="new";
    const originalFile=isNew&&item.file
      ?item.file
      :await fetchStudioPhotoFile(item.image?.originalPath||item.image?.path||item.path,item.image?.alt||item.name||"fotografia-producto.webp");
    item.studioOriginalFile=originalFile;
    if(!item.studioSourcePreviewUrl){
      item.studioSourcePreviewUrl=isNew&&item.previewUrl?item.previewUrl:URL.createObjectURL(originalFile);
    }
    let cutoutFile=null;
    if(isNew&&item.transparentFile&&item.useTransparentBackground===true){
      cutoutFile=item.transparentFile;
    }else if(!isNew&&item.image?.transparentPath){
      cutoutFile=await fetchStudioPhotoFile(item.image.transparentPath,(item.image.alt||item.name||"producto")+"-sin-fondo.webp");
    }else{
      const candidate=await removeProductBackground(originalFile);
      if(!candidate?.eligible||!candidate.file){
        const integrityFailure=["foreground-fragmented","foreground-not-isolated"].includes(candidate?.reason);
        throw new Error(integrityFailure
          ?"El recorte se descartó porque no pudo conservar una silueta continua del frasco. Se conserva intacta la fotografía original."
          :"No se pudo separar el frasco con seguridad. Esta fotografía necesita un recorte manual antes de aplicarle un fondo de estudio; se conserva intacta.");
      }
      cutoutFile=candidate.file;
    }
    const studio=await loadProductImageStudioModule();
    const recommendation=await studio.recommendProductImageStudioFile(cutoutFile);
    item.studioCutoutFile=cutoutFile;
    item.studioRecommendation= recommendation;
    item.studioRecommendedPreset=studio.getProductImageStudioPreset(recommendation.preset)
      ?recommendation.preset:"charcoal-gold";
    item.studioSelectionMode=item.studioSelectionMode||"auto";
    item.studioPreset=item.studioPreset||item.studioRecommendedPreset;
    item.studioScalePercent=Number(item.studioScalePercent)||100;
    item.studioOffsetX=Number(item.studioOffsetX)||0;
    item.studioOffsetY=Number(item.studioOffsetY)||0;
    const recommended=studio.getProductImageStudioPreset(item.studioRecommendedPreset);
    item.studioNote="Recomendación automática: "+(recommended?.label||"Carbón Premium")+". Podés elegir otro acabado.";
    await generateProductImageStudio(item,{variationStep:0});
  }catch(error){
    item.studioError=error instanceof Error?error.message:"No se pudo preparar la fotografía de estudio.";
    item.studioNote="No se modificó la fotografía original.";
  }finally{
    item.studioPreparing=false;
    if(editingImages.includes(item))renderImagePreview();
  }
}
async function generateProductImageStudio(item,{variationStep=0}={}){
  if(!item?.studioCutoutFile||item.studioBusy)return;
  item.studioBusy=true;
  item.studioError="";
  renderImagePreview();
  try{
    const studio=await loadProductImageStudioModule();
    const preset=studio.getProductImageStudioPreset(item.studioPreset)||studio.getProductImageStudioPreset(item.studioRecommendedPreset)||studio.getProductImageStudioPreset("charcoal-gold");
    item.studioPreset=preset.id;
    item.studioVariation=Math.max(0,Number(item.studioVariation)||0)+Math.max(0,Number(variationStep)||0);
    const result=await studio.renderProductImageStudio(item.studioCutoutFile,{
      preset:preset.id,
      variation:item.studioVariation,
      scalePercent:item.studioScalePercent??100,
      offsetX:item.studioOffsetX??0,
      offsetY:item.studioOffsetY??0,
    });
    if(item.studioPreviewUrl&&item.studioPreviewUrl!==item.previewUrl)URL.revokeObjectURL(item.studioPreviewUrl);
    item.studioFile=result.file;
    item.studioPreviewUrl=URL.createObjectURL(result.file);
    item.previewStudio=false;
    item.studioPreviewReady=true;
    item.studioPresetLabel=result.presetLabel;
    item.studioNote="Propuesta lista · "+result.presetLabel+" · "+formatFileSize(result.size)+". La fotografía principal sigue siendo la original; usá «Ver resultado» para comparar y «Aplicar fondo» solo cuando estés conforme.";
  }catch(error){
    item.studioError=error instanceof Error?error.message:"No se pudo generar la vista previa.";
    item.studioPreviewReady=false;
  }finally{
    item.studioBusy=false;
    const queuedPreset=item.studioQueuedPreset;
    delete item.studioQueuedPreset;
    if(editingImages.includes(item))renderImagePreview();
    if(queuedPreset){
      item.studioPreset=queuedPreset;
      void generateProductImageStudio(item,{variationStep:0});
    }
  }
}
function applyProductImageStudio(item){
  if(!item?.studioFile||!item.studioPreviewUrl||!item.studioPreviewReady)return;
  const previousPreview=item.previewUrl;
  if(previousPreview&&previousPreview!==item.studioSourcePreviewUrl&&previousPreview!==item.studioPreviewUrl){
    URL.revokeObjectURL(previousPreview);
  }
  if(item.transparentPreviewUrl){
    URL.revokeObjectURL(item.transparentPreviewUrl);
    delete item.transparentPreviewUrl;
  }
  item.file=item.studioFile;
  item.previewUrl=item.studioPreviewUrl;
  item.studioAppliedPreviewUrl=item.studioPreviewUrl;
  item.studioAppliedFile=item.studioFile;
  item.kind="new";
  item.studioApplied=true;
  item.studioAppliedPreset=item.studioPreset;
  item.studioOpen=true;
  item.previewStudio=true;
  item.optimizedFile=null;
  item.useTransparentBackground=false;
  item.transparentFile=null;
  item.uploadState="ready";
  item.uploadStage="ready";
  item.uploadProgress=0;
  item.uploadError="";
  item.optimizationNote="Fotografía de estudio MAISON JB";
  item.backgroundRemovalNote="";
  item.studioBaseName=item.studioBaseName||item.name||item.file.name||"Fotografía";
  item.name=item.studioBaseName+" · "+(item.studioPresetLabel||"Fondo de estudio");
  renderImagePreview();
  message("#editor-message","Fondo aplicado a la vista previa. Se subirá como una fotografía nueva al guardar; la original quedará conservada en R2.");
}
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
  catalogPdfModulePromise ||= import("./catalog-pdf.js?v=20261222-audience-terminology-v1").catch(error => {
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
  isInspirationClassification,
  getProductTypeLabel,
  getTemplateCategories,
  getActiveTemplateTypeOptions,
  parseProductTags,
  isCategoryActive,
} from "./catalog-options.js?v=20261222-audience-terminology-v1";
import { buildInventoryKpiGroups, buildInventoryTypeBreakdown, buildInventoryAudienceBreakdown, buildInventoryCapitalByType, buildInventoryStockAlerts, getProductUnitEconomics } from "./inventory-metrics.js?v=20261222-audience-terminology-v1";
import { readAdminSessionToken, saveAdminSessionToken, clearAdminSessionToken, isAdminSessionRemembered, setAdminSessionRememberedPreference, switchAdminSessionPersistence } from "./admin-session.js?v=20261122-remember-me-v2";
import { bindDayFirstDateInput, setDayFirstDateInputValue, readDayFirstDateInputValue, setDayFirstDateMinimum, formatFinanceEventDate } from "./admin-date-format.js?v=20261204-date-segments-v1";
if (globalThis.__MAISON_JB_BOOT_DIAGNOSTICS__) {
  globalThis.__MAISON_JB_BOOT_DIAGNOSTICS__.phase = "admin-v2-body-entered";
  globalThis.__MAISON_JB_BOOT_DIAGNOSTICS__.coreScriptLoad = "body-entered";
  globalThis.__MAISON_JB_BOOT_DIAGNOSTICS__.coreModuleBodyStartedAt = Date.now();
}
document.querySelectorAll('[data-date-format="dmy"]').forEach(bindDayFirstDateInput);
if (globalThis.__MAISON_JB_BOOT_DIAGNOSTICS__) {
  globalThis.__MAISON_JB_BOOT_DIAGNOSTICS__.phase = "admin-v2-date-controls-bound";
}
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
    ["volumeMl","Contenido (ml)","number"],["audience","Público objetivo","select",["Dama","Caballero","Unisex"]],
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
    ["audience","Público objetivo","select",["Dama","Caballero","Unisex"]],
    ["olfactoryFamily","Familia olfativa","select",["Floral","Frutal","Cítrica","Dulce","Fresca","Amaderada","Otra"]],
    ["characterTraits","Carácter del aroma","text"],
    ["intensityLevel","Intensidad","select",["Suave","Moderada","Intensa","Muy intensa"]],
    ["projectionLevel","Proyección","select",["Cercana","Moderada","Alta","Muy alta"]],
    ["sillageLevel","Estela","select",["Baja","Moderada","Alta","Muy alta"]],
    ["timesOfDay","Ocasión / momento","text"],["climateTags","Clima recomendado","text"]
  ],
  sets:[["brand","Marca comercial","text"],["contents","Productos incluidos","textarea"],["pieceCount","Cantidad de piezas","number"],["audience","Público objetivo","select",["Dama","Caballero","Unisex"]]],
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
let activeCreditOrderFilter = "pending";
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
  const { timeoutMs = 0, ...fetchOptions } = options;
  const route = String(path).replace("/api/", "");
  const endpoint = new URL(route, API_ROOT);
  const token = readAdminSessionToken();
  const pathRequiresAccess = /^\/api\/(?:auth\/(?:setup|login|logout|me|remember|passkeys(?:\/|$))|admin\/)/u.test(String(path));
  const controller = timeoutMs > 0 ? new AbortController() : null;
  const timeout = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
  let response;
  try {
    response = await fetch(endpoint, {
      ...fetchOptions,
      ...(controller ? { signal: controller.signal } : {}),
      credentials: pathRequiresAccess ? "include" : "omit",
      headers: {
        Accept:"application/json",
        ...(options.body ? {"Content-Type":"application/json"} : {}),
        ...(token ? {Authorization:"Bearer " + token} : {}),
        ...(options.headers || {}),
      },
    });
  } catch (error) {
    if (controller?.signal.aborted) {
      throw new Error("El servicio de MAISON JB no respondió en " + Math.round(timeoutMs / 1000) + " segundos. Verificá tu conexión e intentá nuevamente.");
    }
    if (error instanceof TypeError && /fetch|network|load failed/iu.test(error.message)) {
      throw new Error("No se pudo confirmar la conexión con el servicio de MAISON JB. Verificá la conexión y revisá el producto antes de repetir el guardado.");
    }
    throw error;
  } finally {
    if (timeout !== null) clearTimeout(timeout);
  }
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 401) clearAdminSessionToken();
    const error = new Error(result.message || "La operación no pudo completarse.");
    error.status = response.status;
    throw error;
  }
  if (typeof result.sessionToken === "string") {
    result._sessionRemembered = saveAdminSessionToken(result.sessionToken, result.rememberMe === true);
    if (readAdminSessionToken() !== result.sessionToken) {
      clearAdminSessionToken();
      throw new Error("El servidor validó el acceso, pero el navegador no pudo guardar la sesión. Revisá el almacenamiento del sitio e intentá nuevamente.");
    }
  }
  return result;
}
globalThis.MAISON_JB_ADMIN_API = api;
function message(selector, text, error = false) { const node=$(selector); if(!node)return; node.textContent=text; node.style.color=error?"#a34436":""; globalThis.MaisonJBAdminFeedback?.report?.(node,String(text||""),error); }
function openAdminInlineOperation(section,{module=null,view=null,opener=document.activeElement}={}) {
  const dashboard=$("#dashboard");
  if(!dashboard||!section)return false;
  const targetModule=module||section.dataset.adminInlineModule||
    (section.dataset.adminInlineCatalogSupplier==="true"?"catalog":dashboard.dataset.activeModule||"home");
  const targetView=view||section.dataset.operationView||section.dataset.supplierView||("inline-"+String(section.id||"operation"));
  section.dataset.adminInlineModule=targetModule;
  section.dataset.adminInlineView=targetView;
  if(targetModule==="catalog"){
    section.dataset.adminInlineCatalogSupplier="true";
    dashboard.dispatchEvent(new CustomEvent("jb:admin-supplier-inline-open",{detail:{section,view:targetView,opener}}));
    return true;
  }
  const ownerPanel=dashboard.querySelector('[data-admin-panel="'+CSS.escape(targetModule)+'"]');
  if(ownerPanel&&!section.dataset.adminInlineReturnView){
    section.dataset.adminInlineReturnView=ownerPanel.dataset.activeOperation||"menu";
  }
  if(dashboard.dataset.activeModule!==targetModule){
    dashboard.querySelector('.admin-nav [data-admin-nav="'+CSS.escape(targetModule)+'"]')?.click();
  }
  dashboard.dispatchEvent(new CustomEvent("jb:admin-inline-operation-open",{
    detail:{section,module:targetModule,view:targetView,opener}
  }));
  // Keep inline reviews and payment panels usable if the navigation controller
  // has not attached its event listener yet (or failed to initialize).
  if(section.hidden&&ownerPanel){
    if(!ownerPanel.contains(section))ownerPanel.append(section);
    const views=[...ownerPanel.querySelectorAll("[data-operation-view]")];
    if(views.includes(section)){
      views.forEach(view=>{view.hidden=view!==section;});
      ownerPanel.dataset.activeOperation=targetView;
      ownerPanel.hidden=false;
    }
  }
  return true;
}
function closeAdminInlineOperation(section) {
  const dashboard=$("#dashboard");
  if(!dashboard||!section)return false;
  const module=section.dataset.adminInlineModule||
    (section.dataset.adminInlineCatalogSupplier==="true"?"catalog":dashboard.dataset.activeModule||"home");
  const view=section.dataset.adminInlineView||section.dataset.operationView||section.dataset.supplierView||"inline-"+String(section.id||"operation");
  if(module==="catalog"){
    dashboard.dispatchEvent(new CustomEvent("jb:admin-supplier-inline-close",{detail:{section,view}}));
  }else{
    dashboard.dispatchEvent(new CustomEvent("jb:admin-inline-operation-close",{detail:{section,module,view}}));
    // If navigation did not handle the close event, restore the previous view
    // directly instead of leaving the close button inert.
    if(!section.hidden){
      const ownerPanel=section.closest("[data-admin-panel]")||dashboard.querySelector('[data-admin-panel="'+CSS.escape(module)+'"]');
      const requestedReturn=section.dataset.adminInlineReturnView||"menu";
      const views=ownerPanel?[...ownerPanel.querySelectorAll("[data-operation-view]")]:[];
      const target=views.find(item=>item.dataset.operationView===requestedReturn)||views.find(item=>item.dataset.operationView==="menu");
      if(target){
        views.forEach(item=>{item.hidden=item!==target;});
        ownerPanel.dataset.activeOperation=target.dataset.operationView;
      }else{
        section.hidden=true;
      }
    }
  }
  delete section.dataset.adminInlineReturnView;
  return true;
}

document.addEventListener("keydown",event=>{
  if(event.key!=="Escape")return;
  const active=[...document.querySelectorAll(".admin-inline-operation:not([hidden])")].find(section=>!section.closest("[hidden]"));
  if(!active)return;
  event.preventDefault();
  event.stopPropagation();
  if(typeof active.__adminInlineEscape==="function")active.__adminInlineEscape();
  else closeAdminInlineOperation(active);
},true);
function confirmAdminRecordReview(title, rows, extraContent = "") {
  const panel=$("#admin-record-review-dialog"), host=$("#admin-record-review-content");
  if(!panel||!host)return Promise.resolve(window.confirm(title+"\\n\\n"+rows.map(row=>row[0]+": "+row[1]).join("\\n")));
  $("#admin-record-review-title").textContent=title;
  host.innerHTML='<dl>'+rows.map(([label,value])=>'<div><dt>'+escapeHtml(label)+'</dt><dd>'+escapeHtml(value==null||value===""?"—":value)+'</dd></div>').join("")+'</dl>'+String(extraContent||"");
  // The review becomes a dedicated Catalog subview when invoked from the product editor.
  // Keep the form and its pending image state in the DOM; do not close the editor
  // through its normal discard routine while the review is active.
  const productEditor=$("#product-editor");
  const dashboard=$("#dashboard");
  const restoreProductEditor=Boolean(productEditor&&!productEditor.hidden);
  const reviewReturnFocus=restoreProductEditor&&document.activeElement instanceof HTMLElement
    ?document.activeElement
    :null;
  if(restoreProductEditor){
    productEditor.hidden=true;
    const catalogPanel=dashboard?.querySelector("#admin-panel-catalog");
    if(catalogPanel&&!catalogPanel.contains(panel))catalogPanel.append(panel);
    dashboard?.dispatchEvent(new CustomEvent("jb:admin-product-review-open"));
    if(panel.hidden)panel.hidden=false;
  }
  return new Promise(resolve=>{
    let settled=false;
    const cleanup=()=>{
      $("#admin-record-review-confirm")?.removeEventListener("click",onConfirm);
      $("#admin-record-review-close")?.removeEventListener("click",onCancel);
      if(panel.__adminInlineEscape===onEscape)delete panel.__adminInlineEscape;
    };
    const settle=value=>{
      if(settled)return;
      settled=true;
      cleanup();
      if(restoreProductEditor){
        dashboard?.dispatchEvent(new CustomEvent("jb:admin-product-review-close"));
        panel.hidden=true;
        productEditor.hidden=false;
        const target=reviewReturnFocus instanceof HTMLElement&&reviewReturnFocus.isConnected&&productEditor.contains(reviewReturnFocus)
          ?reviewReturnFocus
          :$("#product-form button[type=submit]");
        if(target instanceof HTMLElement)target.focus({preventScroll:true});
      }else{
        closeAdminInlineOperation(panel);
      }
      resolve(value);
    };
    const onConfirm=()=>settle(true);
    const onCancel=()=>settle(false);
    const onEscape=()=>settle(false);
    panel.__adminInlineEscape=onEscape;
    $("#admin-record-review-confirm")?.addEventListener("click",onConfirm,{once:true});
    $("#admin-record-review-close")?.addEventListener("click",onCancel,{once:true});
    if(!restoreProductEditor)openAdminInlineOperation(panel,{module:dashboard?.dataset.activeModule||"credits",view:"record-review"});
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
function showLogin() { $("#setup-panel").hidden=true; $("#login-panel").hidden=false; $("#dashboard").hidden=true; renderRememberControls(); message("#login-message",""); }
function showSetup() { $("#setup-panel").hidden=false; $("#login-panel").hidden=true; $("#dashboard").hidden=true; }
async function checkSetup() {
  const result = await api("/api/auth/setup-status", { timeoutMs: 10000 });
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
  const originalForStorage=item.studioApplied&&item.studioOriginalFile
    ?item.studioOriginalFile
    :file;
  const optimized=item.studioApplied&&file.size<=5*1024*1024
    ?{file,optimized:false,sourceSize:file.size,outputSize:file.size,reason:"studio-export-preserved"}
    :(item.optimizedFile || await optimizeProductImageFile(file));
  if(!optimized?.file||optimized.file.size>5*1024*1024){
    throw new Error("No se pudo preparar "+file.name+" para subirla dentro del límite de 5 MB.");
  }
  item.optimizedFile=optimized;
  const saving=optimized.sourceSize>0
    ? Math.max(0,Math.round((1-optimized.outputSize/optimized.sourceSize)*100))
    : 0;
  const originalFitsUploadLimit=originalForStorage.size<=5*1024*1024;
  item.originalPreserved=originalFitsUploadLimit;
  item.optimizationNote=optimized.optimized
    ? "Optimizada WebP · "+saving+" % menos"+(originalFitsUploadLimit?"":" · original pesado no duplicado")
    : "Se conserva la calidad de carga";
  const form = new FormData();
  form.append("file", optimized.file, optimized.file.name);
  if(optimized.file!==originalForStorage&&originalFitsUploadLimit)form.append("original", originalForStorage, originalForStorage.name);
  if(item.useTransparentBackground&&item.transparentFile){
    form.append("transparent", item.transparentFile, item.transparentFile.name);
  }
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
  const path=String(typeof item==="string"?item:(item.image?.transparentPath||item.image?.path||item.path)||"");
  if(!path)return "";
  try{return new URL(path,API_ROOT.origin).href;}catch{return "";}
}
function imageItemOriginalSource(item){
  if(item.kind==="new")return item.previewUrl||"";
  const path=String(typeof item==="string"?item:(item.image?.originalPath||item.image?.path||item.path)||"");
  if(!path)return "";
  try{return new URL(path,API_ROOT.origin).href;}catch{return "";}
}
function productImageStorageKey(item){
  const path=String(item.image?.key||item.image?.path||item.path||"");
  if(!path)return "";
  try{
    const parsed=new URL(path,API_ROOT.origin);
    const mediaPrefix="/media/";
    if(parsed.pathname.startsWith(mediaPrefix))return decodeURIComponent(parsed.pathname.slice(mediaPrefix.length));
  }catch{}
  return path.replace(/^\/+/, "");
}
async function prepareExistingProductImage(item){
  if(item.kind!=="existing"||item.image?.transparentPath||item.transparentPreviewUrl)return;
  item.uploadState="processing-background";
  item.backgroundRemovalNote="Analizando la fotografía guardada…";
  renderImagePreview();
  try{
    const source=imageItemOriginalSource(item);
    if(!source)throw new Error("No se pudo localizar la fotografía guardada.");
    // Product media is public; omit credentials and custom headers to avoid an unnecessary CORS preflight.
    const response=await fetch(source,{credentials:"omit",cache:"no-store"});
    if(!response.ok)throw new Error("No se pudo leer la fotografía guardada (HTTP "+response.status+").");
    const blob=await response.blob();
    const mime=String(blob.type||item.image?.contentType||"").toLowerCase();
    if(!["image/jpeg","image/png","image/webp","image/avif"].includes(mime)||blob.size<1||blob.size>5*1024*1024){
      throw new Error("La fotografía guardada debe ser JPG, PNG, WebP o AVIF y pesar como máximo 5 MB.");
    }
    const originalName=String(item.image?.alt||item.name||"fotografia-producto").replace(/[^a-z0-9._-]+/giu,"-");
    const file=new File([blob],originalName.includes(".")?originalName:originalName+".webp",{type:mime});
    const candidate=await removeProductBackground(file);
    if(!candidate?.eligible||!candidate.file){
      const integrityFailure=["foreground-fragmented","foreground-not-isolated"].includes(candidate?.reason);
      throw new Error(integrityFailure
        ?"El recorte se descartó porque podía separar o eliminar partes del frasco. Se conserva la fotografía original."
        :"El fondo no es suficientemente uniforme para proponer un recorte seguro. Se conserva la fotografía original.");
    }
    item.transparentFile=candidate.file;
    item.transparentPreviewUrl=URL.createObjectURL(candidate.file);
    item.useTransparentBackground=false;
    item.previewTransparent=false;
    const outputFormat=candidate.outputFormat==="png"
      ?"PNG sin pérdida"
      :candidate.outputFormat==="webp"
        ?"WebP calidad "+Math.round((candidate.outputQuality??1)*100)+" %"
        :"formato original";
    const processedDimensions=candidate.width&&candidate.height
      ?candidate.width+" × "+candidate.height+" px"
      :"resolución original";
    const sourceDimensions=candidate.sourceWidth&&candidate.sourceHeight
      ?candidate.sourceWidth+" × "+candidate.sourceHeight+" px"
      :"";
    const scaleNote=candidate.scaled&&sourceDimensions
      ?" · reducida desde "+sourceDimensions
      :"";
    item.backgroundRemovalNote="Propuesta lista · "+outputFormat+" · "+processedDimensions+scaleNote+" · "+formatFileSize(candidate.file.size)+" · compará los detalles antes de aprobar";
  }catch(error){
    item.backgroundRemovalNote=error instanceof TypeError&&/fetch|network|load failed/iu.test(error.message)
      ?"No se pudo descargar la fotografía desde el almacenamiento. El original se conserva; revisá la conexión e intentá de nuevo."
      :error instanceof Error?error.message:"No se pudo preparar el recorte; se conserva la original.";
    message("#editor-message",item.backgroundRemovalNote,true);
  }finally{
    if(editingImages.includes(item)){
      item.uploadState="ready";
      renderImagePreview();
    }
  }
}
async function uploadExistingTransparentVariant(item){
  if(item.kind!=="existing"||!item.transparentFile||!item.useTransparentBackground||item.image?.transparentPath)return item.image;
  const key=productImageStorageKey(item);
  if(!/^products\/[a-f0-9-]{36}\.(?:jpg|png|webp|avif)$/iu.test(key)){
    throw new Error("No se pudo identificar de forma segura la fotografía guardada para asociar su transparencia.");
  }
  const form=new FormData();
  form.append("file",item.transparentFile,item.transparentFile.name);
  const endpoint=new URL("admin/photos/"+encodeURIComponent(key)+"/transparent",API_ROOT);
  const token=readAdminSessionToken();
  const response=await fetch(endpoint.href,{method:"POST",body:form,credentials:"include",headers:token?{Authorization:"Bearer "+token}:{}});
  const result=await response.json().catch(()=>({}));
  if(!response.ok||!result?.image?.transparentPath){
    const error=new Error(result.message||"No se pudo guardar la variante transparente de la fotografía existente.");
    error.status=response.status;
    throw error;
  }
  item.image={...item.image,...result.image};
  item.transparentUploadedThisSession=true;
  return item.image;
}
// Roll back only a derivative created by this editor session; never delete a pre-existing saved transparency.
async function discardExistingTransparentVariant(item){
  if(!item?.transparentUploadedThisSession||!item.image?.key)return {success:true,skipped:true};
  const result=await api("/api/admin/photos/"+encodeURIComponent(item.image.key)+"/transparent",{method:"DELETE"});
  if(!result?.success)throw new Error("No se pudo limpiar la variante transparente no guardada.");
  delete item.image.transparentKey;
  delete item.image.transparentPath;
  delete item.image.transparentContentType;
  item.transparentUploadedThisSession=false;
  return result;
}
function productImageReviewMarkup(items){
  const list=Array.isArray(items)?items:[];
  if(!list.length)return '<section class="admin-product-review-images" aria-label="Fotografías del producto"><p class="muted">Este producto no tiene fotografías.</p></section>';
  const cards=list.map((item,index)=>{
    const role=item.role||(index===0?"primary":index===1?"ambient":"gallery");
    const roleLabel=role==="primary"?"FOTOGRAFÍA PRINCIPAL":role==="ambient"?"FOTOGRAFÍA AMBIENTAL":"FOTOGRAFÍA ADICIONAL";
    const approved=item.useTransparentBackground===true&&Boolean(item.transparentPreviewUrl&&item.transparentFile);
    const source=approved?item.transparentPreviewUrl:item.kind==="new"?(item.previewUrl||""):imageItemSource(item);
    const name=String(item.name||item.file?.name||item.image?.alt||("Fotografía "+(index+1)));
    const variant=approved?"Recorte aprobado":item.studioApplied
      ?"Fondo de estudio · "+(item.studioPresetLabel||"MAISON JB")
      :item.transparentPreviewUrl?"Original seleccionado":item.image?.transparentPath?"Transparencia guardada":"Original seleccionado";
    const visual=source
      ? '<img data-product-review-image src="'+escapeHtml(source)+'" alt="'+escapeHtml("Vista final de "+name)+'" loading="lazy">'
      : '<span class="admin-product-review-placeholder">Vista previa no disponible</span>';
    return '<figure class="admin-product-review-image"><div class="admin-product-review-image__stage">'+visual+'</div><figcaption><strong>'+escapeHtml(roleLabel)+'</strong><span>'+escapeHtml(name)+'</span><small>'+escapeHtml(variant)+'</small></figcaption></figure>';
  }).join("");
  return '<section class="admin-product-review-images" aria-label="Fotografías que se guardarán"><div class="admin-product-review-images__heading"><h3>Así se verá el producto</h3><p>La primera fotografía será la portada. Estas son las imágenes seleccionadas para guardar.</p></div><div class="admin-product-review-gallery">'+cards+'</div></section>';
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
  if(label)label.textContent=item.uploadState==="processing-background"?"Analizando fondo…":item.uploadState==="processing-studio"?"Preparando estudio…":item.uploadState==="queued"?"En cola":item.uploadStage==="processing"?"Preparando y optimizando…":item.uploadState==="failed"?"Error · reintentar":item.uploadState==="done"?"100 % · subida":progress+" %";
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
    ? count+" de "+MAX_PRODUCT_IMAGES+" fotografías · asigná una principal y una ambiental"
    : "Primera foto principal; segunda ambiental; hasta 6 fotos. Original: 12 MB máximo; carga optimizada: 5 MB.";
  editingImages.forEach((item,index)=>{
    const card=document.createElement("figure");
    card.className="product-image-card";
    card.dataset.imageItemId=item.id;
    const visual=document.createElement("div");
    visual.className="product-image-card-visual";
    const image=document.createElement("img");
    image.src=item.studioOpen&&item.studioPreviewUrl
      ?(item.previewStudio?item.studioPreviewUrl:(item.studioSourcePreviewUrl||imageItemSource(item)))
      :item.studioApplied&&item.studioAppliedPreviewUrl
        ?item.studioAppliedPreviewUrl
        :item.transparentPreviewUrl&&(item.previewTransparent||item.useTransparentBackground)
          ?item.transparentPreviewUrl:imageItemSource(item);
    image.alt="Fotografía "+(index+1)+" del producto";
    image.loading="lazy";
    image.dataset.productImageFrame="";
    image.onerror=()=>{image.classList.add("is-broken");};
    let comparison=null;
    if(item.transparentPreviewUrl){
      comparison=document.createElement("div");
      comparison.className="product-image-comparison";
      comparison.setAttribute("aria-label","Comparación de fotografía original y recorte propuesto");
      for(const option of [
        {label:"ORIGINAL",src:imageItemOriginalSource(item),alt:"Fotografía original"},
        {label:"RECORTE PROPUESTO",src:item.transparentPreviewUrl,alt:"Propuesta con fondo transparente"}
      ]){
        const panel=document.createElement("figure");
        panel.className="product-image-comparison__item";
        const stage=document.createElement("div");
        stage.className="product-image-comparison__stage";
        const previewImage=document.createElement("img");
        previewImage.src=option.src;
        previewImage.alt=option.alt;
        previewImage.loading="lazy";
        stage.append(previewImage);
        const label=document.createElement("figcaption");
        label.textContent=option.label;
        panel.append(stage,label);
        comparison.append(panel);
      }
      const decision=document.createElement("p");
      decision.className="product-image-comparison__decision";
      decision.textContent=item.useTransparentBackground
        ?"Recorte aprobado. Se guardará la variante transparente."
        :"Pendiente de aprobación. Se conservará la fotografía original.";
      comparison.append(decision);
    }
    const role=item.role||(index===0?"primary":index===1?"ambient":"gallery");
    item.role=role;
    const badge=document.createElement("span");
    badge.className="product-image-cover"+(role==="primary"?" is-active":"");
    badge.textContent=role==="primary"?"PRINCIPAL":role==="ambient"?"AMBIENTAL":"ADICIONAL";
    const roleLabel=document.createElement("label");
    roleLabel.className="product-image-role-control";
    roleLabel.textContent="Uso de la fotografía";
    const roleSelect=document.createElement("select");
    roleSelect.dataset.imageRole="true";
    roleSelect.setAttribute("aria-label","Uso de la fotografía "+(index+1));
    for(const [value,label] of [["primary","Principal"],["ambient","Ambiental"],["gallery","Adicional"]]){
      const option=document.createElement("option");option.value=value;option.textContent=label;roleSelect.append(option);
    }
    roleSelect.value=role;
    roleSelect.addEventListener("change",()=>{
      const nextRole=roleSelect.value;
      if(nextRole==="primary"||nextRole==="ambient"){
        editingImages.forEach(other=>{if(other!==item&&other.role===nextRole)other.role="gallery";});
      }
      item.role=nextRole;
      renderImagePreview();
    });
    roleLabel.append(roleSelect);
    const caption=document.createElement("figcaption");
    caption.textContent=(item.name||item.file?.name||item.image?.alt||"Fotografía "+(index+1))+(item.optimizationNote?" · "+item.optimizationNote:"")+(item.backgroundRemovalNote?" · "+item.backgroundRemovalNote:"");
    const progress=document.createElement("div");
    progress.className="product-image-progress";
    progress.hidden=!["processing-background","queued","uploading","failed","done"].includes(item.uploadState);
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
    if(item.kind==="existing"&&!item.image?.transparentPath&&!item.transparentPreviewUrl){
      const generate=document.createElement("button");
      generate.type="button";
      generate.textContent=item.uploadState==="processing-background"?"Analizando…":"Preparar recorte";
      generate.dataset.generateTransparent="true";
      generate.disabled=item.uploadState==="processing-background";
      controls.append(generate);
    }
    if(item.transparentPreviewUrl){
      const preview=document.createElement("button");
      preview.type="button";
      preview.textContent=item.previewTransparent?"Ver original":"Ver recorte";
      preview.dataset.previewTransparent="true";
      preview.setAttribute("aria-pressed",item.previewTransparent?"true":"false");
      const use=document.createElement("button");
      use.type="button";
      use.textContent=item.useTransparentBackground?"Rechazar recorte · usar original":"Aprobar recorte";
      use.dataset.useTransparent="true";
      use.setAttribute("aria-pressed",item.useTransparentBackground?"true":"false");
      controls.append(preview,use);
    }
    const studioButton=document.createElement("button");
    studioButton.type="button";
    studioButton.textContent=item.studioOpen?"Ocultar fondos":"Fondo de estudio";
    studioButton.dataset.imageStudioOpen="true";
    studioButton.setAttribute("aria-expanded",item.studioOpen?"true":"false");
    controls.append(studioButton);
    const remove=document.createElement("button");
    remove.type="button";remove.textContent="Quitar";remove.dataset.removeImage="true";
    controls.append(remove);
    visual.append(image);
    card.append(visual);
    if(comparison)card.append(comparison);
    card.append(badge,caption,roleLabel,progress,controls);
    if(item.studioOpen){
      const panel=document.createElement("section");
      panel.className="product-image-studio";
      panel.setAttribute("aria-label","Fondos de estudio MAISON JB");
      const heading=document.createElement("div");
      heading.className="product-image-studio__heading";
      const title=document.createElement("h4");
      title.textContent="Fondo de estudio MAISON JB";
      const intro=document.createElement("p");
      intro.textContent="Eliminá el fondo, elegí uno de los tres fondos lisos de estudio o Carbón Premium y ajustá el tamaño y la posición, sin mesas ni objetos."
      heading.append(title,intro);
      panel.append(heading);
      const templateHeading=document.createElement("strong");
      templateHeading.className="product-image-studio__template-heading";
      templateHeading.textContent="Elegí una de las 3 plantillas MAISON JB";
      panel.append(templateHeading);
      const selectedPreset=item.studioPreset||item.studioRecommendedPreset||"charcoal-gold";
      const selectionMode=item.studioSelectionMode||"auto";
      const templateGrid=document.createElement("div");
      templateGrid.className="product-image-studio__template-grid";
      templateGrid.setAttribute("role","group");
      templateGrid.setAttribute("aria-label","Plantillas fotográficas MAISON JB");
      const templates=[
        {id:"champagne-luxury",label:"Borgoña · mármol claro",file:"burgundy-marble-light.svg",detail:"Fondo borgoña y superficie de mármol claro"},
        {id:"burgundy-luxury",label:"Borgoña · mármol negro",file:"burgundy-marble-black.svg",detail:"Fondo borgoña y superficie de mármol negro"},
        {id:"blue-night",label:"Azul noche · mármol azul",file:"blue-night-marble.svg",detail:"Fondo azul noche y superficie de mármol azul"},
      ];
      for(const template of templates){
        const button=document.createElement("button");
        button.type="button";
        button.className="product-image-studio__template";
        button.dataset.imageStudioSelect=template.id;
        const selected=selectedPreset===template.id;
        button.classList.toggle("is-selected",selected);
        button.setAttribute("aria-pressed",String(selected));
        button.setAttribute("aria-label",template.label+". "+template.detail);
        const image=document.createElement("img");
        image.src="../assets/studio-scenes/"+template.file;
        image.alt="";
        image.loading="lazy";
        image.decoding="async";
        const name=document.createElement("strong");
        name.textContent=template.label;
        const detail=document.createElement("span");
        detail.textContent=template.detail+(selectionMode==="auto"&&selected?" · Recomendado":"");
        button.append(image,name,detail);
        templateGrid.append(button);
      }
      panel.append(templateGrid);
      const originalOption=document.createElement("button");
      originalOption.type="button";
      originalOption.className="product-image-studio__original-template";
      originalOption.dataset.imageStudioSelect="charcoal-gold";
      const originalSelected=selectionMode==="manual"&&selectedPreset==="charcoal-gold";
      originalOption.setAttribute("aria-pressed",String(originalSelected));
      originalOption.textContent="Carbón Premium · conservar escenario original";
      panel.append(originalOption);
      const autoOption=document.createElement("button");
      autoOption.type="button";
      autoOption.className="product-image-studio__auto-template";
      autoOption.dataset.imageStudioSelect="auto";
      autoOption.setAttribute("aria-pressed",String(selectionMode==="auto"));
      autoOption.textContent="Usar recomendación automática";
      panel.append(autoOption);
      const note=document.createElement("p");
      note.className="product-image-studio__note";
      note.textContent=item.studioError||item.studioNote||"Preparando recomendación…";
      panel.append(note);
      if(item.studioPreparing||item.studioBusy){
        const loading=document.createElement("p");loading.className="product-image-studio__loading";
        loading.textContent=item.studioPreparing?"Analizando el frasco…":"Preparando la composición…";
        panel.append(loading);
      }
      if(item.studioPreviewUrl&&item.studioSourcePreviewUrl){
        const previews=document.createElement("div");
        previews.className="product-image-studio__comparison";
        for(const entry of [
          {label:"ORIGINAL",src:item.studioSourcePreviewUrl,alt:"Fotografía original sin modificar"},
          {label:"PROPUESTA MAISON JB",src:item.studioPreviewUrl,alt:"Vista previa del fondo de estudio"},
        ]){
          const figure=document.createElement("figure");
          figure.className="product-image-studio__preview";
          const stage=document.createElement("div");stage.className="product-image-studio__stage";
          const preview=document.createElement("img");preview.src=entry.src;preview.alt=entry.alt;preview.loading="lazy";
          stage.append(preview);
          const label=document.createElement("figcaption");label.textContent=entry.label;
          figure.append(stage,label);previews.append(figure);
        }
        panel.append(previews);
      }
      const adjustment=document.createElement("div");
      adjustment.className="product-image-studio__adjustments";
      const controlsTitle=document.createElement("strong");
      controlsTitle.textContent="Ajustar el frasco";
      adjustment.append(controlsTitle);
      for(const control of [
        {key:"scale",label:"Tamaño del frasco",min:70,max:120,step:1,value:item.studioScalePercent??100,suffix:"%"},
        {key:"x",label:"Posición horizontal",min:-90,max:90,step:1,value:item.studioOffsetX??0,suffix:" px"},
        {key:"y",label:"Altura sobre la superficie",min:-30,max:30,step:1,value:item.studioOffsetY??0,suffix:" px"},
      ]){
        const field=document.createElement("label");
        field.className="product-image-studio__adjustment";
        const caption=document.createElement("span");
        caption.textContent=control.label;
        const value=document.createElement("output");
        value.textContent=String(control.value)+control.suffix;
        const range=document.createElement("input");
        range.type="range";range.min=String(control.min);range.max=String(control.max);
        range.step=String(control.step);range.value=String(control.value);
        range.dataset.imageStudioAdjust=control.key;
        if(control.key==="y"&&item.studioPreset==="charcoal-gold")range.disabled=true;
        range.setAttribute("aria-label",control.label);
        field.append(caption,value,range);
        adjustment.append(field);
      }
      panel.append(adjustment);
      if(item.studioPreviewUrl&&item.studioPreviewReady){
        const catalogPreview=document.createElement("figure");
        catalogPreview.className="product-image-studio__catalog";
        const catalogHeading=document.createElement("figcaption");
        catalogHeading.textContent="VISTA PREVIA EN CATÁLOGO";
        const catalogStage=document.createElement("div");
        catalogStage.className="product-visual has-image product-image-studio__catalog-stage";
        const catalogFrame=document.createElement("picture");
        catalogFrame.className="product-image-frame";
        const catalogImage=document.createElement("img");
        catalogImage.src=item.studioPreviewUrl;
        catalogImage.alt="Vista previa final de la fotografía en el catálogo público";
        catalogImage.width=1000;catalogImage.height=1000;
        catalogImage.loading="lazy";catalogImage.decoding="async";
        catalogFrame.append(catalogImage);
        catalogStage.append(catalogFrame);
        catalogPreview.append(catalogHeading,catalogStage);
        panel.append(catalogPreview);
      }
      const actions=document.createElement("div");
      actions.className="product-image-studio__actions";
      const toggle=document.createElement("button");
      toggle.type="button";
      toggle.textContent=item.previewStudio?"Ver original":"Ver resultado";
      toggle.dataset.imageStudioToggle="true";
      toggle.disabled=!item.studioPreviewUrl;
      const regenerate=document.createElement("button");
      regenerate.type="button";
      regenerate.textContent=item.studioPreviewUrl?"Regenerar variación":"Generar vista previa";
      regenerate.dataset.imageStudioGenerate="true";
      regenerate.disabled=!item.studioCutoutFile||item.studioBusy||item.studioPreparing;
      const apply=document.createElement("button");
      apply.type="button";
      apply.textContent=item.studioApplied?"Actualizar fondo":"Aplicar fondo";
      apply.dataset.imageStudioApply="true";
      apply.disabled=!item.studioPreviewReady||item.studioBusy||item.studioPreparing;
      const close=document.createElement("button");
      close.type="button";close.textContent="Cerrar";close.dataset.imageStudioClose="true";
      actions.append(toggle,regenerate,apply,close);
      panel.append(actions);
      const footnote=document.createElement("small");
      footnote.className="product-image-studio__footnote";
      footnote.textContent="Procesamiento local en este dispositivo. No usa IA externa ni sustituye el frasco. La foto original permanece en R2 hasta que guardés los cambios.";
      panel.append(footnote);
      card.append(panel);
    }
    gallery.append(card);
    void frameAdminProductImage(image,visual,{maxZoom:1}).catch(()=>null);
    if(item.uploadState)updateImageItemProgress(item);
  });
  updateImageUploadSummary();
}
async function deleteNewSessionImage(item){
  if(item.kind==="existing"&&item.transparentUploadedThisSession&&item.image?.key){
    await discardExistingTransparentVariant(item);
    return;
  }
  if(item.uploadedThisSession&&item.image?.key){
    const params=new URLSearchParams();
    if(item.image.originalKey)params.set("originalKey",item.image.originalKey);
    if(item.image.transparentKey)params.set("transparentKey",item.image.transparentKey);
    const suffix=params.size?"?"+params.toString():"";
    const result=await api("/api/admin/photos/"+encodeURIComponent(item.image.key)+suffix,{method:"DELETE"});
    if(!result?.success)throw new Error("No se pudo eliminar la fotografía temporal del almacenamiento.");
    item.uploadedThisSession=false;
  }
}
function removeImageItem(id){
  const index=editingImages.findIndex(item=>item.id===id);
  if(index<0)return;
  const [item]=editingImages.splice(index,1);
  item.cancelRequested=true;
  try{item.xhr?.abort();}catch{}
  const previewUrls=new Set([item.previewUrl,item.transparentPreviewUrl,item.studioPreviewUrl,item.studioSourcePreviewUrl,item.studioAppliedPreviewUrl].filter(Boolean));
  previewUrls.forEach(url=>URL.revokeObjectURL(url));
  renderImagePreview();
  void deleteNewSessionImage(item).catch(error=>{
    console.warn("Could not clean up a removed product photo:",error);
    message("#editor-message","La fotografía se retiró del editor, pero no se pudo limpiar del almacenamiento. "+(error?.message||""),true);
  });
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
      if(!editingImages.includes(item)){if(image?.key){
        const params=new URLSearchParams();
        if(image.originalKey)params.set("originalKey",image.originalKey);
        if(image.transparentKey)params.set("transparentKey",image.transparentKey);
        void api("/api/admin/photos/"+encodeURIComponent(image.key)+(params.size?"?"+params.toString():""),{method:"DELETE"}).catch(()=>null);
      }return {ok:false,cancelled:true};}
      item.kind="existing";item.image=image;item.uploadedThisSession=true;item.uploadState="done";item.uploadProgress=100;
      const previewUrls=new Set([item.previewUrl,item.transparentPreviewUrl,item.studioPreviewUrl,item.studioSourcePreviewUrl,item.studioAppliedPreviewUrl].filter(Boolean));
      previewUrls.forEach(url=>URL.revokeObjectURL(url));
      delete item.previewUrl;delete item.transparentPreviewUrl;delete item.studioPreviewUrl;delete item.studioSourcePreviewUrl;delete item.studioAppliedPreviewUrl;delete item.studioAppliedFile;
      delete item.studioFile;delete item.studioCutoutFile;delete item.file;delete item.optimizedFile;delete item.transparentFile;delete item.uploadError;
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
  const preparing=editingImages.filter(item=>item.kind==="new"&&item.preparationPromise).map(item=>item.preparationPromise);
  if(preparing.length)await Promise.all(preparing);
  const pending=editingImages.filter(item=>item.kind==="new"&&item.file);
  if(pending.length)await Promise.all(pending.map(item=>enqueueImageUpload(item,{retry:true})));
  const failed=editingImages.filter(item=>item.kind==="new"&&item.file);
  if(failed.length)throw new Error(failed.length+" fotografía(s) no se pudieron subir. Revisá el porcentaje y usá Reintentar subidas.");
  for(const item of editingImages.filter(entry=>entry.kind==="existing"&&entry.useTransparentBackground&&entry.transparentFile&&!entry.image?.transparentPath)){
    await uploadExistingTransparentVariant(item);
  }
  const roleOrder={primary:0,ambient:1,gallery:2};
  return editingImages.filter(item=>item.kind==="existing"&&item.image?.path)
    .map(item=>({...item.image,role:item.role||"gallery"}))
    .sort((a,b)=>(roleOrder[a.role]??2)-(roleOrder[b.role]??2));
}
async function discardNewProductImages(){
  const items=[...editingImages];
  editingImages=[];
  for(const item of items){
    item.cancelRequested=true;
    try{item.xhr?.abort();}catch{}
    const previewUrls=new Set([item.previewUrl,item.transparentPreviewUrl,item.studioPreviewUrl,item.studioSourcePreviewUrl,item.studioAppliedPreviewUrl].filter(Boolean));
    previewUrls.forEach(url=>URL.revokeObjectURL(url));
  }
  const cleanupResults=await Promise.allSettled(items.map(deleteNewSessionImage));
  const cleanupFailures=cleanupResults.filter(result=>result.status==="rejected").length;
  for(const job of imageUploadQueue.splice(0)){
    job.item.uploadState="cancelled";
    job.item.uploadPromise=null;
    job.resolve({ok:false,cancelled:true});
  }
  const imageInput=$("#product-images");
  if(imageInput)imageInput.value="";
  renderImagePreview();
  if(cleanupFailures){
    message("#admin-message",cleanupFailures+" fotografía(s) temporal(es) no se pudieron limpiar del almacenamiento.",true);
  }
}
function describeProductBackgroundRemovalFailure(candidate){
  const reason=String(candidate?.reason||"");
  if(reason==="background-coverage-out-of-range"&&Number(candidate.coverage)>0.92){
    return "La fotografía tiene demasiado espacio de fondo para separar el frasco con seguridad. Se conserva intacta la imagen original.";
  }
  if(reason==="foreground-fragmented"||reason==="foreground-not-isolated"){
    return "Algunas zonas claras del frasco se confunden con el fondo. No se aplicó el recorte para evitar borrar partes del producto; se conserva la fotografía original.";
  }
  if(reason==="background-not-uniform-light"){
    return "El fondo presenta variaciones de tono o iluminación que no permiten separarlo con seguridad. Se conserva intacta la fotografía original.";
  }
  if(reason==="background-coverage-out-of-range"){
    return "No se pudo confirmar suficiente fondo alrededor del producto para recortarlo con seguridad. Se conserva la fotografía original.";
  }
  return "No se pudo confirmar un recorte seguro ("+(reason||"motivo desconocido")+"). Se conserva intacta la fotografía original.";
}

async function prepareNewProductImage(item) {
  try {
    const optimized=await optimizeProductImageFile(item.file);
    if(!optimized?.file||optimized.file.size>5*1024*1024){
      throw new Error("La versión optimizada sigue superando 5 MB.");
    }
    item.optimizedFile=optimized;
    item.optimizationNote=optimized.optimized?"Optimizada WebP":"Calidad original conservada";
  } catch(error) {
    item.uploadState="failed";
    item.uploadStage="failed";
    item.uploadError=error instanceof Error?error.message:"No se pudo optimizar la fotografía.";
    item.backgroundRemovalNote=item.uploadError;
    if(editingImages.includes(item))renderImagePreview();
    return;
  }
  try {
    const candidate = await removeProductBackground(item.optimizedFile.file);
    if (candidate?.eligible && candidate.file) {
      item.transparentFile = candidate.file;
      item.transparentPreviewUrl = URL.createObjectURL(candidate.file);
      item.backgroundRemovalNote = "Fondo claro detectado · revisá el recorte antes de aplicarlo";
      item.useTransparentBackground = false;
    } else {
      item.backgroundRemovalNote = describeProductBackgroundRemovalFailure(candidate);
    }
  } catch {
    item.backgroundRemovalNote = "No se pudo analizar el fondo · se conserva la imagen";
  } finally {
    if (editingImages.includes(item)) {
      item.uploadState = "ready";
      item.uploadStage = "ready";
      renderImagePreview();
    }
  }
}

function handleProductImageSelection(files){
  const selected=[...files];
  if(!selected.length)return;
  if(editingImages.length+selected.length>MAX_PRODUCT_IMAGES){
    message("#editor-message","Podés guardar hasta 6 fotografías por producto. Quitá alguna antes de agregar más.",true);
    return;
  }
  const acceptedTypes=["image/jpeg","image/png","image/webp","image/avif"];
  const invalid=selected.find(file=>!acceptedTypes.includes(file.type)||file.size<1||file.size>12*1024*1024);
  if(invalid){
    message("#editor-message",!acceptedTypes.includes(invalid.type)
      ?"Formato no compatible en "+invalid.name+". Usá JPG, PNG, WebP o AVIF."
      :" "+invalid.name+" supera el máximo de 12 MB antes de optimizar o está vacío.",true);
    return;
  }
  const added=selected.map((file,index)=>({
    id:crypto.randomUUID(),kind:"new",file,name:file.name,
    role:editingImages.length+index===0?"primary":editingImages.length+index===1?"ambient":"gallery",
    previewUrl:URL.createObjectURL(file),uploadState:"processing-background",uploadStage:"processing",uploadProgress:0,
  }));
  editingImages.push(...added);
  renderImagePreview();
  let preparationQueue=Promise.resolve();
  added.forEach(item=>{
    preparationQueue=preparationQueue.then(()=>prepareNewProductImage(item));
    item.preparationPromise=preparationQueue;
  });
}

async function verifySession() {
  if (API_NOT_CONFIGURED) {
    showLogin();
    $("#login-form").querySelectorAll("input,button").forEach(control => { control.disabled = true; });
    message("#login-message",API_SETUP_MESSAGE,true);
    return;
  }
  const existingToken = readAdminSessionToken();
  if (existingToken) {
    try {
      const result = await api("/api/auth/me", { timeoutMs: 10000 });
      if (result.user) { showDashboard(); await refresh(); return; }
    } catch (error) {
      console.error("Admin session initialization failed:", error instanceof Error ? error.message : String(error));
      if (error?.status === 401) clearAdminSessionToken();
      else {
        showLogin();
        message("#login-message", error instanceof Error ? error.message : "No se pudo validar la sesión. Revisá tu conexión.", true);
        return;
      }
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
function buildStorefrontSettingsPayload(overrides = {}) {
  const current=data.settings?.storefront||{};
  const campaignId=$("#storefront-campaign")?.value||current.campaignId||"none";
  const startsInput=$("#storefront-campaign-start")?.value||"";
  const endsInput=$("#storefront-campaign-end")?.value||"";
  const heroProductIds=Array.isArray(overrides.heroProductIds)?overrides.heroProductIds:
    Array.isArray(current.heroProductIds)?current.heroProductIds:[];
  return {
    template:$("#storefront-template")?.value||current.template||"luxury",
    campaignId,
    customCampaignName:$("#storefront-custom-campaign-name")?.value.trim()??current.customCampaignName??"",
    campaignEnabled:campaignId!=="none"&&Boolean($("#storefront-campaign-enabled")?.checked),
    startsAt:campaignId!=="none"?fromDateTimeLocal(startsInput||toDateTimeLocal(current.startsAt)):null,
    endsAt:campaignId!=="none"?fromDateTimeLocal(endsInput||toDateTimeLocal(current.endsAt)):null,
    curatedCollections:Array.isArray(current.curatedCollections)?current.curatedCollections:[],
    heroCarouselEnabled:typeof overrides.heroCarouselEnabled==="boolean"?overrides.heroCarouselEnabled:Boolean($("#storefront-hero-carousel-enabled")?.checked),
    heroProductIds,
    heroCarouselMode:$("#storefront-hero-carousel-mode")?.value||current.heroCarouselMode||"manual",
    heroCarouselIntervalSeconds:Number($("#storefront-hero-carousel-interval")?.value||current.heroCarouselIntervalSeconds||4),
  };
}
async function saveHeroProductSelection(productId, action) {
  const current=data.settings?.storefront||{};
  const ids=Array.isArray(current.heroProductIds)?current.heroProductIds.map(String):[];
  const id=String(productId||"");
  const product=data.products?.find(item=>String(item.id)===id);
  if(!id||!product)return;
  let next=ids;
  if(action==="add"){
    if(ids.includes(id))return;
    if(!["active","published"].includes(String(product.status||"").toLowerCase())){
      message("#product-list-summary","Solo se pueden añadir productos publicados al hero.",true);return;
    }
    const hasPhoto=Array.isArray(product.images)&&product.images.some(image=>typeof image==="string"?Boolean(image.trim()):Boolean(image?.path||image?.transparentPath));
    if(!hasPhoto){message("#product-list-summary","Añadí primero una fotografía al producto para incluirlo en el hero.",true);return;}
    if(ids.length>=8){message("#product-list-summary","El carrusel admite un máximo de 8 productos.",true);return;}
    next=[...ids,id];
  }else if(action==="remove"){
    next=ids.filter(item=>item!==id);
  }else return;
  const button=$("#products-table [data-hero-carousel][data-product-id='"+CSS.escape(id)+"']");
  if(button)button.disabled=true;
  try{
    const payload=buildStorefrontSettingsPayload({heroProductIds:next});
    await api("/api/admin/storefront-settings",{method:"PUT",body:JSON.stringify(payload)});
    await refresh();
    message("#product-list-summary",action==="add"?"Perfume añadido al carrusel principal.":"Perfume retirado del carrusel. La ficha y sus fotografías se conservaron.");
  }catch(error){
    message("#product-list-summary",error.message,true);
    if(button)button.disabled=false;
  }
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
  const ranges=data.settings?.fragrancePriceRanges||{};
  for(const family of ["arabes","designers","niche"]){
    for(const bound of ["base","minimum","maximum"]){
      const input=$("#range-"+family+"-"+bound);
      if(input)input.value=ranges[family]?.[bound]==null?"":String(ranges[family][bound]);
    }
  }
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
      button.classList.add(...String(className).split(/\s+/u).filter(Boolean));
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
function renderHeroCarouselSelection() {
  const settings=data.settings?.storefront||{};
  const ids=Array.isArray(settings.heroProductIds)?settings.heroProductIds:[];
  const names=new Map((data.products||[]).map(product=>[String(product.id),String(product.name||"Producto")]));
  const summary=$("#hero-carousel-selection-summary");
  if(summary)summary.textContent=ids.length
    ? ids.map((id,index)=>(index+1)+". "+(names.get(String(id))||"Producto no disponible")).join(" · ")+" ("+ids.length+"/8)"
    : "No hay perfumes seleccionados para el carrusel.";
}
function renderStorefrontSettings() {
  const settings = data.settings?.storefront || {
    template: "luxury", campaignId: "none", customCampaignName: "",
    campaignEnabled: false, startsAt: null, endsAt: null, curatedCollections: [],
    heroCarouselEnabled:false, heroProductIds:[], heroCarouselMode:"manual", heroCarouselIntervalSeconds:4,
  };
  $("#storefront-template").value = settings.template || "luxury";
  $("#storefront-campaign").value = settings.campaignId || "none";
  $("#storefront-custom-campaign-name").value = settings.customCampaignName || "";
  $("#storefront-campaign-enabled").checked = settings.campaignEnabled === true;
  $("#storefront-campaign-start").value = toDateTimeLocal(settings.startsAt);
  $("#storefront-campaign-end").value = toDateTimeLocal(settings.endsAt);
  const heroToggle=$("#storefront-hero-carousel-enabled");
  if(heroToggle)heroToggle.checked=settings.heroCarouselEnabled===true;
  const heroMode=$("#storefront-hero-carousel-mode");
  if(heroMode)heroMode.value=["manual","automatic","intelligent"].includes(settings.heroCarouselMode)?settings.heroCarouselMode:"manual";
  const heroInterval=$("#storefront-hero-carousel-interval");
  if(heroInterval){
    heroInterval.value=String(Number.isInteger(settings.heroCarouselIntervalSeconds)?settings.heroCarouselIntervalSeconds:4);
    heroInterval.disabled=heroMode?.value!=="automatic";
  }
  renderCuratedCollections();
  renderHeroCarouselSelection();
  syncStorefrontCampaignFields();
}
async function refresh() {
  const result=await api("/api/admin/bootstrap-data",{timeoutMs:15000});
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
  const supplierOptions=currencies.map(item=>'<option value="'+escapeHtml(item.code)+'">'+escapeHtml(getCurrencySymbol(item.code)+' · '+item.name)+'</option>').join("");
  const purchaseOptions=currencies.map(item=>'<option value="'+escapeHtml(item.code)+'">'+escapeHtml(getCurrencySymbol(item.code))+'</option>').join("");
  if(select){
    select.innerHTML='<option value="">Elegir opción</option>'+supplierOptions;
    select.value=currencies.some(item=>item.code===selected)?selected:"";
  }
  if(purchaseCurrency){
    purchaseCurrency.innerHTML='<option value="">Elegir opción</option>'+purchaseOptions;
    purchaseCurrency.value=currencies.some(item=>item.code===selected)?selected:"";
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
  const canWriteProcurement=$("#dashboard")?.dataset.canWriteProcurement==="true";
  host.innerHTML=visible.map(item=>'<li class="supplier-list-item"><span class="supplier-list-copy"><strong>'+escapeHtml(item.name)+'</strong><small>'+escapeHtml(typeLabels[item.supplierType]||"Otro")+' · '+escapeHtml([item.city,item.country].filter(Boolean).join(", ")||"Ubicación no indicada")+'</small><small>'+escapeHtml(item.phone||item.email||"Sin contacto")+' · '+Number(item.purchaseCount||0)+' compras</small></span><span class="supplier-list-actions"><button type="button" data-supplier-profile="'+escapeHtml(item.id)+'">Expediente</button>'+(canWriteProcurement?'<button type="button" data-supplier-edit="'+escapeHtml(item.id)+'">Editar</button><button type="button" data-supplier-toggle="'+escapeHtml(item.id)+'" data-active="'+(item.isActive?"false":"true")+'">'+(item.isActive?"Desactivar":"Activar")+'</button>':"")+'</span></li>').join("")||'<li class="muted">No hay proveedores que coincidan.</li>';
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
function syncPurchaseLineMode() {
  const mode=$("#purchase-line-mode")?.value||"existing";
  const existingField=$("#purchase-existing-product-field");
  const newField=$("#purchase-new-product-field");
  const product=$("#purchase-product");
  const newName=$("#purchase-new-product-name");
  if(existingField)existingField.hidden=mode!=="existing";
  if(newField)newField.hidden=mode!=="new";
  if(product)product.required=mode==="existing";
  if(newName)newName.required=mode==="new";
}
function renderPurchaseCart() {
  const host=$("#purchase-cart-items");if(!host)return;
  const currency=$("#purchase-currency")?.value||"NIO";
  const subtotal=purchaseCart.reduce((sum,item)=>sum+item.unitCost*item.quantity,0);
  const discount=Math.max(0,Number($("#purchase-discount")?.value)||0);
  const total=Math.max(0,subtotal-discount);
  const count=$("#purchase-cart-count");if(count)count.textContent=purchaseCart.length+" líneas";
  host.innerHTML=purchaseCart.map(item=>{
    const key=String(item.lineId||item.productId||"");
    const provisional=item.productId?"":'<small>Pendiente de registrar en catálogo</small>';
    return '<li><span><strong>'+escapeHtml(item.productName)+'</strong>'+provisional+'<small>'+item.quantity+' × '+formatMoney(item.unitCost,currency)+'</small></span><strong>'+formatMoney(item.quantity*item.unitCost,currency)+'</strong><button type="button" data-purchase-remove="'+escapeHtml(key)+'" aria-label="Quitar '+escapeHtml(item.productName)+'">Quitar</button></li>';
  }).join("")||'<li class="muted">Agregá los productos de la compra.</li>';
  host.querySelectorAll("[data-purchase-remove]").forEach(button=>button.addEventListener("click",()=>{
    const key=button.dataset.purchaseRemove;
    purchaseCart=purchaseCart.filter(item=>String(item.lineId||item.productId||"")!==key);
    renderPurchaseCart();
  }));
  $("#purchase-subtotal").textContent=purchaseCart.length?formatMoney(subtotal,currency):"—";
  $("#purchase-discount-preview").textContent=purchaseCart.length?formatMoney(discount,currency):"—";
  $("#purchase-total").textContent=purchaseCart.length?formatMoney(total,currency):"—";
  const converted=convertPurchaseAmount(total,String(currency).toUpperCase());
  $("#purchase-base-total").textContent=purchaseCart.length&&converted!==null?formatMoney(converted,data.currencySettings?.baseCurrency||"NIO"):(purchaseCart.length?"Tasa pendiente":"—");
  renderPurchaseFxSummary();
  const payment=$("#purchase-initial-payment");
  if(payment){payment.max=String(total);if(Number(payment.value)>total)payment.value=String(total);}
  syncPurchaseStatusControls();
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
  if(!supplier){currency.disabled=false;currency.value="";syncPurchaseProductOptions();renderPurchaseCart();return;}
  currency.value=supplier.currencyCode;
  currency.disabled=true;
  syncPurchaseProductOptions();
  renderPurchaseCart();
}
function renderPurchases() {
  const host=$("#purchase-history-table");
  if(!host)return;
  const canReadProcurement=$("#dashboard")?.dataset.canReadProcurement==="true";
  const canWriteInventory=$("#dashboard")?.dataset.canWriteInventory==="true";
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
  const table=$("#purchase-history-table")?.closest("table");
  if(table){
    table.querySelectorAll("thead th").forEach((cell,index)=>{
      if([3,4,5].includes(index))cell.hidden=!canReadProcurement;
    });
  }
  const payableHost=$("#purchase-payables-summary");
  if(payableHost){
    payableHost.hidden=!canReadProcurement;
    if(canReadProcurement){
      const balances=new Map();
      for(const purchase of pendingPurchases){
        if(Number(purchase.balance)>0)balances.set(purchase.currency,(balances.get(purchase.currency)||0)+Number(purchase.balance));
      }
      payableHost.innerHTML=[...balances.entries()].sort(([a],[b])=>a.localeCompare(b)).map(([currency,balance])=>'<article><span>Por pagar · '+escapeHtml(getCurrencySymbol(currency))+'</span><strong>'+formatMoney(balance,currency)+'</strong></article>').join("")||'<p class="muted">No hay saldos pendientes con proveedores.</p>';
    }else{
      payableHost.replaceChildren();
    }
  }
  host.innerHTML=visiblePurchases.map(item=>{
    const detail=(item.items||[]).map(line=>escapeHtml(line.productName)+" × "+Number(line.quantity)+(!String(line.productId||"").trim()?" · pendiente de catálogo":"")).join(", ");
    const statusLabel=item.status==="reserved"?"Apartada · pendiente de retiro":"Recibida · stock ingresado";
    const paymentStatusLabel=canReadProcurement
      ?'<small class="purchase-status">'+(Number(item.balance)>0?"Saldo pendiente":"Liquidada")+'</small>'
      :"";
    const conversion=canReadProcurement
      ?(item.baseCurrency&&item.baseCurrency!==item.currency
        ?'<small class="purchase-fx-history">Inventario: '+formatMoney(item.baseTotal,item.baseCurrency)+' · Tasa '+Number(item.exchangeRate).toLocaleString("es-NI",{maximumFractionDigits:10})+'</small>'
        :'<small class="purchase-fx-history">Inventario en '+escapeHtml(getCurrencySymbol(item.baseCurrency||item.currency))+'</small>')
      :"";
    const receiveAction=canWriteInventory&&item.status==="reserved"
      ?'<button type="button" class="button button-outline purchase-receive-open" data-purchase-receive="'+escapeHtml(item.id)+'">Registrar recepción</button>'
      :"";
    const canWriteProcurement=$("#dashboard")?.dataset.canWriteProcurement==="true";
    const paymentAction=canReadProcurement
      ?'<button type="button" class="button button-outline purchase-payment-open" data-purchase-payment="'+escapeHtml(item.id)+'">'+(canWriteProcurement&&Number(item.balance)>0?"Registrar abono":"Ver pagos")+'</button>'
      :"";
    const financialCells=canReadProcurement
      ?'<td data-label="Total">'+formatMoney(item.total,item.currency)+'</td><td data-label="Pagado">'+formatMoney(item.paid,item.currency)+'</td><td data-label="Pendiente">'+formatMoney(item.balance,item.currency)+'</td>'
      :'<td hidden>—</td><td hidden>—</td><td hidden>—</td>';
    const invoiceReference=item.invoiceNumber?'<small class="purchase-invoice-number">Factura: '+escapeHtml(item.invoiceNumber)+'</small>':"";
    return '<tr><td data-label="Fecha">'+escapeHtml(item.purchasedAt||"—")+'</td><td data-label="Proveedor">'+escapeHtml(item.supplierName||"—")+'</td><td data-label="Detalle">'+invoiceReference+detail+'<small class="purchase-status">'+escapeHtml(statusLabel)+'</small>'+paymentStatusLabel+conversion+'</td>'+financialCells+'<td data-label="Acciones"><div class="purchase-history-actions">'+receiveAction+paymentAction+'</div></td></tr>';
  }).join("")||'<tr><td colspan="7" class="muted">'+(isPendingView?"No hay cuentas pendientes de pago.":"Todavía no hay compras registradas.")+'</td></tr>';
  host.querySelectorAll("[data-purchase-payment]").forEach(button=>button.addEventListener("click",()=>void openPurchasePayment(button.dataset.purchasePayment)));
  host.querySelectorAll("[data-purchase-receive]").forEach(button=>button.addEventListener("click",()=>void openPurchaseReceive(button.dataset.purchaseReceive)));
}
async function refreshProcurement() {
  const dashboard=$("#dashboard");
  const canReadProcurement=dashboard?.dataset.canReadProcurement==="true";
  const canReadInventory=dashboard?.dataset.canReadInventory==="true";
  const [supplierResult,purchaseResult,pendingResult]=await Promise.all([
    canReadProcurement?api("/api/admin/suppliers"):Promise.resolve({suppliers:[]}),
    canReadInventory?api("/api/admin/purchases?limit=100"):Promise.resolve({purchases:[]}),
    canReadProcurement?api("/api/admin/purchases?pendingOnly=true&limit=200"):Promise.resolve({purchases:[]}),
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
  if(canReadProcurement){
    supplierCurrencyOptions($("#supplier-id")?.value?($("#supplier-currency")?.value||""):"");
    renderSuppliers();
  }
  if(canReadInventory) renderPurchases();
  syncPurchaseSupplier();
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
  const returnFocus=document.activeElement;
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
    openAdminInlineOperation(dialog,{opener:returnFocus});
  }catch(error){message("#supplier-message",error.message,true);}
}
async function openPurchaseReceive(id) {
  const returnFocus=document.activeElement;
  const order=[...purchases,...pendingPurchases].find(item=>String(item.id)===String(id));
  if(!order||order.status!=="reserved")return;
  activePurchaseId=String(order.id);
  const lines=(order.items||[]);
  const unlinkedCount=lines.filter(item=>!String(item.productId||"").trim()).length;
  $("#purchase-receive-title").textContent="Recibir · "+order.supplierName;
  $("#purchase-receive-summary").textContent="Compra "+(order.invoiceNumber||"sin factura")+" · "+lines.map(item=>item.productName+" × "+Number(item.quantity)).join(", ")+".";
  const host=$("#purchase-receive-items");
  if(host){
    const productOptions='<option value="">Seleccionar ficha del catálogo</option>'+(data.products||[]).map(product=>'<option value="'+escapeHtml(product.id)+'">'+escapeHtml(product.name)+'</option>').join("");
    host.innerHTML=lines.map(item=>{
      const linked=String(item.productId||"").trim();
      if(linked)return '<article class="purchase-receive-item"><strong>'+escapeHtml(item.productName)+'</strong><small>Ya vinculado al catálogo · '+Number(item.quantity)+' unidades</small></article>';
      return '<article class="purchase-receive-item"><label>'+escapeHtml(item.productName)+' · '+Number(item.quantity)+' unidades<select required data-purchase-link-item="'+escapeHtml(item.id)+'">'+productOptions+'</select></label><small>Pendiente de vincular. Si aún no existe, registralo primero en Catálogo.</small></article>';
    }).join("");
  }
  $("#purchase-receive-submit").textContent=unlinkedCount?"Vincular y confirmar recepción":"Confirmar recepción e ingresar stock";
  setDayFirstDateInputValue($("#purchase-receive-date"),currentLocalDate());
  $("#purchase-receive-message").textContent="";
  const dialog=$("#purchase-receive-dialog");
  openAdminInlineOperation(dialog,{opener:returnFocus});
}
async function openPurchasePayment(id) {
  if($("#dashboard")?.dataset.canReadProcurement!=="true")return;
  const returnFocus=document.activeElement;
  const order=[...purchases,...pendingPurchases].find(item=>String(item.id)===String(id));if(!order)return;
  activePurchaseId=String(order.id);
  $("#purchase-payment-title").textContent="Abonos · "+order.supplierName;
  $("#purchase-payment-summary").textContent="Total "+formatMoney(order.total,order.currency)+" · Pendiente "+formatMoney(order.balance,order.currency);
  $("#purchase-payment-amount").max=String(order.balance);$("#purchase-payment-amount").value="";
  $("#purchase-payment-kind").value=order.status==="reserved"?"pickup":"installment";
  $("#purchase-payment-form").hidden=Number(order.balance)<=0 || $("#dashboard")?.dataset.canWriteProcurement!=="true";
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
    openAdminInlineOperation(dialog,{opener:returnFocus});
  }catch(error){message("#purchase-payment-message",error.message,true);}
}
function syncPurchaseStatusControls() {
  const hasUnlinkedItems=purchaseCart.some(item=>!String(item.productId||"").trim());
  const statusSelect=$("#purchase-status");
  const receivedOption=statusSelect?.querySelector('option[value="received"]');
  if(receivedOption)receivedOption.disabled=hasUnlinkedItems;
  if(hasUnlinkedItems&&statusSelect)statusSelect.value="reserved";
  const status=String(statusSelect?.value||"received");
  const kind=$("#purchase-initial-payment-kind");
  if(kind&&kind.dataset.touched!=="true")kind.value=status==="reserved"?"reservation":"installment";
  const submit=$("#purchase-submit");
  if(submit)submit.textContent=hasUnlinkedItems?"Registrar pedido pendiente":status==="reserved"?"Registrar apartado":"Registrar compra y entrada de stock";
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
  $("#purchase-line-mode")?.addEventListener("change",()=>{
    syncPurchaseLineMode();
    if($("#purchase-line-mode").value==="new")$("#purchase-new-product-name")?.focus();
    else $("#purchase-product")?.focus();
  });
  $("#purchase-add-item").addEventListener("click",()=>{
    const mode=$("#purchase-line-mode")?.value||"existing";
    const productId=mode==="existing"?$("#purchase-product").value:"";
    const product=mode==="existing"?data.products.find(item=>String(item.id)===String(productId)):null;
    const productName=mode==="new"?String($("#purchase-new-product-name")?.value||"").trim().replace(/\s+/gu," "):String(product?.name||"");
    const quantity=Number($("#purchase-quantity").value),unitCost=Number($("#purchase-unit-cost").value);
    if((mode==="existing"&&!product)||(mode==="new"&&(productName.length<2||productName.length>140))||
       !Number.isSafeInteger(quantity)||quantity<1||quantity>100000||!Number.isFinite(unitCost)||unitCost<0){
      message("#purchase-message","Revisá el origen, nombre del producto, cantidad y costo unitario.",true);return;
    }
    const existing=mode==="existing"?purchaseCart.find(item=>String(item.productId)===String(productId)):null;
    if(existing){existing.quantity+=quantity;existing.unitCost=unitCost;}
    else purchaseCart.push({
      lineId:"purchase-line-"+globalThis.crypto.randomUUID(),
      productId:product?String(product.id):null,productName,quantity,unitCost,
    });
    $("#purchase-quantity").value="1";
    if(mode==="new")$("#purchase-new-product-name").value="";
    renderPurchaseCart();
    message("#purchase-message",mode==="new"?productName+" añadido como línea provisional.":productName+" añadido a la compra.");
  });
  purchaseForm.addEventListener("submit",async event=>{
    event.preventDefault();
    if(!purchaseCart.length){message("#purchase-message","Agregá al menos un producto a la compra.",true);return;}
    const selectedCurrency=String($("#purchase-currency").value||"").toUpperCase();
    if(purchaseConversion(selectedCurrency)===null){message("#purchase-message","Configurá la tasa $/C$ en Ajustes antes de registrar esta compra.",true);return;}
    const button=$("#purchase-submit");button.disabled=true;
    const payload={
      supplierId:$("#purchase-supplier").value,currency:$("#purchase-currency").value,
      status:$("#purchase-status").value,initialPaymentKind:$("#purchase-initial-payment-kind").value,
      purchasedAt:readDayFirstDateInputValue($("#purchase-date")),invoiceNumber:$("#purchase-invoice").value,
      items:purchaseCart.map(item=>({productId:item.productId,productName:item.productName,quantity:item.quantity,unitCost:item.unitCost})),
      discount:Number($("#purchase-discount").value||0),initialPayment:Number($("#purchase-initial-payment").value||0),
      paymentMethod:$("#purchase-initial-payment-method").value,
      bankAccountId:$("#purchase-initial-payment-bank-account")?.value||null,
      dueDate:readDayFirstDateInputValue($("#purchase-due-date")),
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
      syncPurchaseLineMode();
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
        body:JSON.stringify({
          receivedAt:readDayFirstDateInputValue($("#purchase-receive-date")),
          productLinks:Array.from($("#purchase-receive-items")?.querySelectorAll("[data-purchase-link-item]")||[]).map(select=>({
            purchaseItemId:select.dataset.purchaseLinkItem,productId:select.value
          }))
        })
      });
      if(!result.success||!result.purchase||result.purchase.status!=="received")throw new Error("La API no confirmó la recepción.");
      closeAdminInlineOperation($("#purchase-receive-dialog"));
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
        paidAt:readDayFirstDateInputValue($("#purchase-payment-date")),paymentMethod:$("#purchase-payment-method").value,
        bankAccountId:$("#purchase-payment-bank-account")?.value||null
      })});
      if(!result.success)throw new Error("La API no confirmó el abono.");
      closeAdminInlineOperation($("#purchase-payment-dialog"));await refreshProcurement();
      message("#purchase-message","Abono registrado. La cuenta pendiente se actualizó.");
    }catch(error){message("#purchase-payment-message",error.message,true);}
    finally{button.disabled=false;}
  });
  $("#supplier-profile-close").addEventListener("click",()=>closeAdminInlineOperation($("#supplier-profile-dialog")));
  $("#purchase-payment-close").addEventListener("click",()=>closeAdminInlineOperation($("#purchase-payment-dialog")));
  $("#purchase-receive-close").addEventListener("click",()=>closeAdminInlineOperation($("#purchase-receive-dialog")));
  setDayFirstDateInputValue($("#purchase-date"),currentLocalDate());
  $("#purchase-quantity").value="1";
  $("#purchase-discount").value="0";$("#purchase-initial-payment").value="0";
  supplierCurrencyOptions();
  syncPurchaseLineMode();syncPurchaseStatusControls();renderPurchaseCart();
  const loadForPurchasesRoute=()=>{
    const dashboard=$("#dashboard");
    if(dashboard?.dataset.adminPermissionsReady!=="true") return;
    if(dashboard?.dataset.activeRoute==="purchases") {
      void refreshProcurement().catch(error=>{
        const host=$("#suppliers-list-summary");
        if(host)host.textContent=error?.message||"No se pudieron cargar las compras.";
      });
    }
  };
  $("#dashboard")?.addEventListener("jb:admin-route-change",event=>{
    if(event.detail?.route==="purchases") loadForPurchasesRoute();
  });
  $("#dashboard")?.addEventListener("jb:admin-session-ready",loadForPurchasesRoute);
  $("#dashboard")?.addEventListener("jb:admin-permissions-ready",loadForPurchasesRoute);
  loadForPurchasesRoute();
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
    " unidades por público objetivo. " + description + ".";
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
function getProductOlfactoryFamilyValues(value){
  const values=Array.isArray(value)?value:[value];
  return values.map(item=>String(item??"").trim()).filter(Boolean);
}
function syncProductOlfactoryFamilyFilter(){
  const select=$("#product-olfactory-family-filter");
  if(!select)return;
  const selected=normalizeProductSearch(select.value);
  const families=new Map();
  (data.products||[]).forEach(product=>{
    getProductOlfactoryFamilyValues(product.attributes?.olfactoryFamily).forEach(value=>{
      const key=normalizeProductSearch(value);
      if(key&&!families.has(key))families.set(key,value);
    });
  });
  const collator=new Intl.Collator("es-NI",{sensitivity:"base",numeric:true});
  const options=[...families.entries()].sort((a,b)=>collator.compare(a[1],b[1]))
    .map(([key,label])=>new Option(label,key));
  select.replaceChildren(new Option("Todas","all"),...options);
  select.value=families.has(selected)?selected:"all";
}
function getVisibleProducts(){
  const query=normalizeProductSearch($("#product-search")?.value||"");
  const stockFilter=$("#product-stock-filter")?.value||"all";
  const statusFilter=$("#product-status-filter")?.value||"all";
  const familyFilter=normalizeProductSearch($("#product-olfactory-family-filter")?.value||"all");
  const sort=$("#product-sort")?.value||"name-asc";
  const threshold=Math.max(1,Number(data.settings?.stockLowThreshold)||3);
  const collator=new Intl.Collator("es-NI",{sensitivity:"base",numeric:true});
  const filtered=data.products.filter(product=>{
    const stock=Math.max(0,Number(product.stockQuantity)||0);
    if(statusFilter!=="all"&&product.status!==statusFilter)return false;
    if(stockFilter==="available"&&stock<=0)return false;
    if(stockFilter==="low"&&(stock<=0||stock>threshold))return false;
    if(stockFilter==="out"&&stock>0)return false;
    const familyValues=getProductOlfactoryFamilyValues(product.attributes?.olfactoryFamily);
    if(familyFilter!=="all"&&!familyValues.some(value=>normalizeProductSearch(value)===familyFilter))return false;
    if(query){
      const fragranceSearchKeys=[
        "classification","commercialFamily","brand","inspiredBy","inspiredBrand",
        "concentration","volumeMl","audience","olfactoryFamily","aromaticProfiles",
        "topNotes","heartNotes","baseNotes","characterTraits","intensityLevel",
        "projectionLevel","sillageLevel","timesOfDay","climateTags","aroma"
      ];
      const fragranceSearchValues=fragranceSearchKeys.flatMap(key=>{
        const value=product.attributes?.[key];
        return Array.isArray(value)?value:[value];
      });
      const searchText=[
        product.name,product.sku,product.slug,product.attributes?.brand,
        product.productType,getProductTypeLabel(product.productType),
        ...fragranceSearchValues
      ].map(normalizeProductSearch).join(" ");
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
  syncProductOlfactoryFamilyFilter();
  const visibleProducts=getVisibleProducts();
  const heroProductIds=Array.isArray(data.settings?.storefront?.heroProductIds)?data.settings.storefront.heroProductIds.map(String):[];
  const summary=$("#product-list-summary");
  if(summary){
    summary.textContent=data.products.length
      ? "Mostrando "+visibleProducts.length.toLocaleString("es-NI")+" de "+data.products.length.toLocaleString("es-NI")+" productos"
      : "Todavía no hay productos registrados.";
  }
  const tableBody=$("#products-table");
  const rows=visibleProducts.map(product=>{
    const row=document.createElement("tr");
    const stock=Math.max(0,Number(product.stockQuantity)||0);
    const threshold=Math.max(1,Number(data.settings?.stockLowThreshold)||3);
    const stockClass=stock===0?"is-out":stock<=threshold?"is-low":"is-ok";
    const stockLabel=stock===0?"Agotado":stock<=threshold?"Stock bajo":"En stock";
    const productCell=document.createElement("td");
    productCell.setAttribute("data-label","Producto");
    const identity=document.createElement("div");
    identity.className="product-list-identity";
    const firstImage=Array.isArray(product.images)?product.images[0]:"";
    const photoUrl=firstImage?imageItemSource(firstImage):"";
    let image;
    if(photoUrl){
      image=document.createElement("img");
      image.className="product-list-thumbnail";
      image.dataset.productImage="";
      image.alt="";
      image.loading="lazy";
      image.src=photoUrl;
      image.addEventListener("error",()=>{
        const placeholder=document.createElement("span");
        placeholder.className="product-list-thumbnail is-placeholder";
        placeholder.setAttribute("aria-hidden","true");
        placeholder.textContent="JB";
        image.replaceWith(placeholder);
      },{once:true});
    }else{
      image=document.createElement("span");
      image.className="product-list-thumbnail is-placeholder";
      image.setAttribute("aria-hidden","true");
      image.textContent="JB";
    }
    identity.append(image);
    const copy=document.createElement("span");
    copy.className="product-list-copy";
    const title=document.createElement("strong");
    title.textContent=String(product.name||"Producto sin nombre");
    copy.append(title);
    if(product.isFeatured){
      const featured=document.createElement("span");
      featured.className="pill-status featured";
      featured.textContent="Destacado";
      copy.append(featured);
    }
    const sku=document.createElement("small");
    sku.textContent=String(product.sku||product.slug||"Sin SKU");
    copy.append(sku);
    const type=document.createElement("small");
    type.setAttribute("data-label","Tipo");
    type.className="product-list-type";
    type.textContent=getProductTypeLabel(product.productType);
    copy.append(type);
    const familyValue=product.attributes?.commercialFamily||product.attributes?.olfactoryFamily||"";
    if(familyValue){
      const family=document.createElement("small");
      family.textContent=String(familyValue);
      copy.append(family);
    }
    const economics=getProductUnitEconomics(product);
    const economicsDetails=document.createElement("details");
    economicsDetails.className="product-row-details";
    const economicsSummary=document.createElement("summary");
    economicsSummary.textContent="Más datos";
    economicsDetails.append(economicsSummary);
    const economicsValues=document.createElement("div");
    economicsValues.className="product-row-details__values";
    const profit=document.createElement("span");
    profit.setAttribute("data-label","Ganancia / unidad");
    profit.textContent="Ganancia / unidad: "+formatMoney(economics.unitProfit,economics.currency);
    const margin=document.createElement("span");
    margin.setAttribute("data-label","Margen bruto");
    margin.textContent="Margen bruto: "+(economics.grossMargin===null?"—":new Intl.NumberFormat("es-NI",{style:"percent",minimumFractionDigits:1,maximumFractionDigits:1}).format(economics.grossMargin));
    economicsValues.append(profit,margin);
    economicsDetails.append(economicsValues);
    copy.append(economicsDetails);
    identity.append(copy);
    productCell.append(identity);
    const priceCell=document.createElement("td");
    priceCell.setAttribute("data-label","Precio");
    priceCell.textContent=formatPrices(product);
    const stockCell=document.createElement("td");
    stockCell.setAttribute("data-label","Stock");
    const stockValue=document.createElement("span");
    stockValue.className="product-stock-value";
    stockValue.textContent=stock.toLocaleString("es-NI");
    const stockState=document.createElement("span");
    stockState.className="product-stock-state "+stockClass;
    stockState.textContent=stockLabel;
    stockCell.append(stockValue,stockState);
    const statusCell=document.createElement("td");
    statusCell.setAttribute("data-label","Estado");
    const published=String(product.status||"").toLowerCase()==="published";
    const status=document.createElement("span");
    status.className="pill-status "+(published?"published":"");
    status.textContent=published?"Publicado":product.status==="inactive"?"No publicado":"Borrador";
    statusCell.append(status);
    const actionsCell=document.createElement("td");
    actionsCell.setAttribute("data-label","Acciones");
    const actions=document.createElement("div");
    actions.className="table-actions";
    const edit=document.createElement("button");
    edit.className="product-row-edit";
    edit.type="button";
    edit.setAttribute("data-edit",String(product.id));
    edit.textContent="Editar";
    actions.append(edit);
    const secondary=document.createElement("details");
    secondary.className="product-row-actions";
    const secondarySummary=document.createElement("summary");
    secondarySummary.textContent="Más";
    const secondaryMenu=document.createElement("div");
    secondaryMenu.className="product-row-actions__menu";
    const inHero=heroProductIds.includes(String(product.id));
    const productPublished=["active","published"].includes(String(product.status||"").toLowerCase());
    const hasPhoto=Array.isArray(product.images)&&product.images.some(item=>typeof item==="string"?Boolean(item.trim()):Boolean(item?.path||item?.transparentPath));
    const heroAction=document.createElement("button");
    heroAction.type="button";
    heroAction.setAttribute("data-hero-carousel",inHero?"remove":"add");
    heroAction.setAttribute("data-product-id",String(product.id));
    heroAction.disabled=!inHero&&(!productPublished||!hasPhoto||heroProductIds.length>=8);
    heroAction.textContent=inHero?"Quitar del hero":"Añadir al hero";
    const remove=document.createElement("button");
    remove.type="button";
    remove.setAttribute("data-delete",String(product.id));
    remove.textContent="Eliminar";
    secondaryMenu.append(heroAction,remove);
    secondary.append(secondarySummary,secondaryMenu);
    actions.append(secondary);
    actionsCell.append(actions);
    row.append(productCell,priceCell,stockCell,statusCell,actionsCell);
    return row;
  });
  if(!rows.length){
    const empty=document.createElement("tr");
    const cell=document.createElement("td");
    cell.colSpan=5;
    cell.className="muted";
    cell.textContent=data.products.length
      ?"No hay productos que coincidan con esos filtros."
      :"Todavía no hay productos registrados. Usá «Nuevo producto» para comenzar.";
    empty.append(cell);
    rows.push(empty);
  }
  tableBody.replaceChildren(...rows);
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
$("#products-table")?.addEventListener("click",event=>{
  const button=event.target.closest("[data-hero-carousel][data-product-id]");
  if(!button)return;
  void saveHeroProductSelection(button.dataset.productId,button.dataset.heroCarousel);
});
["#product-search","#product-stock-filter","#product-status-filter","#product-olfactory-family-filter","#product-sort"].forEach(selector=>{
  const control=$(selector);
  if(!control)return;
  control.addEventListener(selector==="#product-search"?"input":"change",renderProducts);
});
$("#admin-panel-catalog")?.addEventListener("click",event=>{
  const closeButton=event.target.closest("[data-close-product-filters]");
  if(!closeButton)return;
  const disclosure=closeButton.closest("details.product-advanced-filters");
  if(disclosure)disclosure.open=false;
});

function renderCategories() {
  const templateSelect=$("#category-template");
  const parentSelect=$("#category-parent");
  const departmentLabels={beauty:"BEAUTY",fashion:"FASHION",lifestyle:"LIFESTYLE"};
  const departmentOptions=[{id:"",label:"Sin departamento"},{id:"beauty",label:"BEAUTY"},{id:"fashion",label:"FASHION"},{id:"lifestyle",label:"LIFESTYLE"}];
  const roots=data.categories.filter(category=>(category.parentCategoryId??category.parent_category_id)==null);
  if(parentSelect){
    const selectedParent=parentSelect.value;
    parentSelect.innerHTML='<option value="">Categoría principal (sin padre)</option>'+roots
      .filter(category=>category.isActive!==false)
      .slice().sort((a,b)=>String(a.name||"").localeCompare(String(b.name||""),"es"))
      .map(category=>'<option value="'+escapeHtml(category.id)+'">'+escapeHtml(category.name)+'</option>').join("");
    parentSelect.value=roots.some(category=>String(category.id)===selectedParent&&category.isActive!==false)?selectedParent:"";
  }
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
  $("#category-list").innerHTML=categories.map(category=>{
    const department=departmentLabels[category.departmentId]||"Sin departamento";
    const departmentHtml=departmentOptions.map(option=>'<option value="'+option.id+'"'+(option.id===String(category.departmentId||"")?" selected":"")+'>'+option.label+'</option>').join("");
    const parentId=category.parentCategoryId??category.parent_category_id??null;
    const parent=parentId==null?null:data.categories.find(item=>String(item.id)===String(parentId));
    const childCount=data.categories.filter(item=>String(item.parentCategoryId??item.parent_category_id??"")===String(category.id)).length;
    const productCount=data.products.filter(product=>String(product.catalogCategoryId||product.catalog_category_id||"")===String(category.id)).length;
    const parentOptions='<option value="">Categoría principal</option>'+roots
      .filter(item=>String(item.id)!==String(category.id))
      .sort((a,b)=>collator.compare(a.name||"",b.name||""))
      .map(item=>'<option value="'+escapeHtml(item.id)+'"'+(String(item.id)===String(parentId||"")?" selected":"")+'>'+escapeHtml(item.name)+'</option>').join("");
    const identity=parent?parent.name+' / '+category.name:category.name;
    const hierarchyMeta=parent
      ?'Subcategoría de '+escapeHtml(parent.name)
      :childCount+' subcategoría'+(childCount===1?"":"s");
    return '<li class="category-list-row">'+
      '<span class="category-list-row__identity"><strong>'+escapeHtml(identity)+'</strong><small class="muted">'+escapeHtml(hierarchyMeta)+' · '+department+' · '+productCount+' producto'+(productCount===1?"":"s")+'</small><small class="category-status-label '+(category.isActive?"is-active":"is-inactive")+'">'+(category.isActive?"Activa":"Inactiva")+'</small></span>'+
      '<span class="category-list-row__controls"><select data-category-parent="'+escapeHtml(category.id)+'" aria-label="Categoría principal de '+escapeHtml(category.name)+'"'+(childCount>0?" disabled title=\"Esta categoría tiene subcategorías\"":"")+'>'+parentOptions+'</select>'+
      '<select data-category-department="'+escapeHtml(category.id)+'" aria-label="Departamento de '+escapeHtml(category.name)+'">'+departmentHtml+'</select>'+
      '<button type="button" role="switch" aria-checked="'+(category.isActive?"true":"false")+'" aria-label="'+(category.isActive?"Desactivar ":"Activar ")+escapeHtml(category.name)+'" class="category-status-switch" data-toggle-category="'+escapeHtml(category.id)+'" data-active="'+(category.isActive?"false":"true")+'"><span aria-hidden="true"></span></button></span>'+
      '</li>';
  }).join("") || '<li class="muted">No hay categorías que coincidan.</li>';
  $("#category-list").querySelectorAll("[data-category-parent]").forEach(select=>select.addEventListener("change",()=>updateCategoryParent(select.dataset.categoryParent,select.value||null)));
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
function syncCommercialLineField(categoryId) {
  const field=$("#commercial-line-field");
  const select=$("#product-form")?.elements["commercialLineId"];
  if(!field||!select)return;
  const visible=categoryId==="perfumes";
  field.hidden=!visible;
  select.disabled=!visible;
  if(!visible)select.value="";
}
function syncTemplateCategoryFields() {
  const select=$("#template-category");
  const selectedOption=select.selectedOptions[0];
  const categoryId=selectedOption?.dataset.templateId||"";
  const selectedCatalogCategoryId=selectedOption?.value||"";
  const selectedProductType=$("#product-type")?.value;
  $("#template-category-id").value=categoryId;
  $("#catalog-category").value=selectedCatalogCategoryId;
  syncCommercialLineField(categoryId);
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
function syncAromaticProfilePicker(picker){
  if(!picker)return;
  const options=picker.querySelector(".aromatic-profile-options");
  if(!options)return;
  const inputs=[...options.querySelectorAll('input[name="attribute:aromaticProfiles"]')];
  const selectedCount=inputs.filter(input=>input.checked).length;
  const minimum=Number(options.dataset.minSelections||2);
  const maximum=Number(options.dataset.maxSelections||4);
  inputs.forEach(input=>{input.disabled=!input.checked&&selectedCount>=maximum;});
  const count=picker.querySelector("[data-aromatic-profile-count]");
  if(count)count.textContent=selectedCount+" de "+maximum+" seleccionados";
  const intro=picker.querySelector(".aromatic-profile-picker__intro");
  if(intro)intro.textContent=selectedCount===1
    ?"Falta una selección: elegí al menos 2 perfiles o dejá todos sin seleccionar."
    :"Seleccioná facetas aromáticas; la familia olfativa específica es un dato técnico independiente."
  const help=picker.querySelector(".aromatic-profiles-help");
  if(help)help.textContent="Estas etiquetas se muestran en el catálogo. La familia olfativa específica se registra por separado."
}
function normalizeAdminAudienceOptionValue(value) {
  const key = String(value ?? "").normalize("NFD")
    .replace(/[\u0300-\u036f]/gu, "").toLocaleLowerCase("es").trim();
  if (["dama","mujer","femenino","femenina","women","woman"].includes(key)) return "Dama";
  if (["caballero","hombre","masculino","masculina","men","man"].includes(key)) return "Caballero";
  if (["unisex","neutro","neutral"].includes(key)) return "Unisex";
  return String(value ?? "");
}

function renderTemplateField([key,label,type,options,fieldRequired,definition],values={}){
  const isInspirationField=key==="inspiredBy"||key==="inspiredBrand";
  if(isInspirationField&&!isInspirationClassification(values.classification))return "";
  // La categoría / estilo comercial no depende de que el perfume sea Original, Inspiración o Genérico.
  const isOlfactoryNoteField=OLFACTORY_NOTE_FIELDS.has(key);
  const value=isOlfactoryNoteField ? serializeOlfactoryNotes(values[key])
    : key==="aromaticProfiles" ? normalizeAromaticProfiles(values[key],4)
    : values[key]??"";
  const isCommercialFamily=key==="commercialFamily";
  const existingProduct=editingId?data.products.find(item=>String(item.id)===String(editingId)):null;
  const legacyUnassignedFamily=isCommercialFamily&&existingProduct&&!existingProduct.attributes?.commercialFamily
    &&existingProduct.attributes?.classification===values.classification;
  const familyRequired=isCommercialFamily&&!legacyUnassignedFamily&&["Original","Inspiración"].includes(values.classification);
  const conditionalRequired=definition?.requiredWhen
    && values[definition.requiredWhen.field]===definition.requiredWhen.value;
  const required=isInspirationField||familyRequired||fieldRequired===true||Boolean(conditionalRequired)?' required aria-required="true"':"";
  const requiredMark=isInspirationField||familyRequired||fieldRequired===true||Boolean(conditionalRequired)?' <span class="required-mark" aria-hidden="true">*</span>':"";
  if(key==="timesOfDay"&&type==="multiselect"){
    const selectedValues=Array.isArray(value)?value.map(String):String(value||"").split(/[,;|\\n]+/u).map(item=>item.trim()).filter(Boolean);
    const productName=String(values.name||"").normalize("NFD").replace(/[\u0300-\u036f]/gu,"").toLowerCase().replace(/[^a-z0-9]+/gu," ").trim();
    const starterDefaults=productName==="good girl clasico"
      ?["Cita romántica","Salida nocturna","Formal / Ocasión especial"]
      :productName==="born in roma"
        ?["Salida nocturna","Fiesta / Eventos","Cita romántica"]
        :[];
    const hasSavedSelection=Array.isArray(value)||String(value??"").trim()!=="";
    const selected=hasSavedSelection?selectedValues:starterDefaults;
    const optionsMarkup=(options||[]).map(option=>{
      const checked=selected.includes(String(option))?" checked":"";
      return '<label class="occasion-picker__option"><input type="checkbox" name="attribute:timesOfDay" value="'+escapeHtml(option)+'"'+checked+'><span>'+escapeHtml(option)+'</span></label>';
    }).join("");
    return '<fieldset class="occasion-picker field-wide"><legend>'+escapeHtml(label)+'</legend><div class="occasion-picker__options">'+optionsMarkup+'</div><small class="muted">Podés elegir varias ocasiones. Las recomendaciones del catálogo se actualizan con estas etiquetas.</small></fieldset>';
  }
  if(key==="aromaticProfiles"&&type==="multiselect"){
    const selectedValues=Array.isArray(value)?value.map(String):[];
    const minimum=Number(definition?.minSelections??2);
    const maximum=Number(definition?.maxSelections??4);
    const optionsMarkup=(options||[]).map(option=>{
      const selected=selectedValues.includes(String(option))?" checked":"";
      const profileKey=String(option).normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"-");
      return `<label class="aromatic-profile-option"><input type="checkbox" name="attribute:aromaticProfiles" value="${escapeHtml(option)}"${selected}><span data-profile="${escapeHtml(profileKey)}">${escapeHtml(option)}</span></label>`;
    }).join("");
    return `<fieldset class="aromatic-profile-picker field-wide" aria-describedby="aromatic-profiles-help">
      <legend>${escapeHtml(label)}</legend>
      <p class="aromatic-profile-picker__intro">Seleccioná de 2 a 4 facetas aromáticas; no reemplazan la familia olfativa específica.</p>
      <div class="aromatic-profile-options" data-min-selections="${escapeHtml(minimum)}" data-max-selections="${escapeHtml(maximum)}">${optionsMarkup}</div>
      <small id="aromatic-profiles-help" class="muted aromatic-profiles-help">Estas etiquetas se muestran en las tarjetas y el carrusel. La familia olfativa específica es un dato técnico independiente.</small>
      <output class="aromatic-profile-picker__count" data-aromatic-profile-count aria-live="polite">${selectedValues.length} de ${escapeHtml(maximum)} seleccionados</output>
    </fieldset>`;
  }
  if(type==="select"||type==="multiselect"){
    const selectedValues=Array.isArray(value)?value.map(String):[String(value??"")];
    const multiple=type==="multiselect";
    const isSelected=option=>key==="audience"
      ? selectedValues.some(selected=>normalizeAdminAudienceOptionValue(selected)===normalizeAdminAudienceOptionValue(option))
      : selectedValues.includes(String(option));
    const selectionLimits=multiple&&definition?.maxSelections
      ? ' data-min-selections="'+escapeHtml(definition.minSelections||0)+'" data-max-selections="'+escapeHtml(definition.maxSelections)+'"'
      : "";
    const help=key==="aromaticProfiles"
      ? '<small id="aromatic-profiles-help" class="muted aromatic-profiles-help">Elegí entre 2 y 4 perfiles que describan cómo huele la fragancia.</small>'
      : "";
    const describedBy=key==="aromaticProfiles"?' aria-describedby="aromatic-profiles-help"':"";
    return `<label>${escapeHtml(label)}${requiredMark}<select name="attribute:${key}" ${multiple?'multiple size="4"':""}${selectionLimits}${describedBy}${required}>${multiple?"":'<option value="">Seleccionar</option>'}${(options||[]).map(option=>`<option value="${escapeHtml(option)}" ${isSelected(option)?"selected":""}>${escapeHtml(key==="classification"&&option==="Inspiración"?"Inspiración":key==="concentration"?getConcentrationLabel(option):option)}</option>`).join("")}</select>${help}</label>`;
  }
  if(type==="boolean"){
    return `<label class="field-checkbox"><span>${escapeHtml(label)}${requiredMark}</span><input name="attribute:${key}" type="checkbox" ${value===true||value==="true"?"checked":""}${required}></label>`;
  }
  if(type==="textarea") {
    const noteAttributes=isOlfactoryNoteField
      ? ` rows="5" aria-describedby="${key}-notes-help"`
      : ' rows="3"';
    const noteHelp=isOlfactoryNoteField
      ? `<small id="${key}-notes-help" class="muted olfactory-notes-help">Escribí una nota y presioná Enter para agregar la siguiente.</small>`
      : "";
    return `<label>${escapeHtml(label)}${requiredMark}<textarea name="attribute:${key}"${noteAttributes}${required}>${escapeHtml(value)}</textarea>${noteHelp}</label>`;
  }
  const inputType=["text","number","date"].includes(type)?type:"text";
  const min=Number.isFinite(definition?.minimum)?' min="'+escapeHtml(definition.minimum)+'"':inputType==="number"?' min="0"':"";
  const max=Number.isFinite(definition?.maximum)?' max="'+escapeHtml(definition.maximum)+'"':"";
  const step=inputType==="number"?' step="any"':"";
  const fieldHelp=key==="olfactoryFamily"
    ? '<small class="muted">Clasificación técnica independiente. No se muestra como etiqueta en las tarjetas ni en el carrusel.</small>'
    : "";
  return `<label>${escapeHtml(label)}${requiredMark}<input name="attribute:${key}" type="${inputType}"${min}${max}${step}${required} value="${escapeHtml(value)}"></label>${fieldHelp}`;
}
function resolveTemplateFieldTuples(categoryId){
  const storedTemplate=(data.productTemplates||[]).find(item=>String(item?.id)===String(categoryId)&&item?.isActive!==false);
  const storedFields=Array.isArray(storedTemplate?.groups)
    ? storedTemplate.groups.flatMap(group=>(Array.isArray(group?.fields)?group.fields:[]).map(field=>[
      field.key,field.label||field.key,field.type||"text",Array.isArray(field.options)?field.options:[],field.required===true,field,
    ]))
    : [];
  const fields=storedFields.length?storedFields:[...(templateFields[categoryId]||[]).map(field=>[...field])];
  if(["perfumes","body-mist"].includes(categoryId)){
    const occasionOptions=["Diario","Oficina / Trabajo","Salida nocturna","Fiesta / Eventos","Cita romántica","Formal / Ocasión especial","Casual / Fin de semana","Gimnasio / Actividad deportiva"];
    const occasionField=fields.find(([key])=>key==="timesOfDay");
    if(occasionField){
      occasionField[1]="Ocasiones recomendadas";
      occasionField[2]="multiselect";
      occasionField[3]=occasionOptions;
      occasionField[4]=false;
      occasionField[5]={maxSelections:occasionOptions.length};
    }else{
      fields.push(["timesOfDay","Ocasiones recomendadas","multiselect",occasionOptions,false,{maxSelections:occasionOptions.length}]);
    }
  }
  if(categoryId==="perfumes"){
    const commercialFamilyField=fields.find(([key])=>key==="commercialFamily");
    if(commercialFamilyField)commercialFamilyField[1]="Categoría / estilo";
    if(!fields.some(([key])=>key==="longevity")){
      const durationField=["longevity","Duración estimada","select",["4–6 horas","6–8 horas","8–10 horas","10+ horas","Por confirmar"],false];
      const occasionIndex=fields.findIndex(([key])=>key==="timesOfDay");
      fields.splice(occasionIndex<0?fields.length:occasionIndex,0,durationField);
    }
    const aromaticField=fields.find(([key])=>key==="aromaticProfiles");
    if(aromaticField){
      // Stored template options may be old; keep them synchronized with the canonical taxonomy.
      aromaticField[1]="Perfil aromático";
      aromaticField[2]="multiselect";
      aromaticField[3]=[...AROMATIC_PROFILE_OPTIONS];
      aromaticField[4]=false;
      aromaticField[5]={...(aromaticField[5]||{}),minSelections:2,maxSelections:4};
    }else{
      const nextField=["aromaticProfiles","Perfil aromático","multiselect",[...AROMATIC_PROFILE_OPTIONS],false,{minSelections:2,maxSelections:4}];
      const profileIndex=fields.findIndex(([key])=>key==="olfactoryFamily");
      fields.splice(profileIndex<0?fields.length:profileIndex,0,nextField);
    }
  }
  return fields;
}
function resolveTemplateProductTypes(categoryId){
  const storedTemplate=(data.productTemplates||[]).find(item=>String(item?.id)===String(categoryId)&&item?.isActive!==false);
  return Array.isArray(storedTemplate?.productTypes)&&storedTemplate.productTypes.length
    ? storedTemplate.productTypes
    : (productTypes[categoryId]||[]);
}
function buildTemplateFieldsMarkup(categoryId, values={}){
  const fields=resolveTemplateFieldTuples(categoryId);
  const availableTypes=resolveTemplateProductTypes(categoryId);
  // Keep the product subtype in the payload without showing a duplicate selector.
  const presentation=availableTypes.length
    ? '<input type="hidden" name="productType" id="product-type" value="'+escapeHtml(values.productType||availableTypes[0])+'">'
    : "";
  const profileKeys=new Set(["aromaticProfiles","olfactoryFamily","topNotes","heartNotes","baseNotes","characterTraits","intensityLevel","projectionLevel","sillageLevel","timesOfDay","climateTags"]);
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
  const isPerfumeryTemplate=["perfumes","body-mist","sets","decants"].includes(categoryId);
  const jbaeMarkup=categoryId==="perfumes"
    ? '<section class="field-wide jbae-assistant" aria-labelledby="jbae-assistant-title">'+
      '<div class="jbae-assistant__heading"><p class="eyebrow">JB ADVISOR ENGINE</p><h3 id="jbae-assistant-title">Investigar perfume original</h3>'+
      '<p class="muted">Buscá la fragancia de referencia, compará coincidencias y revisá los datos antes de aplicarlos. La información externa se considera no confirmada.</p></div>'+
      '<div class="jbae-assistant__search">'+
      '<label>Perfume original<input type="search" maxlength="120" autocomplete="off" data-jbae-query value=""></label>'+
      '<label>Marca original (opcional)<input type="text" maxlength="80" autocomplete="off" data-jbae-brand value=""></label>'+
      '<button type="button" class="button button-outline" data-jbae-search>Buscar coincidencias</button><button type="button" class="button button-outline" data-jbae-refresh hidden>Actualizar investigación</button></div>'+
      '<p class="jbae-assistant__status muted" data-jbae-status role="status" aria-live="polite">La búsqueda requiere que el servicio JBAE esté configurado. No modifica ni guarda el producto.</p>'+
      '<div class="jbae-assistant__results" data-jbae-results aria-label="Coincidencias del motor olfativo"></div>'+
      '<section class="jbae-assistant__preview" data-jbae-preview hidden aria-label="Vista previa editable de datos olfativos">'+
      '<h4>Vista previa editable</h4><p class="muted" data-jbae-evidence></p><div class="jbae-assistant__preview-fields" data-jbae-preview-fields></div>'+
      '<button type="button" class="button button-dark" data-jbae-apply>Aplicar solo a campos vacíos</button></section></section>'
    : "";
  const markup=
    '<p class="eyebrow field-wide">'+(isPerfumeryTemplate?"DETALLES DE LA FRAGANCIA":"DETALLES DEL PRODUCTO")+'</p>'+
    presentation+
    jbaeMarkup+
    regularMarkup+
    profileMarkup+
    (fields.some(([key])=>key==="inspiredBy")&&isInspirationClassification(values.classification)
      ?'<p class="field-wide muted inspiration-help">Indicá el perfume y la marca originales para mostrar “Inspirado en…” en el catálogo público.</p>':"")+
    (fields.some(([key])=>key==="concentration")
      ?'<p class="field-wide muted concentration-note">Elegí la denominación que aparece en la etiqueta del fabricante.</p>':"");
  return markup;
}
function renderTemplateFields(categoryId, values={}) {
  const host=$("#attribute-fields");
  if(!host)return "";
  host.innerHTML=buildTemplateFieldsMarkup(categoryId,values);
  syncAromaticProfilePicker(host.querySelector(".aromatic-profile-picker"));
  return host.innerHTML;
}

const jbaeResearchCache = createJbaeResearchCache({engineVersion:RESEARCH_ENGINE_VERSION});
let jbaeSearchSequence=0;
let jbaeSelectedMatch=null;
let jbaeMatches=[];
function setJbaeStatus(text,error=false){
  const node=$("#attribute-fields [data-jbae-status]");
  if(!node)return;
  node.textContent=String(text||"");
  node.dataset.state=error?"error":"info";
}
function renderJbaeMatches(matches){
  const host=$("#attribute-fields [data-jbae-results]");
  const preview=$("#attribute-fields [data-jbae-preview]");
  if(!host)return;
  host.replaceChildren();
  if(preview)preview.hidden=true;
  jbaeSelectedMatch=null;
  jbaeMatches=matches;
  if(!matches.length){
    setJbaeStatus("JBAE no devolvió coincidencias utilizables. Revisá el nombre o la marca; no se modificó ningún campo.");
    return;
  }
  const fragment=document.createDocumentFragment();
  matches.forEach((match,index)=>{
    const button=document.createElement("button");
    button.type="button";
    button.className="jbae-match";
    button.dataset.jbaeMatchIndex=String(index);
    const title=document.createElement("strong");
    title.textContent=match.name;
    const detail=document.createElement("span");
    const displayConcentration=buildJbaeFragranceFieldPatch(match).concentration||"";
    detail.textContent=[match.brand,displayConcentration].filter(Boolean).join(" · ");
    const status=document.createElement("small");
    const evidenceLabels={verified:"Verificado",cross_checked:"Contraste entre fuentes",reported:"Reportado por fuente",unconfirmed:"Pendiente de confirmar",not_found:"Sin dato verificable",unavailable:"Investigación no disponible",conflict:"Fuentes contradictorias",invalid_response:"Respuesta inválida"};
    status.textContent="Estado: "+(evidenceLabels[match.evidenceStatus]||"Revisión necesaria");
    button.append(title,detail,status);
    fragment.append(button);
  });
  host.append(fragment);
  setJbaeStatus(matches.length+" coincidencia(s). Seleccioná la versión correcta para revisar su evidencia y datos.");
}
function renderJbaePreview(match){
  const preview=$("#attribute-fields [data-jbae-preview]");
  const host=$("#attribute-fields [data-jbae-preview-fields]");
  const evidence=$("#attribute-fields [data-jbae-evidence]");
  if(!preview||!host||!evidence)return;
  jbaeSelectedMatch=match;
  const patch=buildJbaeFragranceFieldPatch(match);
  const labels={
    inspiredBy:"Perfume de referencia",inspiredBrand:"Marca original",
    commercialFamily:"Familia comercial",concentration:"Concentración",
    audience:"Público objetivo",olfactoryFamily:"Familia olfativa",
    aromaticProfiles:"Perfiles aromáticos",topNotes:"Notas de salida",
    heartNotes:"Notas de corazón",baseNotes:"Notas de fondo",
    characterTraits:"Carácter del aroma",projectionLevel:"Proyección",
    longevity:"Duración estimada",timesOfDay:"Ocasiones recomendadas",
    climateTags:"Estaciones recomendadas",description:"Descripción comercial sugerida",
  };
  const evidenceKeys={
    inspiredBy:"identity",inspiredBrand:"house",concentration:"concentration",
    audience:"audience",olfactoryFamily:"family",aromaticProfiles:"accords",
    topNotes:"topNotes",heartNotes:"heartNotes",baseNotes:"baseNotes",
    characterTraits:"character",projectionLevel:"projection",longevity:"longevity",
    timesOfDay:"occasions",climateTags:"seasons",
  };
  const textareas=new Set(["topNotes","heartNotes","baseNotes","aromaticProfiles","timesOfDay","description"]);
  const evidenceLabels={
    verified:"Verificado por fuente",cross_checked:"Contrastado entre fuentes",
    reported:"Reportado por fuente",unconfirmed:"Pendiente de confirmar",
    not_reported:"Sin dato reportado",value_without_field_evidence:"Sin evidencia individual",
  };
  host.replaceChildren();
  for(const [key,label] of Object.entries(labels)){
    if(patch[key]===undefined||patch[key]===null||patch[key]==="")continue;
    const wrapper=document.createElement("label");
    wrapper.className="jbae-preview-field";
    const caption=document.createElement("span");
    caption.textContent=label;
    const control=document.createElement(textareas.has(key)?"textarea":"input");
    if(control instanceof HTMLInputElement)control.type="text";
    const value=Array.isArray(patch[key])?patch[key].join("\n"):String(patch[key]);
    control.value=value;
    control.dataset.jbaeField=key;
    if(control instanceof HTMLTextAreaElement)control.rows=Math.max(2,Math.min(5,value.split("\n").length));
    wrapper.append(caption,control);
    const fieldEvidence=match.fieldEvidence?.[evidenceKeys[key]];
    const commercialRule=key==="commercialFamily"?match.commercialFamilyEvidence:null;
    if(commercialRule){
      const detail=document.createElement("small");
      detail.textContent="Clasificación local MAISON JB · "+commercialRule.value;
      wrapper.append(detail);
      if(commercialRule.sourceUrl){
        try{
          const target=new URL(commercialRule.sourceUrl);
          if(target.protocol==="https:"){
            const link=document.createElement("a");
            link.href=target.href;link.target="_blank";link.rel="noopener noreferrer";
            link.textContent="Ver referencia";
            wrapper.append(link);
          }
        }catch{}
      }
    }else if(fieldEvidence){
      const detail=document.createElement("small");
      detail.textContent="Estado: "+(evidenceLabels[fieldEvidence.status]||"Revisión necesaria")+
        (fieldEvidence.source?.name?" · Fuente: "+fieldEvidence.source.name:"");
      wrapper.append(detail);
      const sourceUrl=fieldEvidence.source?.url;
      if(sourceUrl){
        try{
          const target=new URL(sourceUrl);
          if(target.protocol==="https:"){
            const link=document.createElement("a");
            link.href=target.href;link.target="_blank";link.rel="noopener noreferrer";
            link.textContent="Consultar fuente";
            wrapper.append(link);
          }
        }catch{}
      }
    }
    if(key==="description"){
      const note=document.createElement("small");
      note.textContent="Borrador basado en los datos disponibles. Revisalo antes de guardar.";
      wrapper.append(note);
    }
    host.append(wrapper);
  }
  const manualDataNote=document.createElement("small");
  manualDataNote.className="jbae-preview-note";
  manualDataNote.textContent="El tipo de producto y el contenido real del frasco en ml se confirman manualmente con la etiqueta.";
  host.append(manualDataNote);
  const overallEvidenceLabels={
    verified:"Verificado por fuente",cross_checked:"Contrastado entre fuentes",
    reported:"Reportado por fuente",unconfirmed:"Pendiente de confirmar",
    not_found:"Sin dato verificable",unavailable:"Investigación no disponible",
    conflict:"Fuentes contradictorias",invalid_response:"Respuesta inválida",
  };
  evidence.textContent="Investigación: "+(overallEvidenceLabels[match.evidenceStatus]||"Revisión necesaria")+
    ". Revisá los datos y confirmá la información antes de guardar.";
  const appendEvidenceLink=(rawUrl,label)=>{
    if(!rawUrl)return;
    try{
      const target=new URL(rawUrl);
      if(target.protocol!=="https:")return;
      const link=document.createElement("a");
      link.href=target.href;link.target="_blank";link.rel="noopener noreferrer";
      link.textContent=label;
      evidence.append(" ",link);
    }catch{}
  };
  appendEvidenceLink(match.source.url,"Consultar fuente");
  appendEvidenceLink(match.source.licenseUrl,"Consultar licencia");
  preview.hidden=false;
}
async function searchJbaeFragrances({forceRefresh=false}={}){
  const query=$("#attribute-fields [data-jbae-query]");
  const brand=$("#attribute-fields [data-jbae-brand]");
  const button=$("#attribute-fields [data-jbae-search]");
  const refreshButton=$("#attribute-fields [data-jbae-refresh]");
  const searchText=String(query?.value||"").trim();
  const brandText=String(brand?.value||"").trim();
  if(searchText.length<2){setJbaeStatus("Escribí al menos dos caracteres del perfume original.",true);query?.focus();return;}
  const sequence=++jbaeSearchSequence;
  if(button){button.disabled=true;button.textContent=forceRefresh?"Actualizando…":"Buscando…";}
  if(refreshButton)refreshButton.disabled=true;
  let fallbackMatches=[];
  let cached=null;
  try{
    cached=await jbaeResearchCache.get(searchText,brandText);
    if(sequence!==jbaeSearchSequence)return;
    if(cached){
      fallbackMatches=cached.payload.matches
        .map((item,index)=>normalizeJbaeFragranceMatch(item,index))
        .filter(Boolean).slice(0,6);
      const reusable=!forceRefresh&&isJbaeResearchCacheReusable(
        cached,fallbackMatches,Date.now(),RESEARCH_ENGINE_VERSION
      );
      if(reusable){
        renderJbaeMatches(fallbackMatches);
        if(refreshButton)refreshButton.hidden=false;
        const ageHours=Math.max(1,Math.round((Date.now()-cached.savedAt)/3600000));
        const attribution=cached.payload.attribution?" "+String(cached.payload.attribution)+".":"";
        setJbaeStatus(fallbackMatches.length+" coincidencia(s). Caché local persistente · "+ageHours+
          " h. La evidencia B2 sigue vigente y sin conflictos."+attribution+
          " Podés actualizar la investigación manualmente.");
        return;
      }
      if(fallbackMatches.length){
        renderJbaeMatches(fallbackMatches);
        setJbaeStatus(forceRefresh
          ?"Actualizando la investigación en JBAE. Se conserva el último resultado como respaldo; no se aplicará automáticamente."
          :"Hay resultados guardados localmente, pero su evidencia venció o requiere revisión. Reconsultando JBAE antes de actualizar.");
      }
    }else{
      setJbaeStatus(forceRefresh
        ?"Actualizando la investigación en JBAE. Los datos no se aplican automáticamente."
        :"Consultando JBAE. Los datos no se aplican automáticamente.");
    }
  }catch{
    // Cache failures must never block the live JBAE request.
    setJbaeStatus("Consultando JBAE. Los datos no se aplican automáticamente.");
  }
  try{
    const result=await api("/api/admin/advisor/fragrance-search",{method:"POST",body:JSON.stringify({
      query:searchText,
      ...(brandText?{brand:brandText}:{}),
    })});
    if(sequence!==jbaeSearchSequence)return;
    if(result?.engine!=="JBAE"||!Array.isArray(result.matches))throw new Error("Respuesta JBAE no reconocida. No se aplicó ningún dato.");
    const matches=result.matches.map((item,index)=>normalizeJbaeFragranceMatch(item,index)).filter(Boolean).slice(0,6);
    renderJbaeMatches(matches);
    if(refreshButton)refreshButton.hidden=false;
    if(matches.length){
      const saved=await jbaeResearchCache.put(searchText,brandText,result);
      if(sequence!==jbaeSearchSequence)return;
      const attribution=result.attribution?" "+String(result.attribution)+".":"";
      setJbaeStatus(matches.length+" coincidencia(s). Investigación actualizada desde JBAE."+attribution+
        " Seleccioná una para revisar evidencia, vigencia y fuentes. "+
        (saved
          ?"Resultado guardado en la caché persistente local de este navegador."
          :"El almacenamiento local no está disponible; la búsqueda en vivo sí se completó."));
    }else{
      setJbaeStatus("JBAE respondió correctamente, pero no encontró coincidencias utilizables. No se guardó un resultado negativo en caché.");
    }
  }catch(error){
    if(sequence!==jbaeSearchSequence)return;
    if(fallbackMatches.length){
      renderJbaeMatches(fallbackMatches);
      if(refreshButton)refreshButton.hidden=false;
      const ageDays=Math.max(1,Math.floor((Date.now()-cached.savedAt)/86400000));
      setJbaeStatus("No se pudo revalidar con JBAE. Se conserva el último resultado guardado en este navegador ("+
        ageDays+" día(s)); está vencido o requiere revisión humana. Verificá sus fuentes antes de aplicar cualquier campo.",true);
    }else{
      renderJbaeMatches([]);
      if(refreshButton)refreshButton.hidden=false;
      setJbaeStatus(error?.status===503
        ?"Servicio JBAE no conectado o no disponible. No se modificó el producto; la búsqueda queda pendiente de configuración."
        :(error instanceof Error?error.message:"No se pudo completar la búsqueda JBAE."),true);
    }
  }finally{
    if(sequence===jbaeSearchSequence&&button){button.disabled=false;button.textContent="Buscar coincidencias";}
    if(sequence===jbaeSearchSequence&&refreshButton){refreshButton.disabled=false;refreshButton.textContent="Actualizar investigación";}
  }
}
function applyJbaePreview(){
  const preview=$("#attribute-fields [data-jbae-preview-fields]");
  if(!preview||!jbaeSelectedMatch)return;
  const form=$("#product-form");
  let applied=0,skipped=0;
  preview.querySelectorAll("[data-jbae-field]").forEach(previewField=>{
    const key=previewField.dataset.jbaeField;
    const proposed=String(previewField.value||"").trim();
    if(!proposed){skipped++;return;}

    if(key==="timesOfDay"||key==="aromaticProfiles"){
      const options=[...form.querySelectorAll('[name="attribute:'+key+'"]')];
      if(!options.length||options.some(option=>option.checked)){skipped++;return;}
      const wanted=new Set(proposed.split(/\r\n?|\n|[,;|]+/u).map(item=>item.trim()).filter(Boolean));
      const matched=options.filter(option=>wanted.has(option.value));
      if(!matched.length){skipped++;return;}
      options.forEach(option=>{option.checked=wanted.has(option.value);});
      options[0].dispatchEvent(new Event("input",{bubbles:true}));
      options[0].dispatchEvent(new Event("change",{bubbles:true}));
      applied++;
      if(matched.length<wanted.size)skipped++;
      return;
    }

    const target=key==="description"
      ?form?.elements.description
      :form?.elements["attribute:"+key];
    if(!target){skipped++;return;}
    if(String(target.value||"").trim()){skipped++;return;}
    if(target instanceof HTMLSelectElement&&![...target.options].some(option=>option.value===proposed)){
      skipped++;return;
    }
    target.value=proposed;
    target.dispatchEvent(new Event("input",{bubbles:true}));
    target.dispatchEvent(new Event("change",{bubbles:true}));
    applied++;
  });
  setJbaeStatus(applied
    ?"Se aplicaron "+applied+" campo(s) vacíos, incluida la descripción comercial cuando correspondía. "+skipped+" campo(s) se conservaron sin cambios. Revisá todo antes de guardar."
    :"No se aplicó ningún campo: no había campos vacíos compatibles. Los datos manuales se conservaron.");
}
function readTemplateControlValue(field){
  if(!field)return undefined;
  if(["attribute:aromaticProfiles","attribute:timesOfDay"].includes(field.name)&&field.type==="checkbox"){
    const picker=field.closest(field.name==="attribute:timesOfDay"?".occasion-picker":".aromatic-profile-picker");
    return [...(picker?.querySelectorAll('input[name="'+field.name+'"]:checked')||[])].map(item=>item.value);
  }
  if(field.type==="checkbox")return Boolean(field.checked);
  if(field instanceof HTMLSelectElement&&field.multiple)return [...field.selectedOptions].map(option=>option.value);
  if(field.type==="number")return field.value===""?"":Number(field.value);
  return OLFACTORY_NOTE_FIELDS.has(field.name.slice(10))?serializeOlfactoryNotes(field.value):field.value;
}
function collectTemplateAttributeValues(){
  const values={};
  $("#attribute-fields").querySelectorAll('[name^="attribute:"]').forEach(field=>{
    const key=field.name.slice(10);
    values[key]=readTemplateControlValue(field);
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
  if(["Original","Inspiración"].includes(values.classification))values.commercialFamily=values.commercialFamily??commercialFamilyDraftValue;
  if(isInspirationClassification(values.classification)){
    values.inspiredBy=values.inspiredBy??inspirationDraftValues.inspiredBy??"";
    values.inspiredBrand=values.inspiredBrand??inspirationDraftValues.inspiredBrand??"";
  }
  renderTemplateFields(categoryId,values);
  renderProductTypes(categoryId,selectedProductType);
  updateProductPriceRangeWarning();
}
function renderProductTypes(categoryId, selected) {
  const input=$("#product-type");
  if(!input)return;
  const values=resolveTemplateProductTypes(categoryId);
  input.value=values.includes(selected)?selected:(values[0]||"");
}

function renderPrices(prices={},preferredCurrency=null,purchaseCost="",purchaseCurrency=null,stockQuantity=0) {
  const savedPrice=Object.entries(prices).find(([,amount])=>amount!==null&&amount!==undefined);
  const preferred=purchaseCurrency||preferredCurrency;
  const selectedCurrency=data.currencies.some(currency=>currency.code===preferred)
    ? preferred
    : savedPrice?.[0] || "";
  const amount=prices[selectedCurrency]??(savedPrice?.[0]===selectedCurrency?savedPrice[1]:"");
  const options='<option value="">Elegir opción</option>'+data.currencies.map(currency=>`<option value="${escapeHtml(currency.code)}" ${currency.code===selectedCurrency?"selected":""}>${escapeHtml(getCurrencySymbol(currency.code))} · ${escapeHtml(currency.name)}</option>`).join("");
  const requiredMark=' <span class="required-mark" aria-hidden="true">*</span>';
  $("#price-fields").innerHTML='<p class="eyebrow field-wide">PRECIOS E INVENTARIO</p>'+
    `<label>Moneda${requiredMark}<select name="priceCurrency" required>${options}</select></label>`+
    `<label>Precio de venta (catálogo)${requiredMark}<input name="priceAmount" type="number" min="0" step="0.01" value="${escapeHtml(amount)}" required></label>`+
    `<label>Precio de compra por unidad${requiredMark}<input name="purchaseCost" type="number" min="0.01" step="0.01" value="${escapeHtml(purchaseCost)}" required></label>`+
    `<label>Existencias iniciales / actuales${requiredMark}<input name="stockQuantity" type="number" min="0" max="1000000" step="1" value="${escapeHtml(stockQuantity)}" required></label>`+
    '<label class="field-wide">Motivo del movimiento de stock (opcional)<input name="stockMovementReason" maxlength="180"></label>'+
    '<p id="product-profit-preview" class="field-wide product-profit-preview" aria-live="polite"></p>';
  const updateProfit=()=>{
    const sale=Number($("#price-fields [name=priceAmount]").value)||0;
    const cost=Number($("#price-fields [name=purchaseCost]").value)||0;
    $("#product-profit-preview").textContent=selectedCurrency
      ?"Ganancia bruta por unidad: "+formatMoney(sale-cost,selectedCurrency)+" · Margen bruto: "+formatGrossMargin(sale,cost)
      :"Seleccioná una moneda para calcular la ganancia y el margen.";
  };
  $("#price-fields").querySelectorAll('input[name="priceAmount"],input[name="purchaseCost"]').forEach(input=>input.addEventListener("input",updateProfit));
  updateProfit();
  updateProductPriceRangeWarning();
}
function updateProductPriceRangeWarning(){
  const warning=$("#product-price-range-warning");
  if(!warning)return;
  const attributes=collectTemplateAttributeValues();
  const family=String(attributes.commercialFamily||"");
  const familyKey=family==="Árabe"?"arabes":family==="Diseñador"?"designers":family==="Nicho"?"niche":"";
  const range=data.settings?.fragrancePriceRanges?.[familyKey];
  const amount=Number($("#price-fields [name=priceAmount]")?.value);
  const currency=String($("#price-fields [name=priceCurrency]")?.value||"").toUpperCase();
  const primary=String(data.settings?.primaryCurrency||currency).toUpperCase();
  warning.hidden=true;
  warning.textContent="";
  if(!familyKey||!range||!Number.isFinite(amount)||amount<=0||
     (range.minimum==null&&range.maximum==null))return;
  let comparable=amount;
  if(currency!==primary){
    const rate=Number(data.currencySettings?.usdToNioRate);
    if(!Number.isFinite(rate)||rate<=0)return;
    if(currency==="USD"&&primary==="NIO")comparable=amount*rate;
    else if(currency==="NIO"&&primary==="USD")comparable=amount/rate;
    else return;
  }
  if((range.minimum!=null&&comparable<range.minimum)||(range.maximum!=null&&comparable>range.maximum)){
    const minimum=range.minimum==null?"sin mínimo":formatMoney(range.minimum,primary);
    const maximum=range.maximum==null?"sin máximo":formatMoney(range.maximum,primary);
    warning.textContent="Advertencia: el precio asignado está fuera del rango configurado para "+family+" ("+minimum+" – "+maximum+"). El precio no se modificará automáticamente.";
    warning.hidden=false;
  }
}
$("#attribute-fields").addEventListener("input",updateProductPriceRangeWarning);
$("#attribute-fields").addEventListener("change",event=>{
  if(event.target instanceof HTMLInputElement&&event.target.name==="attribute:aromaticProfiles"){
    syncAromaticProfilePicker(event.target.closest(".aromatic-profile-picker"));
  }
  updateProductPriceRangeWarning();
});
$("#price-fields").addEventListener("change",updateProductPriceRangeWarning);
function closeProductEditorUI(){
  const editor=$("#product-editor");
  if(editor.hidden)return;
  void discardNewProductImages();
  editor.hidden=true;
  $("#dashboard")?.dispatchEvent(new CustomEvent("jb:admin-product-editor-close"));
  editingId=null;
  const returnTarget=editorReturnFocus;
  editorReturnFocus=null;
  if(returnTarget instanceof HTMLElement&&returnTarget.isConnected&&returnTarget.getClientRects().length)returnTarget.focus();
  else $("#new-product")?.focus();
}


let productEditorFocusViewportFrame=0;
function ensureProductEditorFocusedFieldVisible(){
  const editor=$("#product-editor");
  const focused=document.activeElement;
  if(!editor||editor.hidden||!(focused instanceof HTMLElement)||!editor.contains(focused))return;
  const viewport=window.visualViewport;
  const viewportTop=Math.max(0,Number(viewport?.offsetTop)||0);
  const viewportHeight=Math.max(0,Number(viewport?.height)||window.innerHeight||document.documentElement.clientHeight);
  const margin=12;
  const focusedBounds=focused.getBoundingClientRect();
  const visibleTop=viewportTop+margin;
  const visibleBottom=viewportTop+viewportHeight-margin;
  let scrollDelta=0;
  if(focusedBounds.bottom>visibleBottom)scrollDelta=focusedBounds.bottom-visibleBottom;
  else if(focusedBounds.top<visibleTop)scrollDelta=focusedBounds.top-visibleTop;
  if(Math.abs(scrollDelta)>1){
    const scrollRoot=document.scrollingElement||document.documentElement;
    scrollRoot.scrollTop=Math.max(0,scrollRoot.scrollTop+scrollDelta);
  }
}
function scheduleProductEditorFocusViewportSync(){
  if(productEditorFocusViewportFrame)cancelAnimationFrame(productEditorFocusViewportFrame);
  productEditorFocusViewportFrame=requestAnimationFrame(()=>{
    productEditorFocusViewportFrame=0;
    ensureProductEditorFocusedFieldVisible();
  });
}
window.addEventListener("resize",scheduleProductEditorFocusViewportSync,{passive:true});
window.visualViewport?.addEventListener("resize",scheduleProductEditorFocusViewportSync,{passive:true});
window.visualViewport?.addEventListener("scroll",scheduleProductEditorFocusViewportSync,{passive:true});
document.addEventListener("focusin",event=>{
  if(event.target instanceof HTMLElement&&event.target.closest("#product-editor")){
    scheduleProductEditorFocusViewportSync();
  }
});
window.addEventListener("popstate",()=>{
  if(productEditorBackRestorePending){
    productEditorBackRestorePending=false;
    return;
  }
  if(!productEditorHistoryOpen)return;
  if(busy){
    productEditorBackRestorePending=true;
    history.forward();
    message("#editor-message","Esperá a que termine el guardado antes de salir del formulario.",true);
    return;
  }
  productEditorHistoryOpen=false;
  closeProductEditorUI();
});
function syncAvailabilityModeControls() {
  const form = $("#product-form");
  const modeField = form?.elements["attribute:availabilityMode"];
  const availabilityField = form?.elements["attribute:availability"];
  if (!modeField || !availabilityField) return;
  const automatic = modeField.value !== "manual";
  availabilityField.disabled = automatic;
  const stockQuantity = Number(form.elements["stockQuantity"]?.value ?? 0);
  const availableOption = [...availabilityField.options].find(option => option.value === "available");
  if (availableOption) availableOption.disabled = !automatic && stockQuantity <= 0;
  if (!automatic && stockQuantity <= 0 && availabilityField.value === "available") {
    availabilityField.value = "on_order";
  }
  const help = availabilityField.closest("label")?.querySelector(".sort-order-help");
  if (help) help.textContent = automatic
    ? "Estado calculado automáticamente desde las existencias."
    : "Estado manual: elegí Disponible, Bajo pedido o Agotado.";
}
$("#product-form")?.elements["attribute:availabilityMode"]?.addEventListener("change", syncAvailabilityModeControls);
$("#product-form")?.elements["stockQuantity"]?.addEventListener("input", syncAvailabilityModeControls);

function openEditor(product=null) {
  editorReturnFocus=document.activeElement instanceof HTMLElement?document.activeElement:$("#new-product");
  editingId=product?.id??null;
  const form=$("#product-form");
  form.reset();
  editingImages = Array.isArray(product?.images) ? product.images.map((image,index)=>{
    const normalized=typeof image==="string"?{path:image,alt:"Fotografía guardada"}:{...image};
    const role=normalized.role||(index===0?"primary":index===1?"ambient":"gallery");
    return {id:crypto.randomUUID(),kind:"existing",image:normalized,role,name:normalized.alt||normalized.path||"Imagen guardada"};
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
  form.elements.commercialLineId.value=product?.commercialLineId||"";
  syncCommercialLineField(categoryId);
  const availability=String(product?.attributes?.availability??"").normalize("NFD").replace(/[\u0300-\u036f]/gu,"").toLocaleLowerCase("es").replace(/[\s-]+/gu,"_");
  const manualAvailability=["on_order","bajo_pedido","por_encargo","pedido","out_of_stock","agotado","sin_stock"].includes(availability);
  form.elements["attribute:availabilityMode"].value=product?.attributes?.availabilityMode==="manual"||(!product?.attributes?.availabilityMode&&manualAvailability)?"manual":"automatic";
  form.elements["attribute:availability"].value=["on_order","bajo_pedido","por_encargo","pedido"].includes(availability)?"on_order":["out_of_stock","agotado","sin_stock"].includes(availability)?"out_of_stock":"available";
  syncAvailabilityModeControls();
  const statusField=form.elements.status;
  const inactiveStatusOption=statusField.querySelector('option[value="inactive"]');
  const publishedStatusOption=statusField.querySelector('option[value="published"]');
  if(inactiveStatusOption)inactiveStatusOption.textContent=product?.status==="published"?"Despublicar":"No publicar";
  if(publishedStatusOption)publishedStatusOption.textContent=product?.status==="published"?"Publicado":"Publicar";
  statusField.value=product?.status||"draft";
  form.elements.tags.value=(product?.tags||[]).join("\n");
  form.elements.sortOrder.value=Number.isInteger(product?.sortOrder)?product.sortOrder:data.products.length;
  form.elements.isFeatured.checked=Boolean(product?.isFeatured);
  const attributes={...(product?.attributes||{})};
  if(categoryId==="perfumes"&&attributes.olfactoryNotes&&!attributes.topNotes&&!attributes.heartNotes&&!attributes.baseNotes){
    attributes.topNotes=attributes.olfactoryNotes;
  }
  renderTemplateFields(categoryId,attributes);
  renderProductTypes(categoryId,product?.productType||resolveTemplateProductTypes(categoryId)[0]);
  renderPrices(product?.prices||{},product?.price?.currency,product?.purchaseCost??"",product?.purchaseCostCurrencyCode,product?.stockQuantity??0);
  const editor=$("#product-editor");
  if(editor.hidden&&!productEditorHistoryOpen){
    history.pushState({...history.state,jbProductEditor:true},"",location.href);
    productEditorHistoryOpen=true;
  }
  editor.hidden=false;
  $("#dashboard")?.dispatchEvent(new CustomEvent("jb:admin-product-editor-open"));
  $("#product-form-scroll").scrollTop=0;
  editor.scrollIntoView({behavior:"smooth",block:"start"});
  const firstField=form.querySelector('input:not([type="hidden"]):not([disabled]),select:not([disabled]),textarea:not([disabled]),button:not([disabled])');
  const touchDevice=window.matchMedia?.("(pointer: coarse)")?.matches===true;
  (touchDevice?editor:(firstField||editor)).focus({preventScroll:true});
  message("#editor-message","");
  productDuplicateAdvisor.refresh();
}
const productDuplicateAdvisor=initializeAdminProductDuplicateAdvisor({
  form:$("#product-form"),
  panel:$("#product-duplicate-panel"),
  getProducts:()=>data.products||[],
  getEditingId:()=>editingId,
  getDraft:()=>{
    const form=$("#product-form");
    return {
      name:String(form?.elements?.name?.value||"").trim(),
      categoryId:String($("#template-category-id")?.value||""),
      productType:String($("#product-type")?.value||""),
      attributes:collectTemplateAttributeValues()
    };
  },
  openProduct:product=>openEditor(product)
});
function handleNewProductClick(event) {
  event.preventDefault();
  try {
    openEditor();
  } catch (error) {
    console.error("[JB] No se pudo abrir el formulario de producto:", error);
    const detail = error instanceof Error ? error.message : "Error inesperado.";
    message("#admin-message", "No se pudo abrir el formulario de producto. " + detail, true);
  }
}
const newProductButton = $("#new-product");
if (newProductButton) {
  newProductButton.type = "button";
  newProductButton.addEventListener("click", handleNewProductClick);
}
function restoreProductEditorFocus() {
  const target=editorReturnFocus;
  editorReturnFocus=null;
  if(target instanceof HTMLElement&&target.isConnected)target.focus();
  else $("#new-product")?.focus();
}
async function removeProduct(id) {
  if(!confirm("¿Eliminar este producto? Esta acción no se puede deshacer.")) return;
  try {
    const result = await api("/api/admin/products/"+encodeURIComponent(id),{method:"DELETE"});
    if(!result?.success||!result?.deleted)throw new Error("El servidor no confirmó la eliminación del producto.");
  } catch(error) {
    message("#admin-message",error.message,true);
    return;
  }
  try {
    await refresh();
    message("#admin-message","Producto eliminado.");
  } catch(refreshError) {
    message("#admin-message","Producto eliminado, pero no se pudo actualizar la lista. Recargá la página para ver los cambios. "+refreshError.message,true);
  }
}
async function toggleCategory(id,isActive) {
  try { await api("/api/admin/categories/"+encodeURIComponent(id)+"/status",{method:"PATCH",body:JSON.stringify({isActive})}); await refresh(); }
  catch(error){message("#admin-message",error.message,true);}
}
async function updateCategoryDepartment(id,departmentId) {
  try {
    await api("/api/admin/categories/"+encodeURIComponent(id)+"/department",{method:"PATCH",body:JSON.stringify({departmentId})});
    await refresh();
    message("#admin-message","Departamento de categoría actualizado.");
  } catch(error) {
    await refresh().catch(()=>{});
    message("#admin-message",error.message,true);
  }
}
async function updateCategoryParent(id,parentCategoryId) {
  try {
    await api("/api/admin/categories/"+encodeURIComponent(id)+"/parent",{method:"PATCH",body:JSON.stringify({parentCategoryId})});
    await refresh();
    message("#admin-message",parentCategoryId?"Subcategoría actualizada.":"Categoría principal actualizada.");
  } catch(error) {
    await refresh().catch(()=>{});
    message("#admin-message",error.message,true);
  }
}
$("#setup-form").addEventListener("submit",async event=>{
  event.preventDefault();
  const formElement=event.currentTarget;
  const form=new FormData(formElement);
  message("#setup-message","Creando acceso…");
  try {
    const setupResult=await api("/api/auth/setup",{method:"POST",timeoutMs:15000,body:JSON.stringify({
      displayName:form.get("displayName"),
      username:form.get("username"),
      password:form.get("password"),
      passwordConfirmation:form.get("passwordConfirmation")
    })});
    if(!setupResult?.owner||!readAdminSessionToken()){
      throw new Error("El acceso se creó, pero el navegador no pudo guardar la sesión. Volvé a iniciar sesión.");
    }
    formElement.querySelectorAll('input[type="password"]').forEach(input => { input.value = ""; });
    showDashboard();
    try {
      await refresh();
    } catch(error) {
      showLogin();
      message("#login-message","El acceso se creó correctamente, pero el panel no pudo cargar. Iniciá sesión nuevamente. "+error.message,true);
    }
  } catch(error) { message("#setup-message",error.message,true); }
});
$("#login-remember-me")?.addEventListener("change", event => {
  const enabled = Boolean(event.currentTarget.checked);
  if (!setAdminSessionRememberedPreference(enabled)) {
    event.currentTarget.checked = !enabled;
    message("#login-message", "No se pudo guardar esta preferencia en el dispositivo. Revisá el almacenamiento disponible.", true);
    return;
  }
  renderRememberControls();
});
const publicCatalogUrl = new URL("../", import.meta.url).href;
const publicCatalogUrlField = $("#public-catalog-url");
if (publicCatalogUrlField) publicCatalogUrlField.value = publicCatalogUrl;
$("#copy-public-catalog-url").addEventListener("click",async()=>{
  const status=$("#public-catalog-copy-status");
  try{
    if(navigator.clipboard?.writeText && window.isSecureContext){
      await navigator.clipboard.writeText(publicCatalogUrl);
    }else{
      publicCatalogUrlField.focus();
      publicCatalogUrlField.select();
      if(!document.execCommand("copy"))throw new Error("Clipboard unavailable");
    }
    status.textContent="Enlace copiado. Ya podés compartirlo.";
  }catch{
    publicCatalogUrlField.focus();
    publicCatalogUrlField.select();
    status.textContent="No se pudo copiar automáticamente. Seleccioná el enlace y copialo.";
  }
});
publicCatalogUrlField?.addEventListener("focus",()=>publicCatalogUrlField.select());

$("#remember-session-setting")?.addEventListener("change", async event => {
  const control = event.currentTarget;
  const enabled = Boolean(control.checked);
  const token = readAdminSessionToken();
  control.disabled = true;
  message("#remember-session-setting-message", "Actualizando preferencia…");
  try {
    if (!token) throw new Error("No se encontró una sesión activa para actualizar.");
    await api("/api/auth/remember", { method:"POST", body:JSON.stringify({ rememberMe:enabled }) });
    if (!switchAdminSessionPersistence(token, enabled)) {
      try {
        await api("/api/auth/remember", { method:"POST", body:JSON.stringify({ rememberMe:!enabled }) });
      } catch {}
      throw new Error("El navegador no permitió cambiar el almacenamiento de la sesión.");
    }
    renderRememberControls();
    message("#remember-session-setting-message", enabled
      ? "La sesión se recordará en este dispositivo hasta que desactives la opción o cierres sesión."
      : "Recordar sesión quedó desactivado. La sesión actual seguirá activa de forma temporal.");
  } catch (error) {
    control.checked = !enabled;
    renderRememberControls();
    message("#remember-session-setting-message", error.message, true);
  } finally {
    control.disabled = false;
  }
});
$("#logout-button").addEventListener("click",async()=>{
  try{await api("/api/auth/logout",{method:"POST",body:"{}"});}catch{}
  clearAdminSessionToken();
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
  window.setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function renderPdfFilters() {
  const typeSelect = $("#pdf-product-type");
  if (typeSelect) {
    const selectedType = typeSelect.value || "all";
    const typeLabels = {
      perfumes: "Perfumes y atomizadores",
      "body-mist": "Body mist",
      sets: "Sets",
      decants: "Decants",
    };
    const activeTypes = getActiveTemplateTypeOptions(data.categories);
    typeSelect.innerHTML = '<option value="all">Todos los tipos activos</option>' +
      activeTypes.map(type => '<option value="' + escapeHtml(type.id) + '">' +
        escapeHtml(typeLabels[type.id] || type.name) + "</option>").join("");
    typeSelect.value = activeTypes.some(type => type.id === selectedType) ? selectedType : "all";
  }

  const select = $("#pdf-category");
  if (!select) return;
  const selected = select.value || "all";
  const categories = (Array.isArray(data.categories) ? data.categories : [])
    .filter(isCategoryActive)
    .slice()
    .sort((a,b) => Number(a.sortOrder ?? a.sort_order ?? 0) - Number(b.sortOrder ?? b.sort_order ?? 0)
      || String(a.name || "").localeCompare(String(b.name || ""), "es"));
  select.innerHTML = '<option value="all">Todas las categorías</option>' +
    categories.map(category => {
      const parentId=category.parentCategoryId??category.parent_category_id??null;
      const parent=parentId==null?null:categories.find(item=>String(item.id)===String(parentId));
      const label=parent?parent.name+" / "+category.name:category.name;
      return '<option value="' + escapeHtml(category.id) + '">' + escapeHtml(label) + "</option>";
    }).join("");
  select.value = categories.some(category => String(category.id) === String(selected)) ? selected : "all";
}

async function generateCatalogPdf({ printImmediately = false, design = {} } = {}) {
  message("#admin-message", "Preparando el generador de PDF…");
  const printWindow = window.open("", "_blank");
  if (!printWindow) {
    message("#admin-message", "El navegador bloqueó la vista previa. Permití las ventanas emergentes para este sitio e intentá de nuevo.", true);
    return;
  }
  printWindow.document.open();
  printWindow.document.write('<!doctype html><html lang="es"><meta charset="utf-8"><title>Preparando catálogo</title><body style="font:16px Arial,sans-serif;padding:24px;color:#251e18"><h1 style="font-size:22px">Preparando el catálogo de JB…</h1><p>Estamos cargando los productos y las fotografías.</p></body></html>');
  printWindow.document.close();
  const showPreviewError = error => {
    if (printWindow.closed) return;
    const detail = error instanceof Error ? error.message : "Error inesperado al preparar el PDF.";
    const panel = printWindow.document.createElement("main");
    panel.style.cssText = "max-width:680px;margin:10vh auto;padding:28px;border:1px solid #decfbd;border-radius:12px;background:#fffaf3;color:#251e18;font:16px/1.5 Arial,sans-serif";
    const heading = printWindow.document.createElement("h1");
    heading.textContent = "No se pudo abrir la vista previa";
    const description = printWindow.document.createElement("p");
    description.textContent = detail;
    const hint = printWindow.document.createElement("p");
    hint.textContent = "Cerrá esta ventana y volvé a intentar generar el catálogo desde JB.";
    const close = printWindow.document.createElement("button");
    close.type = "button";
    close.textContent = "Cerrar";
    close.style.cssText = "padding:9px 16px;border:1px solid #9a7442;border-radius:8px;background:#251e18;color:#fff;font:600 14px Arial,sans-serif";
    close.addEventListener("click", () => printWindow.close());
    panel.append(heading, description, hint, close);
    printWindow.document.body.replaceChildren(panel);
    printWindow.document.title = "Error al preparar el catálogo PDF";
  };
  try {
    const { buildCatalogPdfHtml, filterCatalogProductsForPdf } = await loadCatalogPdfModule();
  const filters = {
    availability: $("#pdf-availability")?.value || "both",
    classification: $("#pdf-classification")?.value || "all",
    productType: $("#pdf-product-type")?.value || "all",
    categoryId: $("#pdf-category")?.value || "all",
  };
  const products = filterCatalogProductsForPdf(data.products, data.categories, filters);
  if (!products.length) {
    printWindow.close();
    message("#admin-message", "No hay productos publicados que coincidan con esos filtros.", true);
    return;
  }
  const selectedCategory = data.categories.find(item => String(item.id) === String(filters.categoryId));
  const filterLabels = [
    filters.availability === "available" ? "Solo disponibles" :
      filters.availability === "on_order" ? "Solo bajo pedido" : "Disponibles y bajo pedido",
    filters.classification === "all" ? "Todas las clasificaciones" : filters.classification,
    filters.productType === "all" ? "Todos los tipos" : ({
      perfumes: "Perfumes y atomizadores",
      "body-mist": "Body mist",
      sets: "Sets",
      decants: "Decants",
    }[filters.productType] || filters.productType),
    selectedCategory ? "Categoría: " + (selectedCategory.parentCategoryId
      ? (data.categories.find(item=>String(item.id)===String(selectedCategory.parentCategoryId))?.name||"") + " / " + selectedCategory.name
      : selectedCategory.name) : "",
  ].filter(Boolean);
  const officialLogoUrl = new URL("/assets/logo-jb-mark.svg", location.origin).href;
  let html;
  try {
    html = buildCatalogPdfHtml({
      products,
      allProducts: data.products,
      categories: data.categories,
      contacts: data.contacts || [],
      imageUrl: imageItemSource,
      logoUrl: officialLogoUrl,
      brandName: "MAISON JB",
      design,
      coverImageUrl: new URL("/assets/maison-jb-logo-principal-borgona.svg?v=20261210-maison-jb-master-svg-v1", location.origin).href,
      publicUrl: new URL("../", location.href).href,
      dateLabel: new Date().toLocaleDateString("es-NI", {
        year: "numeric", month: "long", day: "numeric",
      }),
      filterDescription: filterLabels.join(" · "),
    });
  } catch (error) {
    showPreviewError(error);
    message("#admin-message", error instanceof Error ? error.message : "No se pudo construir el catálogo PDF.", true);
    return;
  }
  printWindow.document.open();
  printWindow.document.write(html);
  printWindow.document.close();
  const printButton = printWindow.document.getElementById("print-catalog");
  if (printButton) {
    printButton.disabled = true;
    printButton.setAttribute("aria-describedby", "pdf-image-preparation");
    printButton.addEventListener("click", () => {
      if (printButton.disabled) return;
      printWindow.focus();
      printWindow.print();
    });
  }
  printWindow.document.getElementById("close-catalog")?.addEventListener("click", () => printWindow.close());

  const waitForAssets = async () => {
    const waitWithTimeout = (task, timeoutMs) => new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("Tiempo límite preparando una imagen del PDF.")), timeoutMs);
      Promise.resolve(task).then(value => {
        clearTimeout(timer);
        resolve(value);
      }, error => {
        clearTimeout(timer);
        reject(error);
      });
    });
    const images = [...printWindow.document.images];
    await Promise.all(images.map(async image => {
      try {
        if (typeof image.decode === "function") await waitWithTimeout(image.decode(), 8000);
        else if (!image.complete) await waitWithTimeout(new Promise(resolve => {
          image.addEventListener("load", resolve, { once: true });
          image.addEventListener("error", resolve, { once: true });
        }), 8000);
      } catch { /* A stalled or failed photo uses the safe placeholder/contain fallback. */ }
      if (!image.naturalWidth) {
        if (image.dataset.cover) image.closest(".pdf-cover")?.remove();
        else if (image.dataset.logo) image.remove();
        else {
          const fallback = printWindow.document.createElement("div");
          fallback.className = "product-placeholder";
          fallback.textContent = "JB";
          image.replaceWith(fallback);
        }
      }
    }));

    // The shared framing engine only analyzes decoded images. CORS/network stalls
    // are aborted after five seconds; the original image remains in full-image contain.
    const productImages = images.filter(image =>
      image.dataset.productImageFrame && image.isConnected && image.naturalWidth > 0
    );
    await Promise.all(productImages.map(image =>
      frameAdminProductImage(image, image.closest(".product-visual"), { timeoutMs: 5000 }).catch(() => null)
    ));

    if (printButton) {
      printButton.disabled = false;
      printButton.removeAttribute("aria-describedby");
    }
    printWindow.focus();
    if (printImmediately) printWindow.print();
  };
  // Start immediately after document.close(); the popup load event can fire before a listener is attached.
  void waitForAssets().catch(error => {
    showPreviewError(error);
    message("#admin-message", error instanceof Error ? error.message : "No se pudo preparar la vista previa PDF.", true);
  });
  message("#admin-message", products.length + " productos preparados. Revisá la vista previa antes de guardar el PDF.");
  } catch (error) {
    showPreviewError(error);
    message("#admin-message", error instanceof Error ? error.message : "No se pudo abrir la vista previa del catálogo PDF.", true);
  }
}
function readPdfDesignOptions() {
  return {
    templateId: $("#pdf-template")?.value || "luxury",
    campaignId: $("#pdf-campaign")?.value || "none",
    customCampaignName: $("#pdf-custom-campaign-name")?.value || "",
  };
}
function openPdfDesignDialog() {
  const dialog = $("#pdf-design-dialog");
  if (!dialog) {
    message("#admin-message", "No se encontró el selector de diseño PDF.", true);
    return;
  }
  $("#pdf-custom-campaign-field").hidden = $("#pdf-campaign").value !== "custom";
  openAdminInlineOperation(dialog);
}
function runPdfWithSelectedDesign(printImmediately) {
  const dialog = $("#pdf-design-dialog");
  const design = readPdfDesignOptions();
  if (dialog && !dialog.hidden) closeAdminInlineOperation(dialog);
  void generateCatalogPdf({ printImmediately, design });
}
async function exportCatalogJSON() {
  try {
    const { exportCatalogJSON: serializeCatalog } = await loadCatalogTransferModule();
    const date=new Date().toISOString();
    const content=serializeCatalog({
      products:data.products,
      categories:data.categories,
      brands:[],
      settings:{
        ...data.settings,
        currencies:data.currencies,
        contacts:data.contacts || [],
        fieldDefinitions:data.fieldDefinitions || [],
      },
    });
    downloadCatalogFile("perfumeria-jb-respaldo-"+date.slice(0,10)+".json",content,"application/json;charset=utf-8");
    message("#admin-message","Respaldo JSON validado y descargado. Conservá el archivo fuera del dispositivo.");
  } catch(error) {
    message("#admin-message","No se pudo crear el respaldo JSON: "+error.message,true);
  }
}
async function exportCatalogCSV() {
  try {
    const { exportProductsCSV } = await loadCatalogTransferModule();
    const content=exportProductsCSV(data.products);
    downloadCatalogFile("perfumeria-jb-productos-"+new Date().toISOString().slice(0,10)+".csv","\uFEFF"+content,"text/csv;charset=utf-8");
    message("#admin-message","Exportación CSV completa descargada.");
  } catch(error) {
    message("#admin-message","No se pudo exportar el CSV: "+error.message,true);
  }
}
async function verifyCatalogBackupFile(file) {
  if(!file)return;
  if(file.size>10*1024*1024){
    message("#admin-message","El archivo supera el límite de 10 MB para validación.",true);
    return;
  }
  const filename=String(file.name||"").toLocaleLowerCase("es");
  try {
    const { importCatalogJSON, importProductsCSV } = await loadCatalogTransferModule();
    const contents=await file.text();
    let document;
    let format;
    if(filename.endsWith(".json")){
      document=importCatalogJSON(contents);
      format="JSON";
    }else if(filename.endsWith(".csv")){
      document=importProductsCSV(contents);
      format="CSV";
    }else{
      throw new TypeError("Seleccioná un archivo con extensión .json o .csv.");
    }
    const count=document.catalog.products.length;
    const categoryCount=document.catalog.categories.length;
    const detail=format==="JSON"
      ? count+" productos, "+categoryCount+" categorías y configuración del catálogo"
      : count+" productos (el CSV no contiene configuración ni categorías)";
    message("#admin-message","Archivo "+format+" válido: "+detail+". Solo se verificó su contenido; no se restauró ni modificó ningún dato.");
  } catch(error) {
    message("#admin-message","Respaldo no válido: "+error.message,true);
  }
}
$("#preview-pdf").addEventListener("click", openPdfDesignDialog);
$("#export-pdf").addEventListener("click", openPdfDesignDialog);
$("#pdf-design-cancel").addEventListener("click", () => closeAdminInlineOperation($("#pdf-design-dialog")));
$("#pdf-design-cancel-top").addEventListener("click", () => closeAdminInlineOperation($("#pdf-design-dialog")));
$("#pdf-design-preview").addEventListener("click", () => runPdfWithSelectedDesign(false));
$("#pdf-design-generate").addEventListener("click", () => runPdfWithSelectedDesign(true));
$("#pdf-campaign").addEventListener("change", () => {
  $("#pdf-custom-campaign-field").hidden = $("#pdf-campaign").value !== "custom";
});
function formatMoney(value,currency) {
  return formatCatalogPrice(Number(value)||0,currency);
}
function formatGrossMargin(salePrice,cost) {
  const sale=Number(salePrice);
  const purchase=Number(cost);
  if(!Number.isFinite(sale)||sale<=0||!Number.isFinite(purchase)||purchase<0)return "—";
  return new Intl.NumberFormat("es-NI",{style:"percent",minimumFractionDigits:1,maximumFractionDigits:1}).format((sale-purchase)/sale);
}
function renderDashboardFinanceSummary(rows) {
  const host=$("#dashboard-finance-summary");
  if(!host)return;
  if(!rows.length){host.innerHTML='<p class="muted">Todavía no hay ventas registradas.</p>';return;}
  host.innerHTML=rows.map(row=>'<section class="dashboard-finance-currency"><h3>'+escapeHtml(getCurrencySymbol(row.currency))+'</h3><div class="dashboard-finance-metrics">'+
    '<article><span>Ventas</span><strong>'+formatMoney(row.revenue,row.currency)+'</strong></article>'+
    '<article><span>Cobrado</span><strong>'+formatMoney(row.collected,row.currency)+'</strong></article>'+
    '<article><span>Por cobrar</span><strong>'+formatMoney(row.outstanding,row.currency)+'</strong></article>'+
    '<article><span>Costo de mercancía</span><strong>'+formatMoney(row.cost,row.currency)+'</strong></article>'+
    '<article><span>Ganancia bruta</span><strong>'+formatMoney(row.grossProfit,row.currency)+'</strong></article>'+
    '<article><span>Gastos vinculados a ventas</span><strong>'+formatMoney(row.expenses,row.currency)+'</strong></article>'+
    '<article><span>Gastos operativos</span><strong>'+formatMoney(row.operatingExpenses||0,row.currency)+'</strong></article>'+
    '<article class="is-profit"><span>Utilidad neta</span><strong>'+formatMoney(row.netProfit,row.currency)+'</strong></article>'+
    '<article><span>Unidades</span><strong>'+Number(row.units||0).toLocaleString("es-NI")+'</strong></article>'+
    '<article><span>Margen estimado</span><strong>'+(Number(row.revenue)>0?new Intl.NumberFormat("es-NI",{style:"percent",maximumFractionDigits:1}).format(Number(row.netProfit)/Number(row.revenue)):"—")+'</strong></article>'+
  '</div></section>').join("");
}
const operatingExpensePaymentMethodLabels = {
  cash:"Efectivo",transfer:"Transferencia",card:"Tarjeta",other:"Otro / no especificado"
};
function renderFinanceReconciliation(data) {
  const summaryHost=$("#finance-consolidated-summary");
  const cashHost=$("#finance-cash-movements");
  const checksHost=$("#finance-reconciliation-checks");
  const ratesHost=$("#finance-rate-audit");
  if(!data)return;
  const base=String(data.baseCurrency||"NIO");
  const totals=data.summary||{};
  const cards=[
    ["Ventas con snapshot",totals.revenue],
    ["Cobros registrados",totals.collected],
    ["Cuentas por cobrar",totals.outstanding],
    ["Costo vendido",totals.cost],
    ["Gastos vinculados",totals.sellingExpenses],
    ["Gastos operativos",totals.operatingExpenses],
    ["Utilidad bruta",totals.grossProfit],
    ["Utilidad neta",totals.netProfit]
  ];
  if(summaryHost)summaryHost.innerHTML='<section class="dashboard-finance-currency"><h3>Consolidado · '+escapeHtml(getCurrencySymbol(base))+'</h3><div class="dashboard-finance-metrics">'+cards.map(([label,value],index)=>'<article'+(index===7?' class="is-profit"':'')+'><span>'+escapeHtml(label)+'</span><strong>'+formatMoney(Number(value||0),base)+'</strong></article>').join("")+'</div><p class="muted">Órdenes incluidas: '+Number(totals.saleOrderCount||0).toLocaleString("es-NI")+'. No se reexpresan operaciones históricas con la tasa de hoy.</p></section>';
  const sourceLabels={sale:"Cobro de venta",purchase:"Pago a proveedor",operating_expense:"Gasto operativo"};
  const directionLabels={inflow:"Entrada",outflow:"Salida"};
  if(cashHost)cashHost.innerHTML=(data.cashMovements||[]).map(row=>{
    const snapshot=row.baseAmount===null||row.baseAmount===undefined
      ?'<small>Sin conversión válida a '+escapeHtml(base)+' ('+Number(row.unconvertedCount||0)+' movimiento(s))</small>'
      :'<small>Equivalente contable: '+formatMoney(row.baseAmount,base)+'</small>';
    return '<section class="dashboard-finance-currency"><h3>'+escapeHtml(directionLabels[row.direction]||row.direction)+' · '+escapeHtml(sourceLabels[row.source]||row.source)+'</h3><div class="dashboard-finance-metrics"><article><span>'+escapeHtml(operatingExpensePaymentMethodLabels[row.paymentMethod]||row.paymentMethod)+'</span><strong>'+formatMoney(row.amount,row.currency)+'</strong>'+snapshot+'</article><article><span>Movimientos</span><strong>'+Number(row.eventCount||0).toLocaleString("es-NI")+'</strong></article></div></section>';
  }).join("")||'<p class="muted">No hay cobros o pagos registrados para este período.</p>';
  if(checksHost)checksHost.innerHTML=(data.reconciliation||[]).map(row=>{
    const ok=Number(row.mismatchCount||0)===0;
    return '<section class="dashboard-finance-currency"><h3>'+escapeHtml(row.source==="sales"?"Ventas":"Compras")+' · '+escapeHtml(getCurrencySymbol(row.currency))+'</h3><div class="dashboard-finance-metrics"><article><span>Órdenes revisadas</span><strong>'+Number(row.orderCount||0)+'</strong></article><article><span>Estado</span><strong>'+ (ok?"Conciliado":"Diferencias detectadas")+'</strong></article><article><span>Órdenes con diferencia</span><strong>'+Number(row.mismatchCount||0)+'</strong></article><article><span>Diferencia acumulada</span><strong>'+formatMoney(row.difference,row.currency)+'</strong></article></div></section>';
  }).join("")||'<p class="muted">No hay órdenes en este período para conciliar.</p>';
  const rateSourceLabels={
    "sale invoice":"Factura de venta",
    "sale collection":"Cobro de venta",
    "purchase invoice":"Factura de compra",
    "purchase payment":"Pago a proveedor",
    "operating expense":"Gasto operativo"
  };
  if(ratesHost)ratesHost.innerHTML=(data.rateAudit||[]).map(row=>{
    const source=rateSourceLabels[row.source]||String(row.source||"Movimiento");
    const eventDate=formatFinanceEventDate(row.date);
    return '<section class="dashboard-finance-currency finance-rate-audit-card"><h3>'+escapeHtml(source)+' · <time>'+escapeHtml(eventDate)+'</time></h3><div class="dashboard-finance-metrics"><article><span>Conversión registrada</span><strong>'+escapeHtml(getCurrencySymbol(row.currency))+' → '+escapeHtml(getCurrencySymbol(row.baseCurrency))+'</strong></article><article><span>Monto en moneda original</span><strong>'+formatMoney(row.amount,row.currency)+'</strong></article><article><span>Equivalente contable</span><strong>'+formatMoney(row.baseAmount,row.baseCurrency)+'</strong></article><article><span>Tasa aplicada</span><strong>'+Number(row.exchangeRate).toLocaleString("es-NI",{maximumFractionDigits:10})+'</strong></article><article><span>Operaciones agrupadas</span><strong>'+Number(row.eventCount||0).toLocaleString("es-NI")+'</strong></article></div></section>';
  }).join("")||'<p class="muted">No hay snapshots de tasas en este período.</p>';
  const missing=data.unconverted||{};
  const skipped=[
    ["Ventas históricas",missing.legacySales],["Órdenes sin base contable vigente",missing.salesOrders],
    ["Compras en otra moneda base",missing.purchases],["Gastos sin snapshot",missing.operatingExpenses],
    ["Cobros sin snapshot",missing.salesPayments],["Pagos a proveedores sin snapshot",missing.purchasePayments]
  ].filter(([,count])=>Number(count||0)>0);
  const note=$("#finance-unconverted-note");
  if(note){
    note.textContent=skipped.length
      ?"Excluidos del consolidado por falta de snapshot compatible: "+skipped.map(([label,count])=>label+": "+Number(count)).join(" · ")+". Se conservan en su moneda original; no se usa la tasa actual para reconstruir importes históricos."
      :"Los movimientos incluidos cuentan con snapshots compatibles con la moneda base actual: "+base+".";
  }
}
function renderFinanceReconciliationUnavailable() {
  const targets=["#finance-consolidated-summary","#finance-cash-movements","#finance-reconciliation-checks","#finance-rate-audit"];
  for(const selector of targets){const host=$(selector);if(host)host.innerHTML='<p class="muted">No se pudo cargar este reporte. Revisá la conexión con la API y la migración financiera.</p>';}
}
async function refreshFinanceReconciliation(period = null) {
  const selected=period||$("#finance-reconciliation-period")?.value||"all";
  const params=new URLSearchParams({period:selected});
  if(selected==="month")params.set("month",currentLocalDate().slice(0,7));
  const result=await api("/api/admin/finance/reconciliation?"+params.toString());
  if(!result?.success||!result.reconciliation)throw new Error("La API no confirmó el reporte de conciliación.");
  renderFinanceReconciliation(result.reconciliation);
}
$("#finance-reconciliation-period")?.addEventListener("change",()=>void refreshFinanceReconciliation().catch(()=>renderFinanceReconciliationUnavailable()));

function renderCashRegisterAmountFields(hostId,currencies,{attribute,valueKey,blank=false}={}) {
  const host=$(hostId);
  if(!host)return;
  host.innerHTML=(currencies||[]).map(currency=>{
    const code=String(currency.code||currency.currency||"").toUpperCase();
    const minorUnit=Number.isInteger(currency.minorUnit)?currency.minorUnit:2;
    const step=minorUnit>0?String(1/(10**minorUnit)):"1";
    const raw=valueKey?currency[valueKey]:undefined;
    const value=blank?"":raw==null?"0":String(raw);
    return '<label>'+escapeHtml(getCurrencySymbol(code))+' · '+escapeHtml(currency.name||currency.currencyName||code)+
      '<input type="number" min="0" max="999999999" step="'+step+'" required inputmode="decimal" data-cash-currency="'+escapeHtml(code)+'" value="'+escapeHtml(value)+'"></label>';
  }).join("");
}
function cashRegisterSourceLabel(source) {
  return ({sale:"Cobros de ventas",purchase:"Pagos a proveedores",operating_expense:"Gastos operativos",manual:"Ajustes manuales"})[source]||source;
}
function renderCashRegister(data) {
  const session=data?.session||null;
  const status=$("#cash-register-status");
  const openingPanel=$("#cash-register-opening-panel");
  const activePanel=$("#cash-register-active-panel");
  const lastHost=$("#cash-register-last-session");
  if(status)status.textContent=session?.status==="open"?"Caja abierta · "+new Date(session.openedAt).toLocaleString("es-NI"):"Caja cerrada";
  if(openingPanel)openingPanel.hidden=session?.status==="open";
  if(activePanel)activePanel.hidden=session?.status!=="open";
  const currencies=session?.balances||data?.currencies||[];
  if(session?.status!=="open"){
    renderCashRegisterAmountFields("#cash-register-opening-counts",data?.currencies||[],{attribute:"opening"});
    if(lastHost){
      if(session?.status==="closed"){
        lastHost.innerHTML='<section class="dashboard-finance-currency"><h3>Último cierre · '+escapeHtml(new Date(session.closedAt).toLocaleString("es-NI"))+'</h3><div class="dashboard-finance-metrics">'+
          session.balances.map(balance=>{
            const variance=Number(balance.difference||0);
            const label=variance===0?"Cuadrado":variance>0?"Sobrante":"Faltante";
            return '<article><span>'+escapeHtml(getCurrencySymbol(balance.currency))+' · contado</span><strong>'+formatMoney(balance.closing,balance.currency)+'</strong><small>Esperado: '+formatMoney(balance.expected,balance.currency)+' · '+label+': '+formatMoney(Math.abs(variance),balance.currency)+'</small></article>';
          }).join("")+'</div><p class="muted">'+escapeHtml(session.closingNote||"Sin nota de cierre")+'</p></section>';
      }else lastHost.innerHTML='<p class="muted">Todavía no hay una sesión de caja registrada.</p>';
    }
    return;
  }
  renderCashRegisterAmountFields("#cash-register-closing-counts",currencies,{attribute:"closing",blank:true});
  const balanceHost=$("#cash-register-balance-summary");
  if(balanceHost)balanceHost.innerHTML='<section class="dashboard-finance-currency"><h3>Sesión · '+escapeHtml(session.id)+'</h3><div class="dashboard-finance-metrics">'+
    session.balances.map(balance=>'<article><span>'+escapeHtml(getCurrencySymbol(balance.currency))+' · Saldo inicial</span><strong>'+formatMoney(balance.opening,balance.currency)+'</strong><small>Entradas: '+formatMoney(balance.cashIn,balance.currency)+'</small><small>Salidas: '+formatMoney(balance.cashOut,balance.currency)+'</small><small>Esperado ahora: '+formatMoney(balance.expected,balance.currency)+'</small></article>').join("")+
    '</div><p class="muted">Abierta: '+escapeHtml(new Date(session.openedAt).toLocaleString("es-NI"))+
    (session.openingNote?' · '+escapeHtml(session.openingNote):"")+'</p></section>';
  const adjustmentCurrency=$("#cash-register-adjustment-currency");
  if(adjustmentCurrency){
    const previous=adjustmentCurrency.value;
    adjustmentCurrency.innerHTML='<option value="">Elegir opción</option>'+currencies.map(item=>'<option value="'+escapeHtml(item.currency)+'">'+escapeHtml(getCurrencySymbol(item.currency))+'</option>').join("");
    adjustmentCurrency.value=currencies.some(item=>item.currency===previous)?previous:"";
  }
  const movementHost=$("#cash-register-movements");
  if(movementHost)movementHost.innerHTML=(data.cashMovements||[]).map(row=>'<section class="dashboard-finance-currency"><h3>'+escapeHtml(cashRegisterSourceLabel(row.source))+' · '+escapeHtml(getCurrencySymbol(row.currency))+'</h3><div class="dashboard-finance-metrics"><article><span>'+escapeHtml(row.direction==="inflow"?"Entrada":"Salida")+'</span><strong>'+formatMoney(row.amount,row.currency)+'</strong></article><article><span>Movimientos</span><strong>'+Number(row.eventCount||0).toLocaleString("es-NI")+'</strong></article></div></section>').join("")||'<p class="muted">Todavía no hay movimientos de efectivo en esta sesión.</p>';
}
function renderCashRegisterUnavailable(error) {
  const status=$("#cash-register-status");
  if(status)status.textContent="Caja no disponible";
  const last=$("#cash-register-last-session");
  if(last)last.innerHTML='<p class="muted">No se pudo consultar la caja. Verificá que la migración 0015 esté aplicada y que la API esté actualizada. '+escapeHtml(error?.message||"")+'</p>';
  const opening=$("#cash-register-opening-panel");if(opening)opening.hidden=true;
  const active=$("#cash-register-active-panel");if(active)active.hidden=true;
}
async function refreshCashRegister() {
  const result=await api("/api/admin/cash-register/session");
  if(!result?.success||!Array.isArray(result.currencies))throw new Error("La API no confirmó el estado de caja.");
  renderCashRegister(result);
}
function cashRegisterFormAmounts(form) {
  return Object.fromEntries([...form.querySelectorAll("[data-cash-currency]")].map(input=>[input.dataset.cashCurrency,input.value]));
}
function initializeCashRegister() {
  const openForm=$("#cash-register-open-form");
  const closeForm=$("#cash-register-close-form");
  const adjustmentForm=$("#cash-register-adjustment-form");
  if(!openForm||!closeForm||!adjustmentForm)return;
  if(openForm.dataset.initialized!=="true"){
    openForm.dataset.initialized="true";
    openForm.addEventListener("submit",async event=>{
      event.preventDefault();
      const button=openForm.querySelector('[type="submit"]');
      button.disabled=true;
      message("#cash-register-opening-message","Guardando apertura…");
      try{
        const result=await api("/api/admin/cash-register/open",{method:"POST",body:JSON.stringify({
          openingBalances:cashRegisterFormAmounts(openForm),note:new FormData(openForm).get("note")
        })});
        if(!result?.success||result.session?.status!=="open")throw new Error("La API no confirmó la apertura de caja.");
        openForm.reset();
        renderCashRegister(result);
        message("#cash-register-opening-message","Caja abierta. El saldo inicial quedó registrado por moneda.");
      }catch(error){
        let recovered=false;
        try{
          const current=await api("/api/admin/cash-register/session");
          if(current?.success&&current.session?.status==="open"){
            renderCashRegister(current);
            const status=$("#cash-register-status");
            if(status)status.textContent="Caja abierta · apertura confirmada";
            message("#cash-register-opening-message","La caja ya quedó abierta y se recuperó el estado guardado. No vuelvas a enviarla.");
            recovered=true;
          }
        }catch{
          // Keep the original failure visible if the status refresh also fails.
        }
        if(!recovered)message("#cash-register-opening-message",error.message+" Actualizá el estado de caja antes de volver a intentar.",true);
      }
      finally{button.disabled=false;}
    });
    closeForm.addEventListener("submit",async event=>{
      event.preventDefault();
      if(!confirm("¿Confirmás el cierre de caja y el arqueo físico de todas las monedas?"))return;
      const button=closeForm.querySelector('[type="submit"]');
      button.disabled=true;
      message("#cash-register-closing-message","Calculando arqueo y guardando cierre…");
      try{
        const result=await api("/api/admin/cash-register/close",{method:"POST",body:JSON.stringify({
          closingBalances:cashRegisterFormAmounts(closeForm),note:new FormData(closeForm).get("note")
        })});
        if(!result?.success||result.session?.status!=="closed")throw new Error("La API no confirmó el cierre de caja.");
        renderCashRegister(result);
        const differences=(result.session.balances||[]).filter(item=>Number(item.difference||0)!==0);
        message("#cash-register-closing-message",differences.length
          ?"Cierre guardado con diferencias en "+differences.map(item=>item.currency).join(", ")+". Revisá el último arqueo."
          :"Cierre guardado. Todas las monedas quedaron cuadradas.");
      }catch(error){message("#cash-register-closing-message",error.message,true);}
      finally{button.disabled=false;}
    });
    adjustmentForm.addEventListener("submit",async event=>{
      event.preventDefault();
      const form=new FormData(adjustmentForm),button=adjustmentForm.querySelector('[type="submit"]');
      button.disabled=true;
      message("#cash-register-adjustment-message","Registrando movimiento…");
      try{
        const result=await api("/api/admin/cash-register/movements",{method:"POST",body:JSON.stringify({
          direction:form.get("direction"),currency:form.get("currency"),
          amount:form.get("amount"),reason:form.get("reason"),notes:form.get("notes")
        })});
        if(!result?.success||result.session?.status!=="open")throw new Error("La API no confirmó el movimiento de caja.");
        const currency=$("#cash-register-adjustment-currency").value;
        adjustmentForm.reset();
        $("#cash-register-adjustment-currency").value=currency;
        renderCashRegister(result);
        message("#cash-register-adjustment-message","Movimiento registrado. El saldo esperado se actualizó.");
      }catch(error){message("#cash-register-adjustment-message",error.message,true);}
      finally{button.disabled=false;}
    });
  }
  void refreshCashRegister().catch(renderCashRegisterUnavailable);
}

function renderDashboardFinanceUnavailable() {
  const host=$("#dashboard-finance-summary");
  if(host)host.innerHTML='<p class="muted">No se pudo cargar el resumen financiero. Revisá la conexión con la API.</p>';
}
async function refreshDashboardFinanceSummary() {
  const result=await api("/api/admin/sales/summary?period=all");
  renderDashboardFinanceSummary(Array.isArray(result.summary)?result.summary:[]);
  try { await refreshFinanceReconciliation(); }
  catch { renderFinanceReconciliationUnavailable(); }
}
const operatingExpenseCategoryLabels = {
  delivery:"Entrega / delivery",marketing:"Publicidad / marketing",rent:"Alquiler",
  utilities:"Servicios básicos",supplies:"Suministros",packaging:"Empaque",
  fees:"Comisiones / tarifas",transport:"Transporte",taxes:"Impuestos",other:"Otros"
};
function currentLocalDate() {
  const now=new Date();
  return now.getFullYear()+"-"+String(now.getMonth()+1).padStart(2,"0")+"-"+String(now.getDate()).padStart(2,"0");
}
function renderOperatingExpenseSummary(rows) {
  const host=$("#operating-expense-summary");
  if(!host)return;
  if(!rows.length) { host.innerHTML='<p class="muted">No hay ventas ni gastos operativos registrados en este período.</p>'; return; }
  host.innerHTML=rows.map(row=>'<section class="operating-expense-currency"><h4>'+escapeHtml(getCurrencySymbol(row.currency))+'</h4><div class="operating-expense-metrics">'+
    '<article><span>Ventas</span><strong>'+formatMoney(row.revenue,row.currency)+'</strong></article>'+
    '<article><span>Costo de mercancía</span><strong>'+formatMoney(row.cost,row.currency)+'</strong></article>'+
    '<article><span>Ganancia bruta</span><strong>'+formatMoney(row.grossProfit,row.currency)+'</strong></article>'+
    '<article><span>Gastos de ventas</span><strong>'+formatMoney(row.expenses,row.currency)+'</strong></article>'+
    '<article><span>Gastos operativos</span><strong>'+formatMoney(row.operatingExpenses||0,row.currency)+'</strong></article>'+
    '<article class="is-profit"><span>Utilidad neta</span><strong>'+formatMoney(row.netProfit,row.currency)+'</strong></article>'+
    '</div></section>').join("");
}
function renderOperatingExpenses(rows) {
  const host=$("#operating-expenses-list"),count=$("#operating-expenses-count");
  if(count)count.textContent=rows.length+(rows.length===1?" movimiento":" movimientos");
  if(!host)return;
  host.innerHTML=rows.map(expense=>{
    const schedule=expense.paymentScheduleEnabled
      ?'<small>Pagado: '+formatMoney(expense.paidAmount||0,expense.currency)+' · Pendiente: '+formatMoney(expense.outstanding||0,expense.currency)+
        ' · Abonos: '+Number(expense.paidInstallmentCount||0)+'/'+Number(expense.installmentCount||1)+'</small>'
      :'';
    const paymentAction=expense.paymentScheduleEnabled&&Number(expense.outstanding)>0
      ?'<button type="button" class="button button-outline" data-open-operating-expense-payment="'+escapeHtml(expense.id)+'">Registrar abono</button>'
      :'';
    const deleteAction=expense.paymentScheduleEnabled&&(expense.payments||[]).length>0
      ?'<span class="muted">Con abonos registrados</span>'
      :'<button type="button" data-delete-operating-expense="'+escapeHtml(expense.id)+'">Eliminar</button>';
    return '<article class="operating-expense-item"><div class="operating-expense-item-copy"><strong>'+
      escapeHtml(expense.description)+'</strong><small>'+escapeHtml(expense.expenseDate)+' · '+
      escapeHtml(operatingExpenseCategoryLabels[expense.category]||"Otros")+' · '+
      escapeHtml(operatingExpensePaymentMethodLabels[expense.paymentMethod]||"Otro / no especificado")+
      (expense.baseAmount!==null&&expense.baseAmount!==undefined
        ?' · Contable: '+formatMoney(expense.baseAmount,expense.baseCurrency)+' · Tasa '+Number(expense.exchangeRateToBase).toLocaleString("es-NI",{maximumFractionDigits:10})
        :' · Sin snapshot contable')+
      (expense.notes?' · '+escapeHtml(expense.notes):"")+'</small>'+schedule+'</div><strong class="operating-expense-item-amount">'+
      formatMoney(expense.amount,expense.currency)+'</strong>'+paymentAction+deleteAction+'</article>';
  }).join("")||'<p class="muted">No hay gastos operativos registrados para este mes.</p>';
  host.querySelectorAll("[data-open-operating-expense-payment]").forEach(button=>{
    button.addEventListener("click",()=>{void openOperatingExpensePaymentDialog(button.dataset.openOperatingExpensePayment);});
  });
  host.querySelectorAll("[data-delete-operating-expense]").forEach(button=>{
    button.addEventListener("click",async()=>{
      if(!confirm("¿Eliminar este gasto? La utilidad del período se recalculará."))return;
      button.disabled=true;
      try {
        await api("/api/admin/operating-expenses/"+encodeURIComponent(button.dataset.deleteOperatingExpense),{method:"DELETE"});
        operatingExpensesLoaded=false;
        await refreshOperatingExpenses();
        await refreshDashboardFinanceSummary().catch(()=>{});
        message("#operating-expense-message","Gasto eliminado y resultados actualizados.");
      } catch(error) {
        message("#operating-expense-message",error.message,true);
        button.disabled=false;
      }
    });
  });
}
async function openOperatingExpensePaymentDialog(expenseId) {
  const returnFocus=document.activeElement;
  const expense=operatingExpenses.find(item=>item.id===String(expenseId));
  const dialog=$("#operating-expense-payment-dialog"),form=$("#operating-expense-payment-form");
  if(!expense||!dialog||!form)return;
  form.dataset.expenseId=expense.id;
  const remaining=Number(expense.outstanding||0);
  const summary=$("#operating-expense-payment-summary");
  if(summary)summary.textContent=expense.description+" · Total "+formatMoney(expense.amount,expense.currency)+
    " · Abonado "+formatMoney(expense.paidAmount||0,expense.currency)+" · Pendiente "+formatMoney(remaining,expense.currency)+
    " · Pago "+(Number(expense.paidInstallmentCount||0)+1)+" de "+Number(expense.installmentCount||1);
  const history=$("#operating-expense-payment-history");
  if(history)history.innerHTML=(expense.payments||[]).map(payment=>
    '<li><strong>'+formatMoney(payment.amount,payment.currency)+'</strong> · '+escapeHtml(payment.paidAt)+
    ' · '+escapeHtml(operatingExpensePaymentMethodLabels[payment.paymentMethod]||payment.paymentMethod)+
    (payment.bankLabel?' · '+escapeHtml(payment.bankLabel):'')+'</li>'
  ).join("")||'<li class="muted">Todavía no hay abonos registrados.</li>';
  const amount=form.elements.namedItem("amount");
  amount.max=String(remaining);
  amount.value=remaining.toFixed(2);
  const date=$("#operating-expense-payment-date");
  setDayFirstDateInputValue(date,currentLocalDate());
  const bankSelect=$("#operating-expense-payment-bank-account");
  bankSelect.innerHTML='<option value="">Seleccioná una cuenta</option>';
  const options=await api("/api/admin/bank-accounts/options").catch(()=>({accounts:[]}));
  (options.accounts||[]).filter(account=>account.isActive&&account.currency===expense.currency).forEach(account=>{
    const option=document.createElement("option");
    option.value=account.id;
    option.textContent=account.bankName+" · "+account.accountAlias+" · "+account.currency;
    bankSelect.append(option);
  });
  $("#operating-expense-payment-method").value="cash";
  $("#operating-expense-payment-bank-field").hidden=true;
  bankSelect.required=false;
  message("#operating-expense-payment-message","");
  openAdminInlineOperation(dialog,{opener:returnFocus});
}
function initializeOperatingExpensePaymentDialog() {
  const dialog=$("#operating-expense-payment-dialog"),form=$("#operating-expense-payment-form");
  if(!dialog||!form||form.dataset.initialized==="true")return;
  form.dataset.initialized="true";
  $("#operating-expense-payment-close")?.addEventListener("click",()=>closeAdminInlineOperation(dialog));
  $("#operating-expense-payment-method")?.addEventListener("change",event=>{
    const visible=event.target.value==="transfer";
    $("#operating-expense-payment-bank-field").hidden=!visible;
    $("#operating-expense-payment-bank-account").required=visible;
  });
  form.addEventListener("submit",async event=>{
    event.preventDefault();
    const submit=$("#operating-expense-payment-submit"),values=new FormData(form);
    const payload={
      amount:values.get("amount"),paidAt:readDayFirstDateInputValue($("#operating-expense-payment-date")),
      paymentMethod:values.get("paymentMethod"),bankAccountId:values.get("bankAccountId")||null
    };
    submit.disabled=true;
    message("#operating-expense-payment-message","Registrando abono…");
    try {
      const result=await api("/api/admin/operating-expenses/"+encodeURIComponent(form.dataset.expenseId)+"/payments",{
        method:"POST",body:JSON.stringify(payload)
      });
      if(!result?.success||!result.payment)throw new Error("La API no confirmó el abono.");
      closeAdminInlineOperation(dialog);
      operatingExpensesLoaded=false;
      await refreshOperatingExpenses();
      await refreshDashboardFinanceSummary().catch(()=>{});
      document.querySelector("#dashboard")?.dispatchEvent(new CustomEvent("jb:operating-expense-payment-saved"));
      message("#operating-expense-message","Abono registrado. El saldo pendiente y las cuentas se actualizaron.");
    } catch(error) {
      message("#operating-expense-payment-message",error.message,true);
    } finally {submit.disabled=false;}
  });
}
function expenseMonthRange(month) {
  if(!/^\d{4}-(0[1-9]|1[0-2])$/u.test(month))throw new Error("Seleccioná un mes válido.");
  const [year,monthNumber]=month.split("-").map(Number);
  return {from:month+"-01",to:new Date(Date.UTC(year,monthNumber,0)).toISOString().slice(0,10)};
}
async function refreshOperatingExpenses() {
  const month=$("#expenses-month")?.value||currentLocalDate().slice(0,7);
  const {from,to}=expenseMonthRange(month);
  const [expenseResult,summaryResult]=await Promise.all([
    api("/api/admin/operating-expenses?from="+encodeURIComponent(from)+"&to="+encodeURIComponent(to)),
    api("/api/admin/sales/summary?period=month&month="+encodeURIComponent(month))
  ]);
  operatingExpenses=Array.isArray(expenseResult.expenses)?expenseResult.expenses:[];
  renderOperatingExpenses(operatingExpenses);
  renderOperatingExpenseSummary(Array.isArray(summaryResult.summary)?summaryResult.summary:[]);
  operatingExpensesLoaded=true;
}
function ensureOperatingExpensesLoaded() {
  if(operatingExpensesLoaded)return Promise.resolve();
  if(!operatingExpensesLoadingPromise) {
    operatingExpensesLoadingPromise=refreshOperatingExpenses()
      .catch(error=>{message("#operating-expense-message",error.message,true);throw error;})
      .finally(()=>{operatingExpensesLoadingPromise=null;});
  }
  return operatingExpensesLoadingPromise;
}
function initializeOperatingExpenses() {
  const form=$("#operating-expense-form"),monthInput=$("#expenses-month");
  const dateInput=$("#operating-expense-date"),currencySelect=$("#operating-expense-currency");
  if(!form||!monthInput||!dateInput||!currencySelect)return;
  if(!monthInput.value)monthInput.value=currentLocalDate().slice(0,7);
  if(!dateInput.value)setDayFirstDateInputValue(dateInput,currentLocalDate());
  const currencies=(data.currencies||[]).filter(item=>item?.enabled!==false);
  const previous=currencySelect.value;
  currencySelect.replaceChildren(new Option("Elegir opción",""),...currencies.map(item=>{
    const option=document.createElement("option");
    option.value=String(item.code??"");
    option.textContent=getCurrencySymbol(item.code)+" · "+String(item.name??"");
    return option;
  }));
  currencySelect.value=previous&&[...currencySelect.options].some(option=>option.value===previous)?previous:"";
  if(form.dataset.initialized==="true")return;
  form.dataset.initialized="true";
  setDayFirstDateInputValue($("#operating-expense-initial-payment-date"),currentLocalDate());
  initializeOperatingExpensePaymentDialog();
  monthInput.addEventListener("change",()=>{operatingExpensesLoaded=false;void ensureOperatingExpensesLoaded().catch(()=>{});});
  form.addEventListener("submit",async event=>{
    event.preventDefault();
    const submit=form.querySelector('[type="submit"]'),values=new FormData(form);
    const initialPaymentDate=$("#operating-expense-initial-payment-date");
    const payload={
      description:values.get("description"),category:values.get("category"),currency:values.get("currency"),
      amount:values.get("amount"),expenseDate:readDayFirstDateInputValue(dateInput),notes:values.get("notes"),
      installmentCount:values.get("installmentCount"),
      initialPayment:{
        amount:values.get("initialPaymentAmount"),
        paymentMethod:values.get("paymentMethod")||"other",
        bankAccountId:values.get("bankAccountId")||null,
        paidAt:readDayFirstDateInputValue(initialPaymentDate)
      }
    };
    submit.disabled=true;
    message("#operating-expense-message","Guardando gasto…");
    try {
      const result=await api("/api/admin/operating-expenses",{method:"POST",body:JSON.stringify(payload)});
      if(!result?.success||!result.expense)throw new Error("La API no confirmó el registro del gasto.");
      const keepCurrency=currencySelect.value;
      form.reset();currencySelect.value=keepCurrency;setDayFirstDateInputValue(dateInput,currentLocalDate());
      setDayFirstDateInputValue(initialPaymentDate,currentLocalDate());
      form.querySelector('[name="installmentCount"]').value="1";
      form.querySelector('[name="initialPaymentAmount"]').value="0";
      form.querySelector('[name="paymentMethod"]').dispatchEvent(new Event("change",{bubbles:true}));
      operatingExpensesLoaded=false;
      await refreshOperatingExpenses();
      await refreshDashboardFinanceSummary().catch(()=>{});
      document.querySelector("#dashboard")?.dispatchEvent(new CustomEvent("jb:operating-expense-payment-saved"));
      message("#operating-expense-message","Gasto registrado. El primer abono y el saldo pendiente quedaron actualizados.");
    } catch(error) {
      message("#operating-expense-message",error.message,true);
    } finally { submit.disabled=false; }
  });
}
function renderSalesSummary(rows) {
  const host=$("#sales-summary-cards");
  if(!host)return;
  if(!rows.length){host.innerHTML='<p class="muted">Todavía no hay ventas registradas.</p>';return;}
  host.innerHTML=rows.map(row=>`<div class="sales-currency-group"><h3>${escapeHtml(getCurrencySymbol(row.currency))}</h3><div class="sales-metrics">
    <article><span>Ventas</span><strong>${formatMoney(row.revenue,row.currency)}</strong></article>
    <article><span>Costo de mercancía</span><strong>${formatMoney(row.cost,row.currency)}</strong></article>
    <article><span>Ganancia bruta</span><strong>${formatMoney(row.grossProfit,row.currency)}</strong></article>
    <article><span>Gastos vinculados a ventas</span><strong>${formatMoney(row.expenses,row.currency)}</strong></article>
    <article><span>Gastos operativos</span><strong>${formatMoney(row.operatingExpenses||0,row.currency)}</strong></article>
    <article class="sales-net"><span>Ganancia neta</span><strong>${formatMoney(row.netProfit,row.currency)}</strong></article>
    <article><span>Unidades vendidas</span><strong>${Number(row.units)||0}</strong></article>
    <article><span>Dinero cobrado</span><strong>${formatMoney(row.collected,row.currency)}</strong></article>
    <article><span>Saldo pendiente</span><strong>${formatMoney(row.outstanding,row.currency)}</strong></article>
  </div></div>`).join("");
}
function renderSalesTable(rows) {
  const body=$("#sales-table");if(!body)return;
  body.innerHTML=rows.map(s=>{
    const revenue=Number(s.totalRevenue??s.unitSalePrice*s.quantity),cost=Number(s.totalCost??s.unitCost*s.quantity);
    const net=Number(s.netProfit??(revenue-cost-Number(s.extraExpense||0)));
    const meta=[s.isHistorical?"Venta histórica · Sin movimiento de inventario":"",s.customerName?"Cliente: "+s.customerName:"",s.isCredit?"Al crédito · Cobrado: "+formatMoney(s.paid,s.currency)+" · Pendiente: "+formatMoney(s.balance,s.currency):s.orderId?"Contado":"",s.discount?"Descuento: "+formatMoney(s.discount,s.currency):"",s.baseCurrency&&s.baseTotal!=null?"Equivalente contable: "+formatMoney(s.baseTotal,s.baseCurrency):""].filter(Boolean).join(" · ");
    const product='<strong>'+escapeHtml(s.productName)+'</strong>'+(meta?'<small class="sales-row-meta">'+escapeHtml(meta)+'</small>':"");
    const action=s.orderId?'<span class="muted">—</span>':'<button type="button" data-delete-sale="'+escapeHtml(s.id)+'">Eliminar</button>';
    return '<tr><td data-label="Fecha">'+escapeHtml(s.soldAt)+'</td><td data-label="Producto">'+product+'</td><td data-label="Cantidad">'+s.quantity+'</td><td data-label="Venta">'+formatMoney(revenue,s.currency)+'</td><td data-label="Costo">'+formatMoney(cost,s.currency)+'</td><td data-label="Ganancia neta">'+formatMoney(net,s.currency)+'</td><td data-label="Acción">'+action+'</td></tr>';
  }).join("")||'<tr><td colspan="7" class="muted">No hay ventas registradas.</td></tr>';
}

function renderCustomerSummary() {
  const total = customersLoaded ? customers.length : null;
  const active = customersLoaded ? customers.filter(customer => customer.isActive).length : null;
  const totalLabel = total === null ? "—" : String(total);
  const activeLabel = active === null ? "—" : String(active);
  const nodes = [
    ["#dashboard-total-customers", totalLabel], ["#dashboard-active-customers", activeLabel],
    ["#credits-customer-total", totalLabel], ["#credits-customer-active", activeLabel]
  ];
  for (const [selector, value] of nodes) { const node = $(selector); if (node) node.textContent = value; }
}
function groupedCreditAmount(rows,key) {
  return rows.filter(row=>Number(row[key]||0)>0).map(row=>formatMoney(row[key],row.currency)).join(" · ")||"—";
}
function renderCreditPortfolioUnavailable() {
  const balance=$("#dashboard-credit-balance");if(balance)balance.textContent="No disponible";
  const table=$("#credit-orders-table");if(table)table.innerHTML='<tr><td colspan="8" class="muted">No se pudo cargar la cartera. Comprobá la migración 0007 y la API.</td></tr>';
}
function renderCreditPortfolio() {
  const sold=$("#credits-credit-sold"),outstanding=$("#credits-credit-outstanding");
  const count=$("#credits-credit-count"),overdue=$("#credits-overdue-count");
  if(sold)sold.textContent=groupedCreditAmount(creditOverview,"creditSold");
  if(outstanding)outstanding.textContent=groupedCreditAmount(creditOverview,"outstanding");
  if(count)count.textContent=creditOverview.reduce((sum,row)=>sum+Number(row.orderCount||0),0)+" ventas registradas";
  if(overdue)overdue.textContent=creditOverview.reduce((sum,row)=>sum+Number(row.overdueOrders||0),0)+" vencidas";
  const dash=$("#dashboard-credit-balance");
  if(dash)dash.textContent=groupedCreditAmount(creditOverview,"outstanding")||"Sin saldos pendientes";

  const accounts=groupCreditOrdersByCustomer(creditOrders);
  const pendingAccounts=filterCreditAccounts(accounts,"pending");
  const settledAccounts=filterCreditAccounts(accounts,"settled");
  const visibleAccounts=activeCreditOrderFilter==="settled"?settledAccounts:pendingAccounts;
  const pendingCount=$("#credit-pending-count"),settledCount=$("#credit-settled-count");
  if(pendingCount)pendingCount.textContent=String(pendingAccounts.length);
  if(settledCount)settledCount.textContent=String(settledAccounts.length);
  document.querySelectorAll("[data-credit-orders-filter]").forEach(button=>{
    button.setAttribute("aria-pressed",button.dataset.creditOrdersFilter===activeCreditOrderFilter?"true":"false");
  });
  const countNode=$("#credit-orders-count");
  if(countNode)countNode.textContent=visibleAccounts.length+(visibleAccounts.length===1?" cliente":" clientes");
  const table=$("#credit-orders-table");
  if(!table)return;
  const emptyMessage=activeCreditOrderFilter==="settled"
    ?"Todavía no hay cuentas completamente liquidadas."
    :"No hay clientes con saldo pendiente.";
  table.innerHTML=visibleAccounts.map(account=>{
    const sales=account.orders.map(order=>{
      const balance=Number(order.balance||0);
      return '<article class="credit-account-sale">'+
        '<div class="credit-account-sale__heading"><strong>Venta '+escapeHtml(order.soldAt||"Sin fecha")+'</strong><span>'+escapeHtml(order.productName||"Venta sin detalle")+'</span></div>'+
        '<div class="credit-account-sale__figures"><span>Total: '+formatMoney(order.total,order.currency)+'</span><span>Abonado: '+formatMoney(order.paid,order.currency)+'</span><span>Condonado: '+formatMoney(order.waived||0,order.currency)+'</span><strong>Pendiente: '+formatMoney(balance,order.currency)+'</strong></div>'+
        '<div class="credit-account-sale__actions"><span>'+(order.dueDate?"Vence: "+escapeHtml(order.dueDate):"Sin vencimiento")+'</span><button type="button" class="button button-outline credit-payment-open" data-credit-order-payment="'+escapeHtml(order.id)+'">'+(balance>0?"Gestionar venta":"Ver movimientos")+'</button></div>'+
      '</article>';
    }).join("");
    const customerAction=account.customerId&&customers.some(item=>String(item.id)===String(account.customerId))
      ?'<button type="button" class="credit-account-customer-link" data-credit-customer-profile="'+escapeHtml(account.customerId)+'">'+escapeHtml(account.customerName)+'</button>'
      :'<strong>'+escapeHtml(account.customerName)+'</strong>';
    return '<tr class="credit-account-row">'+
      '<td data-label="Última venta">'+escapeHtml(account.latestSoldAt||"—")+'</td>'+
      '<td data-label="Cliente"><div class="credit-account-customer">'+customerAction+'<small>'+account.orderCount+' '+(account.orderCount===1?"venta":"ventas")+'</small></div></td>'+
      '<td data-label="Productos"><details class="credit-account-details"><summary>Ver '+account.orderCount+' '+(account.orderCount===1?"venta":"ventas")+' y productos</summary><div class="credit-account-sales">'+sales+'</div></details></td>'+
      '<td data-label="Total">'+formatMoney(account.purchases,account.currency)+'</td>'+
      '<td data-label="Cobrado">'+formatMoney(account.collected,account.currency)+'</td>'+
      '<td data-label="Pendiente"><strong>'+formatMoney(account.outstanding,account.currency)+'</strong><small class="credit-account-waived">Condonado: '+formatMoney(account.waived,account.currency)+'</small></td>'+
      '<td data-label="Vence">'+escapeHtml(account.nextDueDate||"—")+'</td>'+
      '<td data-label="Acciones"><button type="button" class="button button-outline credit-account-open" data-credit-customer-profile="'+escapeHtml(account.customerId||"")+'" '+(!account.customerId?"disabled":"")+'>'+(account.customerId?"Expediente":"Sin expediente")+'</button></td>'+
    '</tr>';
  }).join("")||'<tr><td colspan="8" class="muted">'+emptyMessage+'</td></tr>';
}

document.querySelectorAll("[data-credit-orders-filter]").forEach(button=>{
  button.addEventListener("click",()=>{
    const next=button.dataset.creditOrdersFilter;
    if(next!=="pending"&&next!=="settled")return;
    activeCreditOrderFilter=next;
    renderCreditPortfolio();
  });
});

// Delegate the action from the document so it survives table re-renders and
// remains available when the credit ledger is rebuilt after API refreshes.
if(!document.documentElement.dataset.creditPaymentActionBound){
  document.documentElement.dataset.creditPaymentActionBound="true";
  document.addEventListener("click",event=>{
    const customerButton=event.target instanceof Element
      ?event.target.closest("#credit-orders-table [data-credit-customer-profile]")
      :null;
    if(customerButton&&customerButton.dataset.creditCustomerProfile){
      event.preventDefault();
      event.stopPropagation();
      void openCustomerProfile(customerButton.dataset.creditCustomerProfile);
      return;
    }
    const button=event.target instanceof Element
      ?event.target.closest("#credit-orders-table [data-credit-order-payment]")
      :null;
    if(!button)return;
    event.preventDefault();
    event.stopPropagation();
    void openCreditPaymentDialog(button.dataset.creditOrderPayment);
  },true);
}
async function refreshCreditPortfolio() {
  const [summaryResult,ordersResult]=await Promise.all([api("/api/admin/sales/credit-summary"),api("/api/admin/sales/orders?paymentType=credit&limit=500")]);
  creditOverview=Array.isArray(summaryResult.summary)?summaryResult.summary:[];
  creditOrders=Array.isArray(ordersResult.orders)?ordersResult.orders:[];
  renderCreditPortfolio();
}
function renderCreditPaymentHistory(payments,adjustments=[],adjustmentWarning="") {
  const list=$("#credit-payment-history");if(!list)return;
  const methodLabels={transfer:"Transferencia",cash:"Efectivo",cash_on_delivery:"Contraentrega",card:"Tarjeta (registro histórico)",other:"Otro (registro histórico)"};
  const kindLabels={initial:"Prima inicial",installment:"Abono"};
  const entries=[
    ...(Array.isArray(payments)?payments:[]).map(payment=>({kind:"payment",date:String(payment.paidAt||""),createdAt:String(payment.createdAt||""),value:payment})),
    ...(Array.isArray(adjustments)?adjustments:[]).map(adjustment=>({kind:"adjustment",date:String(adjustment.adjustedAt||""),createdAt:String(adjustment.createdAt||""),value:adjustment}))
  ].sort((a,b)=>b.date.localeCompare(a.date)||b.createdAt.localeCompare(a.createdAt));
  const makeTextNode=(tag,className,value)=>{
    const node=document.createElement(tag);
    if(className)node.className=className;
    node.textContent=String(value??"");
    return node;
  };
  const rows=entries.map(entry=>{
    const item=document.createElement("li");
    if(entry.kind==="adjustment"){
      const adjustment=entry.value;
      item.className="credit-history-adjustment";
      const details=document.createElement("span");
      details.append(
        makeTextNode("strong","", "Condonación de saldo"),
        makeTextNode("small","",String(adjustment.adjustedAt||"")+" · "+String(adjustment.reason||"Sin motivo"))
      );
      item.append(details,makeTextNode("strong","","−"+formatMoney(adjustment.amount,adjustment.currency)));
      return item;
    }
    const payment=entry.value;
    const details=document.createElement("span");
    details.append(
      makeTextNode("strong","",kindLabels[payment.paymentKind]||"Pago"),
      makeTextNode("small","",String(payment.paidAt||"")+" · "+(methodLabels[payment.paymentMethod]||"Otro"))
    );
    if(payment.appliedCurrency&&payment.appliedCurrency!==payment.currency){
      const rate=Number(payment.exchangeRateToOrder||0).toLocaleString("es-NI",{maximumFractionDigits:10});
      details.append(makeTextNode("small","","Aplicado a la factura: "+formatMoney(payment.appliedAmount,payment.appliedCurrency)+" · Tasa "+rate));
    }
    if(payment.baseCurrency&&payment.baseAmount!=null){
      details.append(makeTextNode("small","","Valor contable: "+formatMoney(payment.baseAmount,payment.baseCurrency)));
    }
    item.append(details,makeTextNode("strong","",formatMoney(payment.amount,payment.currency)));
    return item;
  });
  if(adjustmentWarning)rows.push(makeTextNode("li","muted",adjustmentWarning));
  if(!rows.length)rows.push(makeTextNode("li","muted","Esta venta todavía no tiene pagos ni ajustes registrados."));
  list.replaceChildren(...rows);
}
async function loadCreditPaymentHistory(orderId) {
  const list=$("#credit-payment-history");
  if(list)list.innerHTML='<li class="muted">Cargando movimientos…</li>';
  const [paymentResult,adjustmentResult]=await Promise.allSettled([
    api("/api/admin/sales/orders/"+encodeURIComponent(orderId)+"/payments"),
    api("/api/admin/sales/orders/"+encodeURIComponent(orderId)+"/adjustments")
  ]);
  if(paymentResult.status==="rejected")throw paymentResult.reason;
  const adjustments=adjustmentResult.status==="fulfilled"&&Array.isArray(adjustmentResult.value.adjustments)
    ?adjustmentResult.value.adjustments:[];
  const warning=adjustmentResult.status==="rejected"
    ?"No se pudo consultar el registro de condonaciones. Verificá que la migración 0008 esté aplicada."
    :"";
  renderCreditPaymentHistory(
    Array.isArray(paymentResult.value.payments)?paymentResult.value.payments:[],
    adjustments,
    warning
  );
}
async function openCreditPaymentDialog(orderId) {
  const order=creditOrders.find(item=>String(item.id)===String(orderId));
  if(!order)return;
  const returnFocus=document.activeElement;
  activeCreditOrderId=String(order.id);
  $("#credit-payment-title").textContent="Pagos · "+(order.customerName||"Cliente");
  $("#credit-payment-order-summary").textContent="Venta "+order.soldAt+" · Total "+formatMoney(order.total,order.currency)+" · Cobrado "+formatMoney(order.paid,order.currency)+" · Condonado "+formatMoney(order.waived||0,order.currency)+" · Saldo "+formatMoney(order.balance,order.currency)+(order.baseCurrency&&order.baseTotal!=null?" · Contable "+formatMoney(order.baseTotal,order.baseCurrency):"");
  resetCreditPaymentLines();
  setDayFirstDateMinimum($("#credit-payment-date"),order.soldAt||"");
  setDayFirstDateInputValue($("#credit-payment-date"),currentLocalDate());
  const condonationDetails=$("#credit-condonation-details");
  const condonationAmount=$("#credit-condonation-amount");
  const condonationReason=$("#credit-condonation-reason");
  const condonationDate=$("#credit-condonation-date");
  if(condonationDetails)condonationDetails.hidden=Number(order.balance||0)<=0;
  if(condonationAmount){condonationAmount.max=String(Math.max(0,Number(order.balance||0)));condonationAmount.value=Number(order.balance||0)>0?Number(order.balance).toFixed(2):"";}
  if(condonationReason)condonationReason.value="";
  if(condonationDate){setDayFirstDateMinimum(condonationDate,order.soldAt||"");setDayFirstDateInputValue(condonationDate,currentLocalDate());}
  updateCreditPaymentTotal();
  message("#credit-payment-message",Number(order.balance)>0?"Podés dividir este abono entre varias formas de pago. La suma no puede superar el saldo pendiente.":"Cuenta liquidada. Podés consultar el historial de pagos.");
  const dialog=$("#credit-payment-dialog");
  if(dialog.hidden){
    openAdminInlineOperation(dialog,{module:"credits",view:"credit-payment",opener:returnFocus});
  }
  // Defensive fallback: if the navigation controller did not handle the
  // inline event, reveal the owning view rather than leaving the click inert.
  if(dialog.hidden){
    const panel=$("#admin-panel-credits");
    const nav=$("#admin-nav-credits");
    if(panel&&$("#dashboard")?.dataset.activeModule!=="credits")nav?.click();
    if(panel){
      panel.querySelectorAll("[data-operation-view]").forEach(view=>{view.hidden=view!==dialog;});
      panel.hidden=false;
      panel.dataset.activeOperation="credit-payment";
      dialog.hidden=false;
    }
  }
  try{await loadCreditPaymentHistory(activeCreditOrderId);}
  catch(error){
    const history=$("#credit-payment-history");
    if(history)history.innerHTML='<li class="muted">No se pudo cargar el historial de pagos.</li>';
    message("#credit-payment-message","No se pudo cargar el historial: "+error.message,true);
  }
}
$("#credit-payment-close")?.addEventListener("click",()=>closeAdminInlineOperation($("#credit-payment-dialog")));
$("#credit-payment-form")?.addEventListener("submit",async event=>{
  event.preventDefault();
  const form=event.currentTarget,submit=$("#credit-payment-submit");
  if(form.dataset.submitting==="true"||!activeCreditOrderId)return;
  const payload={
    payments:collectCreditPaymentLines(),
    paidAt:readDayFirstDateInputValue($("#credit-payment-date"))
  };
  if(!payload.payments.length){
    message("#credit-payment-message","Ingresá al menos un importe para registrar el abono.",true);
    return;
  }
  if(!payload.paidAt){
    message("#credit-payment-message","Indicá la fecha de recepción del abono.",true);
    return;
  }
  updateCreditPaymentTotal();
  if(submit.disabled){
    message("#credit-payment-message","Revisá los importes, las tasas de cambio y el saldo pendiente antes de continuar.",true);
    return;
  }
  const order=creditOrders.find(item=>String(item.id)===String(activeCreditOrderId));
  if(!order){
    message("#credit-payment-message","No se encontró la cuenta de crédito que se va a actualizar.",true);
    return;
  }
  const paymentMethodLabels={cash:"Efectivo",transfer:"Transferencia",cash_on_delivery:"Contraentrega",card:"Tarjeta (registro histórico)",other:"Otro"};
  const paymentDetails=payload.payments.map((payment,index)=>
    "Pago "+(index+1)+": "+formatMoney(payment.amount,payment.currency)+" · "+(paymentMethodLabels[payment.paymentMethod]||"Otro")
  ).join(" / ");
  const reviewRows=[
    ["Cliente",order.customerName||"Cliente"],
    ["Venta",order.soldAt||"Fecha no disponible"],
    ["Total de la venta",formatMoney(order.total,order.currency)],
    ["Pagado antes del abono",formatMoney(order.paid,order.currency)],
    ["Saldo pendiente antes del abono",formatMoney(order.balance,order.currency)],
    ["Fecha de recepción",payload.paidAt],
    ["Detalle del abono",paymentDetails],
    ["Total aplicado",$("#credit-payment-total")?.textContent||"—"],
    ["Saldo después del abono",$("#credit-payment-total-note")?.textContent||"—"]
  ];
  form.dataset.submitting="true";
  submit.disabled=true;
  message("#credit-payment-message","Revisá los datos del abono…");
  try{
    if(!await confirmAdminRecordReview("Verificar abono de crédito",reviewRows)){
      message("#credit-payment-message","Abono cancelado. No se registró ningún pago.");
      return;
    }
    message("#credit-payment-message","Registrando abono…");
    const result=await api("/api/admin/sales/orders/"+encodeURIComponent(activeCreditOrderId)+"/payments",{method:"POST",body:JSON.stringify(payload)});
    if(!result?.success||!result.order)throw new Error("La API no confirmó el registro del abono.");
    await refreshCreditPortfolio();
    await refreshDashboardFinanceSummary().catch(()=>{});
    const updated=creditOrders.find(item=>String(item.id)===activeCreditOrderId);
    if(updated){
      $("#credit-payment-order-summary").textContent="Venta "+updated.soldAt+" · Total "+formatMoney(updated.total,updated.currency)+" · Cobrado "+formatMoney(updated.paid,updated.currency)+" · Saldo "+formatMoney(updated.balance,updated.currency);
      // Keep submission locked until the finally block clears form.dataset.submitting.
      // updateCreditPaymentTotal() restores the correct enabled state after the async refreshes finish.
    }
    resetCreditPaymentLines();
    await loadCreditPaymentHistory(activeCreditOrderId);
    message("#credit-payment-message",updated&&Number(updated.balance)<=0?"Abono registrado. La cuenta quedó liquidada.":"Abono registrado. El saldo pendiente fue actualizado.");
    if(salesLoaded)await refreshSales();
  }catch(error){message("#credit-payment-message",error.message,true);}
  finally{
    form.dataset.submitting="";
    updateCreditPaymentTotal();
  }
});
$("#credit-condonation-form")?.addEventListener("submit",async event=>{
  event.preventDefault();
  const form=event.currentTarget,submit=$("#credit-condonation-submit");
  if(form.dataset.submitting==="true"||!activeCreditOrderId)return;
  const order=creditOrders.find(item=>String(item.id)===String(activeCreditOrderId));
  if(!order||Number(order.balance||0)<=0){
    message("#credit-condonation-message","Esta venta no tiene saldo pendiente que condonar.",true);
    return;
  }
  const payload={
    amount:Number($("#credit-condonation-amount")?.value),
    reason:String($("#credit-condonation-reason")?.value||"").trim(),
    adjustedAt:readDayFirstDateInputValue($("#credit-condonation-date"))
  };
  if(!Number.isFinite(payload.amount)||payload.amount<=0||payload.amount>Number(order.balance)){
    message("#credit-condonation-message","El importe debe ser mayor que cero y no puede superar el saldo pendiente.",true);
    return;
  }
  if(payload.reason.length<3||payload.reason.length>300){
    message("#credit-condonation-message","Escribí un motivo de entre 3 y 300 caracteres.",true);
    return;
  }
  if(!payload.adjustedAt){
    message("#credit-condonation-message","Indicá la fecha de la condonación.",true);
    return;
  }
  const reviewRows=[
    ["Cliente",order.customerName||"Cliente"],
    ["Venta",order.soldAt||"Fecha no disponible"],
    ["Productos",order.productName||"Venta sin detalle"],
    ["Saldo pendiente",formatMoney(order.balance,order.currency)],
    ["Importe a condonar",formatMoney(payload.amount,order.currency)],
    ["Motivo",payload.reason],
    ["Saldo restante",formatMoney(Number(order.balance)-payload.amount,order.currency)],
    ["Tratamiento contable","Condonación; no se registra como dinero recibido"]
  ];
  form.dataset.submitting="true";
  submit.disabled=true;
  message("#credit-condonation-message","Revisá la condonación antes de guardarla…");
  try{
    if(!await confirmAdminRecordReview("Verificar condonación de saldo",reviewRows)){
      message("#credit-condonation-message","Condonación cancelada. No se modificó la cuenta.");
      return;
    }
    message("#credit-condonation-message","Registrando condonación…");
    const result=await api("/api/admin/sales/orders/"+encodeURIComponent(activeCreditOrderId)+"/adjustments",{
      method:"POST",body:JSON.stringify(payload)
    });
    if(!result?.success||!result.order)throw new Error("La API no confirmó la condonación.");
    await refreshCreditPortfolio();
    const updated=creditOrders.find(item=>String(item.id)===activeCreditOrderId);
    if(updated){
      $("#credit-payment-order-summary").textContent="Venta "+updated.soldAt+" · Total "+formatMoney(updated.total,updated.currency)+" · Cobrado "+formatMoney(updated.paid,updated.currency)+" · Condonado "+formatMoney(updated.waived||0,updated.currency)+" · Saldo "+formatMoney(updated.balance,updated.currency);
      const amountField=$("#credit-condonation-amount");
      const detailsNode=$("#credit-condonation-details");
      if(amountField){amountField.max=String(Math.max(0,Number(updated.balance||0)));amountField.value=Number(updated.balance||0)>0?Number(updated.balance).toFixed(2):"";}
      if(detailsNode)detailsNode.hidden=Number(updated.balance||0)<=0;
    }
    await loadCreditPaymentHistory(activeCreditOrderId);
    message("#credit-condonation-message","Condonación registrada. No se contabilizó como cobro recibido.");
    message("#credit-payment-message","Saldo de la venta actualizado.");
  }catch(error){
    message("#credit-condonation-message",error.message,true);
  }finally{
    form.dataset.submitting="";
    submit.disabled=false;
  }
});

const customerProfileMethods = Object.freeze({cash:"Contado",credit:"Crédito",initial:"Prima inicial",installment:"Abono"});
function customerProfileTotals(orders) {
  const grouped=new Map();
  for(const order of orders){
    const key=String(order.currency||"");
    if(!grouped.has(key))grouped.set(key,{currency:key,purchases:0,collected:0,waived:0,balance:0,profit:0,count:0});
    const row=grouped.get(key);
    row.purchases+=Number(order.total||0);
    row.collected+=Number(order.paid||0);
    row.waived+=Number(order.waived||0);
    row.balance+=Number(order.balance||0);
    row.profit+=Number(order.netProfit||0);
    row.count+=1;
  }
  return [...grouped.values()];
}
function renderCustomerProfile(orders) {
  const summary=$("#customer-profile-summary"),history=$("#customer-profile-orders");
  if(!summary||!history)return;
  const totals=customerProfileTotals(orders);
  summary.innerHTML=totals.map(row=>'<section class="customer-profile-currency"><h3>'+escapeHtml(getCurrencySymbol(row.currency))+'</h3><div class="customer-profile-metrics">'+
    '<article><span>Compras</span><strong>'+formatMoney(row.purchases,row.currency)+'</strong></article>'+
    '<article><span>Pagado</span><strong>'+formatMoney(row.collected,row.currency)+'</strong></article>'+
    '<article><span>Condonado</span><strong>'+formatMoney(row.waived,row.currency)+'</strong></article>'+
    '<article><span>Saldo pendiente</span><strong>'+formatMoney(row.balance,row.currency)+'</strong></article>'+
    '<article><span>Utilidad estimada</span><strong>'+formatMoney(row.profit,row.currency)+'</strong></article>'+
  '</div><small>'+row.count+' compras registradas</small></section>').join("")||'<p class="muted">Este cliente todavía no tiene compras registradas.</p>';
  history.innerHTML=orders.map(order=>{
    const type=order.isHistorical?"Venta histórica":(customerProfileMethods[order.paymentType]||"Venta");
    const status=Number(order.balance)>0?"Pendiente: "+formatMoney(order.balance,order.currency):(Number(order.waived||0)>0?"Liquidada · Condonado: "+formatMoney(order.waived,order.currency):"Liquidada");
    const subline=type+" · "+(order.soldAt||"")+" · "+status+(order.isHistorical?" · No afectó inventario":"");
    return '<article class="customer-profile-order"><div class="customer-profile-order-main"><div><strong>'+escapeHtml(order.productName||"Venta sin detalle")+'</strong><small>'+escapeHtml(subline)+'</small></div><strong>'+formatMoney(order.total,order.currency)+'</strong></div>'+
      '<div class="customer-profile-order-meta"><span>Cobrado: '+formatMoney(order.paid,order.currency)+'</span><span>Condonado: '+formatMoney(order.waived||0,order.currency)+'</span><span>Costo: '+formatMoney(order.totalCost,order.currency)+'</span><span>Utilidad: '+formatMoney(order.netProfit,order.currency)+'</span>'+(order.dueDate?'<span>Vence: '+escapeHtml(order.dueDate)+'</span>':"")+'</div>'+
      '<details class="customer-profile-payment-details" data-customer-order-payments="'+escapeHtml(order.id)+'"><summary>Ver pagos, abonos y condonaciones</summary><ul><li class="muted">Abrí para consultar los movimientos registrados.</li></ul></details></article>';
  }).join("")||'<p class="muted">Sin compras registradas.</p>';
  history.querySelectorAll("[data-customer-order-payments]").forEach(details=>{
    details.addEventListener("toggle",async()=>{
      if(!details.open||details.dataset.loaded==="true"||details.dataset.loading==="true")return;
      details.dataset.loading="true";
      const list=details.querySelector("ul");
      if(list)list.innerHTML='<li class="muted">Cargando movimientos…</li>';
      try{
        const [paymentResult,adjustmentResult]=await Promise.allSettled([
          api("/api/admin/sales/orders/"+encodeURIComponent(details.dataset.customerOrderPayments)+"/payments"),
          api("/api/admin/sales/orders/"+encodeURIComponent(details.dataset.customerOrderPayments)+"/adjustments")
        ]);
        if(paymentResult.status==="rejected")throw paymentResult.reason;
        const payments=Array.isArray(paymentResult.value.payments)?paymentResult.value.payments:[];
        const adjustments=adjustmentResult.status==="fulfilled"&&Array.isArray(adjustmentResult.value.adjustments)?adjustmentResult.value.adjustments:[];
        const method={transfer:"Transferencia",cash:"Efectivo",cash_on_delivery:"Contraentrega",card:"Tarjeta (registro histórico)",other:"Otro (registro histórico)"};
        const kind={initial:"Prima inicial",installment:"Abono"};
        const entries=[
          ...payments.map(payment=>({date:String(payment.paidAt||""),createdAt:String(payment.createdAt||""),payment})),
          ...adjustments.map(adjustment=>({date:String(adjustment.adjustedAt||""),createdAt:String(adjustment.createdAt||""),adjustment}))
        ].sort((a,b)=>b.date.localeCompare(a.date)||b.createdAt.localeCompare(a.createdAt));
        if(list)list.innerHTML=entries.map(entry=>{
          if(entry.adjustment){
            const adjustment=entry.adjustment;
            return '<li><span><strong>Condonación de saldo</strong><small>'+escapeHtml(adjustment.adjustedAt||"")+' · '+escapeHtml(adjustment.reason||"")+'</small></span><strong>−'+formatMoney(adjustment.amount,adjustment.currency)+'</strong></li>';
          }
          const payment=entry.payment;
          const applied=payment.appliedCurrency&&payment.appliedCurrency!==payment.currency
            ?'<small>Aplicado a la factura: '+formatMoney(payment.appliedAmount,payment.appliedCurrency)+'</small>'
            :"";
          const base=payment.baseCurrency&&payment.baseAmount!=null
            ?'<small>Valor contable: '+formatMoney(payment.baseAmount,payment.baseCurrency)+'</small>'
            :"";
          return '<li><span><strong>'+escapeHtml(kind[payment.paymentKind]||"Pago")+'</strong><small>'+escapeHtml(payment.paidAt||"")+' · '+escapeHtml(method[payment.paymentMethod]||"Otro")+'</small>'+applied+base+'</span><strong>'+formatMoney(payment.amount,payment.currency)+'</strong></li>';
        }).join("")||'<li class="muted">No hay pagos ni ajustes registrados.</li>';
        if(list&&adjustmentResult.status==="rejected")list.insertAdjacentHTML("beforeend",'<li class="muted">No se pudo cargar el registro de condonaciones; verificá la migración 0008.</li>');
        details.dataset.loaded="true";
      }catch(error){if(list)list.innerHTML='<li class="muted">'+escapeHtml(error.message)+'</li>';}
      finally{details.dataset.loading="false";}
    });
  });
}
async function openCustomerProfile(customerId) {
  const returnFocus=document.activeElement;
  const customer=customers.find(item=>String(item.id)===String(customerId));
  if(!customer)return;
  $("#customer-profile-title").textContent=customer.fullName;
  $("#customer-profile-contact").textContent=[customer.phone,customer.email].filter(Boolean).join(" · ")||"Sin teléfono ni correo registrado";
  $("#customer-profile-summary").innerHTML='<p class="muted">Cargando resumen del cliente…</p>';
  $("#customer-profile-orders").innerHTML='<p class="muted">Cargando compras…</p>';
  const dialog=$("#customer-profile-dialog");
  if(dialog.hidden)openAdminInlineOperation(dialog,{opener:returnFocus});
  try{
    const result=await api("/api/admin/sales/orders?customerId="+encodeURIComponent(customer.id)+"&limit=500");
    const orders=Array.isArray(result.orders)?result.orders:[];
    renderCustomerProfile(orders);
    const count=$("#customer-profile-order-count");
    if(count)count.textContent=orders.length+(orders.length===1?" compra":" compras")+(orders.length===500?" · máximo 500 movimientos cargados":"");
  }catch(error){
    $("#customer-profile-summary").innerHTML='<p class="muted">No se pudo cargar el resumen: '+escapeHtml(error.message)+'</p>';
    $("#customer-profile-orders").innerHTML="";
  }
}
$("#customer-profile-close")?.addEventListener("click",()=>closeAdminInlineOperation($("#customer-profile-dialog")));
function renderCustomerLoyaltyReminders() {
  const list = $("#customer-loyalty-reminders-list");
  if (!list) return;
  const summary = $("#customer-loyalty-reminders-summary");
  const now = new Date();
  const entries = customers
    .filter(customer => customer.isActive && customer.lastPurchaseAt)
    .map(customer => ({
      customer,
      daysInactive: getCustomerInactivityDays(customer.lastPurchaseAt, now),
    }))
    .filter(item => item.daysInactive !== null)
    .map(item => ({ ...item, stage: getCustomerReminderStage(item.daysInactive) }))
    .filter(item => item.stage)
    .sort((a, b) => b.daysInactive - a.daysInactive || String(a.customer.fullName).localeCompare(String(b.customer.fullName), "es-NI"));
  const counts = Object.fromEntries(["30", "60", "75", "expired"].map(stage => [
    stage, entries.filter(item => item.stage === stage).length,
  ]));
  const withoutPurchaseDate = customers.filter(customer => customer.isActive && !customer.lastPurchaseAt).length;
  if (summary) {
    summary.textContent = "30 días: " + counts["30"] + " · 60 días: " + counts["60"] +
      " · 75 días: " + counts["75"] + " · 90+: " + counts.expired +
      (withoutPurchaseDate ? " · " + withoutPurchaseDate + " sin fecha de compra vinculada" : "");
  }
  list.innerHTML = entries.map(({ customer, daysInactive, stage }) => {
    const code = escapeHtml(customer.customerCode || "Código pendiente");
    const name = escapeHtml(customer.fullName || "Cliente");
    const phone = escapeHtml(customer.phone || "Sin teléfono registrado");
    const expired = stage === "expired";
    const stageLabel = expired ? "Continuidad vencida" : "Recordatorio de " + stage + " días";
    const daysLabel = daysInactive + (daysInactive === 1 ? " día" : " días") + " sin compra";
    const detail = expired
      ? "Se alcanzó el plazo de 90 días. Corresponde reiniciar la continuidad de los sellos pendientes; el código, el historial y los premios ya ganados se conservan."
      : daysLabel + " · " + (90 - daysInactive) + " días restantes del período";
    let action = '<span class="customer-loyalty-reminder__identity"><small>Sin teléfono para WhatsApp</small></span>';
    if (!expired) {
      const url = buildWhatsAppDraftUrl(customer.phone, buildCustomerReminderMessage(customer, stage, daysInactive));
      if (url) {
        action = '<a class="customer-loyalty-reminder__action" href="' + escapeHtml(url) +
          '" target="_blank" rel="noopener noreferrer">Preparar WhatsApp</a>';
      }
    }
    return '<li class="customer-loyalty-reminder' + (expired ? ' customer-loyalty-reminder__expired' : '') + '">' +
      '<span class="customer-loyalty-reminder__identity"><strong>' + name + ' · ' + code + '</strong>' +
      '<small class="customer-loyalty-reminder__stage">' + stageLabel + '</small><small>' + escapeHtml(detail) +
      '</small><small>' + phone + '</small></span>' + action + '</li>';
  }).join("") || '<li class="muted">No hay clientes que hayan alcanzado el umbral de recordatorio con compras vinculadas.</li>';
}

function renderCustomers() {
  const list = $("#customers-list");
  if (!list) return;
  const rawSearch = $("#customers-search")?.value || "";
  const search = normalizeProductSearch(rawSearch);
  const codeSearch = normalizeCustomerCodeSearch(rawSearch);
  const statusFilter = $("#customers-status-filter")?.value || "all";
  const sort = $("#customers-sort")?.value || "name-asc";
  const collator = new Intl.Collator("es-NI", { sensitivity: "base", numeric: true });
  const rows = customers.filter(customer => {
    if (statusFilter === "active" && !customer.isActive) return false;
    if (statusFilter === "inactive" && customer.isActive) return false;
    const searchText = [customer.fullName, customer.phone, customer.email].map(normalizeProductSearch).join(" ");
    const code = normalizeCustomerCodeSearch(customer.customerCode);
    const codeWithoutPrefix = code.replace(/^JB/u, "");
    const phoneDigits = String(customer.phone ?? "").replace(/\D/gu, "");
    const codeMatch = Boolean(codeSearch) && (code.includes(codeSearch) || codeWithoutPrefix.includes(codeSearch));
    const phoneMatch = Boolean(codeSearch) && phoneDigits.includes(codeSearch);
    return !search || searchText.includes(search) || codeMatch || phoneMatch;
  }).sort((a, b) => collator.compare(a.fullName || "", b.fullName || "") * (sort === "name-desc" ? -1 : 1));
  const summary = $("#customers-list-summary");
  if (summary) summary.textContent = rows.length === customers.length && !search && statusFilter === "all"
    ? customers.length + (customers.length === 1 ? " cliente registrado" : " clientes registrados")
    : "Mostrando " + rows.length + " de " + customers.length + " clientes";
  list.innerHTML = rows.map(customer => {
    const contact = [customer.phone, customer.email].filter(Boolean).join(" · ") || "Sin teléfono ni correo";
    return '<li class="credits-customer-row"><span class="credits-customer-identity"><strong>' + escapeHtml(customer.fullName) + '</strong>' +
      '<small class="credits-customer-code">' + escapeHtml(customer.customerCode || "Código pendiente") + '</small>' +
      '<small>' + escapeHtml(contact) + '</small><small class="credits-customer-status ' + (customer.isActive ? "is-active" : "is-inactive") + '">' + (customer.isActive ? "Activo" : "Inactivo") + '</small></span>' +
      '<span class="credits-customer-actions"><button type="button" data-customer-profile="' + escapeHtml(customer.id) + '">Expediente</button><button type="button" data-edit-customer="' + escapeHtml(customer.id) + '">Editar</button>' +
      '<button type="button" data-toggle-customer="' + escapeHtml(customer.id) + '" data-next-active="' + (customer.isActive ? "false" : "true") + '">' + (customer.isActive ? "Desactivar" : "Reactivar") + '</button></span></li>';
  }).join("") || '<li class="muted">' + (customersLoaded ? (customers.length ? "No hay clientes que coincidan con la búsqueda." : "Todavía no hay clientes registrados.") : "No se pudo cargar el directorio. Comprobá la API y la migración de clientes.") + '</li>';
  list.querySelectorAll("[data-customer-profile]").forEach(button => {
    button.addEventListener("click", () => { void openCustomerProfile(button.dataset.customerProfile); });
  });
  list.querySelectorAll("[data-edit-customer]").forEach(button => {
    button.addEventListener("click", () => { const customer = customers.find(item => String(item.id) === button.dataset.editCustomer); if (customer) editCustomer(customer); });
  });
  list.querySelectorAll("[data-toggle-customer]").forEach(button => {
    button.addEventListener("click", () => { void setCustomerActive(button.dataset.toggleCustomer, button.dataset.nextActive === "true"); });
  });
  renderCustomerLoyaltyReminders();
}
async function refreshCustomers() {
  const result = await api("/api/admin/customers");
  customers = Array.isArray(result.customers) ? result.customers : [];
  customersLoaded = true;
  renderCustomers(); renderCustomerSummary();
  populateSaleCustomers();
}
function ensureCustomersLoaded() {
  if (customersLoaded) return Promise.resolve();
  if (!customersLoadingPromise) {
    customersLoadingPromise = refreshCustomers().catch(error => {
      const summary = $("#customers-list-summary");
      if (summary) summary.textContent = "No se pudo cargar el directorio de clientes.";
      renderCustomers(); renderCustomerSummary();
      throw error;
    }).finally(() => { customersLoadingPromise = null; });
  }
  return customersLoadingPromise;
}
function resetCustomerForm() {
  const form = $("#customer-form");
  if (!form) return;
  form.reset(); $("#customer-id").value = ""; $("#customer-active").checked = true;
  $("#save-customer").textContent = "Guardar cliente"; $("#cancel-customer-edit").hidden = true; editingCustomerId = null;
}
function editCustomer(customer) {
  const form = $("#customer-form");
  if (!form || !customer) return;
  editingCustomerId = String(customer.id); $("#customer-id").value = editingCustomerId;
  $("#customer-full-name").value = customer.fullName || ""; $("#customer-phone").value = customer.phone || "";
  $("#customer-email").value = customer.email || ""; $("#customer-notes").value = customer.notes || "";
  $("#customer-active").checked = customer.isActive !== false;
  $("#save-customer").textContent = "Guardar cambios"; $("#cancel-customer-edit").hidden = false;
  $("#dashboard")?.dispatchEvent(new CustomEvent("jb:admin-operation-open", {
    detail: { module: "credits", view: "customer-form" }
  }));
  $("#customer-full-name")?.focus({ preventScroll: true });
  form.scrollIntoView({ behavior: "smooth", block: "center" });
}
async function setCustomerActive(customerId, isActive) {
  const customer = customers.find(item => String(item.id) === String(customerId));
  if (!customer) return;
  if (!isActive && !confirm("¿Desactivar a " + customer.fullName + "? El expediente se conservará y podrá reactivarse después.")) return;
  try {
    await api("/api/admin/customers/" + encodeURIComponent(customerId) + "/status", { method: "PATCH", body: JSON.stringify({ isActive }) });
    await refreshCustomers();
    if (editingCustomerId === String(customerId)) resetCustomerForm();
    message("#customer-message", isActive ? "Cliente reactivado." : "Cliente desactivado. Su expediente se conservó.");
  } catch (error) { message("#customer-message", error.message, true); }
}
$("#customer-form")?.addEventListener("submit", async event => {
  event.preventDefault();
  const id = String($("#customer-id").value || "");
  const values = new FormData(event.currentTarget);
  const payload = { fullName: values.get("fullName"), phone: values.get("phone"), email: values.get("email"), notes: values.get("notes"), isActive: $("#customer-active").checked };
  const reviewRows = [["Nombre",payload.fullName],["Teléfono",payload.phone||"No indicado"],["Correo",payload.email||"No indicado"],["Notas",payload.notes||"Sin notas"],["Estado",payload.isActive?"Activo":"Inactivo"],["Operación",id?"Actualizar cliente":"Registrar cliente"]];
  if(!await confirmAdminRecordReview(id?"Verificar cambios del cliente":"Verificar nuevo cliente",reviewRows))return;
  const button = $("#save-customer"); button.disabled = true;
  message("#customer-message", id ? "Actualizando cliente…" : "Registrando cliente…");
  try {
    const result = await api(id ? "/api/admin/customers/" + encodeURIComponent(id) : "/api/admin/customers", {
      method: id ? "PUT" : "POST", body: JSON.stringify(payload)
    });
    if (!result?.success || !result.customer) throw new Error("La API no confirmó el guardado del cliente.");
    const savedCustomer=result.customer;
    const savedIndex=customers.findIndex(customer=>String(customer.id)===String(savedCustomer.id));
    if(savedIndex>=0)customers[savedIndex]=savedCustomer;else customers.unshift(savedCustomer);
    customersLoaded=true;renderCustomers();renderCustomerSummary();populateSaleCustomers();
    resetCustomerForm();
    message("#customer-message", id ? "Cliente actualizado." : "Cliente registrado.");
  } catch (error) { message("#customer-message", error.message, true); }
  finally { button.disabled = false; }
});
$("#new-customer")?.addEventListener("click", () => { resetCustomerForm(); $("#customer-full-name").focus(); });
$("#cancel-customer-edit")?.addEventListener("click", resetCustomerForm);
$("#customers-search")?.addEventListener("input", renderCustomers);
$("#customers-status-filter")?.addEventListener("change", renderCustomers);
$("#customers-sort")?.addEventListener("change", renderCustomers);
$("#dashboard")?.addEventListener("jb:admin-module-change", event => {
  if (event.detail?.module === "credits") void ensureCustomersLoaded().catch(() => {});
});
if ($("#dashboard")?.dataset.activeModule === "credits") void ensureCustomersLoaded().catch(() => {});


function populateSaleCustomers() {
  const select=$("#sale-customer");if(!select)return;
  const current=select.value,active=customers.filter(c=>c.isActive!==false);
  select.innerHTML='<option value="">Seleccionar cliente activo</option>'+active.map(c=>'<option value="'+escapeHtml(c.id)+'">'+escapeHtml(c.fullName)+'</option>').join("");
  if(active.some(c=>String(c.id)===String(current)))select.value=current;
}
function comboDiscountForCart(items,currency) {
  if(currency!=="NIO")return 0;
  const perfumes=items.filter(i=>i.categoryId==="perfumes");
  const units=perfumes.reduce((sum,i)=>sum+i.quantity,0);
  const subtotal=perfumes.reduce((sum,i)=>sum+i.unitSalePrice*i.quantity,0);
  return Math.min(subtotal,Math.floor(units/3)*200+(units%3===2?100:0));
}
const SALE_PAYMENT_METHODS = Object.freeze([
  ["transfer", "Transferencia"], ["cash", "Efectivo"], ["cash_on_delivery", "Contraentrega"]
]);
function salePaymentMethodOptions(selected = "cash", prefix = "sale") {
  return SALE_PAYMENT_METHODS.map(([value,label]) =>
    '<option value="'+value+'"'+(selected===value?" selected":"")+'>'+label+'</option>'
  ).join("");
}
function enabledTenderCurrencies() {
  return (data.currencies || []).filter(item => item?.enabled !== false && ["NIO", "USD"].includes(String(item.code || "").toUpperCase()));
}
function paymentCurrencyOptions(selected = "") {
  const code = String(selected || "").toUpperCase();
  return '<option value="">Elegir opción</option>' + enabledTenderCurrencies().map(item => {
    const value = String(item.code).toUpperCase();
    const label = value === "NIO" ? "C$ · Córdobas" : value === "USD" ? "$ · Dólares" : value;
    return '<option value="' + escapeHtml(value) + '"' + (value === code ? " selected" : "") + '>' + escapeHtml(label) + '</option>';
  }).join("");
}
function paymentCurrencyScale(code) {
  const currency = enabledTenderCurrencies().find(item => String(item.code).toUpperCase() === String(code).toUpperCase());
  return 10 ** (Number.isInteger(currency?.minorUnit) ? currency.minorUnit : 2);
}
function paymentExchangeRate(fromCurrency, toCurrency) {
  const from = String(fromCurrency || "").toUpperCase(), to = String(toCurrency || "").toUpperCase();
  if (!from || !to) return null;
  if (from === to) return 1;
  const rate = Number(data.currencySettings?.usdToNioRate);
  if (!Number.isFinite(rate) || rate <= 0) return null;
  if (from === "USD" && to === "NIO") return rate;
  if (from === "NIO" && to === "USD") return 1 / rate;
  return null;
}
function convertPaymentAmount(amount, fromCurrency, toCurrency) {
  const rate = paymentExchangeRate(fromCurrency, toCurrency);
  if (rate === null) return null;
  const convertedMinor = Math.round(Number(amount) * rate * paymentCurrencyScale(toCurrency) + Number.EPSILON);
  return Number.isSafeInteger(convertedMinor) ? convertedMinor / paymentCurrencyScale(toCurrency) : null;
}
function salePaymentLineMarkup(index, { amount = "", method = "cash", currency = "", autoAmount = false } = {}) {
  const defaultCurrency = currency || "";
  return '<fieldset class="sale-payment-row" data-sale-payment-line data-auto-amount="' + (autoAmount ? "true" : "false") + '">' +
    '<legend>Pago ' + index + '</legend><div class="sale-payment-row-fields">' +
    '<label>Importe recibido<input type="number" inputmode="decimal" min="0.01" step="0.01" value="' + escapeHtml(amount) + '" data-sale-payment-amount></label>' +
    '<label>Moneda recibida<select data-sale-payment-currency>' + paymentCurrencyOptions(defaultCurrency) + '</select></label>' +
    '<label>Forma de pago<select data-sale-payment-method>' + salePaymentMethodOptions(method) + '</select></label>' +
    '</div><small class="muted" data-sale-payment-preview aria-live="polite"></small>' +
    (index > 1 ? '<button class="button button-outline" type="button" data-remove-sale-payment>Quitar forma</button>' : "") +
    '</fieldset>';
}
function currentSaleTotalAndCurrency() {
  const historical = $("#sale-record-mode")?.value === "historical";
  if (historical) {
    const total = getHistoricalSaleItems().reduce((sum, item) => sum +
      (Number.isFinite(item.unitSalePrice) && item.unitSalePrice >= 0 && Number.isSafeInteger(item.quantity) && item.quantity > 0
        ? item.unitSalePrice * item.quantity : 0), 0);
    return { total, currency: $("#sale-historical-currency")?.value || "" };
  }
  const currency = saleCart[0]?.currency || $("#sale-currency")?.value || "";
  const subtotal = saleCart.reduce((sum, item) => sum + item.unitSalePrice * item.quantity, 0);
  const discount = currency ? comboDiscountForCart(saleCart, currency) : 0;
  return { total: subtotal - discount, currency };
}
function collectSaleInitialPayments() {
  return Array.from($("#sale-initial-payment-rows")?.querySelectorAll("[data-sale-payment-line]") || [])
    .map(row => {
      const amount = String(row.querySelector("[data-sale-payment-amount]")?.value ?? "").trim();
      if (!amount || Number(amount) <= 0) return null;
      return {
        amount: Number(amount),
        currency: row.querySelector("[data-sale-payment-currency]")?.value || "",
        paymentMethod: row.querySelector("[data-sale-payment-method]")?.value || "cash",
        bankAccountId: row.querySelector("[data-sale-bank-account]")?.value || null,
      };
    }).filter(Boolean);
}
function updateSaleInitialPaymentSummary({ refreshAutoAmount = false } = {}) {
  const container = $("#sale-initial-payment-rows");
  const hidden = $("#sale-initial-payment");
  if (!container || !hidden) return;
  const { total, currency } = currentSaleTotalAndCurrency();
  const isCredit = $("#sale-payment-type")?.value === "credit";
  const rows = Array.from(container.querySelectorAll("[data-sale-payment-line]"));
  const autoRow = rows.find(row => row.dataset.autoAmount === "true");
  if (refreshAutoAmount && autoRow) {
    const input = autoRow.querySelector("[data-sale-payment-amount]");
    const tenderCurrency = autoRow.querySelector("[data-sale-payment-currency]")?.value || "";
    const amount = !isCredit && total > 0 && currency && tenderCurrency ? convertPaymentAmount(total, currency, tenderCurrency) : null;
    if (input) input.value = amount === null ? "" : String(Number(amount.toFixed(2)));
  }
  const payments = collectSaleInitialPayments();
  let received = 0, conversionMissing = false;
  for (const row of rows) {
    const amountInput = row.querySelector("[data-sale-payment-amount]");
    const amount = Number(amountInput?.value || 0);
    const tenderCurrency = row.querySelector("[data-sale-payment-currency]")?.value || "";
    const preview = row.querySelector("[data-sale-payment-preview]");
    if (!amount || amount <= 0) {
      if (preview) preview.textContent = "";
      continue;
    }
    if (!currency || !tenderCurrency) {
      conversionMissing = true;
      if (preview) preview.textContent = !currency ? "Seleccioná la moneda de la venta." : "Seleccioná la moneda de este cobro.";
      continue;
    }
    const converted = convertPaymentAmount(amount, tenderCurrency, currency);
    if (converted === null) {
      conversionMissing = true;
      if (preview) preview.textContent = "Falta configurar la tasa para convertir " + tenderCurrency + " a " + currency + ".";
    } else {
      received += converted;
      if (preview) preview.textContent = "Se aplican " + formatMoney(converted, currency) + " al total de la venta.";
    }
  }
  received = Number(received.toFixed(2));
  hidden.value = String(Number.isFinite(received) ? received : 0);
  const totalLabel = $("#sale-initial-payment-total");
  if (totalLabel) totalLabel.textContent = !currency
    ? "—"
    : Number.isFinite(received)
      ? formatMoney(received, currency) + (payments.some(payment => payment.currency !== currency) ? " · equivalente" : "")
      : "Revisá los importes";
  const balance = total - received;
  const overpaid = received > total + 0.005;
  const note = $("#sale-initial-payment-balance");
  if (note) {
    if (!currency) note.textContent = "Seleccioná la moneda de la venta.";
    else if (conversionMissing) note.textContent = "Seleccioná la moneda de cada cobro y configurá la tasa si vas a convertir entre monedas.";
    else if (!Number.isFinite(total) || !Number.isFinite(received)) note.textContent = "Revisá los importes introducidos.";
    else if (overpaid) note.textContent = "Los pagos convertidos superan el total de la venta en " + formatMoney(received - total, currency) + ".";
    else if (isCredit) note.textContent = "Saldo a crédito: " + formatMoney(Math.max(0, balance), currency) + ". " + (balance > 0 ? "Se asociará al cliente." : "La venta quedará liquidada.");
    else note.textContent = Math.abs(balance) < 0.005 ? "El total está cubierto." : "Falta recibir " + formatMoney(Math.max(0, balance), currency) + " para completar el total.";
  }
  const due = $("#sale-due-date");
  if (due) due.required = isCredit && balance > 0;
  const submit = $("#sale-form button[type=submit]");
  if (submit) {
    const valid = Boolean(currency) && Number.isFinite(total) && Number.isFinite(received) && !conversionMissing && !overpaid &&
      (isCredit || Math.abs(balance) < 0.005);
    submit.disabled = !valid;
  }
}
function resetSaleInitialPaymentRows() {
  const container = $("#sale-initial-payment-rows");
  if (!container) return;
  container.innerHTML = salePaymentLineMarkup(1, { autoAmount: false });
  updateSaleInitialPaymentSummary({ refreshAutoAmount: true });
}
function initializeSaleInitialPaymentRows() {
  const container = $("#sale-initial-payment-rows");
  if (!container || container.dataset.initialized === "true") return;
  container.dataset.initialized = "true";
  resetSaleInitialPaymentRows();
  $("#add-sale-payment-line")?.addEventListener("click", () => {
    const rows = [...container.querySelectorAll("[data-sale-payment-line]")];
    if (rows.length >= 5) { message("#sale-message", "Una venta admite hasta 5 formas de pago.", true); return; }
    const firstAutomatic = rows.find(row => row.dataset.autoAmount === "true");
    if (firstAutomatic) {
      const input = firstAutomatic.querySelector("[data-sale-payment-amount]");
      if (input) input.value = "";
      firstAutomatic.dataset.autoAmount = "false";
    }
    container.insertAdjacentHTML("beforeend", salePaymentLineMarkup(rows.length + 1));
    updateSaleInitialPaymentSummary();
  });
  container.addEventListener("input", event => {
    if (event.target.matches("[data-sale-payment-amount]")) {
      event.target.closest("[data-sale-payment-line]").dataset.autoAmount = "false";
      updateSaleInitialPaymentSummary();
    }
  });
  container.addEventListener("change", event => {
    if (event.target.matches("[data-sale-payment-method]")) updateSaleInitialPaymentSummary();
    if (event.target.matches("[data-sale-payment-currency]")) updateSaleInitialPaymentSummary({ refreshAutoAmount: true });
  });
  container.addEventListener("click", event => {
    const button = event.target.closest("[data-remove-sale-payment]");
    if (!button) return;
    const rows = container.querySelectorAll("[data-sale-payment-line]");
    if (rows.length <= 1) return;
    button.closest("[data-sale-payment-line]")?.remove();
    container.querySelectorAll("[data-sale-payment-line]").forEach((row, index) => {
      const legend = row.querySelector("legend"); if (legend) legend.textContent = "Pago " + (index + 1);
      const remove = row.querySelector("[data-remove-sale-payment]");
      if (remove) remove.setAttribute("aria-label", "Quitar forma de pago " + (index + 1));
    });
    updateSaleInitialPaymentSummary();
  });
}
function creditPaymentLineMarkup(index, method = "cash", currency = "") {
  const defaultCurrency = currency || "";
  return '<fieldset class="sale-payment-row" data-credit-payment-line>' +
    '<legend>Pago ' + index + '</legend><div class="sale-payment-row-fields">' +
    '<label>Importe recibido<input type="number" inputmode="decimal" min="0.01" step="0.01" value="" data-credit-payment-amount></label>' +
    '<label>Moneda recibida<select data-credit-payment-currency>' + paymentCurrencyOptions(defaultCurrency) + '</select></label>' +
    '<label>Forma de pago<select data-credit-payment-method>' + salePaymentMethodOptions(method) + '</select></label>' +
    '</div><small class="muted" data-credit-payment-preview aria-live="polite"></small>' +
    (index > 1 ? '<button class="button button-outline" type="button" data-remove-credit-payment>Quitar forma</button>' : "") +
    '</fieldset>';
}
function collectCreditPaymentLines() {
  return Array.from($("#credit-payment-rows")?.querySelectorAll("[data-credit-payment-line]") || [])
    .map(row => {
      const amount = String(row.querySelector("[data-credit-payment-amount]")?.value ?? "").trim();
      if (!amount || Number(amount) <= 0) return null;
      return {
        amount: Number(amount),
        currency: row.querySelector("[data-credit-payment-currency]")?.value || "",
        paymentMethod: row.querySelector("[data-credit-payment-method]")?.value || "cash",
        bankAccountId: row.querySelector("[data-credit-bank-account]")?.value || null,
      };
    }).filter(Boolean);
}
function updateCreditPaymentTotal() {
  const lines = collectCreditPaymentLines();
  const order = creditOrders.find(item => String(item.id) === String(activeCreditOrderId));
  const label = $("#credit-payment-total");
  if (!label) return;
  if (!order) { label.textContent = "—"; return; }
  let total = 0, conversionMissing = false;
  for (const row of Array.from($("#credit-payment-rows")?.querySelectorAll("[data-credit-payment-line]") || [])) {
    const amount = Number(row.querySelector("[data-credit-payment-amount]")?.value || 0);
    const tenderCurrency = row.querySelector("[data-credit-payment-currency]")?.value || "";
    const preview = row.querySelector("[data-credit-payment-preview]");
    if (!amount || amount <= 0) { if (preview) preview.textContent = ""; continue; }
    if (!tenderCurrency) {
      conversionMissing = true;
      if (preview) preview.textContent = "Seleccioná la moneda de este abono.";
      continue;
    }
    const converted = convertPaymentAmount(amount, tenderCurrency, order.currency);
    if (converted === null) {
      conversionMissing = true;
      if (preview) preview.textContent = "Falta configurar la tasa para convertir " + tenderCurrency + " a " + order.currency + ".";
    } else {
      total += converted;
      if (preview) preview.textContent = "Se aplican " + formatMoney(converted, order.currency) + " al saldo.";
    }
  }
  total = Number(total.toFixed(2));
  label.textContent = formatMoney(total, order.currency) + (lines.some(line => line.currency !== order.currency) ? " · equivalente" : "");
  const note = $("#credit-payment-total-note");
  if (note) {
    const remaining = Number(order.balance || 0) - total;
    note.textContent = conversionMissing
      ? "Seleccioná la moneda de cada abono y configurá la tasa si vas a convertir entre monedas."
      : remaining >= -0.005
        ? "Saldo después de este abono: " + formatMoney(Math.max(0, remaining), order.currency)
        : "El importe convertido supera el saldo pendiente en " + formatMoney(Math.abs(remaining), order.currency);
  }
  const submit = $("#credit-payment-submit");
  if (submit) submit.disabled = conversionMissing || Number(order.balance || 0) <= 0 || total <= 0 || total > Number(order.balance || 0) + 0.005;
}
function resetCreditPaymentLines() {
  const container = $("#credit-payment-rows");
  if (!container) return;
  const order = creditOrders.find(item => String(item.id) === String(activeCreditOrderId));
  container.innerHTML = creditPaymentLineMarkup(1, "cash", "");
  updateCreditPaymentTotal();
}
function initializeCreditPaymentLines() {
  const container = $("#credit-payment-rows");
  if (!container || container.dataset.initialized === "true") return;
  container.dataset.initialized = "true";
  resetCreditPaymentLines();
  $("#add-credit-payment-line")?.addEventListener("click", () => {
    const rows = container.querySelectorAll("[data-credit-payment-line]");
    if (rows.length >= 5) { message("#credit-payment-message", "Un abono admite hasta 5 formas de pago.", true); return; }
    const order = creditOrders.find(item => String(item.id) === String(activeCreditOrderId));
    container.insertAdjacentHTML("beforeend", creditPaymentLineMarkup(rows.length + 1, "cash", ""));
    updateCreditPaymentTotal();
  });
  container.addEventListener("input", event => {
    if (event.target.matches("[data-credit-payment-amount]")) updateCreditPaymentTotal();
  });
  container.addEventListener("change", event => {
    if (event.target.matches("[data-credit-payment-method],[data-credit-payment-currency]")) updateCreditPaymentTotal();
  });
  container.addEventListener("click", event => {
    const button = event.target.closest("[data-remove-credit-payment]");
    if (!button) return;
    const rows = container.querySelectorAll("[data-credit-payment-line]");
    if (rows.length <= 1) return;
    button.closest("[data-credit-payment-line]")?.remove();
    container.querySelectorAll("[data-credit-payment-line]").forEach((row, index) => {
      const legend = row.querySelector("legend"); if (legend) legend.textContent = "Pago " + (index + 1);
      const remove = row.querySelector("[data-remove-credit-payment]");
      if (remove) remove.setAttribute("aria-label", "Quitar forma de pago " + (index + 1));
    });
    updateCreditPaymentTotal();
  });
}

function renderSaleCart() {
  const list=$("#sale-cart-items");if(!list)return;
  const currency=saleCart[0]?.currency||$("#sale-currency")?.value||"";
  const subtotal=saleCart.reduce((sum,i)=>sum+i.unitSalePrice*i.quantity,0),discount=currency?comboDiscountForCart(saleCart,currency):0;
  $("#sale-cart-count").textContent=saleCart.reduce((sum,i)=>sum+i.quantity,0)+" unidades · "+saleCart.length+" productos";
  list.innerHTML=saleCart.map(i=>'<li class="sale-cart-row"><span class="sale-cart-item-main"><strong>'+escapeHtml(i.productName)+'</strong><small>'+i.quantity+' × '+formatMoney(i.unitSalePrice,i.currency)+'</small></span><span class="sale-cart-item-total">'+formatMoney(i.unitSalePrice*i.quantity,i.currency)+'</span><button type="button" data-remove-sale-item="'+escapeHtml(i.productId)+'" aria-label="Quitar '+escapeHtml(i.productName)+'">Quitar</button></li>').join("")||'<li class="muted">Agregá productos para comenzar.</li>';
  $("#sale-cart-subtotal").textContent=currency?formatMoney(subtotal,currency):"—";
  $("#sale-cart-discount").textContent=currency?"−"+formatMoney(discount,currency):"—";
  $("#sale-cart-total").textContent=currency?formatMoney(subtotal-discount,currency):"—";
  $("#sale-currency").disabled=saleCart.length>0;
  updateSaleInitialPaymentSummary({refreshAutoAmount:true});
  syncSaleCreditFields();
}
function getHistoricalSaleItems() {
  const rows=$("#sale-historical-items")?.querySelectorAll("[data-sale-history-item]")||[];
  return Array.from(rows).map(row=>({
    productName:String(row.querySelector("[data-historical-name]")?.value||"").trim(),
    quantity:Number(row.querySelector("[data-historical-quantity]")?.value||0),
    unitSalePrice:Number(row.querySelector("[data-historical-sale-price]")?.value||0),
    unitCost:Number(row.querySelector("[data-historical-unit-cost]")?.value||0)
  }));
}
function historicalSaleItemMarkup(index, removable=true) {
  return '<fieldset class="sale-history-item" data-sale-history-item>'+
    '<legend>Perfume '+index+'</legend><div class="form-grid">'+
    '<label class="field-wide">Nombre del perfume<input type="text" maxlength="120" autocomplete="off" data-historical-name required></label>'+
    '<label>Cantidad<input type="number" min="1" max="100000" step="1" value="1" data-historical-quantity required></label>'+
    '<label>Precio de venta por unidad<input type="number" min="0" step="0.01" data-historical-sale-price required></label>'+
    '<label class="field-wide">Costo de compra por unidad<input type="number" min="0" step="0.01" data-historical-unit-cost required></label>'+
    (removable?'<div class="field-wide form-actions"><button class="button button-outline" type="button" data-remove-historical-item>Quitar perfume</button></div>':"")+
    '</div></fieldset>';
}
function updateHistoricalSaleSummary() {
  const list=$("#sale-historical-items");
  const rows=Array.from(list?.querySelectorAll("[data-sale-history-item]")||[]);
  rows.forEach((row,index)=>{
    const legend=row.querySelector("legend");if(legend)legend.textContent="Perfume "+(index+1);
    const remove=row.querySelector("[data-remove-historical-item]");if(remove)remove.setAttribute("aria-label","Quitar perfume "+(index+1));
  });
  const items=getHistoricalSaleItems();
  const units=items.reduce((sum,item)=>sum+(Number.isSafeInteger(item.quantity)&&item.quantity>0?item.quantity:0),0);
  const count=$("#sale-historical-items-count");
  if(count)count.textContent=rows.length+" "+(rows.length===1?"perfume":"perfumes")+" · "+units+" "+(units===1?"unidad":"unidades");
  const total=$("#sale-historical-total");
  if(total){
    const amount=items.reduce((sum,item)=>sum+(Number.isFinite(item.unitSalePrice)&&item.unitSalePrice>=0&&Number.isSafeInteger(item.quantity)&&item.quantity>0?item.unitSalePrice*item.quantity:0),0);
    const currency=$("#sale-historical-currency")?.value||"";
    total.textContent=currency?formatMoney(amount,currency):"Elegí una moneda para calcular el total.";
  }
  updateSaleInitialPaymentSummary({refreshAutoAmount:true});
  syncSaleCreditFields();
}
function addHistoricalSaleItem() {
  const list=$("#sale-historical-items");
  const count=list?.querySelectorAll("[data-sale-history-item]").length||0;
  if(!list)return;
  if(count>=30){message("#sale-message","Una venta puede incluir hasta 30 perfumes diferentes.",true);return;}
  list.insertAdjacentHTML("beforeend",historicalSaleItemMarkup(count+1,true));
  updateHistoricalSaleSummary();
  list.querySelector("[data-sale-history-item]:last-child [data-historical-name]")?.focus();
}
function removeHistoricalSaleItem(event) {
  const button=event.target.closest("[data-remove-historical-item]");
  if(!button)return;
  button.closest("[data-sale-history-item]")?.remove();
  updateHistoricalSaleSummary();
}
function resetHistoricalSaleItems() {
  const list=$("#sale-historical-items");
  if(list)list.innerHTML=historicalSaleItemMarkup(1,false);
  updateHistoricalSaleSummary();
}
function syncSaleTypeFields() {
  const type=$("#sale-type")?.value||"general";
  const historical=$("#sale-record-mode")?.value==="historical";
  const payment=$("#sale-payment-type");
  if(historical){
    const selector=$("#sale-type");if(selector){selector.value="registered";selector.disabled=true;}
    if(payment)payment.disabled=false;
  }else{
    const selector=$("#sale-type");if(selector)selector.disabled=false;
    if(payment){
      if(type==="credit"){payment.value="credit";payment.disabled=true;}
      else {payment.value="cash";payment.disabled=true;}
    }
  }
  updateSaleInitialPaymentSummary({refreshAutoAmount:true});
  syncSaleCreditFields();
}
function syncSaleCreditFields() {
  const type=$("#sale-type")?.value||"general";
  const historical=$("#sale-record-mode")?.value==="historical";
  const credit=type==="credit"||$("#sale-payment-type")?.value==="credit";
  const registered=type==="registered"||credit||historical;
  const fields=$("#sale-credit-fields"),customerFields=$("#sale-customer-fields");
  if(fields)fields.hidden=!credit;
  if(customerFields)customerFields.hidden=!registered;
  const customer=$("#sale-customer");if(customer)customer.required=registered;
  const {total}=currentSaleTotalAndCurrency();
  const initialPayment=Number($("#sale-initial-payment")?.value||0);
  const due=$("#sale-due-date");if(due)due.required=credit&&total-initialPayment>0.005;
}
function syncSaleModeFields() {
  const historical=$("#sale-record-mode")?.value==="historical";
  const standard=$("#sale-standard-fields"),history=$("#sale-historical-fields");
  if(standard)standard.hidden=historical;
  if(history)history.hidden=!historical;
  standard?.querySelectorAll("input,select,button").forEach(control=>{control.disabled=historical;});
  history?.querySelectorAll("input,select,button").forEach(control=>{control.disabled=!historical;});
  syncSaleCreditFields();
}
function addSaleCartItem() {
  const productId=String($("#sale-product")?.value||""),product=data.products.find(p=>String(p.id)===productId);
  if(!product){message("#sale-message","Seleccioná un producto válido.",true);return;}
  const currency=String($("#sale-currency").value||"").toUpperCase();
  if(!currency){message("#sale-message","Seleccioná la moneda de la venta antes de añadir productos.",true);return;}
  if(saleCart.length&&saleCart[0].currency!==currency){message("#sale-message","No se pueden mezclar monedas de factura dentro de una misma venta.",true);return;}
  const quantity=Number($("#sale-form [name=quantity]").value),price=Number($("#sale-unit-sale-price").value);
  const existing=saleCart.find(i=>i.productId===productId),next=quantity+Number(existing?.quantity||0),stock=Number(product.stockQuantity||0);
  if(next>stock&&product.attributes?.availability!=="on_order"){message("#sale-message","La cantidad supera las existencias disponibles de "+product.name+".",true);return;}
  if(!Number.isSafeInteger(quantity)||quantity<1||!Number.isFinite(price)||price<0){message("#sale-message","Revisá la cantidad y el precio de venta.",true);return;}
  if(existing)existing.quantity=next;else saleCart.push({productId,productName:product.name,categoryId:product.categoryId||"",quantity,currency,unitSalePrice:price});
  renderSaleCart();message("#sale-message",product.name+" añadido al carrito.");
}

let salesLoaded = false;
let salesLoadingPromise = null;
async function refreshSales() {
  const period=$("#sales-period")?.value||"all";
  const [salesResult,summaryResult]=await Promise.all([
    api("/api/admin/sales"),
    api("/api/admin/sales/summary?period="+encodeURIComponent(period))
  ]);
  renderSalesTable(salesResult.sales||[]);
  renderSalesSummary(summaryResult.summary||[]);
  salesLoaded = true;
}
function ensureSalesLoaded() {
  if (salesLoaded) return Promise.resolve();
  if (!salesLoadingPromise) {
    salesLoadingPromise = refreshSales()
      .catch(error => { message("#sale-message",error.message,true); throw error; })
      .finally(() => { salesLoadingPromise = null; });
  }
  return salesLoadingPromise;
}
function renderAvailableSaleProducts() {
  const select=$("#sale-product");
  if(!select)return;
  const selected=String(select.value||"");
  const available=data.products.filter(product=>Number(product.stockQuantity)>0);
  select.innerHTML='<option value="">Seleccionar producto disponible</option>'+
    available.map(product=>'<option value="'+escapeHtml(product.id)+'">'+escapeHtml(product.name)+' · '+Number(product.stockQuantity).toLocaleString("es-NI")+' en stock</option>').join("")+
    (available.length?"":'<option value="" disabled>No hay productos con existencias disponibles</option>');
  if(available.some(product=>String(product.id)===selected))select.value=selected;
  else if(selected){
    select.value="";
    const salePrice=$("#sale-unit-sale-price"),unitCost=$("#sale-unit-cost");
    if(salePrice)salePrice.value="";
    if(unitCost)unitCost.value="";
  }
}
function initializeSalesForm() {
  const form=$("#sale-form");if(!form)return;
  const date=$("#sale-date");if(!date.value)setDayFirstDateInputValue(date,currentLocalDate());
  renderAvailableSaleProducts();
  const saleCurrencyOptions=[new Option("Elegir opción",""),...data.currencies.map(currency=>new Option(getCurrencySymbol(currency.code),String(currency.code)))];
  for(const selector of ["#sale-currency","#sale-historical-currency"]){
    const target=$(selector);
    if(target)target.replaceChildren(...saleCurrencyOptions.map(option=>option.cloneNode(true)));
  }
  $("#sale-historical-currency").value="";
  populateSaleCustomers();
  initializeSaleInitialPaymentRows();
  initializeCreditPaymentLines();
  if(form.dataset.initialized==="true"){renderSaleCart();updateHistoricalSaleSummary();syncSaleModeFields();syncSaleTypeFields();return;}
  form.dataset.initialized="true";
  const applyProductPricing=()=>{
    const p=data.products.find(item=>String(item.id)===$("#sale-product").value);
    if(!p)return;
    const currency=String($("#sale-currency").value||"").toUpperCase();
    if(!currency){
      $("#sale-unit-sale-price").value="";
      $("#sale-unit-cost").value="";
      message("#sale-message","Elegí la moneda para cargar el precio de este producto.");
      updateSaleInitialPaymentSummary();
      return;
    }
    if(saleCart.length&&saleCart[0].currency!==currency){
      $("#sale-unit-sale-price").value="";
      $("#sale-unit-cost").value="";
      message("#sale-message","El carrito ya usa "+saleCart[0].currency+". Finalizá o vaciá esa venta antes de cambiar de moneda.",true);
      return;
    }
    $("#sale-unit-sale-price").value=p.prices?.[currency]??(p.price?.currency===currency?p.price?.amount:"");
    const costCurrency=String(p.purchaseCostCurrencyCode||p.price?.currency||currency).toUpperCase();
    const convertedCost=convertPaymentAmount(Number(p.purchaseCost),costCurrency,currency);
    $("#sale-unit-cost").value=convertedCost===null?"":String(Number(convertedCost.toFixed(2)));
    updateSaleInitialPaymentSummary();
  };
  $("#sale-product").addEventListener("change",applyProductPricing);
  $("#sale-currency").addEventListener("change",applyProductPricing);
  $("#add-sale-item").addEventListener("click",addSaleCartItem);
  $("#sale-cart-items").addEventListener("click",event=>{const b=event.target.closest("[data-remove-sale-item]");if(!b)return;saleCart=saleCart.filter(i=>i.productId!==b.dataset.removeSaleItem);renderSaleCart();});
  $("#sale-type").addEventListener("change",syncSaleTypeFields);
    $("#sale-payment-type").addEventListener("change",()=>{updateSaleInitialPaymentSummary({refreshAutoAmount:true});syncSaleCreditFields();});
  $("#sale-historical-items").addEventListener("input",updateHistoricalSaleSummary);
  $("#sale-historical-items").addEventListener("click",removeHistoricalSaleItem);
  $("#sale-historical-currency").addEventListener("change",updateHistoricalSaleSummary);
  $("#add-sale-historical-item").addEventListener("click",addHistoricalSaleItem);
  $("#sale-record-mode").addEventListener("change",()=>{syncSaleModeFields();syncSaleTypeFields();});
  syncSaleModeFields();
  syncSaleTypeFields();
  form.addEventListener("submit",async event=>{
    event.preventDefault();
    const isHistorical=$("#sale-record-mode").value==="historical";
    if(!isHistorical&&!saleCart.length){message("#sale-message","Añadí al menos un producto al carrito.",true);return;}
    const paymentType=$("#sale-payment-type").value;
    const payload=isHistorical?{
      isHistorical:true,
      items:getHistoricalSaleItems(),
      currency:$("#sale-historical-currency").value,soldAt:readDayFirstDateInputValue(date),paymentType,
      customerId:$("#sale-customer").value||null,
      initialPayments:collectSaleInitialPayments(),
      initialPayment:Number($("#sale-initial-payment").value||0),
      dueDate:paymentType==="credit"?readDayFirstDateInputValue($("#sale-due-date")):"",
      paymentMethod:collectSaleInitialPayments()[0]?.paymentMethod||"cash",
      extraExpense:Number(form.elements.extraExpense.value||0),notes:String(form.elements.notes.value||"")
    }:{
      items:saleCart.map(i=>({productId:i.productId,quantity:i.quantity,unitSalePrice:i.unitSalePrice})),
      currency:saleCart[0].currency,soldAt:readDayFirstDateInputValue(date),paymentType,
      customerId:paymentType==="credit"||$("#sale-type").value!=="general"?($("#sale-customer").value||null):null,
      initialPayments:collectSaleInitialPayments(),
      initialPayment:Number($("#sale-initial-payment").value||0),
      dueDate:paymentType==="credit"?readDayFirstDateInputValue($("#sale-due-date")):"",
      paymentMethod:collectSaleInitialPayments()[0]?.paymentMethod||"cash",
      extraExpense:Number(form.elements.extraExpense.value||0),notes:String(form.elements.notes.value||"")
    };
    const reviewItems=payload.items.map(item=>{
      const product=data.products.find(candidate=>String(candidate.id)===String(item.productId));
      const name=item.name||item.productName||product?.name||"Producto";
      return name+" · "+item.quantity+" × "+formatMoney(item.unitSalePrice,payload.currency);
    });
    const reviewCustomer=customers.find(customer=>String(customer.id)===String(payload.customerId));
    const reviewTotal=$("#sale-cart-total")?.textContent?.trim()||$("#sale-historical-total")?.textContent?.trim()||"Verificá el detalle de productos";
    const reviewRows=[
      ["Modalidad",payload.paymentType==="credit"?"Venta a crédito":"Venta de contado"],
      ["Tipo de registro",isHistorical?"Histórica (no descuenta inventario)":"Desde inventario"],
      ["Cliente",reviewCustomer?.fullName||(payload.customerId?"Cliente seleccionado":"Consumidor general")],
      ["Fecha",payload.soldAt||"Hoy"],
      ["Productos",reviewItems.join(" | ")||"Sin detalle"],
      ["Moneda",payload.currency],
      ["Total mostrado",reviewTotal],
      ["Pagos iniciales",(payload.initialPayments||[]).map(payment=>formatMoney(payment.amount,payment.currency)+" · "+(payment.paymentMethod||"Pago")).join(" + ")||"Sin pago inicial"],
      ["Vencimiento",payload.dueDate||"No aplica"],
      ["Gasto adicional",formatMoney(payload.extraExpense,payload.currency)],
      ["Nota",payload.notes||"Sin nota"]
    ];
    if(!await confirmAdminRecordReview("Verificar datos de la venta",reviewRows))return;
    const submit=form.querySelector('button[type="submit"]');submit.disabled=true;
    message("#sale-message",isHistorical?"Registrando venta histórica sin mover inventario…":"Registrando venta y movimientos…");
    try{
      const result=await api("/api/admin/sales/orders",{method:"POST",body:JSON.stringify(payload)});
      if(!result?.success||!result.order)throw new Error("La API no confirmó el registro de la venta.");
      const order=result.order;saleCart=[];form.reset();setDayFirstDateInputValue(date,currentLocalDate());
      form.elements.quantity.value="1";form.elements.extraExpense.value="0";resetSaleInitialPaymentRows();
      $("#sale-historical-currency").value="";resetHistoricalSaleItems();
      syncSaleModeFields();renderSaleCart();salesLoaded=false;
      const balance=Number(order.balance||0);
      await Promise.all([
        refresh(),
        refreshSales().catch(error=>message("#sale-message","Venta guardada; no se pudo actualizar el historial: "+error.message,true))
      ]);
      message("#sale-message",isHistorical?"Venta histórica registrada. No se descontó inventario; ya se refleja en ganancias.":balance>0?"Venta registrada. Saldo pendiente: "+formatMoney(balance,order.currency)+".":"Venta registrada y pagada correctamente.");
    }catch(error){message("#sale-message",error.message,true);}
    finally{submit.disabled=false;}
  });
  $("#sales-period").addEventListener("change",()=>{if(salesLoaded)void refreshSales().catch(error=>message("#sale-message",error.message,true));});
  $("#sales-table").addEventListener("click",async event=>{
    const b=event.target.closest("[data-delete-sale]");if(!b||!confirm("¿Eliminar este registro de venta?"))return;
    try{await api("/api/admin/sales/"+encodeURIComponent(b.dataset.deleteSale),{method:"DELETE"});await refresh();salesLoaded=false;await refreshSales();}
    catch(error){message("#sale-message",error.message,true);}
  });
  renderSaleCart();updateHistoricalSaleSummary();syncSaleModeFields();
}
function openCreditSaleFromWallet() {
  const salesNavigation = $("#admin-nav-sales");
  const formDetails = document.querySelector(".sales-entry-details");
  const paymentType = $("#sale-payment-type");
  if (!salesNavigation || !formDetails || !paymentType) {
    message("#admin-message", "No se pudo abrir el registro de ventas a crédito.", true);
    return;
  }

  salesNavigation.click();
  document.querySelector("#dashboard")?.dispatchEvent(new CustomEvent("jb:admin-operation-open", {
    detail: { module: "sales", view: "register" }
  }));
  formDetails.open = true;
  const recordMode=$("#sale-record-mode");
  if(recordMode){recordMode.value="standard";recordMode.dispatchEvent(new Event("change",{bubbles:true}));}
  const saleType=$("#sale-type");
  if(saleType){saleType.value="credit";saleType.dispatchEvent(new Event("change",{bubbles:true}));}
  paymentType.value = "credit";
  paymentType.dispatchEvent(new Event("change", { bubbles: true }));
  syncSaleCreditFields();

  const saleForm = $("#sale-form");
  saleForm?.scrollIntoView({ behavior: "smooth", block: "start" });
  $("#sale-product")?.focus({ preventScroll: true });
  message("#sale-message", "Registro de compra a crédito listo. Seleccioná cliente, productos, cantidades y precio.");
}

$("#credit-new-order")?.addEventListener("click", openCreditSaleFromWallet);
$("#dashboard")?.addEventListener("jb:admin-module-change", event => {
  if (event.detail?.module === "sales") void ensureSalesLoaded().catch(() => {});
  if (event.detail?.module === "expenses") void ensureOperatingExpensesLoaded().catch(() => {});
});
if ($("#dashboard")?.dataset.activeModule === "sales") {
  void ensureSalesLoaded().catch(() => {});
}
if ($("#dashboard")?.dataset.activeModule === "expenses") {
  void ensureOperatingExpensesLoaded().catch(() => {});
}
$("#export-json").addEventListener("click",exportCatalogJSON);
$("#export-csv").addEventListener("click",exportCatalogCSV);
$("#verify-catalog-backup")?.addEventListener("click",()=>$("#catalog-backup-file")?.click());
$("#catalog-backup-file")?.addEventListener("change",event=>{
  const file=event.currentTarget.files?.[0];
  void verifyCatalogBackupFile(file);
  event.currentTarget.value="";
});
// Registered beside openEditor so later Admin initialization cannot leave this button inert.
$("#cancel-editor").addEventListener("click",()=>{
  if(busy){
    message("#editor-message","Esperá a que termine el guardado antes de cerrar el formulario.",true);
    return;
  }
  if(productEditorHistoryOpen){
    history.back();
    return;
  }
  closeProductEditorUI();
});
document.addEventListener("keydown",event=>{
  const editor=$("#product-editor");
  if(!editor||editor.hidden)return;
  if(event.key==="Escape"){
    const nestedDialogOpen=[...document.querySelectorAll("dialog[open]")].some(dialog=>!editor.contains(dialog));
    if(nestedDialogOpen)return;
    event.preventDefault();
    $("#cancel-editor").click();
  }
});
$("#template-category").addEventListener("change",()=>{
  syncTemplateCategoryFields();
  const bottleModelField=$("#product-bottle-model-field");
  if(bottleModelField){
    bottleModelField.hidden=$("#template-category").selectedOptions[0]?.dataset.templateId!=="perfumes";
  }
});
$("#attribute-fields").addEventListener("change",event=>{
  if(event.target.name==="attribute:classification")refreshInspirationFields();
  if(event.target.name==="attribute:aromaticProfiles"){
    const picker=event.target.closest(".aromatic-profile-picker");
    if(picker){
      const options=picker.querySelector(".aromatic-profile-options");
      const controls=[...picker.querySelectorAll('input[name="attribute:aromaticProfiles"]')];
      const selected=controls.filter(control=>control.checked);
      const minimum=Number(options?.dataset.minSelections||2);
      const maximum=Number(options?.dataset.maxSelections||4);
      if(selected.length>maximum&&event.target instanceof HTMLInputElement){
        event.target.checked=false;
      }
      const count=controls.filter(control=>control.checked).length;
      controls.forEach(control=>{control.disabled=!control.checked&&count>=maximum;});
      const counter=picker.querySelector("[data-aromatic-profile-count]");
      if(counter)counter.textContent=count+" de "+maximum+" seleccionados";
      const help=picker.querySelector(".aromatic-profile-picker__intro");
      if(help)help.textContent=count>0&&count<minimum
        ?"Elegí al menos "+minimum+" perfiles para completar la clasificación."
        :count>=maximum
          ?"Ya seleccionaste el máximo permitido. Podés quitar una etiqueta para cambiarla."
          :"Elegí las facetas aromáticas que mejor describen la percepción de esta fragancia.";
    }
  }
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
$("#product-image-gallery").addEventListener("change",event=>{
  const input=event.target.closest("[data-image-studio-adjust]");
  if(!input)return;
  const card=input.closest("[data-image-item-id]");
  const item=editingImages.find(entry=>entry.id===card?.dataset.imageItemId);
  if(!item)return;
  const key=input.dataset.imageStudioAdjust;
  if(key==="scale")item.studioScalePercent=Math.min(120,Math.max(70,Number(input.value)||100));
  else if(key==="x")item.studioOffsetX=Math.min(90,Math.max(-90,Number(input.value)||0));
  else if(key==="y")item.studioOffsetY=Math.min(30,Math.max(-30,Number(input.value)||0));
  if(item.studioCutoutFile&&!item.studioBusy)void generateProductImageStudio(item,{variationStep:0});
});
$("#product-image-gallery").addEventListener("click",event=>{
  const card=event.target.closest("[data-image-item-id]");
  if(!card)return;
  const item=editingImages.find(entry=>entry.id===card.dataset.imageItemId);
  const templateChoice=event.target.closest("[data-image-studio-select]");
  if(templateChoice&&item){
    const selected=templateChoice.dataset.imageStudioSelect;
    const allowed=new Set(["champagne-luxury","burgundy-luxury","blue-night","charcoal-gold","auto"]);
    if(!allowed.has(selected))return;
    item.studioSelectionMode=selected==="auto"?"auto":"manual";
    item.studioPreset=selected==="auto"?(item.studioRecommendedPreset||"charcoal-gold"):selected;
    item.studioError="";
    if(!item.studioCutoutFile){
      item.studioNote="Preparando el frasco para aplicar la plantilla seleccionada…";
      renderImagePreview();
      if(!item.studioPreparing&&!item.studioBusy)void prepareProductImageStudio(item);
    }else if(item.studioBusy){
      item.studioQueuedPreset=item.studioPreset;
      item.studioNote="Aplicando la plantilla seleccionada al terminar la vista previa actual…";
      renderImagePreview();
    }else{
      void generateProductImageStudio(item,{variationStep:0});
    }
  }else if(event.target.closest("[data-image-studio-open]")&&item){
    item.studioOpen=!item.studioOpen;
    renderImagePreview();
    if(item.studioOpen&&!item.studioCutoutFile&&!item.studioPreparing)void prepareProductImageStudio(item);
  }else if(event.target.closest("[data-image-studio-generate]")&&item?.studioCutoutFile){
    void generateProductImageStudio(item,{variationStep:item.studioPreviewUrl?1:0});
  }else if(event.target.closest("[data-image-studio-toggle]")&&item?.studioPreviewUrl){
    item.previewStudio=!item.previewStudio;
    renderImagePreview();
  }else if(event.target.closest("[data-image-studio-apply]")&&item?.studioFile){
    applyProductImageStudio(item);
  }else if(event.target.closest("[data-image-studio-close]")&&item){
    item.studioOpen=false;
    item.previewStudio=false;
    renderImagePreview();
  }else if(event.target.closest("[data-generate-transparent]")&&item?.kind==="existing"){
    void prepareExistingProductImage(item);
  }else if(event.target.closest("[data-preview-transparent]")&&item?.transparentPreviewUrl){
    item.previewTransparent=!item.previewTransparent;
    renderImagePreview();
  }else if(event.target.closest("[data-use-transparent]")&&item?.transparentFile){
    item.useTransparentBackground=!item.useTransparentBackground;
    item.previewTransparent=false;
    renderImagePreview();
  }else if(event.target.closest("[data-move-image]"))moveImageItem(card.dataset.imageItemId,Number(event.target.closest("[data-move-image]").dataset.moveImage));
  else if(event.target.closest("[data-remove-image]"))removeImageItem(card.dataset.imageItemId);
});
$("#attribute-fields")?.addEventListener("click",event=>{
  const searchButton=event.target.closest("[data-jbae-search]");
  if(searchButton){void searchJbaeFragrances();return;}
  const refreshButton=event.target.closest("[data-jbae-refresh]");
  if(refreshButton){void searchJbaeFragrances({forceRefresh:true});return;}
  const matchButton=event.target.closest("[data-jbae-match-index]");
  if(matchButton){
    const selected=jbaeMatches[Number(matchButton.dataset.jbaeMatchIndex)];
    if(selected)renderJbaePreview(selected);
    return;
  }
  if(event.target.closest("[data-jbae-apply]"))applyJbaePreview();
});
$("#product-form").addEventListener("invalid",event=>{
  const field=event.target;
  if(field instanceof HTMLElement)field.setAttribute("aria-invalid","true");
  const wizardProgress=$("#product-wizard-progress");
  const step=field instanceof HTMLElement?field.closest("[data-product-wizard-step]"):null;
  if(step&&wizardProgress&&!wizardProgress.hidden){
    const label=String(field?.labels?.[0]?.textContent||"")
      .replace(/\*/gu," ").replace(/\s+/gu," ").trim()||
      field?.getAttribute?.("aria-label")||field?.name||"Campo obligatorio";
    if(field instanceof HTMLElement){
      const describedBy=new Set(String(field.getAttribute("aria-describedby")||"").split(/\s+/u).filter(Boolean));
      describedBy.add("editor-message");
      field.setAttribute("aria-describedby",[...describedBy].join(" "));
      field.setAttribute("aria-errormessage","editor-message");
    }
    message("#editor-message","Falta completar: "+label+".",true);
    const wizardStatus=$("[data-product-wizard-status]");
    if(wizardStatus){
      const stepNumber=Number(step.dataset.productWizardStep)||1;
      wizardStatus.textContent="Paso "+stepNumber+" de 3 · Falta: "+label;
    }
    return;
  }
  message("#editor-message","Completa los campos obligatorios antes de guardar.",true);
},true);
const clearProductFieldError=event=>{
  const field=event.target;
  if(field instanceof HTMLInputElement||field instanceof HTMLSelectElement||field instanceof HTMLTextAreaElement){
    if(field.checkValidity()){
      field.removeAttribute("aria-invalid");
      field.removeAttribute("aria-errormessage");
      const describedBy=String(field.getAttribute("aria-describedby")||"").split(/\s+/u).filter(id=>id&&id!=="editor-message");
      if(describedBy.length)field.setAttribute("aria-describedby",describedBy.join(" "));
      else field.removeAttribute("aria-describedby");
    }
  }
};
$("#product-form").addEventListener("input",clearProductFieldError);
$("#product-form").addEventListener("change",clearProductFieldError);
$("#product-form").addEventListener("submit",async event=>{
  event.preventDefault(); if(busy)return; busy=true;
  const form=event.currentTarget;
  const aromaticPicker=form.querySelector(".aromatic-profile-picker");
  const selectedAromaticProfiles=[...(aromaticPicker?.querySelectorAll('input[name="attribute:aromaticProfiles"]:checked')||[])];
  if(selectedAromaticProfiles.length===1){
    const intro=aromaticPicker.querySelector(".aromatic-profile-picker__intro");
    if(intro)intro.textContent="Falta una selección: elegí al menos 2 perfiles o dejá todos sin seleccionar.";
    aromaticPicker.scrollIntoView({behavior:"smooth",block:"center"});
    message("#editor-message","El perfil aromático debe quedar vacío o incluir entre 2 y 4 etiquetas.",true);
    busy=false;
    return;
  }
  if(selectedAromaticProfiles.length>4){
    message("#editor-message","Seleccioná como máximo 4 perfiles aromáticos.",true);
    busy=false;
    return;
  }
  const values=new FormData(form); const attributes={}; const prices={};
  const submittedTemplateId=String(values.get("categoryId")||"");
  for(const [fieldKey,,fieldType] of resolveTemplateFieldTuples(submittedTemplateId)){
    const control=form.elements["attribute:"+fieldKey];
    const value=fieldType==="boolean" ? Boolean(control?.checked)
      : fieldType==="multiselect" && fieldKey==="timesOfDay"
        ? [...form.querySelectorAll('input[name="attribute:timesOfDay"]:checked')].map(option=>option.value)
      : fieldType==="multiselect" && fieldKey==="aromaticProfiles"
        ? [...form.querySelectorAll('input[name="attribute:aromaticProfiles"]:checked')].map(option=>option.value)
        : fieldType==="multiselect" && control instanceof HTMLSelectElement
          ? [...control.selectedOptions].map(option=>option.value)
          : fieldType==="number" ? (control?.value===""||!control ? undefined : Number(control.value))
        : control ? (OLFACTORY_NOTE_FIELDS.has(fieldKey)?serializeOlfactoryNotes(control.value):control.value)
        : undefined;
    if(value!==undefined&&(value!==""||["topNotes","heartNotes","baseNotes"].includes(fieldKey)))attributes[fieldKey]=value;
  }
  // These operational availability controls remain static fields outside the template editor.
  for(const systemKey of ["availabilityMode","availability"]){
    const control=form.elements["attribute:"+systemKey];
    if(control)attributes[systemKey]=control.value;
  }
  const priceCurrency=String(values.get("priceCurrency")||"");
  const priceAmount=values.get("priceAmount");
  if(priceCurrency&&priceAmount!=="") prices[priceCurrency]=Number(priceAmount);
  const payload={name:values.get("name"),categoryId:values.get("categoryId"),catalogCategoryId:values.get("catalogCategoryId")||null,commercialLineId:submittedTemplateId==="perfumes"?(values.get("commercialLineId")||null):null,productType:values.get("productType"),description:values.get("description"),status:values.get("status"),isFeatured:values.get("isFeatured")==="on",sortOrder:Math.max(0,Number(values.get("sortOrder")||0)),attributes,prices,purchaseCost:Number(values.get("purchaseCost")),purchaseCostCurrencyCode:priceCurrency,stockQuantity:Number(values.get("stockQuantity")),stockMovementReason:values.get("stockMovementReason")||"",tags:parseProductTags(values.get("tags")||""),images:[]};
  if(!payload.categoryId||!payload.catalogCategoryId){message("#editor-message","Seleccioná un tipo con una categoría de catálogo activa antes de guardar.",true);busy=false;return;}
  const saveButton=form.querySelector('button[type="submit"]');
  const previousSaveLabel=saveButton?.textContent||"Guardar producto";
  const previousSaveDisabled=Boolean(saveButton?.disabled);
  if(saveButton){saveButton.disabled=true;saveButton.textContent="Revisando…";}
  form.setAttribute("aria-busy","true");
  const pendingImageCount=editingImages.filter(item=>item.kind==="new"&&item.file).length;
  message("#editor-message","Revisá los datos antes de guardar.");
  try{
    const typeLabel=$("#template-category")?.selectedOptions?.[0]?.textContent?.trim()||payload.categoryId;
    const classificationLabels={inspiration:"Inspiración",original:"Original",inspiraciones:"Inspiraciones",originales:"Originales"};
    const classificationKey=String(payload.attributes?.classification||"").trim().toLowerCase();
    const statusLabels={published:"Publicado",draft:"Borrador",inactive:"No publicar"};
    const availabilityLabels={available:"Disponible",on_order:"Bajo pedido",out_of_stock:"Agotado"};
    const priceSummary=Object.entries(payload.prices).map(([currency,amount])=>formatMoney(amount,currency)).join(" · ")||"No indicado";
    const pendingImages=editingImages.filter(item=>item.kind==="new"&&item.file).length;
    const reviewedAttributeKeys=new Set(["classification","availability","availabilityMode","inspiredBy","inspiredBrand"]);
    const templateReviewRows=resolveTemplateFieldTuples(submittedTemplateId)
      .filter(([key])=>!reviewedAttributeKeys.has(key)
        &&Object.prototype.hasOwnProperty.call(payload.attributes,key)
        &&payload.attributes[key]!==""&&payload.attributes[key]!==null&&payload.attributes[key]!==undefined)
      .map(([key,label])=>{
        const value=payload.attributes[key];
        const display=Array.isArray(value)?value.join(" · ")
          :typeof value==="boolean"?(value?"Sí":"No")
          :value&&typeof value==="object"?JSON.stringify(value):String(value);
        return [String(label||key),display];
      });
    const reviewRows=[
      ["Operación",editingId?"Actualizar producto":"Crear producto"],
      ["Producto",payload.name],
      ["Descripción",payload.description||"Sin descripción"],
      ["Tipo",typeLabel],
      ["Subtipo de producto",getProductTypeLabel(payload.productType)||payload.productType||"No indicado"],
      ["Clasificación",classificationLabels[classificationKey]||payload.attributes?.classification||"No indicada"],
      ...templateReviewRows,
      ["Estado de publicación",statusLabels[payload.status]||payload.status],
      ["Precio de venta",priceSummary],
      ["Costo de compra",formatMoney(payload.purchaseCost,payload.purchaseCostCurrencyCode||data.settings?.primaryCurrency||"NIO")],
      ["Existencias",String(payload.stockQuantity)],
      ["Disponibilidad",availabilityLabels[payload.attributes?.availability]||payload.attributes?.availability||"No indicada"],
      ["Control de disponibilidad",payload.attributes?.availabilityMode==="manual"?"Manual":"Automático"],
      ["Línea comercial",payload.commercialLineId||"Sin asignar · catálogo general"],
      ["Producto destacado",payload.isFeatured?"Sí":"No"],
      ["Orden en catálogo",String(payload.sortOrder)],
      ["Fotografías",editingImages.length+" en total · "+pendingImages+" nuevas · "+editingImages.filter(item=>item.role==="primary").length+" principal(es) · "+editingImages.filter(item=>item.role==="ambient").length+" ambiental(es)"],
      ["Movimiento de stock",payload.stockMovementReason||"Sin movimiento adicional"],
      ["Etiquetas",payload.tags.join(", ")||"Ninguna"],
      ...(payload.attributes?.inspiredBy?[["Inspirado en",payload.attributes.inspiredBy]]:[]),
      ...(payload.attributes?.inspiredBrand?[["Marca de referencia",payload.attributes.inspiredBrand]]:[])
    ];
    if(saveButton)saveButton.textContent="Revisando…";
    if(!await confirmAdminRecordReview(
      editingId?"Verificar cambios del producto":"Verificar nuevo producto",
      reviewRows,
      productImageReviewMarkup(editingImages)
    )){
      message("#editor-message","Guardado cancelado. No se subieron fotografías ni se modificó el producto.");
      return;
    }
    if(saveButton)saveButton.textContent=pendingImageCount?"Subiendo fotos…":"Guardando…";
    message("#editor-message",pendingImageCount?"Subiendo fotografías y guardando producto…":"Guardando producto…");
    payload.images=await uploadAllProductImages();
    const url=editingId?"/api/admin/products/"+encodeURIComponent(editingId):"/api/admin/products";
    const saveResult=await api(url,{method:editingId?"PUT":"POST",body:JSON.stringify(payload)});
    if(!saveResult?.success)throw new Error("El servidor no confirmó el guardado del producto.");
    editingImages.forEach(item=>{
      item.uploadedThisSession=false;item.transparentUploadedThisSession=false;
      const previewUrls=new Set([item.previewUrl,item.transparentPreviewUrl,item.studioPreviewUrl,item.studioSourcePreviewUrl,item.studioAppliedPreviewUrl].filter(Boolean));
      previewUrls.forEach(url=>URL.revokeObjectURL(url));
    });
    if(productEditorHistoryOpen){productEditorHistoryOpen=false;history.back();}
    $("#product-editor").hidden=true;$("#dashboard")?.dispatchEvent(new CustomEvent("jb:admin-product-editor-close"));editingId=null;editingImages=[];$("#product-images").value="";renderImagePreview();restoreProductEditorFocus();
    try{
      await refresh();
      message("#admin-message","Producto guardado correctamente.");
    }catch(refreshError){
      message("#admin-message","Producto guardado, pero no se pudo actualizar la lista. Recargá la página para ver los cambios. "+refreshError.message,true);
    }
  }catch(error){
    const status=Number(error?.status);
    let feedback=error?.message||"No se pudo guardar el producto.";
    if(Number.isInteger(status)&&status>=400&&status<500){
      const cleanup=await Promise.allSettled(editingImages.map(discardExistingTransparentVariant));
      const cleanupFailures=cleanup.filter(result=>result.status==="rejected").length;
      if(cleanupFailures)feedback+=" No se pudieron limpiar "+cleanupFailures+" variante(s) transparente(s) temporal(es); revisá el almacenamiento.";
    }else if(editingImages.some(item=>item.transparentUploadedThisSession||item.uploadedThisSession)){
      // The server may have committed the product even if its response was lost.
      // Preserve uploaded objects rather than deleting media that may now be referenced.
      editingImages.forEach(item=>{
        item.transparentUploadedThisSession=false;
        item.uploadedThisSession=false;
      });
      feedback+=" Se conservaron las fotografías porque no se pudo confirmar si el producto llegó a guardarse; verificá el registro antes de repetir la operación.";
    }
    message("#editor-message",feedback,true);
  }
  finally{
    form.removeAttribute("aria-busy");
    if(saveButton){saveButton.textContent=previousSaveLabel;saveButton.disabled=previousSaveDisabled;}
    busy=false;
  }
});

$("#catalog-settings-form").addEventListener("submit",async event=>{
  event.preventDefault();
  const primaryCurrency=$("#catalog-primary-currency").value;
  const stockLowThreshold=Number($("#inventory-low-stock-threshold").value);
  if(!Number.isSafeInteger(stockLowThreshold)||stockLowThreshold<1||stockLowThreshold>100000){
    message("#catalog-settings-message","El umbral naranja debe ser un número entero entre 1 y 100000 unidades.",true);
    return;
  }
  if(!primaryCurrency){
    message("#catalog-settings-message","No hay monedas habilitadas para seleccionar.",true);
    return;
  }
  const fragrancePriceRanges={};
  for(const family of ["arabes","designers","niche"]){
    fragrancePriceRanges[family]={};
    for(const bound of ["base","minimum","maximum"]){
      const raw=$("#range-"+family+"-"+bound).value.trim();
      fragrancePriceRanges[family][bound]=raw===""?null:Number(raw);
    }
  }
  const button=$("#save-catalog-settings");
  button.disabled=true;
  message("#catalog-settings-message","Guardando configuración…");
  try{
    await api("/api/admin/catalog-settings",{method:"PUT",body:JSON.stringify({
      primaryCurrency,
      photosEnabled:$("#catalog-photos-enabled").checked,
      stockLowThreshold,
      catalogFacetVisibility:$("#catalog-facet-visibility").value,
      fragrancePriceRanges
    })});
    await refresh();
    message("#catalog-settings-message","Configuración del catálogo guardada.");
  }catch(error){
    message("#catalog-settings-message",error.message,true);
  }finally{
    button.disabled=false;
  }
});
$("#currency-settings-form").addEventListener("submit",async event=>{
  event.preventDefault();
  const baseCurrency=$("#accounting-base-currency").value,rateInput=$("#usd-to-nio-rate").value.trim(),rate=rateInput===""?null:Number(rateInput);
  if(rate!==null&&(!Number.isFinite(rate)||rate<=0||rate>100000||!/^\d{1,6}(?:\.\d{1,6})?$/u.test(rateInput))){
    message("#currency-settings-message","Ingresá una tasa mayor que cero, con máximo 6 decimales y no mayor que 100000.",true);return;
  }
  const button=$("#save-currency-settings");button.disabled=true;message("#currency-settings-message","Guardando configuración…");
  try{
    await api("/api/admin/currency-settings",{method:"PUT",body:JSON.stringify({baseCurrency,usdToNioRate:rate})});
    await refresh();message("#currency-settings-message","Configuración de monedas guardada.");
  }catch(error){message("#currency-settings-message",error.message,true);}
  finally{button.disabled=false;}
});
$("#storefront-campaign").addEventListener("change", syncStorefrontCampaignFields);
$("#storefront-hero-carousel-mode")?.addEventListener("change",event=>{
  const interval=$("#storefront-hero-carousel-interval");
  if(interval)interval.disabled=event.currentTarget.value!=="automatic";
});
$("#storefront-form").addEventListener("submit", async event => {
  event.preventDefault();
  const campaignId = $("#storefront-campaign").value;
  const startsInput = $("#storefront-campaign-start").value;
  const endsInput = $("#storefront-campaign-end").value;
  const messageNode = $("#storefront-settings-message");
  if (startsInput && endsInput && new Date(endsInput).getTime() <= new Date(startsInput).getTime()) {
    message("#storefront-settings-message", "La finalización debe ser posterior al inicio de la campaña.", true);
    return;
  }
  try {
    if (campaignId !== "none") {
      fromDateTimeLocal(startsInput);
      fromDateTimeLocal(endsInput);
    }
  } catch (error) {
    message("#storefront-settings-message", error.message, true);
    return;
  }
  const payload = buildStorefrontSettingsPayload();
  const button = $("#save-storefront-settings");
  button.disabled = true;
  messageNode.textContent = "Guardando diseño…";
  messageNode.style.color = "";
  try {
    await api("/api/admin/storefront-settings", { method: "PUT", body: JSON.stringify(payload) });
    await refresh();
    message("#storefront-settings-message", "Diseño guardado. La tienda pública aplicará la plantilla y la campaña según el calendario.");
  } catch (error) {
    message("#storefront-settings-message", error.message, true);
  } finally {
    button.disabled = false;
  }
});
$("#curated-collection-form")?.addEventListener("submit", async event => {
  event.preventDefault();
  const name = $("#curated-collection-name").value.trim();
  const productIds = [...$("#curated-collection-products").selectedOptions].map(option => option.value).filter(Boolean);
  if (productIds.length < 1 || productIds.length > 48) {
    message("#curated-collection-message", "Seleccioná entre 1 y 48 productos.", true);
    return;
  }
  const current = [...(data.settings?.storefront?.curatedCollections ?? [])];
  let id = editingCuratedCollectionId;
  if (!id) {
    id = name.normalize("NFD").replace(/[\u0300-\u036f]/gu, "").toLowerCase().replace(/[^a-z0-9]+/gu, "-").replace(/^-+|-+$/gu, "").slice(0, 40);
    if (!id) { message("#curated-collection-message", "Escribí un nombre válido para la colección.", true); return; }
    const base = id;
    let suffix = 2;
    while (current.some(item => item.id === id)) id = (base.slice(0, 36) + "-" + suffix++).slice(0, 40);
  }
  const next = current.filter(item => item.id !== id);
  next.push({ id, name, productIds });
  const button = $("#save-curated-collection");
  button.disabled = true;
  message("#curated-collection-message", "Guardando colección…");
  try {
    const existing = data.settings?.storefront || {};
    await api("/api/admin/storefront-settings", { method: "PUT", body: JSON.stringify({ ...existing, curatedCollections: next }) });
    editingCuratedCollectionId = "";
    $("#curated-collection-form").reset();
    await refresh();
    $("#cancel-curated-collection-edit").hidden = true;
    $("#save-curated-collection").textContent = "Guardar colección";
    message("#curated-collection-message", "Colección guardada.");
  } catch (error) {
    message("#curated-collection-message", error.message, true);
  } finally {
    button.disabled = false;
  }
});
$("#cancel-curated-collection-edit")?.addEventListener("click", () => {
  editingCuratedCollectionId = "";
  $("#curated-collection-form")?.reset();
  if ($("#cancel-curated-collection-edit")) $("#cancel-curated-collection-edit").hidden = true;
  if ($("#save-curated-collection")) $("#save-curated-collection").textContent = "Guardar colección";
  message("#curated-collection-message", "Edición cancelada.");
});
$("#curated-collections-list")?.addEventListener("click", async event => {
  const edit = event.target.closest("[data-curated-edit]");
  const remove = event.target.closest("[data-curated-delete]");
  const collections = [...(data.settings?.storefront?.curatedCollections ?? [])];
  if (edit) {
    const collection = collections.find(item => item.id === edit.dataset.curatedEdit);
    if (!collection) return;
    editingCuratedCollectionId = collection.id;
    $("#curated-collection-name").value = collection.name;
    const selected = new Set(collection.productIds || []);
    [...$("#curated-collection-products").options].forEach(option => { option.selected = selected.has(option.value); });
    $("#save-curated-collection").textContent = "Actualizar colección";
    $("#cancel-curated-collection-edit").hidden = false;
    message("#curated-collection-message", "Editando «" + collection.name + "».");
    $("#curated-collection-name").focus();
    return;
  }
  if (remove) {
    const collection = collections.find(item => item.id === remove.dataset.curatedDelete);
    if (!collection || !confirm("¿Eliminar la colección «" + collection.name + "»? Los productos no se eliminarán.")) return;
    const next = collections.filter(item => item.id !== collection.id);
    try {
      const existing = data.settings?.storefront || {};
      await api("/api/admin/storefront-settings", { method: "PUT", body: JSON.stringify({ ...existing, curatedCollections: next }) });
      if (editingCuratedCollectionId === collection.id) {
        editingCuratedCollectionId = "";
        $("#curated-collection-form").reset();
      }
      await refresh();
      message("#curated-collection-message", "Colección eliminada. Los productos permanecen en el catálogo.");
    } catch (error) {
      message("#curated-collection-message", error.message, true);
    }
  }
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
$("#category-search")?.addEventListener("input",renderCategories);
$("#category-status-filter")?.addEventListener("change",renderCategories);
$("#category-sort")?.addEventListener("change",renderCategories);
$("#category-form").addEventListener("submit",async event=>{
  event.preventDefault();const input=$("#category-name");const name=input.value.trim();if(!name)return;
  const templateId=$("#category-template")?.value||"general-products";
  const departmentId=$("#category-department")?.value||null;
  const parentCategoryId=$("#category-parent")?.value||null;
  try{
    await api("/api/admin/categories",{method:"POST",body:JSON.stringify({name,templateId,departmentId,parentCategoryId})});
    input.value="";
    $("#category-parent").value="";
    await refresh();
    message("#admin-message",parentCategoryId?"Subcategoría creada y vinculada a su categoría principal.":"Categoría principal creada.");
  }catch(error){message("#admin-message",error.message,true);}
});
if (globalThis.__MAISON_JB_BOOT_DIAGNOSTICS__) {
  globalThis.__MAISON_JB_BOOT_DIAGNOSTICS__.phase = "admin-v2-initialization-complete";
  globalThis.__MAISON_JB_BOOT_DIAGNOSTICS__.coreScriptLoad = "bootstrap-complete";
}
globalThis.__MAISON_JB_ADMIN_BOOTSTRAPPED__ = true;
verifySession();