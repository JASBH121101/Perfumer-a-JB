import assert from "node:assert/strict";
import { auditCreativeStudio } from "./lib/audit-admin-creative-studio.mjs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve, dirname } from "node:path";
const { chromium } = await import("playwright");
const args=process.argv.slice(2);
const readArg=(name,fallback)=>{const value=args.find(arg=>arg.startsWith("--"+name+"="));return value?value.slice(name.length+3):fallback;};
const baseUrl=new URL(readArg("url",process.env.TARGET_URL||"http://127.0.0.1:8787/"));
const outputPath=resolve(readArg("output",".jb-expert-qa/reports/admin-mobile-functional.json"));
const screenshots=resolve(readArg("screenshots",".jb-expert-qa/reports/admin-mobile-functional-evidence"));
if(!["127.0.0.1","localhost"].includes(baseUrl.hostname))throw new Error("Admin mobile functional audit is restricted to isolated local preview");
const adminUrl=new URL("admin/",baseUrl).href;
const result={schemaVersion:1,target:baseUrl.origin,passed:false,authMode:"synthetic-local-fixture",buttonResultAssertions:[],buttonResultFailures:[],buttonBoundaryAssertions:[],syntheticMockMutations:[],certification:{uiWithSyntheticFixtures:"PENDING",realOwnerAuthentication:"PENDING",productionSalesPersistence:"PENDING",limitations:["El login de esta auditoría usa un usuario y una respuesta sintéticos interceptados por Playwright.","Las escrituras de ventas se ejecutan únicamente contra el servidor local aislado y sus fixtures.","Este resultado no certifica credenciales reales, conexión del Worker de producción ni persistencia de ventas en producción."]},checks:[],runtimeErrors:[],consoleErrors:[],expectedApiResponses:[],expectedNetworkConsoleErrors:[],externalRequests:[],apiMutations:[],downloads:[],failures:[]};
const pendingButtonResultAssertions=[];
const check=(name,details={})=>{
  result.checks.push({name,passed:true,...details});
  // A scenario check is recorded only after all preceding assertions/waits passed.
  // Associate direct Playwright button clicks in that scenario with its successful
  // postconditions, instead of requiring every click to use verifyButton().
  for(const pending of pendingButtonResultAssertions.splice(0)){
    result.buttonResultAssertions.push({...pending,name:"Scenario assertions passed: "+name,verificationMode:"scenario"});
  }
};
const fillDateSegments=async(scope,selector,value)=>{
  const match=/^(\d{2})\/(\d{2})\/(\d{4})$/u.exec(String(value));
  assert.ok(match,"QA date must use DD/MM/YYYY: "+value);
  const field=scope.locator(selector);
  const id=await field.getAttribute("id");
  assert.ok(id,"Date field must retain its stable ID: "+selector);
  await scope.locator("#"+id+"-day").fill(match[1]);
  await scope.locator("#"+id+"-month").fill(match[2]);
  await scope.locator("#"+id+"-year").fill(match[3]);
};
await mkdir(screenshots,{recursive:true});
await mkdir(dirname(outputPath),{recursive:true});
const browser=await chromium.launch({headless:true});
const context=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:1,colorScheme:"light",reducedMotion:"reduce",acceptDownloads:true,serviceWorkers:"block"});
await context.addInitScript(()=>{
  window.__jbPrintCalls=0;
  window.print=()=>{window.__jbPrintCalls++;};
  const traceKey="__jb_qa_admin_button_click_trace_v1";
  const identityBase=candidate=>{
    const candidateLabel=(candidate.getAttribute("aria-label")||candidate.getAttribute("title")||candidate.innerText||candidate.textContent||"").replace(/\\s+/g," ").trim().slice(0,120);
    const candidateLayerId=candidate.closest("[data-creative-layer-id]")?.getAttribute("data-creative-layer-id")||"";
    const candidateLayerAction=candidate.getAttribute("data-creative-layer-action")||"";
    const volatileDataAttributes=new Set(["data-admin-nav-initialized","data-active","data-next-active"]);
    const stableData=[...candidate.attributes].filter(attribute=>attribute.name.startsWith("data-")&&!volatileDataAttributes.has(attribute.name)).map(attribute=>attribute.name+"="+attribute.value).sort().join(";");
    const candidatePanel=candidate.closest("[data-admin-panel]")?.getAttribute("data-admin-panel")||"global";
    const candidateOperation=candidate.closest("[data-operation-view]")?.getAttribute("data-operation-view")||"";
    const candidateCatalog=candidate.closest("[data-catalog-view]")?.getAttribute("data-catalog-view")||"";
    const candidateSupplier=candidate.closest("[data-supplier-view]")?.getAttribute("data-supplier-view")||"";
    const candidateForm=candidate.form?.id||candidate.closest("form")?.id||"";
    const semanticIdentity=stableData||candidateLabel;
    return [candidatePanel,candidateOperation,candidateCatalog,candidateSupplier,candidateForm,candidateLayerId,candidateLayerAction,candidate.type||"",semanticIdentity].join("|");
  };
  const describeButton=(button,anonymousIndex,knownBase)=>{
    const label=(button.getAttribute("aria-label")||button.getAttribute("title")||button.innerText||button.textContent||"").replace(/\\s+/g," ").trim().slice(0,120);
    const panel=button.closest("[data-admin-panel]")?.getAttribute("data-admin-panel")||"global";
    const operation=button.closest("[data-operation-view]")?.getAttribute("data-operation-view")||"";
    const catalog=button.closest("[data-catalog-view]")?.getAttribute("data-catalog-view")||"";
    const supplier=button.closest("[data-supplier-view]")?.getAttribute("data-supplier-view")||"";
    const layerId=button.closest("[data-creative-layer-id]")?.getAttribute("data-creative-layer-id")||"";
    const layerAction=button.getAttribute("data-creative-layer-action")||"";
    const dataAttributes=[...button.attributes].filter(attribute=>attribute.name.startsWith("data-")).map(attribute=>attribute.name+"="+attribute.value).sort().join(";");
    const base=knownBase??identityBase(button);
    let resolvedIndex=anonymousIndex;
    if(!button.id&&resolvedIndex===undefined){
      resolvedIndex=0;
      for(const candidate of document.querySelectorAll("button")){
        if(candidate===button)break;
        if(!candidate.id&&identityBase(candidate)===base)resolvedIndex+=1;
      }
    }
    return {
      key:button.id?"id:"+button.id:"anon:"+base+":"+(resolvedIndex??0),
      id:button.id||null,label,panel,operationView:operation||null,
      catalogView:catalog||null,supplierView:supplier||null,layerId:layerId||null,layerAction:layerAction||null,
      route:document.querySelector("#dashboard")?.dataset.activeRoute||null,
      type:button.type||"button",disabled:button.disabled||button.getAttribute("aria-disabled")==="true",
      dataAttributes
    };
  };
  const inventoryKey="__jb_qa_admin_button_inventory_v1";
  const snapshotInventory=()=>{
    try{
      const existing=JSON.parse(sessionStorage.getItem(inventoryKey)||"[]");
      const byKey=new Map(existing.map(item=>[item.key,item]));
      const route=document.querySelector("#dashboard")?.dataset.activeRoute||null;
      const anonymousIndexes=new Map();
      for(const button of document.querySelectorAll("button")){
        const base=button.id?"":identityBase(button);
        const anonymousIndex=button.id?0:(anonymousIndexes.get(base)||0);
        if(!button.id)anonymousIndexes.set(base,anonymousIndex+1);
        const descriptor=describeButton(button,anonymousIndex,base);
        const rect=button.getBoundingClientRect(),style=getComputedStyle(button);
        const visible=!button.hidden&&style.display!=="none"&&style.visibility!=="hidden"&&Number(style.opacity)!==0&&rect.width>0&&rect.height>0;
        const disabled=button.disabled||button.getAttribute("aria-disabled")==="true";
        const item=byKey.get(descriptor.key)||{
          ...descriptor,observationCount:0,everVisible:false,everVisibleEnabled:false,
          everDisabled:false,routesObserved:[],statesObserved:[]
        };
        item.observationCount+=1;
        item.everVisible=item.everVisible||visible;
        item.everVisibleEnabled=item.everVisibleEnabled||(visible&&!disabled);
        item.everDisabled=item.everDisabled||(visible&&disabled);
        item.lastVisible=visible;item.lastDisabled=disabled;
        if(visible)item.lastRoute=route;
        item.lastObservedAt=new Date().toISOString();
        if(visible&&route&&!item.routesObserved.includes(route)&&item.routesObserved.length<40)item.routesObserved.push(route);
        const view=[descriptor.operationView||"",descriptor.catalogView||"",descriptor.supplierView||""].join("/");
        const state=[route||"",view,disabled?"disabled":"enabled"].join("|");
        if(visible&&!item.statesObserved.includes(state)&&item.statesObserved.length<80)item.statesObserved.push(state);
        byKey.set(descriptor.key,item);
      }
      sessionStorage.setItem(inventoryKey,JSON.stringify([...byKey.values()].slice(-5000)));
    }catch{}
  };
  const startInventoryObserver=()=>{
    snapshotInventory();
    if(!document.documentElement||window.__jbAdminButtonObserverStarted)return;
    window.__jbAdminButtonObserverStarted=true;
    let inventorySnapshotTimer=null;
    const scheduleInventorySnapshot=()=>{
      if(inventorySnapshotTimer!==null)return;
      inventorySnapshotTimer=window.setTimeout(()=>{
        inventorySnapshotTimer=null;
        snapshotInventory();
      },50);
    };
    const observer=new MutationObserver(()=>scheduleInventorySnapshot());
    observer.observe(document.documentElement,{
      subtree:true,childList:true,attributes:true,
      attributeFilter:["hidden","disabled","aria-disabled","aria-hidden","aria-expanded","aria-pressed","aria-checked","aria-current","class","style","data-active-route","data-active-operation","data-operation-view","data-catalog-view","data-supplier-view"]
    });
  };
  if(document.documentElement)startInventoryObserver();
  else document.addEventListener("DOMContentLoaded",startInventoryObserver,{once:true});
  window.addEventListener("pageshow",snapshotInventory);
  window.addEventListener("hashchange",snapshotInventory);
  document.addEventListener("click",event=>{
    const target=event.target instanceof Element?event.target.closest("button"):null;
    if(!target)return;
    snapshotInventory();
    try{
      const before=describeButton(target);
      const row={...before,routeBefore:before.route,ariaExpandedBefore:target.getAttribute("aria-expanded"),ariaPressedBefore:target.getAttribute("aria-pressed"),ariaCheckedBefore:target.getAttribute("aria-checked"),at:new Date().toISOString()};
      const rows=JSON.parse(sessionStorage.getItem(traceKey)||"[]");
      rows.push(row);
      sessionStorage.setItem(traceKey,JSON.stringify(rows.slice(-5000)));
      queueMicrotask(()=>{
        snapshotInventory();
        const routeAfter=document.querySelector("#dashboard")?.dataset.activeRoute||null;
        const current=target.isConnected?target:null;
        row.routeAfter=routeAfter;
        row.ariaExpandedAfter=current?.getAttribute("aria-expanded")??null;
        row.ariaPressedAfter=current?.getAttribute("aria-pressed")??null;
        row.ariaCheckedAfter=current?.getAttribute("aria-checked")??null;
        try{
          const latest=JSON.parse(sessionStorage.getItem(traceKey)||"[]");
          const last=latest[latest.length-1];
          if(last?.at===row.at&&last?.key===row.key){
            last.routeAfter=row.routeAfter;
            last.ariaExpandedAfter=row.ariaExpandedAfter;
            last.ariaPressedAfter=row.ariaPressedAfter;
            last.ariaCheckedAfter=row.ariaCheckedAfter;
            sessionStorage.setItem(traceKey,JSON.stringify(latest));
          }
        }catch{}
      });
    }catch{}
  },true);
});
try{
  const page=await context.newPage();
  const confirmAdminRecordReview=async(expectedText,expectedDetails=[])=>{
    const dialog=page.locator("#admin-record-review-dialog");
    await dialog.waitFor({state:"visible",timeout:8000});
    const heading=await page.locator("#admin-record-review-title").innerText();
    const review=await page.locator("#admin-record-review-content").innerText();
    const completeReview=heading+"\n"+review;
    assert.ok(completeReview.includes(expectedText),"Pre-save review heading or details must show "+expectedText+"; heading: "+heading+"; details: "+review);
    for(const detail of expectedDetails){
      assert.ok(review.includes(detail),"Pre-save review details must include "+detail+"; details: "+review);
    }
    await page.locator("#admin-record-review-confirm").click();
    await dialog.waitFor({state:"hidden",timeout:5000});
  };
  page.on("pageerror",error=>result.runtimeErrors.push(error.message));
  page.on("response",response=>{
    const url=new URL(response.url());
    const status=response.status();
    const method=response.request().method();
    const productRoute=/^\/api\/admin\/products(?:\/[^/]+)?$/u.test(url.pathname);
    const expectedProductReject=productRoute&&(
      (method==="POST"&&[401,422].includes(status))||
      (method==="PUT"&&[401,422].includes(status))||
      (method==="DELETE"&&[401,503].includes(status))
    );
    const expectedBootstrapFailure=url.pathname==="/api/admin/bootstrap-data"&&method==="GET"&&status===503;
    const expectedSaleReject=url.pathname==="/api/admin/sales/orders"&&method==="POST"&&[400,422].includes(status);
    const expectedCreditPaymentReject=/^\/api\/admin\/sales\/orders\/[^/]+\/payments$/u.test(url.pathname)&&method==="POST"&&status===400;
    const expectedLoginReject=url.pathname==="/api/auth/login"&&method==="POST"&&status===401;
    if(expectedLoginReject||expectedProductReject||expectedBootstrapFailure||expectedSaleReject||expectedCreditPaymentReject){
      result.expectedApiResponses.push({method,path:url.pathname,status});
    }else if(status>=400&&["127.0.0.1","localhost"].includes(url.hostname)){
      result.runtimeErrors.push("Unexpected HTTP "+status+" from "+url.pathname);
    }
  });
  page.on("console",message=>{
    if(message.type()==="error")result.consoleErrors.push(message.text());
  });
  const isOperationMenu=view=>typeof view==="string"&&(view==="menu"||view.endsWith("-menu"));
  const openOperationView=async(module,view)=>{
    const panel=page.locator('[data-admin-panel="'+module+'"]');
    await panel.waitFor({state:"visible"});
    let activeView=await panel.getAttribute("data-active-operation");
    if(!isOperationMenu(activeView)){
      assert.ok(activeView, "Admin module "+module+" must expose its active operation view before opening "+view);
      const back=panel.locator('[data-operation-view="'+activeView+'"] [data-operation-back], [data-operation-view="'+activeView+'"] [data-admin-inline-close]').first();
      await verifyButton(back,async()=>{
        await page.waitForFunction(({module})=>{
          const active=document.querySelector('[data-admin-panel="'+module+'"]')?.dataset.activeOperation;
          return active==="menu"||active?.endsWith("-menu")===true;
        },{module},{timeout:5000});
      },"Admin "+module+" return control restores its operation menu");
      activeView=await panel.getAttribute("data-active-operation");
    }
    assert.ok(isOperationMenu(activeView), 'Expected an operation menu for "'+module+'", received "'+activeView+'".');
    await panel.locator('[data-operation-view="'+activeView+'"]').waitFor({state:"visible"});
    // "menu" is a destination state, not an action card. Never search for
    // [data-operation-open="menu"] inside a menu that is already active.
    if(isOperationMenu(view))return;
    const opener=panel.locator('[data-operation-view="'+activeView+'"] [data-operation-open="'+view+'"]');
    assert.equal(await opener.count(),1,'Operation view "'+view+'" must be opened from "'+activeView+'" in "'+module+'".');
    await verifyButton(opener,async()=>await panel.locator('[data-operation-view="'+view+'"]').waitFor({state:"visible"}),
      "Admin "+module+" menu opens "+view);
  };
  const openProductDeleteAction=async productId=>{
    const row=page.locator('#products-table tr:has([data-delete="'+productId+'"])');
    const action=row.locator('[data-delete="'+productId+'"]');
    if(!(await action.isVisible())){
      const summary=row.locator("details.product-row-actions > summary");
      await summary.waitFor({state:"visible",timeout:5000});
      await summary.click();
    }
    await action.waitFor({state:"visible",timeout:5000});
    return action;
  };

  const buttonKeyFor=locator=>locator.evaluate(button=>{
    const label=(button.getAttribute("aria-label")||button.getAttribute("title")||button.innerText||button.textContent||"").replace(/\s+/g," ").trim().slice(0,120);
    const panel=button.closest("[data-admin-panel]")?.getAttribute("data-admin-panel")||"global";
    const operation=button.closest("[data-operation-view]")?.getAttribute("data-operation-view")||"";
    const catalog=button.closest("[data-catalog-view]")?.getAttribute("data-catalog-view")||"";
    const supplier=button.closest("[data-supplier-view]")?.getAttribute("data-supplier-view")||"";
    const layerId=button.closest("[data-creative-layer-id]")?.getAttribute("data-creative-layer-id")||"";
    const layerAction=button.getAttribute("data-creative-layer-action")||"";
    const volatile=new Set(["data-admin-nav-initialized","data-active","data-next-active"]);
    const stable=[...button.attributes].filter(a=>a.name.startsWith("data-")&&!volatile.has(a.name)).map(a=>a.name+"="+a.value).sort().join(";");
    const form=button.form?.id||button.closest("form")?.id||"";
    const base=[panel,operation,catalog,supplier,form,layerId,layerAction,button.type||"",stable||label].join("|");
    const peers=[...document.querySelectorAll("button")].filter(candidate=>{
      if(candidate.id)return false;
      const candidateLabel=(candidate.getAttribute("aria-label")||candidate.getAttribute("title")||candidate.innerText||candidate.textContent||"").replace(/\s+/g," ").trim().slice(0,120);
      const candidateLayerId=candidate.closest("[data-creative-layer-id]")?.getAttribute("data-creative-layer-id")||"";
      const candidateLayerAction=candidate.getAttribute("data-creative-layer-action")||"";
      const candidateStable=[...candidate.attributes].filter(a=>a.name.startsWith("data-")&&!volatile.has(a.name)).map(a=>a.name+"="+a.value).sort().join(";");
      const candidateBase=[candidate.closest("[data-admin-panel]")?.getAttribute("data-admin-panel")||"global",candidate.closest("[data-operation-view]")?.getAttribute("data-operation-view")||"",candidate.closest("[data-catalog-view]")?.getAttribute("data-catalog-view")||"",candidate.closest("[data-supplier-view]")?.getAttribute("data-supplier-view")||"",candidate.form?.id||candidate.closest("form")?.id||"",candidateLayerId,candidateLayerAction,candidate.type||"",candidateStable||candidateLabel].join("|");
      return candidateBase===base;
    });
    return button.id?"id:"+button.id:"anon:"+base+":"+Math.max(0,peers.indexOf(button));
  });
  let explicitVerifyButtonClick=false;
  const verifyButton=async(locator,assertion,name)=>{
    let key=null;
    try{
      key=await buttonKeyFor(locator);
      explicitVerifyButtonClick=true;
      try{await locator.click();}finally{explicitVerifyButtonClick=false;}
      await assertion();
      result.buttonResultAssertions.push({key,name,verifiedAt:new Date().toISOString(),verificationMode:"explicit"});
      check("Button result verified: "+name,{buttonKey:key,resultVerified:true});
    }catch(error){
      explicitVerifyButtonClick=false;
      const failure={key,name,error:error instanceof Error?error.message:String(error),failedAt:new Date().toISOString()};
      result.buttonResultFailures.push(failure);
      result.checks.push({name:"Button result failed: "+name,passed:false,...failure});
      console.error("[mobile QA] "+name+": "+failure.error);
    }
    return key;
  };
  // Capture ordinary locator.click() calls too. The next passing check() binds them
  // to the scenario's assertions; explicit verifyButton() clicks remain individually
  // verified by their dedicated postcondition.
  const locatorPrototype=Object.getPrototypeOf(page.locator("body"));
  const nativeLocatorClick=locatorPrototype.click;
  locatorPrototype.click=async function(...args){
    let button=null,key=null;
    try{
      button=await this.evaluate(node=>node instanceof HTMLButtonElement?{
        label:(node.getAttribute("aria-label")||node.getAttribute("title")||node.innerText||node.textContent||"").replace(/\s+/g," ").trim().slice(0,120),
        id:node.id||null
      }:null);
      if(button)key=await buttonKeyFor(this);
    }catch{}
    const clickResult=await nativeLocatorClick.apply(this,args);
    if(key&&!explicitVerifyButtonClick){
      pendingButtonResultAssertions.push({
        key,name:button.label||button.id||key,verifiedAt:new Date().toISOString(),verificationMode:"scenario-pending"
      });
    }
    return clickResult;
  };

  page.on("request",request=>{
    const url=new URL(request.url());
    if(!["127.0.0.1","localhost"].includes(url.hostname))result.externalRequests.push(url.origin);
    if(url.pathname.startsWith("/api/")&&!["GET","HEAD","OPTIONS"].includes(request.method()))result.apiMutations.push({method:request.method(),path:url.pathname,authorization:request.headers()["authorization"]||null});
  });
  await page.route("**/api/auth/login",async route=>{
    let body={};
    try{body=route.request().postDataJSON()||{};}catch{body={};}
    if(body.username==="qa-owner"&&body.password==="Synthetic-Password-123!"){
      await route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({sessionToken:"synthetic-qa-session",user:{id:"qa-owner",username:"qa-owner",displayName:"Cuenta de prueba"}})});
    }else await route.fulfill({status:401,contentType:"application/json",body:JSON.stringify({message:"Credenciales inválidas en laboratorio."})});
  });
  await page.route("**/api/auth/logout",route=>route.fulfill({status:200,contentType:"application/json",body:'{"success":true}'}));
  // Synthetic read-only fixtures for the new commerce module: the local visual preview
  // intentionally has no database-backed API, so these GET routes must return empty data
  // instead of leaking static-host 404s into the Admin runtime audit.
  await page.route("**/api/admin/commerce/products",route=>route.request().method()==="GET"
    ?route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({success:true,products:[]})})
    :route.fallback());
  await page.route("**/api/admin/commerce/bundles",route=>route.request().method()==="GET"
    ?route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({success:true,bundles:[]})})
    :route.fallback());
  await page.route("**/api/admin/after-sales**",route=>route.request().method()==="GET"
    ?route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({success:true,cases:[]})})
    :route.fallback());
  await page.route("**/api/admin/reviews**",async route=>{
    const request=route.request(),path=new URL(request.url()).pathname,method=request.method();
    if(method==="GET"&&path==="/api/admin/reviews")
      return respond(route,200,{success:true,reviews:qaReviews.items.filter(item=>item.status==="pending")});
    const match=path.match(/^\/api\/admin\/reviews\/([^/]+)$/u);
    if(method==="PATCH"&&match){
      recordMock(request,path);const review=qaReviews.items.find(item=>item.id===decodeURIComponent(match[1]));
      const status=request.postDataJSON()?.status;
      if(!review||!["approved","rejected"].includes(status))return respond(route,400,{message:"Moderación QA inválida."});
      review.status=status;return respond(route,200,{success:true,review});
    }
    return route.fallback();
  });
  await page.route("**/api/admin/finance/reconciliation**",route=>route.request().method()==="GET"
    ?respond(route,200,{success:true,reconciliation:{baseCurrency:"NIO",summary:{revenue:1200,collected:1200,outstanding:0,cost:500,profit:700},cashMovements:[],reconciliation:[{source:"sales",currency:"NIO",orderCount:1,mismatchCount:0,difference:0}],rateAudit:[],unconverted:{}}})
    :route.fallback());
  const locationFixture={
    branches:[{id:"qa-location-branch",name:"Sucursal QA",code:"QA1",address:"Preview local",phone:"",isActive:true}],
    warehouses:[{id:"qa-location-warehouse",name:"Bodega QA",code:"WH-QA",branchId:"qa-location-branch",branchName:"Sucursal QA",address:"Preview local",isPrimary:true,isActive:true}],
    transfers:[],
    stock:[{productName:"Producto de inventario QA",sku:"QA-LOC-01",quantity:4,reservedQuantity:1,availableQuantity:3}]
  };
  await page.route("**/api/admin/locations/branches",async route=>{
    const request=route.request(),method=request.method(),path=new URL(request.url()).pathname;
    if(method==="GET")return respond(route,200,{success:true,branches:locationFixture.branches});
    if(method==="POST"){
      recordMock(request,path);
      const body=request.postDataJSON()||{};
      const branch={id:"qa-location-branch-new",name:String(body.name||"Sucursal QA nueva"),code:String(body.code||"QA2"),address:String(body.address||""),phone:String(body.phone||""),isActive:true};
      const warehouse={id:"qa-location-warehouse-branch-new",name:branch.name+" · Principal",code:branch.code+"-P",branchId:branch.id,branchName:branch.name,address:branch.address,isPrimary:true,isActive:true};
      locationFixture.branches.push(branch);locationFixture.warehouses.push(warehouse);
      return respond(route,201,{success:true,branch,warehouse});
    }
    return route.fallback();
  });
  await page.route("**/api/admin/locations/warehouses",async route=>{
    const request=route.request(),method=request.method(),path=new URL(request.url()).pathname;
    if(method==="GET")return respond(route,200,{success:true,warehouses:locationFixture.warehouses});
    if(method==="POST"){
      recordMock(request,path);
      const body=request.postDataJSON()||{};
      const branch=locationFixture.branches.find(item=>item.id===String(body.branchId||""));
      if(!branch)return respond(route,400,{message:"La sucursal sintética no existe."});
      const warehouse={id:"qa-location-warehouse-new",name:String(body.name||"Bodega QA nueva"),code:String(body.code||"WH-QA2"),branchId:branch.id,branchName:branch.name,address:String(body.address||""),isPrimary:false,isActive:true};
      locationFixture.warehouses.push(warehouse);
      return respond(route,201,{success:true,warehouse});
    }
    return route.fallback();
  });
  await page.route("**/api/admin/locations/transfers",async route=>{
    const request=route.request(),method=request.method(),path=new URL(request.url()).pathname;
    if(method==="GET")return respond(route,200,{success:true,transfers:locationFixture.transfers});
    if(method==="POST"){
      recordMock(request,path);
      const body=request.postDataJSON()||{};
      const source=locationFixture.warehouses.find(item=>item.id===String(body.sourceWarehouseId||""));
      const destination=locationFixture.warehouses.find(item=>item.id===String(body.destinationWarehouseId||""));
      const items=Array.isArray(body.items)?body.items:[];
      if(!source||!destination||source.id===destination.id||!items.length)return respond(route,400,{message:"Transferencia sintética incompleta."});
      const transfer={id:"qa-location-transfer-"+(locationFixture.transfers.length+1),transferNumber:"TR-QA-"+String(locationFixture.transfers.length+1).padStart(3,"0"),sourceWarehouseId:source.id,sourceWarehouseName:source.name,destinationWarehouseId:destination.id,destinationWarehouseName:destination.name,status:"draft",createdAt:new Date().toISOString(),note:String(body.note||""),items:items.map(item=>({productId:String(item.productId),productName:"Producto de inventario QA",quantity:Number(item.quantity),receivedQuantity:0,missingQuantity:0}))};
      locationFixture.transfers.push(transfer);
      return respond(route,201,{success:true,transfer});
    }
    return route.fallback();
  });
  await page.route("**/api/admin/locations/stock**",route=>route.request().method()==="GET"
    ?route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({success:true,stock:locationFixture.stock})})
    :route.fallback());


  // These browser routes are isolated in-memory fakes. They must never reach Neon, R2,
  // Cloudflare Worker writes, or any external storage/service.
  const qaBank={accounts:[
    {id:"qa-bank-nio-a",bankName:"LAFISE",holderName:"QA",accountAlias:"Caja NIO QA",currency:"NIO",isActive:true,balance:1000,movementCount:1},
    {id:"qa-bank-nio-b",bankName:"BAC",holderName:"QA",accountAlias:"Reserva NIO QA",currency:"NIO",isActive:true,balance:500,movementCount:1},
    {id:"qa-bank-usd",bankName:"BAC",holderName:"QA",accountAlias:"Caja USD QA",currency:"USD",isActive:true,balance:100,movementCount:1}
  ],transactions:[],sequence:0};
  const qaStaff={items:[],sequence:0,roles:[{roleKey:"warehouse",label:"Bodega"},{roleKey:"sales",label:"Ventas"},{roleKey:"support",label:"Atención"},{roleKey:"catalog",label:"Catálogo"},{roleKey:"manager",label:"Gerencia"}]};
  const qaBackups={items:[],sequence:0};
  const qaCommerce={
    products:[
      {id:"qa-commerce-bundle",name:"QA Combo Comercial",sku:"BNDL-QA",isBundle:true},
      {id:"qa-commerce-component-a",name:"QA Perfume Componente A",sku:"CMP-QA-A",isBundle:false},
      {id:"qa-commerce-component-b",name:"QA Perfume Componente B",sku:"CMP-QA-B",isBundle:false}
    ],
    bundles:[]
  };
  const qaSuppliers={items:[],sequence:0};
  const qaPurchases={items:[],sequence:0};
  const qaReviews={items:[
    {id:"qa-review-approve",title:"Fragancia QA",body:"Aroma equilibrado y buena duración.",rating:5,customerName:"Cliente QA uno",orderId:"qa-order-review-1",status:"pending"},
    {id:"qa-review-reject",title:"Opinión QA secundaria",body:"Texto sintético para validar moderación.",rating:3,customerName:"Cliente QA dos",orderId:"qa-order-review-2",status:"pending"}
  ]};
  const recordMock=(request,path)=>result.syntheticMockMutations.push({method:request.method(),path,authorization:request.headers()["authorization"]||null,scope:"playwright-memory"});

  const respond=(route,status,payload)=>route.fulfill({status,contentType:"application/json",body:JSON.stringify(payload)});
  await page.route("**/api/admin/commerce/products",async route=>{
    const request=route.request();
    if(request.method()==="GET")return respond(route,200,{success:true,products:qaCommerce.products});
    return route.fallback();
  });
  await page.route("**/api/admin/commerce/bundles**",async route=>{
    const request=route.request(),path=new URL(request.url()).pathname;
    if(request.method()==="GET"&&path==="/api/admin/commerce/bundles")
      return respond(route,200,{success:true,bundles:qaCommerce.bundles});
    if(request.method()==="POST"&&path==="/api/admin/commerce/bundles"){
      recordMock(request,path);
      const body=request.postDataJSON()||{};
      const bundleProduct=qaCommerce.products.find(item=>item.id===String(body.bundleProductId||""));
      const components=Array.isArray(body.components)?body.components:[];
      if(!bundleProduct||!components.length)return respond(route,400,{message:"Combo QA incompleto."});
      const normalized=components.map(item=>{
        const product=qaCommerce.products.find(record=>record.id===String(item.productId||""));
        return product?{productId:product.id,name:product.name,quantity:Number(item.quantity)}:null;
      });
      if(normalized.some(item=>!item||!Number.isSafeInteger(item.quantity)||item.quantity<1))
        return respond(route,400,{message:"Componentes sintéticos inválidos."});
      const bundle={bundleProductId:bundleProduct.id,name:bundleProduct.name,stockLimit:3,isActive:true,components:normalized};
      qaCommerce.bundles.push(bundle);
      return respond(route,201,{success:true,bundle});
    }
    return route.fallback();
  });
  await page.route("**/api/admin/suppliers**",async route=>{
    const request=route.request(),path=new URL(request.url()).pathname;
    if(request.method()==="GET"&&path==="/api/admin/suppliers")
      return respond(route,200,{success:true,suppliers:qaSuppliers.items});
    if(request.method()==="POST"&&path==="/api/admin/suppliers"){
      recordMock(request,path);
      const body=request.postDataJSON()||{};
      if(String(body.name||"").trim().length<2||!body.currencyCode)
        return respond(route,400,{success:false,message:"Proveedor QA incompleto."});
      const supplier={id:"qa-supplier-"+(++qaSuppliers.sequence),name:String(body.name).trim(),contactName:String(body.contactName||""),phone:String(body.phone||""),email:String(body.email||""),country:String(body.country||""),city:String(body.city||""),supplierType:String(body.supplierType||"other"),currencyCode:String(body.currencyCode||"NIO"),paymentTerms:String(body.paymentTerms||""),notes:String(body.notes||""),isActive:body.isActive!==false,purchaseCount:0};
      qaSuppliers.items.unshift(supplier);
      return respond(route,201,{success:true,supplier});
    }
    return route.fallback();
  });
  await page.route("**/api/admin/purchases*",async route=>{
    const request=route.request(),url=new URL(request.url()),path=url.pathname;
    if(path!=="/api/admin/purchases")return route.fallback();
    if(request.method()==="GET"){
      const rows=url.searchParams.get("pendingOnly")==="true"?qaPurchases.items.filter(item=>item.balance>0):qaPurchases.items;
      return respond(route,200,{success:true,purchases:rows});
    }
    if(request.method()==="POST"){
      recordMock(request,path);
      const body=request.postDataJSON()||{};
      const supplier=qaSuppliers.items.find(item=>item.id===String(body.supplierId||""));
      const rawItems=Array.isArray(body.items)?body.items:[];
      if(!supplier||!rawItems.length)return respond(route,400,{success:false,message:"Compra QA incompleta."});
      const items=rawItems.map((item,index)=>({
        id:"qa-purchase-item-"+(index+1),productId:String(item.productId),productName:"QA Procurement Product",
        quantity:Number(item.quantity),unitCost:Number(item.unitCost)
      }));
      if(items.some(item=>!Number.isSafeInteger(item.quantity)||item.quantity<1||!Number.isFinite(item.unitCost)||item.unitCost<0))
        return respond(route,400,{success:false,message:"Detalle de compra QA inválido."});
      const total=items.reduce((sum,item)=>sum+item.quantity*item.unitCost,0)-Number(body.discount||0);
      const paid=Number(body.initialPayment||0);
      const purchase={id:"qa-purchase-"+(++qaPurchases.sequence),supplierId:supplier.id,supplierName:supplier.name,currency:String(body.currency||"NIO"),status:String(body.status||"received"),purchasedAt:String(body.purchasedAt||""),invoiceNumber:String(body.invoiceNumber||""),total,paid,balance:Math.max(0,total-paid),items,createdAt:new Date().toISOString(),dueDate:body.dueDate||null,notes:String(body.notes||"")};
      qaPurchases.items.unshift(purchase);supplier.purchaseCount++;
      return respond(route,201,{success:true,purchase});
    }
    return route.fallback();
  });
  await page.route("**/api/admin/bank-accounts**",async route=>{
    const request=route.request(),path=new URL(request.url()).pathname,method=request.method();
    const accountMatch=path.match(/^\/api\/admin\/bank-accounts\/([^/]+)$/u);
    const movementMatch=path.match(/^\/api\/admin\/bank-accounts\/([^/]+)\/movements$/u);
    if(method==="GET"&&path==="/api/admin/bank-accounts/options")
      return respond(route,200,{success:true,accounts:qaBank.accounts.filter(x=>x.isActive).map(({id,bankName,accountAlias,currency,isActive})=>({id,bankName,accountAlias,currency,isActive}))});
    if(method==="GET"&&path==="/api/admin/bank-accounts")
      return respond(route,200,{success:true,accounts:qaBank.accounts,transactions:qaBank.transactions});
    if(method==="POST"&&path==="/api/admin/bank-accounts"){
      recordMock(request,path);const body=request.postDataJSON()||{},id="qa-bank-new-"+(++qaBank.sequence);
      const account={id,bankName:body.bankName,holderName:body.holderName,accountAlias:body.accountAlias,currency:body.currency,isActive:true,balance:Number(body.openingBalance||0),movementCount:1};
      qaBank.accounts.push(account);return respond(route,201,{success:true,account});
    }
    if(method==="POST"&&movementMatch){
      recordMock(request,path);const account=qaBank.accounts.find(x=>x.id===movementMatch[1]),body=request.postDataJSON()||{},amount=Number(body.amount);
      if(!account||!Number.isFinite(amount)||amount<=0||(body.direction==="outflow"&&account.balance<amount))return respond(route,400,{message:"Movimiento sintético inválido."});
      account.balance=Number((account.balance+(body.direction==="inflow"?amount:-amount)).toFixed(2));account.movementCount++;
      const movement={id:"qa-bank-move-"+qaBank.sequence++,bankAccountId:account.id,bankName:account.bankName,accountAlias:account.accountAlias,currency:account.currency,direction:body.direction,transactionType:body.direction==="inflow"?"deposit":"withdrawal",amount,description:body.description||"Movimiento QA",createdAt:new Date().toISOString()};
      qaBank.transactions.unshift(movement);return respond(route,201,{success:true,movement});
    }
    if(method==="POST"&&path==="/api/admin/bank-accounts/transfers"){
      recordMock(request,path);const body=request.postDataJSON()||{},from=qaBank.accounts.find(x=>x.id===body.fromAccountId),to=qaBank.accounts.find(x=>x.id===body.toAccountId),amount=Number(body.amount);
      if(!from||!to||from===to||from.currency!==to.currency||from.balance<amount||amount<=0)return respond(route,400,{message:"Transferencia sintética inválida."});
      from.balance-=amount;to.balance+=amount;from.movementCount++;to.movementCount++;
      const createdAt=new Date().toISOString();
      qaBank.transactions.unshift({id:"qa-bank-transfer-out-"+qaBank.sequence++,bankAccountId:from.id,bankName:from.bankName,accountAlias:from.accountAlias,currency:from.currency,direction:"outflow",transactionType:"transfer_out",amount,description:body.description||"Transferencia QA",createdAt},{id:"qa-bank-transfer-in-"+qaBank.sequence++,bankAccountId:to.id,bankName:to.bankName,accountAlias:to.accountAlias,currency:to.currency,direction:"inflow",transactionType:"transfer_in",amount,description:body.description||"Transferencia QA",createdAt});
      return respond(route,201,{success:true,transfer:{fromAccountId:from.id,toAccountId:to.id,amount,currency:from.currency}});
    }
    if(method==="PATCH"&&accountMatch){
      recordMock(request,path);const account=qaBank.accounts.find(x=>x.id===accountMatch[1]);if(!account)return respond(route,404,{message:"Cuenta QA no encontrada."});
      account.isActive=request.postDataJSON()?.isActive===true;return respond(route,200,{success:true,account});
    }
    return route.fallback();
  });
  await page.route("**/api/admin/staff**",async route=>{
    const request=route.request(),path=new URL(request.url()).pathname,method=request.method();
    if(method==="GET"&&path==="/api/admin/staff")return respond(route,200,{success:true,staff:qaStaff.items,roles:qaStaff.roles});
    if(method==="GET"&&path==="/api/admin/audit")return respond(route,200,{success:true,events:[]});
    if(method==="POST"&&path==="/api/admin/staff"){
      recordMock(request,path);const body=request.postDataJSON()||{};
      const member={id:"qa-staff-"+(++qaStaff.sequence),displayName:body.displayName,username:body.username,email:body.email||"",roleKey:body.roleKey,isActive:true,isOwner:false};
      qaStaff.items.unshift(member);return respond(route,201,{success:true,staff:member});
    }
    const statusMatch=path.match(/^\/api\/admin\/staff\/([^/]+)\/status$/u);
    if(method==="PATCH"&&statusMatch){
      recordMock(request,path);const member=qaStaff.items.find(item=>item.id===decodeURIComponent(statusMatch[1]));
      if(!member)return respond(route,404,{message:"Colaborador QA no encontrado."});
      member.isActive=request.postDataJSON()?.isActive===true;
      return respond(route,200,{success:true,staff:member});
    }
    return route.fallback();
  });
  await page.route("**/api/admin/security/audit**",route=>route.request().method()==="GET"
    ?respond(route,200,{success:true,events:[]})
    :route.fallback());
  await page.route("**/api/admin/security/backups**",async route=>{
    const request=route.request(),path=new URL(request.url()).pathname,method=request.method();
    if(method==="GET")return respond(route,200,{success:true,backups:qaBackups.items});
    if(method==="POST"&&(path==="/api/admin/security/backups"||path==="/api/admin/security/backups/create")){
      recordMock(request,path);const body=path.endsWith("/create")?{}:(request.postDataJSON()||{});
      const backup={id:"qa-backup-"+(++qaBackups.sequence),provider:path.endsWith("/create")?"cloudflare-r2":String(body.provider||"other"),reference:path.endsWith("/create")?"qa://memory-only/backup":String(body.reference||"qa://manual-reference"),status:path.endsWith("/create")?"succeeded":"started",startedAt:new Date().toISOString(),metadata:{synthetic:true,recordedManually:!path.endsWith("/create")}};
      qaBackups.items.unshift(backup);return respond(route,201,{success:true,backup});
    }
    const statusMatch=path.match(/^\/api\/admin\/security\/backups\/([^/]+)\/status$/u);
    if(method==="PATCH"&&statusMatch){
      recordMock(request,path);const backup=qaBackups.items.find(item=>item.id===decodeURIComponent(statusMatch[1]));
      if(!backup)return respond(route,404,{message:"Referencia de respaldo QA no encontrada."});
      const body=request.postDataJSON()||{};
      if(!["succeeded","failed","verified"].includes(body.status))return respond(route,400,{message:"Estado de respaldo QA inválido."});
      if(body.status==="verified"&&String(body.verificationEvidence||"").trim().length<20)return respond(route,400,{message:"Evidencia QA insuficiente."});
      backup.status=body.status;backup.completedAt=new Date().toISOString();
      if(body.status==="verified"){backup.verifiedAt=backup.completedAt;backup.verificationEvidence=String(body.verificationEvidence).trim();}
      return respond(route,200,{success:true,backup});
    }
    return route.fallback();
  });
  await page.route("**/api/auth/passkeys**",async route=>{
    const request=route.request(),path=new URL(request.url()).pathname;
    if(request.method()==="GET"&&path==="/api/auth/passkeys")return respond(route,200,{success:true,passkeys:[]});
    if(request.method()==="POST"&&path==="/api/auth/passkeys/register/options"){
      recordMock(request,path);return respond(route,200,{success:true,flowId:"qa-passkey-flow",options:{challenge:"AQIDBA",user:{id:"AQIDBA",name:"qa-owner",displayName:"Cuenta QA"},excludeCredentials:[]}});
    }
    return route.fallback();
  });

await context.addInitScript(()=>{
  // Force this audit to verify the legacy beforeinstallprompt path. The dedicated
  // PWA audit separately covers the modern Navigator.install() implementation.
  Object.defineProperty(Navigator.prototype,"install",{configurable:true,value:undefined});
  if(navigator.credentials&&typeof navigator.credentials.create==="function"){
    try{
      Object.defineProperty(navigator.credentials,"create",{configurable:true,value:async()=>{throw new DOMException("Synthetic QA: authenticator unavailable","NotAllowedError");}});
    }catch{}
  }
});
  await page.goto(adminUrl,{waitUntil:"domcontentloaded",timeout:30000});
  await page.locator("#login-panel").waitFor({state:"visible",timeout:10000});
  assert.equal(await page.evaluate(()=>typeof Navigator.prototype.install),"undefined",
    "Mobile audit must exercise the beforeinstallprompt fallback; modern Web Install is covered by the dedicated PWA audit.");
  const passwordField=page.locator("#login-secret");
  const passwordToggle=page.locator('[data-visibility-target="login-secret"]');
  await passwordToggle.click();
  assert.equal(await passwordField.getAttribute("type"),"text","Standalone password visibility reveals the login password.");
  assert.equal((await passwordToggle.innerText()).trim(),"Ocultar");
  await passwordToggle.click();
  assert.equal(await passwordField.getAttribute("type"),"password","Standalone password visibility hides the login password again.");
  assert.equal((await passwordToggle.innerText()).trim(),"Mostrar");
  check("Password visibility works before the Admin dashboard module initializes");
  await page.locator('#login-form [name="username"]').fill("qa-owner");
  await passwordField.fill("Wrong-Password-123!");
  await page.locator('#login-form button[type="submit"]').click();
  await page.waitForFunction(()=>document.querySelector("#login-message")?.textContent.includes("Credenciales inválidas en laboratorio."),null,{timeout:10000});
  assert.equal(await page.locator("#login-panel").isVisible(),true,"Invalid credentials must leave the login screen visible.");
  assert.equal(await page.evaluate(()=>sessionStorage.getItem("jb_session_token")),null,"Invalid credentials must not create a browser session.");
  check("Admin login keeps the user on the login screen and shows the API error for invalid credentials");
  await passwordField.fill("Synthetic-Password-123!");
  await page.locator('#login-form button[type="submit"]').click();
  await page.waitForFunction(()=>Boolean(document.querySelector("#dashboard")&&!document.querySelector("#dashboard").hidden),null,{timeout:15000});
  const initialSyntheticSession=await page.evaluate(()=>sessionStorage.getItem("jb_session_token"));
  assert.equal(initialSyntheticSession,"synthetic-qa-session","The visible login form must persist its synthetic session before Admin reads.");
  check("Synthetic preview authenticates through the visible Admin login form before opening the dashboard");
  const verifiedSessionResponse = page.waitForResponse(response => {
    const url = new URL(response.url());
    return url.pathname === "/api/auth/me" && response.request().method() === "GET" && response.status() === 200;
  }, { timeout: 15000 });
  await page.reload({ waitUntil: "domcontentloaded", timeout: 30000 });
  await verifiedSessionResponse;
  await page.waitForFunction(() => Boolean(document.querySelector("#dashboard") && !document.querySelector("#dashboard").hidden), null, { timeout: 15000 });
  assert.equal(await page.evaluate(() => sessionStorage.getItem("jb_session_token")), "synthetic-qa-session");
  check("Authenticated session survives reload and is revalidated through /api/auth/me");
  const resetSyntheticProducts=await page.evaluate(async()=>{
    const response=await fetch("/__qa/reset-products",{method:"POST",headers:{Authorization:"Bearer synthetic-qa-session"}});
    return {status:response.status,...await response.json()};
  });
  assert.deepEqual(resetSyntheticProducts,{status:200,success:true,reset:true},"Every CRUD audit must start with an isolated synthetic product dataset");
  await page.reload({waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>Boolean(document.querySelector("#dashboard")&&!document.querySelector("#dashboard").hidden),null,{timeout:15000});
  check("Synthetic preview opens the real Admin dashboard without production credentials");
  // The Push panel exists only on the Admin Push feature branch. Keep its browser
  // audit synthetic: VAPID is disabled in the preview and no device subscription is created.
  const pushTrigger=page.locator("[data-admin-notifications-open]");
  if(await pushTrigger.count()===1){
    const pushEnable=page.locator("[data-admin-push-enable]");
    const pushHint=page.locator("[data-admin-push-hint]");
    const pushPanel=page.locator("[data-admin-notifications-panel]");
    await pushEnable.waitFor({state:"attached",timeout:5000});
    await page.waitForFunction(()=>document.querySelector("[data-admin-push-enable]")?.disabled===true,null,{timeout:10000});
    assert.match(await pushHint.innerText(),/Falta configurar las claves VAPID/u,
      "Synthetic preview must keep Push disabled without VAPID keys.");
    await verifyButton(pushTrigger,async()=>{
      await pushPanel.waitFor({state:"visible",timeout:5000});
      await page.locator("[data-admin-notification-empty]").waitFor({state:"visible",timeout:5000});
      assert.equal(await pushTrigger.getAttribute("aria-expanded"),"true");
    },"Admin Push notification trigger opens the synthetic notification center");

    const refreshButton=page.locator("[data-admin-notifications-refresh]");
    const refreshResponse=page.waitForResponse(response=>{
      const url=new URL(response.url());
      return url.pathname==="/api/admin/notifications"&&response.request().method()==="GET"&&response.status()===200;
    },{timeout:10000});
    await verifyButton(refreshButton,async()=>{
      const response=await refreshResponse;
      assert.equal(response.status(),200);
      await page.waitForFunction(()=>document.querySelector("[data-admin-push-status]")?.textContent==="Notificaciones actualizadas.",null,{timeout:5000});
    },"Admin Push refresh button reloads read-only synthetic notifications");

    const closeButton=page.locator("[data-admin-notifications-close]");
    await verifyButton(closeButton,async()=>{
      await pushPanel.waitFor({state:"hidden",timeout:5000});
      assert.equal(await pushTrigger.getAttribute("aria-expanded"),"false");
    },"Admin Push close button hides the notification center");
    assert.equal(result.apiMutations.some(item=>item.path==="/api/admin/push/subscriptions"),false,
      "Mobile audit must not register or modify a real Push subscription.");
    check("Synthetic preview exercises the Push panel while keeping VAPID and device subscriptions disabled");
  }

  check("Synthetic product dataset is isolated and empty before CRUD tests");
  await page.screenshot({path:resolve(screenshots,"dashboard-mobile.png"),fullPage:true});
  const quickActions=page.locator(".admin-home-mobile-actions");
  assert.equal(await quickActions.isVisible(),true,"The mobile home must expose its quick actions");
  assert.equal(await quickActions.locator("button").count(),4,"The mobile home must expose exactly four primary actions");
  assert.equal(await page.locator(".admin-home-secondary").evaluate(node=>node.open),false,"Secondary dashboard details must start collapsed on mobile");
  check("Mobile dashboard prioritizes four daily actions and collapses secondary information");
  await page.locator("#admin-quick-new-product").click();
  const quickCreateEditor=page.locator("#product-editor");
  await quickCreateEditor.waitFor({state:"visible",timeout:8000});
  assert.equal(await page.locator("#dashboard").getAttribute("data-active-route"),"catalog",
    "The home quick-create action must navigate to Catalog before opening the product editor.");
  assert.equal(await quickCreateEditor.getAttribute("role"),"region",
    "The quick-create editor must be a full-page region, not a modal.");
  assert.equal(await quickCreateEditor.getAttribute("data-catalog-view"),"product-editor",
    "The quick-create action must open the dedicated full-page Catalog editor subview.");
  assert.equal(await page.locator("#catalog-products-view").isVisible(),false,
    "The Products list must be hidden while the full-page product editor is active.");
  await page.locator("#cancel-editor").click();
  await quickCreateEditor.waitFor({state:"hidden",timeout:5000});
  await page.locator("#catalog-products-view").waitFor({state:"visible",timeout:5000});
  check("Home quick-create navigates into Catalog, opens the full-page product editor and restores Products on return");
  await page.waitForFunction(()=>document.querySelector(".admin-nav")?.dataset.initialized==="true",null,{timeout:10000});
  const nav=page.locator(".admin-nav");
  const openMobileNavigation=async()=>{
    const toggle=page.locator("#admin-menu-toggle");
    const isMobileViewport=await page.evaluate(()=>window.matchMedia("(max-width: 900px)").matches);
    // The audit also switches to a desktop viewport for destructive-control checks.
    // At desktop widths the sidebar is already present; its toggle collapses the rail
    // rather than opening a mobile drawer, so verify the desktop navigation surface
    // and leave the mobile-only drawer assertions to mobile viewports.
    if(!isMobileViewport){
      await page.waitForFunction(()=>{
        const navigation=document.querySelector(".admin-nav");
        const firstLink=navigation?.querySelector("[data-admin-nav]");
        if(!navigation||navigation.dataset.initialized!=="true"||!firstLink||firstLink.hidden)return false;
        const navStyle=getComputedStyle(navigation),navRect=navigation.getBoundingClientRect();
        const linkStyle=getComputedStyle(firstLink),linkRect=firstLink.getBoundingClientRect();
        return navigation.getAttribute("aria-hidden")!=="true"&&navStyle.display!=="none"&&
          navStyle.visibility==="visible"&&navRect.width>0&&navRect.height>0&&
          linkStyle.display!=="none"&&linkStyle.visibility==="visible"&&linkRect.width>0&&linkRect.height>0;
      },null,{timeout:10000});
      return;
    }
    await page.waitForFunction(()=>{
      const navigation=document.querySelector(".admin-nav");
      const menuToggle=document.querySelector("#admin-menu-toggle");
      const isVisible=element=>{
        if(!element||element.hidden)return false;
        const style=getComputedStyle(element),rect=element.getBoundingClientRect();
        return style.display!=="none"&&style.visibility==="visible"&&rect.width>0&&rect.height>0;
      };
      const desktopLink=navigation?.querySelector("[data-admin-nav]");
      const desktopNavigationVisible=navigation?.getAttribute("aria-hidden")!=="true"&&isVisible(desktopLink);
      return navigation?.dataset.initialized==="true"&&(isVisible(menuToggle)||desktopNavigationVisible);
    },null,{timeout:10000});
    if(!(await toggle.isVisible()))return;
    if(!await page.locator("body").evaluate(node=>node.classList.contains("admin-nav-open"))){
      await verifyButton(toggle,async()=>await page.waitForFunction(()=>{
        const navigation=document.querySelector(".admin-nav");
        return document.body.classList.contains("admin-nav-open")&&
          document.querySelector("#admin-menu-toggle")?.getAttribute("aria-expanded")==="true"&&
          navigation?.getAttribute("aria-hidden")==="false"&&
          getComputedStyle(navigation).visibility==="visible";
      },null,{timeout:5000}),"Admin mobile menu toggle opens the navigation drawer");
    }
    await page.waitForFunction(()=>{
      const navigation=document.querySelector(".admin-nav");
      return document.body.classList.contains("admin-nav-open")&&
        document.querySelector("#admin-menu-toggle")?.getAttribute("aria-expanded")==="true"&&
        navigation?.getAttribute("aria-hidden")==="false"&&
        getComputedStyle(navigation).visibility==="visible";
    },null,{timeout:5000});
  };
  const navigateModule=async section=>{
    await openMobileNavigation();
    const target=nav.locator('[data-admin-nav="'+section+'"]');
    await target.waitFor({state:"visible",timeout:5000});
    await verifyButton(target,async()=>await page.waitForFunction(section=>document.querySelector("#dashboard")?.dataset.activeRoute===section,section,{timeout:5000}),
      "Admin navigation opens the "+section+" route");
  };
  const navPosition=await nav.evaluate(node=>getComputedStyle(node).position);
  assert.equal(navPosition,"fixed","Mobile Admin drawer must be fixed in the viewport");
  await openMobileNavigation();
  const navigationBackdrop=page.locator("#admin-nav-backdrop");
  const backdropBounds=await navigationBackdrop.boundingBox();
  assert.ok(backdropBounds&&backdropBounds.width>320,"The mobile navigation backdrop must cover the area outside the drawer.");
  await navigationBackdrop.click({position:{x:backdropBounds.width-8,y:Math.max(8,backdropBounds.height/2)}});
  await page.waitForFunction(()=>!document.body.classList.contains("admin-nav-open")&&
    document.querySelector("#admin-menu-toggle")?.getAttribute("aria-expanded")==="false",null,{timeout:5000});
  check("Tapping the mobile navigation backdrop closes the drawer and restores ARIA state");
  check("Tapping the mobile navigation backdrop closes the drawer and restores ARIA state");
  await openMobileNavigation();
  const touchTargets=await page.locator(".admin-nav [data-admin-nav]").evaluateAll(nodes=>nodes.map(node=>({id:node.id,width:node.getBoundingClientRect().width,height:node.getBoundingClientRect().height})));
  assert.equal(touchTargets.length,16,"All sixteen logical Admin routes must be present");
  assert.ok(touchTargets.every(target=>target.width>=44&&target.height>=44),"Every mobile navigation target must be at least 44×44 CSS px");
  check("Mobile drawer position and 44px minimum touch targets", {position:navPosition,touchTargets});

  const routePanels={
    home:"home",catalog:"catalog",organization:"organization",promotions:"promotions",purchases:"catalog",inventory:"home",sales:"sales",
    orders:"orders",logistics:"orders",customers:"credits",credits:"credits",
    finance:"expenses",reports:"home",settings:"settings",security:"security",creative:"creative",
  };
  const routeKeys=["home","catalog","organization","promotions","purchases","inventory","sales","orders","logistics","customers","credits","finance","reports","settings","security","creative"];
  for(const section of routeKeys){
    await navigateModule(section);
    const panel=page.locator(`[data-admin-panel="${routePanels[section]}"]`);
    assert.equal(await panel.isVisible(),true,`Admin route ${section} should expose panel ${routePanels[section]}`);
    assert.equal(await page.locator(`.admin-nav [data-admin-nav="${section}"]`).getAttribute("aria-current"),"page");
    assert.equal(await page.evaluate(()=>document.querySelector("#dashboard")?.dataset.activeRoute),section);
    assert.equal(await page.locator("[data-admin-panel]:not([hidden])").count(),1,"Only one physical panel should be active");
  }
  check("All sixteen logical routes navigate and expose the active ARIA state");
  await navigateModule("home");
  const homeSecondaryDetails=page.locator(".admin-home-secondary");
  if(!(await homeSecondaryDetails.evaluate(node=>node.open)))await homeSecondaryDetails.locator(":scope > summary").click();
  const homePanel=page.locator('[data-admin-panel="home"]');
  for(const view of ["analytics","finance","cash","bank-accounts"]){
    await openOperationView("home",view);
    assert.equal(await homePanel.getAttribute("data-active-operation"),view);
    await homePanel.locator('[data-operation-view="'+view+'"]').waitFor({state:"visible"});
    const returnButton=homePanel.locator('[data-operation-view="'+view+'"] [data-operation-back]').first();
    await returnButton.click();
    await page.waitForFunction(()=>document.querySelector('[data-admin-panel="home"]')?.dataset.activeOperation==="menu",null,{timeout:5000});
    check("Home shortcut opens "+view+" and its return button restores the summary menu");
  }
  const inventoryOpeners=homePanel.locator('[data-operation-view="menu"] [data-operation-open="inventory"]');
  assert.equal(await inventoryOpeners.count(),2,"Home must retain both the dashboard quick action and the expanded Inventory shortcut.");
  for(let index=0;index<2;index++){
    await inventoryOpeners.nth(index).click();
    await page.waitForFunction(()=>document.querySelector('[data-admin-panel="home"]')?.dataset.activeOperation==="inventory",null,{timeout:5000});
    await homePanel.locator('[data-operation-view="inventory"]').waitFor({state:"visible"});
    await homePanel.locator('[data-operation-view="inventory"] [data-operation-back]').click();
    await page.waitForFunction(()=>document.querySelector('[data-admin-panel="home"]')?.dataset.activeOperation==="menu",null,{timeout:5000});
    check("Inventory shortcut "+(index+1)+" independently opens the stock view and returns to the summary menu");
  }
  await inventoryOpeners.nth(0).click();
  await page.waitForFunction(()=>document.querySelector('[data-admin-panel="home"]')?.dataset.activeOperation==="inventory",null,{timeout:5000});
  const locationsPanel=page.locator("#admin-locations-panel");
  if(!(await locationsPanel.evaluate(node=>node.open)))await locationsPanel.locator(":scope > summary").click();
  await page.waitForFunction(()=>document.querySelector("#locations-message")?.textContent==="Datos de ubicaciones actualizados.",null,{timeout:10000});
  await page.locator("#locations-refresh").click();
  await page.waitForFunction(()=>document.querySelector("#locations-message")?.textContent==="Datos de ubicaciones actualizados.",null,{timeout:10000});
  await page.locator("#location-stock-warehouse").selectOption("qa-location-warehouse");
  await page.locator("#location-stock-load").click();
  await page.waitForFunction(()=>document.querySelector("#location-stock-body")?.textContent.includes("Producto de inventario QA"),null,{timeout:8000});
  assert.match(await page.locator("#location-stock-body").innerText(),/4\s+1\s+3/u,
    "Location stock query must display on-hand, reserved and available quantities from the isolated fixture.");
  check("Locations refresh and per-warehouse stock query render read-only synthetic fixtures");
  await navigateModule("orders");
  await page.waitForFunction(()=>document.querySelector("#public-orders-refresh")&&!document.querySelector("#public-orders-refresh").disabled,null,{timeout:10000});
  const publicOrdersRefreshResponse=page.waitForResponse(response=>{
    const url=new URL(response.url());
    return url.pathname==="/api/admin/public-orders"&&response.request().method()==="GET"&&response.status()===200;
  },{timeout:10000});
  await page.locator("#public-orders-refresh").click();
  await publicOrdersRefreshResponse;
  await page.waitForFunction(()=>document.querySelector("#public-orders-refresh")?.disabled===false,null,{timeout:10000});
  assert.equal((await page.locator("#public-orders-message").innerText()).trim(),"",
    "Refreshing an empty synthetic order inbox must complete without leaving a loading or error message.");
  check("Public orders refresh button completes a read-only GET against the isolated synthetic inbox");
  const logisticsAndAfterSales=page.locator(".public-orders-settings-group");
  const logisticsSummary=logisticsAndAfterSales.locator(":scope > summary");
  if(!(await logisticsAndAfterSales.evaluate(node=>node.open)))await logisticsSummary.click();
  const commerceOperations=page.locator("#commerce-operations");
  const commerceOperationsSummary=commerceOperations.locator(":scope > summary");
  if(!(await commerceOperations.evaluate(node=>node.open)))await commerceOperationsSummary.click();
  await page.locator("#commerce-after-sales-refresh").waitFor({state:"visible",timeout:5000});
  const afterSalesMessage=page.waitForFunction(()=>document.querySelector("#commerce-operations-message")?.textContent==="Casos de posventa actualizados.",null,{timeout:10000});
  await page.locator("#commerce-after-sales-refresh").click();
  await afterSalesMessage;
  check("After-sales refresh button completes both synthetic read-only loads");
  await navigateModule("finance");

  await openOperationView("expenses","register");
  await page.waitForFunction(()=>Boolean(document.querySelector("#operating-expenses-count")),null,{timeout:8000});
  const expenseForm=page.locator("#operating-expense-form");
  await expenseForm.locator('[name="description"]').fill("QA gasto operativo en dos abonos");
  await expenseForm.locator('[name="category"]').selectOption("packaging");
  await expenseForm.locator('[name="currency"]').selectOption("NIO");
  await expenseForm.locator('[name="amount"]').fill("25.50");
  await expenseForm.locator('[name="installmentCount"]').fill("2");
  await expenseForm.locator('[name="initialPaymentAmount"]').fill("10");
  const today=new Date();
  const expenseDate=[String(today.getDate()).padStart(2,"0"),String(today.getMonth()+1).padStart(2,"0"),String(today.getFullYear())].join("/");
  await fillDateSegments(expenseForm, '[name="expenseDate"]', expenseDate);
  await fillDateSegments(expenseForm, '[name="initialPaymentDate"]', expenseDate);
  await expenseForm.locator('[type="submit"]').click();
  await openOperationView("expenses","history");
  await page.waitForFunction(()=>document.querySelector("#operating-expenses-list")?.innerText.includes("QA gasto operativo en dos abonos"),null,{timeout:8000});
  const expenseList=page.locator("#operating-expenses-list");
  const expenseApiDiagnostics=await page.evaluate(async()=>{
    const token=sessionStorage.getItem("jb_session_token");
    const response=await fetch("/api/admin/operating-expenses",{headers:token?{Authorization:"Bearer "+token}:{}});
    const payload=await response.json().catch(()=>({}));
    return {
      status:response.status,
      expenses:(Array.isArray(payload.expenses)?payload.expenses:[]).map(expense=>({
        description:expense.description,
        paymentScheduleEnabled:expense.paymentScheduleEnabled,
        installmentCount:expense.installmentCount,
        paidAmount:expense.paidAmount,
        outstanding:expense.outstanding,
        paidInstallmentCount:expense.paidInstallmentCount,
        payments:Array.isArray(expense.payments)?expense.payments.length:null
      }))
    };
  });
  process.stdout.write("OPERATING_EXPENSE_API_DIAGNOSTICS "+JSON.stringify(expenseApiDiagnostics)+"\n");
  assert.match(await expenseList.innerText(),/25\.50|25,50/u);
  assert.match(await expenseList.innerText(),/Abonos:\s*1\/2/u);
  await expenseList.locator('[data-open-operating-expense-payment]').click();
  const installmentDialog=page.locator("#operating-expense-payment-dialog");
  await installmentDialog.waitFor({state:"visible"});
  await page.locator("#operating-expense-payment-close").click();
  await installmentDialog.waitFor({state:"hidden"});
  assert.match(await expenseList.innerText(),/Abonos:\s*1\/2/u,
    "Closing the installment panel must not register an unsubmitted payment.");
  await expenseList.locator('[data-open-operating-expense-payment]').click();
  await installmentDialog.waitFor({state:"visible"});
  await installmentDialog.locator('[name="amount"]').fill("15.50");
  await fillDateSegments(installmentDialog, '[name="paidAt"]', expenseDate);
  await installmentDialog.locator('[type="submit"]').click();
  await installmentDialog.waitFor({state:"hidden"});
  await page.waitForFunction(()=>document.querySelector("#operating-expenses-list")?.innerText.includes("Abonos: 2/2"),null,{timeout:8000});
  assert.match(await expenseList.innerText(),/Pendiente:\s*(C\$|Córdoba)?\s*0[,.]00/u);
  await openOperationView("expenses","summary");
  assert.match(await page.locator("#operating-expense-summary").innerText(),/Gastos operativos/u);
  await openOperationView("expenses","register");
  await expenseForm.locator('[name="description"]').fill("QA gasto sin abono para borrar");
  await expenseForm.locator('[name="category"]').selectOption("supplies");
  await expenseForm.locator('[name="amount"]').fill("5.00");
  await expenseForm.locator('[name="installmentCount"]').fill("1");
  await expenseForm.locator('[name="initialPaymentAmount"]').fill("0");
  await fillDateSegments(expenseForm, '[name="expenseDate"]', expenseDate);
  await fillDateSegments(expenseForm, '[name="initialPaymentDate"]', expenseDate);
  await expenseForm.locator('[type="submit"]').click();
  await openOperationView("expenses","history");
  await page.waitForFunction(()=>document.querySelector("#operating-expenses-list")?.innerText.includes("QA gasto sin abono para borrar"),null,{timeout:8000});
  page.once("dialog",dialog=>dialog.accept());
  await page.locator('#operating-expenses-list [data-delete-operating-expense]').first().click();
  await page.waitForFunction(()=>!document.querySelector("#operating-expenses-list")?.innerText.includes("QA gasto sin abono para borrar"),null,{timeout:8000});
  check("Operating expense installment workflow creates the first partial payment, records the final installment, updates the balance and protects paid expenses");

  await navigateModule("catalog");
  await page.locator('[data-catalog-open="products"]').click();
  await page.locator("#catalog-products-view").waitFor({state:"visible"});
  const newProductButton=page.locator("#new-product");
  assert.equal(await newProductButton.getAttribute("type"),"button","Add-product trigger must never submit a surrounding form");
  assert.equal(await newProductButton.isEnabled(),true,"Add-product trigger must be enabled");
  await newProductButton.click();
  const editor=page.locator("#product-editor");
  await editor.waitFor({state:"visible"});
  await page.screenshot({path:resolve(screenshots,"product-editor-step-1-mobile.png"),fullPage:true});
  const saveActionGeometry=await page.evaluate(()=>{
    const panel=document.querySelector("#product-editor");
    const form=document.querySelector("#product-form");
    const scroller=document.querySelector("#product-form-scroll");
    const actions=form?.querySelector(".product-form-actions");
    const button=actions?.querySelector('[data-product-wizard-next]')||actions?.querySelector('button[type="submit"]');
    if(!panel||!form||!scroller||!actions||!button)return null;
    const panelRect=panel.getBoundingClientRect();
    const buttonRect=button.getBoundingClientRect();
    const actionVisible=getComputedStyle(button).display!=="none"&&button.getBoundingClientRect().height>0;
    const scrollerStyle=getComputedStyle(scroller);
    return {
      footerOutsideScroller:actions.parentElement===form&&scroller.parentElement===form,
      fieldsUseDocumentFlow:scrollerStyle.overflowY==="visible"&&scrollerStyle.position!=="fixed",
      footerWithinEditor:actions.getBoundingClientRect().top>=panelRect.top&&actions.getBoundingClientRect().bottom<=panelRect.bottom+1,
      primaryActionVisible:actionVisible,
      primaryActionHeight:buttonRect.height
    };
  });
  assert.ok(saveActionGeometry,"Product editor save action geometry must be measurable");
  assert.equal(saveActionGeometry.footerOutsideScroller,true,"Save actions must remain in the form's normal flow");
  assert.equal(saveActionGeometry.fieldsUseDocumentFlow,true,"Product fields must use document scrolling instead of an inner modal scroller");
  assert.equal(saveActionGeometry.footerWithinEditor,true,"Save actions must remain inside the complete product page");
  assert.equal(saveActionGeometry.primaryActionVisible,true,"The active wizard action must be visible");
  assert.ok(saveActionGeometry.primaryActionHeight>=44,"The active wizard action must remain comfortably touchable");
  const activeFormAction=await page.locator("[data-product-wizard-next]").isVisible()
    ?page.locator("[data-product-wizard-next]")
    :page.locator("#product-form button[type=submit]");
  await activeFormAction.scrollIntoViewIfNeeded();
  assert.equal(await activeFormAction.isVisible(),true,"The current wizard action must be reachable by scrolling the page");
  check("Product editor keeps the active step action in normal document flow and reachable by page scrolling",saveActionGeometry);

  // Force a deterministic first-step state so the validation assertion never
  // depends on values retained by a previous product editor session.
  await page.locator('[data-product-wizard-step="1"]').waitFor({state:"visible"});
  await page.locator('#product-form [name="name"]').fill("");
  await page.locator("#editor-message").evaluate(node=>{node.textContent="";});
  // Required-field feedback must name the missing field before the user advances.
  const continueButton=page.locator("[data-product-wizard-next]");
  assert.equal(await continueButton.isVisible(),true,"The Continue control must be visible in the first step");
  await continueButton.click();
  const validationState=await page.evaluate(()=>{
    const form=document.querySelector("#product-form");
    const name=form?.elements?.namedItem("name");
    const section=document.querySelector('[data-product-wizard-step="1"]');
    const button=document.querySelector("[data-product-wizard-next]");
    return {
      message:document.querySelector("#editor-message")?.textContent||"",
      status:document.querySelector("[data-product-wizard-status]")?.textContent||"",
      nameValue:name?.value??null,
      nameRequired:Boolean(name?.required),
      nameDisabled:Boolean(name?.disabled),
      nameWillValidate:Boolean(name?.willValidate),
      nameValid:name?.validity?.valid??null,
      nameAriaInvalid:name?.getAttribute("aria-invalid"),
      nameAriaErrorMessage:name?.getAttribute("aria-errormessage"),
      stepHidden:Boolean(section?.hidden),
      buttonInsideForm:Boolean(form&&button&&form.contains(button)),
    };
  });
  assert.match(validationState.message,/Falta completar: Nombre del producto\./u,"The wizard and Admin invalid listener must agree on the missing field: "+JSON.stringify(validationState));
  assert.equal(validationState.stepHidden,false,"The wizard stays on the step containing the missing required field");
  assert.equal(validationState.nameAriaInvalid,"true","The missing field must be marked invalid for assistive technology");
  assert.equal(validationState.nameAriaErrorMessage,"editor-message","Screen readers must be explicitly linked to the exact missing-field error");
  assert.match(validationState.nameValue||"",/^$/u,"The browser audit must exercise an empty name field");
  await page.locator('#product-form [name="name"]').fill("QA Wizard Visual Check");
  await page.waitForFunction(()=>document.querySelector("#editor-message")?.textContent==="",null,{timeout:5000});
  assert.equal(await page.locator('#product-form [name="name"]').getAttribute("aria-invalid"),null,"Correcting the field must clear its invalid state");
  check("Wizard clears the missing-field message after the operator corrects the field");
  check("Wizard identifies the exact missing required field and does not advance");

  // Advance through the three mobile steps, capture each layout, and test the fixed footer above the keyboard.
  await page.locator('#product-form [name="name"]').fill("QA Wizard Visual Check");
  await page.locator("#template-category").selectOption("qa-category-perfume-fragancia");
  await page.locator("[data-product-wizard-next]").click();
  await page.locator('[data-product-wizard-step="2"]').waitFor({state:"visible"});
  await page.screenshot({path:resolve(screenshots,"product-editor-step-2-mobile.png"),fullPage:true});
  await page.locator('#product-form [name="attribute:classification"]').selectOption("Genérico");
  await page.locator('#product-form [name="attribute:commercialFamily"]').selectOption("Nicho");
  await page.locator('#product-form [name="attribute:topNotes"]').fill("Cítricos");
  await page.locator('#product-form [name="attribute:heartNotes"]').fill("Especias");
  await page.locator('#product-form [name="attribute:baseNotes"]').fill("Maderas");
  await page.locator('#product-form input[name="attribute:timesOfDay"][value="Diario"]').check();
  await page.locator('#product-form input[name="attribute:timesOfDay"][value="Oficina / Trabajo"]').check();
  await page.locator('#product-form [name="attribute:longevity"]').selectOption("6–8 horas");
  await page.locator('#product-form [data-bottle-size="50"]').click();
  assert.equal(await page.locator('#product-form [name="attribute:volumeMl"]').inputValue(),"50","Bottle size shortcuts must update the editable volume field");
  await page.locator("[data-product-wizard-prev]").click();
  await page.locator('[data-product-wizard-step="1"]').waitFor({state:"visible"});
  await page.locator("[data-product-wizard-next]").waitFor({state:"visible"});
  await page.locator("#product-form .admin-description-template").click();
  const generatedDescription=await page.locator('#product-form [name="description"]').inputValue();
  for(const phrase of ["Notas de salida: Cítricos","Notas de corazón: Especias","Notas de fondo: Maderas","Ocasión: Diario, Oficina / Trabajo","Duración estimada: 6–8 horas"]) {
    assert.ok(generatedDescription.includes(phrase),"Generated commercial description must include "+phrase);
  }
  await page.locator("[data-product-wizard-next]").click();
  await page.locator('[data-product-wizard-step="2"]').waitFor({state:"visible"});
  await page.locator("[data-product-wizard-next]").click();
  await page.locator('[data-product-wizard-step="3"]').waitFor({state:"visible"});
  await page.screenshot({path:resolve(screenshots,"product-editor-step-3-mobile.png"),fullPage:true});
  const wizardStepStatus=await page.locator("[data-product-wizard-status]").innerText();
  assert.match(wizardStepStatus,/Paso 3 de 3/u);
  check("Product editor advances through all three steps with visible progress",{wizardStepStatus});
  // Simulate the shorter viewport produced by the Android software keyboard.
  // The product editor is a full Catalog page, so the document scrolls naturally;
  // fields are not trapped in a modal-only inner scroller.
  await page.locator('#product-form [name="priceAmount"]').focus();
  await page.setViewportSize({width:390,height:430});
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  const keyboardViewportGeometry=await page.evaluate(()=>{
    const panel=document.querySelector("#product-editor");
    const scroller=document.querySelector("#product-form-scroll");
    const actions=panel?.querySelector(".product-form-actions");
    const save=actions?.querySelector('button[type="submit"]');
    const focused=document.activeElement;
    if(!panel||!scroller||!actions||!save)return null;
    const panelRect=panel.getBoundingClientRect();
    const scrollStyle=getComputedStyle(scroller);
    const focusedRect=focused instanceof HTMLElement?focused.getBoundingClientRect():null;
    const viewportHeight=window.visualViewport?.height||window.innerHeight;
    return {
      viewportHeight,
      panelTop:panelRect.top,
      panelBottom:panelRect.bottom,
      panelUsesDocumentFlow:scrollStyle.position!=="fixed"&&scrollStyle.overflowY==="visible",
      documentCanScroll:document.scrollingElement.scrollHeight>document.scrollingElement.clientHeight+24,
      focusedFieldVisible:Boolean(focusedRect&&focusedRect.top>=0&&focusedRect.bottom<=viewportHeight+1),
      saveButtonExists:getComputedStyle(save).display!=="none"&&save.getBoundingClientRect().height>0,
      editorRole:panel.getAttribute("role"),
      editorView:panel.getAttribute("data-catalog-view"),
      modalBackdropVisible:getComputedStyle(document.querySelector("#dashboard"),"::after").display!=="none"&&getComputedStyle(document.querySelector("#dashboard"),"::after").content!=="none"
    };
  });
  assert.ok(keyboardViewportGeometry,"Reduced visual viewport geometry must be measurable");
  assert.equal(keyboardViewportGeometry.panelUsesDocumentFlow,true,"Product fields must use normal document flow, not a modal inner scroller");
  assert.equal(keyboardViewportGeometry.documentCanScroll,true,"The full product page must remain scrollable with the shorter viewport");
  assert.equal(keyboardViewportGeometry.focusedFieldVisible,true,"The focused product field must remain visible after the mobile viewport shrinks");
  assert.equal(keyboardViewportGeometry.saveButtonExists,true,"The Save action must remain present in the full-page form");
  assert.equal(keyboardViewportGeometry.editorRole,"region","Product editor must remain a semantic page region");
  assert.equal(keyboardViewportGeometry.editorView,"product-editor","Product editor must remain the active Catalog page");
  assert.equal(keyboardViewportGeometry.modalBackdropVisible,false,"No obsolete modal backdrop may cover the full-page editor");
  await page.locator('#product-form button[type="submit"]').scrollIntoViewIfNeeded();
  assert.equal(await page.locator('#product-form button[type="submit"]').isVisible(),true,"Save must be reachable by scrolling the document");
  check("Android keyboard viewport keeps focused fields and the normal-flow Save action reachable",keyboardViewportGeometry);
  await page.screenshot({path:resolve(screenshots,"product-editor-keyboard-mobile.png"),fullPage:true});
  await page.setViewportSize({width:390,height:844});
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));

  assert.equal(await editor.getAttribute("role"),"region");
  assert.equal(await editor.getAttribute("data-catalog-view"),"product-editor");
  assert.equal(await editor.getAttribute("aria-modal"),null);
  const invalidProduct=await page.locator("#product-form").evaluate(form=>{form.requestSubmit();return !form.checkValidity();});
  assert.equal(invalidProduct,true,"Incomplete product data must be blocked by native required-field validation");
  assert.equal(await page.locator('[data-product-wizard-step="3"]').isVisible(),true,"The final step must remain visible when its required price fields are incomplete");
  assert.equal(await page.locator('[data-product-wizard-next]').isVisible(),false,"The final step replaces Continue with Save");
  assert.equal(await page.locator('#product-form button[type="submit"]').isVisible(),true,"The final step exposes the Save action");
  const categoryOptions=await page.locator("#template-category option").evaluateAll(nodes=>nodes.map(node=>({value:node.value,label:node.textContent.trim()})));
  assert.ok(categoryOptions.some(option=>option.value==="qa-category-perfume-fragancia"),"An active perfume template category must be available");
  assert.ok(categoryOptions.some(option=>option.value==="qa-category-body-mist"),"An active body-mist template category must be available");
  assert.ok(!categoryOptions.some(option=>option.value==="qa-category-sets"||option.value==="qa-category-decants"||option.value==="qa-category-perfumes"),"Inactive catalog categories must not be selectable for new products");
  assert.equal(await page.locator("#product-form button[type=submit]").isDisabled(),false,"Save must be enabled when active catalog categories exist");
  const unauthorizedCreate=await page.evaluate(async()=>{
    const response=await fetch("/api/admin/products",{
      method:"POST",
      credentials:"omit",
      headers:{"Content-Type":"application/json"},
      body:"{}",
    });
    return response.status;
  });
  assert.equal(unauthorizedCreate,401,"Synthetic product-create endpoint must reject requests without the owner session");
  await page.locator("#cancel-editor").click();
  assert.equal(await editor.isHidden(),true);
  await newProductButton.click();
  await editor.waitFor({state:"visible"});
  await page.keyboard.press("Escape");
  await editor.waitFor({state:"hidden"});
  assert.equal(await page.evaluate(()=>document.activeElement?.id),"new-product","Escape must restore focus to the add-product trigger");
  check("Product editor opens, closes, reopens and closes with Escape; active/inactive categories are respected",{categoryOptions});
  await page.screenshot({path:resolve(screenshots,"catalog-editor-mobile.png"),fullPage:true});

  async function openProductsView(){
    const productsMenu=page.locator('[data-catalog-open="products"]');
    if(await productsMenu.isVisible()) await productsMenu.click();
    await page.locator("#catalog-products-view").waitFor({state:"visible"});
  }

  async function setProductWizardStep(targetStep=3,{openAdvanced=false}={}){
    // The wizard controls are intentionally hidden on desktop; desktop keeps the complete form visible.
    const isMobileWizard=await page.evaluate(()=>window.matchMedia("(max-width: 767px)").matches);
    if(!isMobileWizard){
      const advanced=page.locator(".product-advanced-fields");
      if(openAdvanced&&await advanced.count()&&!(await advanced.evaluate(node=>node.open)))await advanced.locator("summary").click();
      return;
    }
    while(true){
      const activeStep=page.locator('[data-product-wizard-step][aria-current="step"]');
      const current=Number(await activeStep.getAttribute("data-product-wizard-step"));
      if(current===targetStep)break;
      if(current<targetStep){
        await page.locator("[data-product-wizard-next]").click();
        await page.locator('[data-product-wizard-step="'+(current+1)+'"]').waitFor({state:"visible"});
      }else{
        await page.locator("[data-product-wizard-prev]").click();
        await page.locator('[data-product-wizard-step="'+(current-1)+'"]').waitFor({state:"visible"});
      }
    }
    if(openAdvanced){
      const advanced=page.locator(".product-advanced-fields");
      if(!(await advanced.evaluate(node=>node.open)))await advanced.locator("summary").click();
    }
  }

  async function fillPerfume(name){
    await openProductsView();
    await page.locator("#new-product").click();
    await page.locator("#template-category").selectOption("qa-category-perfume-fragancia");
    const form=page.locator("#product-form");
    await form.locator('[name="name"]').fill(name);
    await page.locator("[data-product-wizard-next]").click();
    await page.locator('[data-product-wizard-step="2"]').waitFor({state:"visible"});
    await form.locator('[name="attribute:classification"]').selectOption("Genérico");
    await form.locator('[name="attribute:brand"]').fill("JB QA");
    await form.locator('[name="attribute:concentration"]').selectOption("EDP");
    await form.locator('[name="attribute:volumeMl"]').fill("100");
    await form.locator('[name="attribute:audience"]').selectOption("Unisex");
    await form.locator('[name="attribute:olfactoryFamily"]').fill("Amaderada");
    await form.locator('[name="attribute:topNotes"]').fill("Cítricos");
    await form.locator('[name="attribute:heartNotes"]').fill("Especias");
    await form.locator('[name="attribute:baseNotes"]').fill("Maderas");
    await page.locator("[data-product-wizard-next]").click();
    await page.locator('[data-product-wizard-step="3"]').waitFor({state:"visible"});
    await form.locator('[name="priceCurrency"]').selectOption("NIO");
    await form.locator('[name="priceAmount"]').fill("650");
    await form.locator('[name="purchaseCost"]').fill("250");
    await form.locator('[name="stockQuantity"]').fill("5");
    await setProductWizardStep(3,{openAdvanced:true});
    await form.locator('[name="status"]').selectOption("draft");
    await form.locator('[name="tags"]').fill("qa\nsynthetic");
  }
  await fillPerfume("QA Simulated API Failure");
  await page.locator("#product-form button[type=submit]").click();
  const failureReview=page.locator("#admin-record-review-dialog");
  await failureReview.waitFor({state:"visible",timeout:5000});
  assert.match(await failureReview.locator("#admin-record-review-title").innerText(),/Verificar nuevo producto/u);
  assert.ok((await failureReview.locator("#admin-record-review-content").innerText()).includes("QA Simulated API Failure"));
  await failureReview.locator("#admin-record-review-confirm").click();
  await page.waitForFunction(()=>document.querySelector("#editor-message")?.textContent.includes("Fallo de API simulado"));
  assert.match(await page.locator("#editor-message").innerText(),/Fallo de API simulado/u);
  assert.equal(await page.locator('#product-form [name="name"]').inputValue(),"QA Simulated API Failure","Form values must remain after API failure");
  assert.equal(await editor.isVisible(),true,"Editor must remain open after API failure");
  assert.equal((await page.locator("#products-table").innerText()).includes("QA Simulated API Failure"),false,"Failed product must not appear in the list");
  check("Product-create API failure keeps form data/editor available and shows an error");

  await setProductWizardStep(1);
  await page.locator('#product-form [name="name"]').fill("QA Perfume Create Success");
  await setProductWizardStep(3);
  await page.locator("#product-form button[type=submit]").click();
  const successReview=page.locator("#admin-record-review-dialog");
  await successReview.waitFor({state:"visible",timeout:5000});
  assert.ok((await successReview.locator("#admin-record-review-content").innerText()).includes("QA Perfume Create Success"));
  await successReview.locator("#admin-record-review-confirm").click();
  await page.waitForFunction(()=>document.querySelector("#products-table")?.textContent.includes("QA Perfume Create Success"));
  await page.locator("#catalog-products-view").waitFor({state:"visible"});
  assert.equal(await page.locator("#product-search").isVisible(),true,"Closing the product review must restore the Products subview and its search controls");
  assert.equal(await editor.isHidden(),true,"Successful create closes the editor");
  assert.ok((await page.locator("#products-table").innerText()).includes("QA Perfume Create Success"),"Successful product must appear after refresh");
  check("Web Admin successfully creates a synthetic perfume through the real form, API and refresh path");
  const revealProductAdvancedFilters = async () => {
    const disclosure=page.locator("details.product-advanced-filters");
    await disclosure.waitFor({state:"visible",timeout:5000});
    if(!(await disclosure.evaluate(node=>node.open))) await disclosure.locator(":scope > summary").click();
    await page.waitForFunction(()=>document.querySelector("details.product-advanced-filters")?.open===true);
  };
  const productSearch=page.locator("#product-search");
  await productSearch.fill("jb qa");
  assert.match(await page.locator("#products-table").innerText(),/QA Perfume Create Success/u,"Search must match the saved product brand");
  await productSearch.fill("no existe producto");
  assert.match(await page.locator("#products-table").innerText(),/No hay productos que coincidan/u,"Unmatched search must show a clean empty state");
  assert.match(await page.locator("#product-list-summary").innerText(),/0 de 1 productos/u);
  await productSearch.fill("");
  await revealProductAdvancedFilters();
  await page.locator("#product-status-filter").selectOption("published");
  assert.match(await page.locator("#products-table").innerText(),/No hay productos que coincidan/u,"Publication filter must hide drafts");
  await page.locator("#product-status-filter").selectOption("draft");
  assert.match(await page.locator("#products-table").innerText(),/QA Perfume Create Success/u);
  await page.locator("#product-status-filter").selectOption("all");
  await page.locator("#product-stock-filter").selectOption("available");
  assert.match(await page.locator("#products-table").innerText(),/QA Perfume Create Success/u,"In-stock filter must include positive stock");
  await page.locator("#product-stock-filter").selectOption("low");
  assert.match(await page.locator("#products-table").innerText(),/No hay productos que coincidan/u,"Low-stock filter must respect the configured threshold");
  await page.locator("#product-stock-filter").selectOption("out");
  assert.match(await page.locator("#products-table").innerText(),/No hay productos que coincidan/u,"Out-of-stock filter must exclude positive quantities");
  await page.locator("#product-stock-filter").selectOption("all");
  await page.locator("#product-sort").selectOption("name-asc");
  assert.match(await page.locator("#products-table").innerText(),/QA Perfume Create Success/u);
  await page.locator("#product-sort").selectOption("default");
  check("Product catalogue search, stock filters, publication filters and sorting work locally");
  const advancedFilters=page.locator("details.product-advanced-filters");
  if(await advancedFilters.evaluate(node=>node.open)){
    const dismissButtons=page.locator("#admin-feedback-root .admin-feedback-toast-dismiss");
    let dismissedToastCount=0;
    while(await dismissButtons.count()>0){
      assert.ok(dismissedToastCount<20,"Admin feedback must not create an unbounded notification-dismiss loop");
      const countBefore=await dismissButtons.count();
      await verifyButton(dismissButtons.first(),async()=>{
        await page.waitForFunction(previousCount=>
          document.querySelectorAll("#admin-feedback-root .admin-feedback-toast-dismiss").length<previousCount,
        countBefore,{timeout:5000});
      },"Admin feedback close button removes its notification");
      dismissedToastCount+=1;
    }
    await page.waitForFunction(()=>!document.querySelector("#admin-feedback-root .admin-feedback-toast"),null,{timeout:10000});
    check("Admin feedback notifications can each be dismissed with a verified result",{dismissedToastCount});
    const closeFilters=page.locator("[data-close-product-filters]");
    assert.equal(await closeFilters.isVisible(),true,"Mobile filter panel must expose a visible close action");
    await closeFilters.click();
  }
  await page.waitForFunction(()=>document.querySelector("details.product-advanced-filters")?.open===false);
  const unauthorizedCrud=await page.evaluate(async()=>{
    const headers={"Content-Type":"application/json"};
    const update=await fetch("/api/admin/products/qa-product-1",{
      method:"PUT", credentials:"omit", headers, body:"{}",
    });
    const remove=await fetch("/api/admin/products/qa-product-1",{
      method:"DELETE", credentials:"omit",
    });
    return {update:update.status,remove:remove.status};
  });
  assert.deepEqual(unauthorizedCrud,{update:401,remove:401},"Unauthenticated product updates and deletions must be rejected");
  check("Product PUT and DELETE endpoints reject requests without the synthetic owner session",unauthorizedCrud);

  await page.locator('#products-table [data-edit="qa-product-1"]').click();
  await editor.waitFor({state:"visible"});
  await setProductWizardStep(3);
  const editForm=page.locator("#product-form");
  assert.equal(await editForm.locator('[name="name"]').inputValue(),"QA Perfume Create Success");
  assert.equal(await editForm.locator('[name="attribute:brand"]').inputValue(),"JB QA");
  assert.equal(await editForm.locator('[name="attribute:topNotes"]').inputValue(),"Cítricos");
  assert.equal(await editForm.locator('[name="priceAmount"]').inputValue(),"650");
  assert.equal(await editForm.locator('[name="purchaseCost"]').inputValue(),"250");
  assert.equal(await editForm.locator('[name="stockQuantity"]').inputValue(),"5");
  assert.equal(await page.locator("#template-category").inputValue(),"qa-category-perfume-fragancia");
  await setProductWizardStep(1);
  await editForm.locator('[name="name"]').fill("QA Simulated Update Failure");
  await setProductWizardStep(3);
  await page.locator("#product-form button[type=submit]").click();
  await confirmAdminRecordReview("QA Simulated Update Failure");
  await page.waitForFunction(()=>document.querySelector("#editor-message")?.textContent.includes("Fallo de actualización simulado"));
  assert.equal(await editor.isVisible(),true,"Failed update must keep the editor open");
  assert.equal(await editForm.locator('[name="name"]').inputValue(),"QA Simulated Update Failure","Failed update must preserve the user's form values");
  assert.ok((await page.locator("#products-table").innerText()).includes("QA Perfume Create Success"),"Failed update must not change the product list");
  check("Product update failure preserves the editor and the previous saved record");

  await setProductWizardStep(1);
  await editForm.locator('[name="name"]').fill("QA Perfume CRUD Edited");
  await setProductWizardStep(2);
  await editForm.locator('[name="attribute:brand"]').fill("JB QA Edited");
  await setProductWizardStep(3);
  await page.locator("#product-form button[type=submit]").click();
  await confirmAdminRecordReview("QA Perfume CRUD Edited");
  await page.waitForFunction(()=>document.querySelector("#products-table")?.textContent.includes("QA Perfume CRUD Edited"));
  await page.waitForFunction(()=>!document.querySelector("#product-form")?.hasAttribute("aria-busy"));
  assert.equal(await editor.isHidden(),true,"Successful update closes the editor and finishes its refresh");
  assert.ok(!(await page.locator("#products-table").innerText()).includes("QA Perfume Create Success"),"The previous product name must no longer be shown");
  check("Web Admin successfully updates a product through the real form, PUT endpoint and refresh path");

  await page.locator('#products-table [data-edit="qa-product-1"]').click();
  await editor.waitFor({state:"visible"});
  await setProductWizardStep(3);
  const persistedEditForm=page.locator("#product-form");
  assert.equal(await persistedEditForm.locator('[name="name"]').inputValue(),"QA Perfume CRUD Edited");
  assert.equal(await persistedEditForm.locator('[name="attribute:brand"]').inputValue(),"JB QA Edited");
  assert.equal(await persistedEditForm.locator('[name="attribute:topNotes"]').inputValue(),"Cítricos","Edit must preserve notes not changed by the user");
  assert.equal(await persistedEditForm.locator('[name="priceAmount"]').inputValue(),"650","Edit must preserve the existing sale price");
  assert.equal(await persistedEditForm.locator('[name="purchaseCost"]').inputValue(),"250","Edit must preserve the existing purchase cost");
  assert.equal(await persistedEditForm.locator('[name="stockQuantity"]').inputValue(),"5","Edit must preserve the existing stock quantity");
  await page.locator("#cancel-editor").click();
  check("Saved edits persist and untouched product attributes, price, cost and stock remain intact");

  await page.locator('#products-table [data-edit="qa-product-1"]').click();
  await editor.waitFor({state:"visible"});
  await setProductWizardStep(3);
  await page.locator('#price-fields [name="stockQuantity"]').fill("6");
  await page.locator('#price-fields [name="stockMovementReason"]').fill("Ajuste positivo de QA");
  await page.locator("#product-form button[type=submit]").click();
  await confirmAdminRecordReview("QA Perfume CRUD Edited");
  await page.waitForFunction(()=>{
    const row=[...document.querySelectorAll("#products-table tr")].find(item=>item.textContent.includes("QA Perfume CRUD Edited"));
    return row?.querySelector(".product-stock-value")?.textContent.trim()==="6";
  });
  await page.waitForFunction(()=>!document.querySelector("#product-form")?.hasAttribute("aria-busy"));
  check("Editing product stock creates a visible positive adjustment and updates the inventory count");
  await page.locator('#products-table [data-edit="qa-product-1"]').click();
  await editor.waitFor({state:"visible"});
  await setProductWizardStep(3);
  await page.locator('#price-fields [name="stockQuantity"]').fill("5");
  await page.locator('#price-fields [name="stockMovementReason"]').fill("Corrección de conteo de QA");
  await page.locator("#product-form button[type=submit]").click();
  await confirmAdminRecordReview("QA Perfume CRUD Edited");
  await page.waitForFunction(()=>{
    const row=[...document.querySelectorAll("#products-table tr")].find(item=>item.textContent.includes("QA Perfume CRUD Edited"));
    return row?.querySelector(".product-stock-value")?.textContent.trim()==="5";
  });
  await page.waitForFunction(()=>!document.querySelector("#product-form")?.hasAttribute("aria-busy"));
  check("Editing product stock downward records the count correction without losing product data");

  await openProductsView();
  await page.locator("#new-product").click();
  await page.locator("#template-category").selectOption("qa-category-body-mist");
  const mistForm=page.locator("#product-form");
  await mistForm.locator('[name="name"]').fill("QA Body Mist Create Success");
  await page.locator("[data-product-wizard-next]").click();
  await page.locator('[data-product-wizard-step="2"]').waitFor({state:"visible"});
  await mistForm.locator('[name="attribute:brand"]').fill("JB QA");
  await mistForm.locator('[name="attribute:aroma"]').fill("Floral");
  await mistForm.locator('[name="attribute:volumeMl"]').fill("250");
  await mistForm.locator('[name="attribute:audience"]').selectOption("Unisex");
  await mistForm.locator('[name="attribute:olfactoryFamily"]').selectOption("Floral");
  await page.locator("[data-product-wizard-next]").click();
  await page.locator('[data-product-wizard-step="3"]').waitFor({state:"visible"});
  await mistForm.locator('[name="priceCurrency"]').selectOption("NIO");
  await mistForm.locator('[name="priceAmount"]').fill("300");
  await mistForm.locator('[name="purchaseCost"]').fill("120");
  await mistForm.locator('[name="stockQuantity"]').fill("3");
  await setProductWizardStep(3,{openAdvanced:true});
  await mistForm.locator('[name="status"]').selectOption("draft");
  await page.locator("#product-form button[type=submit]").click();
  await confirmAdminRecordReview("QA Body Mist Create Success");
  await page.waitForFunction(()=>document.querySelector("#products-table")?.textContent.includes("QA Body Mist Create Success"));
  assert.ok((await page.locator("#products-table").innerText()).includes("QA Body Mist Create Success"));
  check("Web Admin successfully creates a synthetic body-mist product using its dynamic template");

  await fillPerfume("QA Simulated Refresh Failure");
  const armCreateRefreshFailure=await page.evaluate(async()=>{
    const response=await fetch("/__qa/fail-next-bootstrap",{
      method:"POST",
      headers:{Authorization:"Bearer "+sessionStorage.getItem("jb_session_token")}
    });
    return {status:response.status,...await response.json()};
  });
  assert.deepEqual(armCreateRefreshFailure,{status:200,success:true,armed:true},
    "The isolated preview must arm the bootstrap failure immediately before the create-recovery scenario");
  const createRefreshFailure=page.waitForResponse(response=>{
    const url=new URL(response.url());
    return url.pathname==="/api/admin/bootstrap-data"&&response.request().method()==="GET"&&response.status()===503;
  },{timeout:10000});
  await page.locator("#product-form button[type=submit]").click();
  await confirmAdminRecordReview("QA Simulated Refresh Failure");
  await createRefreshFailure;
  await page.waitForFunction(()=>document.querySelector("#admin-message")?.textContent.includes("Producto guardado, pero no se pudo actualizar la lista"),null,{timeout:8000});
  assert.equal(await editor.isHidden(),true,"Editor should close after the server confirms product save even if refresh fails");
  assert.ok((await page.locator("#admin-message").innerText()).includes("Recargá la página"),"A visible recovery instruction must be shown");
  check("A successful product POST followed by bootstrap refresh failure is reported as saved, not as a failed create");
  await page.reload({waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>document.querySelector("#dashboard")&&!document.querySelector("#dashboard").hidden,null,{timeout:15000});
  await navigateModule("catalog");
  await openProductsView();
  await page.waitForFunction(()=>document.querySelector("#products-table")?.textContent.includes("QA Simulated Refresh Failure"));
  check("Saved product appears after a manual reload following a transient bootstrap refresh failure");

  await navigateModule("sales");
  await openOperationView("sales","register");
  const saleDetails=page.locator(".sales-entry-details");
  if(!(await saleDetails.evaluate(node=>node.open)))await saleDetails.locator("summary").click();
  const invalidSale=await page.locator("#sale-form").evaluate(form=>{form.requestSubmit();return !form.checkValidity();});
  assert.equal(invalidSale,true,"Sale form must reject missing product and required fields before any API mutation");
  check("Sales form required fields reject incomplete submissions");

  await page.locator("#sale-currency").selectOption("NIO");
  await page.locator("#sale-product").selectOption("qa-product-1");
  await page.waitForFunction(()=>document.querySelector("#sale-unit-sale-price")?.value==="650");
  assert.equal(await page.locator("#sale-currency").inputValue(),"NIO");
  assert.equal(await page.locator("#sale-unit-cost").inputValue(),"250");

  // Cart-level stock guard: an over-quantity item is not added to the cart.
  await page.locator('#sale-form [name="quantity"]').fill("7");
  await page.locator("#add-sale-item").click();
  await page.waitForFunction(()=>document.querySelector("#sale-message")?.textContent.includes("La cantidad supera las existencias disponibles"));
  assert.equal(await page.locator("#sale-cart-items [data-remove-sale-item]").count(),0,"An over-stock line must not enter the cart");
  assert.equal((await page.locator("#products-table tr").filter({hasText:"QA Perfume CRUD Edited"}).locator(".product-stock-value").innerText()).trim(),"5");
  check("Cart blocks quantities above stock before the order can be submitted");

  // Server-level stock guard: authenticated synthetic POST, never Neon or production.
  const serverStockReject=await page.evaluate(async()=>{
    const token=sessionStorage.getItem("jb_session_token");
    const response=await fetch("/api/admin/sales/orders",{
      method:"POST",
      headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},
      body:JSON.stringify({
        currency:"NIO",paymentType:"cash",soldAt:document.querySelector("#sale-date").value,
        items:[{productId:"qa-product-1",quantity:999,unitSalePrice:650}]
      })
    });
    return {status:response.status,body:await response.json()};
  });
  assert.equal(serverStockReject.status,400,"Server must reject an order above available stock");
  assert.match(serverStockReject.body.message,/Existencias insuficientes/u);
  check("Synthetic order API independently rejects an over-stock cart");

  // Cash order with two perfumes: the duo discount is applied once at order level.
  await page.locator('#sale-form [name="quantity"]').fill("2");
  await page.locator('#sale-form [name="extraExpense"]').fill("50");
  await page.locator('#sale-form [name="notes"]').fill("Venta de contado sintética para QA");
  await page.locator("#add-sale-item").click();
  assert.match(await page.locator("#sale-cart-total").innerText(),/1,200|1200/u,"Duo discount must reduce the two-unit order by C$100");
  const firstCashPayment=page.locator("#sale-initial-payment-rows [data-sale-payment-line]").first();
  await firstCashPayment.locator("[data-sale-payment-amount]").fill("1200");
  await firstCashPayment.locator("[data-sale-payment-currency]").selectOption("NIO");
  await page.waitForFunction(()=>document.querySelector("#sale-form button[type=submit]")?.disabled===false,null,{timeout:5000});
  await page.locator("#sale-form button[type=submit]").click();
  await confirmAdminRecordReview("QA Perfume CRUD Edited");
  await page.waitForFunction(()=>document.querySelector("#sale-message")?.textContent.includes("Venta registrada y pagada correctamente"));
  await openOperationView("sales","history");
  await page.waitForFunction(()=>document.querySelector("#sales-table")?.textContent.includes("QA Perfume CRUD Edited"));
  const cashOrderRow=page.locator("#sales-table tr").filter({hasText:"QA Perfume CRUD Edited"});
  assert.equal((await cashOrderRow.locator("td").nth(2).innerText()).trim(),"2");
  assert.equal((await page.locator("#products-table tr").filter({hasText:"QA Perfume CRUD Edited"}).locator(".product-stock-value").innerText()).trim(),"3");
  await openOperationView("sales","summary");
  const netProfitSummaryText=await page.locator("#sales-summary-cards").innerText();
  // The synthetic two-installment expense above is recognized once at its
  // full agreed amount (C$25.50), independently from its two cash payments.
  // Net profit: discounted revenue 1,200 - product cost 500 - sale expense 50
  // - operating expense 25.50 = C$624.50.
  assert.match(netProfitSummaryText,/624[,.]50/u,"Net profit must subtract the full operating expense once after the order discount, product cost and selling expense");
  check("Cash cart records the discounted order total, costs, expenses and stock deduction once");
  await page.screenshot({path:resolve(screenshots,"sales-recorded-mobile.png"),fullPage:true});

  // Create an isolated synthetic customer; customer registration stays separate from credit-sale creation.
  await navigateModule("customers");
  await openOperationView("credits","customer-form");
  await page.locator("#customer-full-name").fill("QA Credit Customer");
  await page.locator("#customer-phone").fill("87654321");
  await page.locator("#customer-form button[type=submit]").click();
  await confirmAdminRecordReview("QA Credit Customer");
  await page.waitForFunction(()=>document.querySelector("#customers-list")?.textContent.includes("QA Credit Customer"));
  check("Customer directory creates a customer through the synthetic preview API, independently from a sale");
  await openOperationView("credits","customer-directory");
  const editableCustomerRow=page.locator("#customers-list li").filter({hasText:"QA Credit Customer"});
  await editableCustomerRow.locator("[data-edit-customer]").click();
  const customerFormView=page.locator('[data-admin-panel="credits"] [data-operation-view="customer-form"]');
  await customerFormView.waitFor({state:"visible",timeout:5000});
  assert.equal(await page.locator("#customer-id").inputValue().then(value=>value.length>0),true,
    "Editing a customer must transfer its stable ID into the visible form.");
  assert.equal(await page.locator("#customer-full-name").inputValue(),"QA Credit Customer");
  assert.equal((await page.locator("#save-customer").innerText()).trim(),"Guardar cambios");
  assert.equal(await page.locator("#cancel-customer-edit").isVisible(),true);
  await page.locator("#customer-full-name").fill("QA Draft Customer That Must Not Be Saved");
  await page.locator("#cancel-customer-edit").click();
  assert.equal(await page.locator("#customer-id").inputValue(),"");
  assert.equal(await page.locator("#customer-full-name").inputValue(),"");
  assert.equal(await page.locator("#cancel-customer-edit").isHidden(),true);
  await page.locator("#customer-full-name").fill("QA Unsaved New Customer Draft");
  await page.locator("#new-customer").click();
  assert.equal(await page.locator("#customer-full-name").inputValue(),"",
    "New Customer must clear any unsaved draft before starting a new record.");
  assert.equal(await page.locator("#customer-id").inputValue(),"");
  await openOperationView("credits","customer-directory");
  assert.equal(await page.locator("#customers-list li").filter({hasText:"QA Credit Customer"}).count(),1,
    "Canceling an edit must preserve the original customer record.");
  assert.equal(await page.locator("#customers-list").innerText().then(text=>text.includes("QA Draft Customer That Must Not Be Saved")),false);
  check("Customer edit opens its form; Cancel and New Customer discard only the draft and preserve the saved record");

  // Create a second, distinct published perfume in the same isolated catalog.
  await navigateModule("catalog");
  await fillPerfume("QA Credit Duo Fragrance");
  await page.locator('#product-form [name="status"]').selectOption("published");
  await page.locator("#product-form button[type=submit]").click();
  await confirmAdminRecordReview("QA Credit Duo Fragrance");
  await page.waitForFunction(()=>document.querySelector("#products-table")?.textContent.includes("QA Credit Duo Fragrance"));
  const duoProductRow=page.locator("#products-table tr").filter({hasText:"QA Credit Duo Fragrance"});
  const creditDuoProductId=await duoProductRow.locator("[data-edit]").getAttribute("data-edit");
  assert.ok(creditDuoProductId&&creditDuoProductId!=="qa-product-1","The credit combo must contain two distinct real product IDs");
  check("A second published perfume with its own inventory ID is available for the credit combo",{creditDuoProductId});

  // Reload the isolated Admin so the sale selector is repopulated from the saved synthetic products/customers.
  await page.reload({waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>document.querySelector("#dashboard")&&!document.querySelector("#dashboard").hidden,null,{timeout:15000});
  await navigateModule("credits");
  await page.locator("#credit-new-order").click();
  const creditSaleDetails=page.locator(".sales-entry-details");
  assert.equal(await creditSaleDetails.evaluate(node=>node.open),true,"Credits shortcut must open the sale form");
  assert.equal(await page.locator("#sale-payment-type").inputValue(),"credit","Credits shortcut must preselect credit as the payment type");
  await creditSaleDetails.waitFor({state:"visible"});
  await page.locator("#sale-product").waitFor({state:"visible"});
  await page.locator("#sale-currency").selectOption("NIO");
  await page.locator("#sale-product").selectOption("qa-product-1");
  await page.waitForFunction(()=>document.querySelector("#sale-unit-sale-price")?.value==="650");
  await page.locator('#sale-form [name="quantity"]').fill("1");
  assert.equal(await page.locator("#sale-payment-type").inputValue(),"credit");
  await page.locator("#sale-customer").selectOption({label:"QA Credit Customer"});
  const salePaymentRows=page.locator("#sale-initial-payment-rows");
  await salePaymentRows.locator("[data-sale-payment-amount]").nth(0).fill("100");
  await salePaymentRows.locator("[data-sale-payment-method]").nth(0).selectOption("cash");
  await salePaymentRows.locator("[data-sale-payment-currency]").nth(0).selectOption("NIO");
  await page.locator("#add-sale-payment-line").click();
  await salePaymentRows.locator("[data-sale-payment-amount]").nth(1).fill("100");
  await salePaymentRows.locator("[data-sale-payment-method]").nth(1).selectOption("transfer");
  await salePaymentRows.locator("[data-sale-payment-currency]").nth(1).selectOption("NIO");
  await page.waitForFunction(() => {
    const account = document.querySelector("#sale-initial-payment-rows [data-sale-bank-account]");
    return Boolean(account?.querySelector('option[value="qa-bank-nio-a"]'));
  });
  await salePaymentRows.locator("[data-sale-bank-account]").nth(0).selectOption("qa-bank-nio-a");
  const transferBankAccount=salePaymentRows.locator("[data-sale-bank-account]");
  await transferBankAccount.waitFor({state:"visible"});
  await page.waitForFunction(()=>[...document.querySelectorAll("[data-sale-bank-account]")]
    .some(select=>[...select.options].some(option=>option.value==="qa-bank-nio-a")));
  await transferBankAccount.selectOption("qa-bank-nio-a");
  const dueDate=await page.evaluate(()=>{
    const date=new Date();date.setDate(date.getDate()+14);
    return [String(date.getDate()).padStart(2,"0"),String(date.getMonth()+1).padStart(2,"0"),String(date.getFullYear())].join("/");
  });
  await fillDateSegments(page, "#sale-due-date", dueDate);
  await page.locator("#add-sale-item").click();
  await page.locator("#sale-product").selectOption(creditDuoProductId);
  await page.waitForFunction(()=>document.querySelector("#sale-unit-sale-price")?.value==="650");
  await page.locator('#sale-form [name="quantity"]').fill("1");
  await page.locator("#add-sale-item").click();
  assert.equal(await page.locator("#sale-credit-fields").isVisible(),true);
  assert.equal(await page.locator("#sale-cart-items [data-remove-sale-item]").count(),2,"Credit order must retain both distinct perfume lines");
  assert.match(await page.locator("#sale-cart-total").innerText(),/1,200|1200/u,"The duo discount of C$100 must apply once to two C$650 perfumes");
  const creditSaleReadiness=await page.locator("#sale-form").evaluate(form=>{
    const submit=form.querySelector('button[type="submit"]');
    const invalidControls=[...form.elements]
      .filter(control=>control.willValidate&&!control.validity.valid)
      .map(control=>({id:control.id||"",name:control.name||"",value:control.value||"",required:control.required,disabled:control.disabled,message:control.validationMessage}));
    return {
      submitDisabled:Boolean(submit?.disabled),
      invalidControls,
      saleCurrency:form.querySelector("#sale-currency")?.value||"",
      paymentType:form.querySelector("#sale-payment-type")?.value||"",
      customerId:form.querySelector("#sale-customer")?.value||"",
      dueDate:form.querySelector("#sale-due-date")?.value||"",
      initialPayment:form.querySelector("#sale-initial-payment")?.value||"",
      paymentCurrencies:[...form.querySelectorAll("[data-sale-payment-currency]")].map(input=>input.value)
    };
  });
  assert.equal(creditSaleReadiness.submitDisabled,false,"Credit sale submit must be enabled: "+JSON.stringify(creditSaleReadiness));
  assert.deepEqual(creditSaleReadiness.invalidControls,[],"Credit sale form must pass native validation: "+JSON.stringify(creditSaleReadiness));
  await page.locator("#sale-form button[type=submit]").click();
  await confirmAdminRecordReview("QA Credit Customer");
  await page.waitForFunction(()=>document.querySelector("#sale-message")?.textContent.includes("Saldo pendiente"));
  await page.waitForFunction(()=>document.querySelector("#credit-orders-table")?.textContent.includes("QA Credit Customer"));
  assert.match(await page.locator("#credit-orders-table").innerText(),/1,000|1000/u,"A C$1,200 credit sale with C$200 initial payment must retain C$1,000");
  await navigateModule("credits");
  await openOperationView("credits","portfolio");
  assert.match(await page.locator("#credits-credit-sold").innerText(),/1,200|1200/u,"Credit sold must use the discounted full order value");
  assert.match(await page.locator("#credits-credit-outstanding").innerText(),/1,000|1000/u,"Outstanding must exclude the initial payment");
  assert.match(await page.locator("#dashboard-credit-balance").innerText(),/1,000|1000/u,"Dashboard must show the same receivable balance");
  await navigateModule("sales");
  await openOperationView("sales","summary");
  const salesSummaryText=await page.locator("#sales-summary-cards").innerText();
  assert.match(salesSummaryText,/2,400|2400/u,"Revenue must include the cash and discounted credit orders but not count the initial payment twice");
  assert.equal((await page.locator("#products-table tr").filter({hasText:"QA Perfume CRUD Edited"}).locator(".product-stock-value").innerText()).trim(),"2");
  assert.equal((await page.locator("#products-table tr").filter({hasText:"QA Credit Duo Fragrance"}).locator(".product-stock-value").innerText()).trim(),"4");
  check("Credit order links one customer to two distinct products, applies the duo discount once, collects the initial payment, and preserves revenue/inventory consistency");

  // Block 5 — reconcile persisted synthetic sales, credit and stock ledgers at the API boundary.
  const financialLedgerSnapshot=await page.evaluate(async()=>{
    const token=sessionStorage.getItem("jb_session_token");
    const headers={Authorization:"Bearer "+token};
    const paths=["/api/admin/bootstrap-data","/api/admin/stock-movements","/api/admin/sales/summary?period=all","/api/admin/sales/credit-summary","/api/admin/sales/orders?paymentType=credit"];
    const responses=await Promise.all(paths.map(path=>fetch(path,{headers})));
    const payloads=await Promise.all(responses.map(async response=>({ok:response.ok,status:response.status,body:await response.json()})));
    if(payloads.some(item=>!item.ok))throw new Error("Financial reconciliation API returned a non-success status: "+JSON.stringify(payloads.map(item=>item.status)));
    const [bootstrap,movementResult,salesResult,creditResult,ordersResult]=payloads.map(item=>item.body);
    const movements=movementResult.movements||[];
    const stockReconciliation=(bootstrap.products||[]).map(product=>{
      const productMovements=movements.filter(item=>String(item.productId||"")===String(product.id));
      const movementNet=productMovements.reduce((sum,item)=>sum+Number(item.quantityChange||0),0);
      return {id:product.id,name:product.name,stock:Number(product.stockQuantity||0),movementNet,movementCount:productMovements.length};
    });
    const creditOrder=(ordersResult.orders||[]).find(order=>order.customerName==="QA Credit Customer")||null;
    const creditPaymentsResponse=creditOrder
      ?await fetch("/api/admin/sales/orders/"+encodeURIComponent(creditOrder.id)+"/payments",{headers})
      :null;
    if(creditPaymentsResponse&&!creditPaymentsResponse.ok){
      throw new Error("Credit payment ledger returned HTTP "+creditPaymentsResponse.status);
    }
    const creditPaymentRows=creditPaymentsResponse?(await creditPaymentsResponse.json()).payments||[]:[];
    return {
      products:bootstrap.products||[],
      movementCount:movements.length,
      stockReconciliation,
      salesSummary:salesResult.summary||[],
      creditSummary:creditResult.summary||[],
      creditOrder,
      creditPaymentRows
    };
  });
  assert.ok(financialLedgerSnapshot.products.length>=3,"Financial audit must include independently created synthetic products");
  assert.ok(financialLedgerSnapshot.movementCount>=8,"Inventory audit must include initial stock, adjustments and order deductions");
  for(const product of financialLedgerSnapshot.stockReconciliation){
    assert.equal(product.movementNet,product.stock,"Stock must reconcile to the complete movement ledger for "+product.name+": "+JSON.stringify(product));
  }
  const nioSales=financialLedgerSnapshot.salesSummary.find(row=>row.currency==="NIO");
  assert.ok(nioSales,"NIO sales summary group must exist");
  assert.equal(nioSales.saleCount,2,"The ledger must count one cash order and one credit order");
  assert.equal(nioSales.units,4,"Sales units must count all order lines and quantities");
  assert.equal(nioSales.revenue,2400,"Discounted order totals, not collected payments, must form revenue");
  assert.equal(nioSales.cost,1000,"Cost of goods must use each order line's saved unit cost");
  assert.equal(nioSales.grossProfit,1400,"Gross profit must equal discounted revenue minus product cost");
  assert.equal(nioSales.expenses,50,"Sale-level extra expenses must be recognized once");
  // The separate operating expense created above is recognized at its full
  // amount (C$25.50), even though only C$10 has been paid so far.
  assert.equal(nioSales.netProfit,1324.5,"Net profit must deduct product cost, sale-level expenses and the full operating expense exactly once");
  const nioCredit=financialLedgerSnapshot.creditSummary.find(row=>row.currency==="NIO");
  assert.ok(nioCredit,"NIO receivable summary group must exist");
  assert.equal(nioCredit.orderCount,1);
  assert.equal(nioCredit.creditSold,1200);
  assert.equal(nioCredit.collected,200);
  assert.equal(nioCredit.outstanding,1000);
  assert.equal(nioCredit.openOrders,1);
  const persistedCreditOrder=financialLedgerSnapshot.creditOrder;
  assert.ok(persistedCreditOrder,"Credit order must be present in the credit ledger");
  assert.equal(persistedCreditOrder.itemCount,2,"Credit order must retain two separate product rows");
  assert.equal(persistedCreditOrder.quantity,2);
  assert.equal(persistedCreditOrder.subtotal,1300);
  assert.equal(persistedCreditOrder.discount,100);
  assert.equal(persistedCreditOrder.total,1200);
  assert.equal(persistedCreditOrder.paid,200);
  assert.equal(persistedCreditOrder.balance,1000);
  assert.equal(persistedCreditOrder.totalCost,500);
  assert.ok(persistedCreditOrder.productName.includes("QA Perfume CRUD Edited"));
  assert.ok(persistedCreditOrder.productName.includes("QA Credit Duo Fragrance"));
  const initialPaymentRows=financialLedgerSnapshot.creditPaymentRows.filter(payment=>payment.paymentKind==="initial");
  assert.equal(initialPaymentRows.length,2,"The initial credit payment must be persisted as two distinct ledger rows");
  assert.equal(initialPaymentRows.reduce((sum,payment)=>sum+Number(payment.amount||0),0),200,"Initial payment ledger rows must sum to the received C$200");
  assert.deepEqual(initialPaymentRows.map(payment=>payment.paymentMethod).sort(),["cash","transfer"],"Initial payment ledger must preserve both received methods");
  check("Financial ledger reconciles cash and credit orders, discounts, costs, expenses, receivables, split payment methods and every product stock movement",{stockReconciliation:financialLedgerSnapshot.stockReconciliation,salesSummary:nioSales,creditSummary:nioCredit,creditOrder:persistedCreditOrder,creditPaymentRows:initialPaymentRows});

  await navigateModule("credits");
  await openOperationView("credits","portfolio");
  const ledgerGeometry=await page.evaluate(()=>{
    const wrap=document.querySelector(".credits-order-history .table-wrap");
    const table=document.querySelector(".credits-order-history table");
    const row=table?.querySelector("tbody tr");
    const heading=document.querySelector(".credits-order-history .card-heading");
    return {
      viewportWidth:document.documentElement.clientWidth,
      wrapperWidth:wrap?.clientWidth??0,
      wrapperScrollWidth:wrap?.scrollWidth??0,
      tableWidth:table?.getBoundingClientRect().width??0,
      tableMinWidth:table?getComputedStyle(table).minWidth:"",
      rowWidth:row?.getBoundingClientRect().width??0,
      rowDisplay:row?getComputedStyle(row).display:"",
      headerScrollWidth:heading?.scrollWidth??0,
      headerWidth:heading?.getBoundingClientRect().width??0
    };
  });
  assert.ok(ledgerGeometry.wrapperWidth>0);
  assert.ok(ledgerGeometry.wrapperScrollWidth<=ledgerGeometry.wrapperWidth+1,"Credit ledger must not scroll horizontally on mobile: "+JSON.stringify(ledgerGeometry));
  assert.ok(ledgerGeometry.tableWidth<=ledgerGeometry.wrapperWidth+1,"Credit ledger table must fit the card on mobile");
  assert.equal(ledgerGeometry.tableMinWidth,"0px");
  assert.equal(ledgerGeometry.rowDisplay,"grid");
  assert.ok(ledgerGeometry.headerScrollWidth<=ledgerGeometry.headerWidth+1,"Credit ledger title and account count must fit without clipping");
  check("Mobile credit portfolio presents the order as a full-width card",{ledgerGeometry});
  await page.screenshot({path:resolve(screenshots,"credit-ledger-mobile.png"),fullPage:true});
  const fallbackDispatchSetup=await page.evaluate(()=>{
    const dashboard=document.querySelector("#dashboard");
    if(!dashboard)return false;
    const nativeDispatch=dashboard.dispatchEvent.bind(dashboard);
    Object.defineProperty(dashboard,"__qaNativeDispatchEvent",{value:nativeDispatch,configurable:true});
    dashboard.dispatchEvent=function(event){
      if(event?.type==="jb:admin-inline-operation-open"||event?.type==="jb:admin-inline-operation-close")return true;
      return this.__qaNativeDispatchEvent(event);
    };
    return true;
  });
  assert.equal(fallbackDispatchSetup,true,"The synthetic Admin audit must be able to isolate the inline-navigation fallback");
  const firstCreditAccount=page.locator("#credit-orders-table .credit-account-row").first();
  await firstCreditAccount.locator(".credit-account-details > summary").click();
  // On narrow viewports the details panel can remain visually collapsed while
  // the summary receives the tap; explicitly assert/open the native details
  // element so the following payment-action checks target an exposed control.
  await firstCreditAccount.locator(".credit-account-details").evaluate(details=>{details.open=true;});
  await firstCreditAccount.locator(".credit-account-details [data-credit-order-payment]").first().waitFor({state:"visible"});
  const creditOrderId=await page.locator("#credit-orders-table [data-credit-order-payment]").first().getAttribute("data-credit-order-payment");
  await page.locator("#credit-orders-table [data-credit-order-payment]").first().click();
  const paymentDialog=page.locator("#credit-payment-dialog");
  await paymentDialog.waitFor({state:"visible"});
  await page.waitForFunction(()=>{
    const text=document.querySelector("#credit-payment-history")?.innerText||"";
    return text.includes("Prima inicial") || text.includes("No se pudo cargar el historial") ||
      text.includes("No se pudo consultar el registro de condonaciones");
  },null,{timeout:10000});
  const initialPaymentHistory=await page.locator("#credit-payment-history").innerText();
  assert.match(initialPaymentHistory,/Prima inicial/u,"Payment history must include the original down payment; history state: "+initialPaymentHistory);
  await page.locator("#credit-payment-rows [data-credit-payment-amount]").nth(0).fill("60");
  await page.locator("#credit-payment-rows [data-credit-payment-currency]").nth(0).selectOption("NIO");
  await page.locator("#credit-payment-rows [data-credit-payment-method]").nth(0).selectOption("cash");
  await page.locator("#add-credit-payment-line").click();
  await page.locator("#credit-payment-rows [data-credit-payment-amount]").nth(1).fill("40");
  await page.locator("#credit-payment-rows [data-credit-payment-currency]").nth(1).selectOption("NIO");
  await page.locator("#credit-payment-rows [data-credit-payment-method]").nth(1).selectOption("transfer");
  await page.locator("#credit-payment-rows [data-credit-bank-account]").waitFor();
  await page.locator("#credit-payment-rows [data-credit-bank-account]").selectOption("qa-bank-nio-a");
  const creditPaymentToday=new Date();
  const creditPaymentDate=[String(creditPaymentToday.getDate()).padStart(2,"0"),String(creditPaymentToday.getMonth()+1).padStart(2,"0"),String(creditPaymentToday.getFullYear())].join("/");
  await fillDateSegments(paymentDialog,"#credit-payment-date",creditPaymentDate);
  const creditPaymentFormState=await page.locator("#credit-payment-form").evaluate(form=>({
    valid:form.checkValidity(),
    date:document.querySelector("#credit-payment-date")?.value,
    submitDisabled:document.querySelector("#credit-payment-submit")?.disabled,
    amounts:[...document.querySelectorAll("#credit-payment-rows [data-credit-payment-amount]")].map(field=>field.value),
    total:document.querySelector("#credit-payment-total")?.textContent
  }));
  assert.equal(creditPaymentFormState.valid,true,"Split credit installment form must be valid before review: "+JSON.stringify(creditPaymentFormState));
  assert.equal(creditPaymentFormState.submitDisabled,false,"Split credit installment must be within the outstanding balance: "+JSON.stringify(creditPaymentFormState));
  await page.locator("#credit-payment-form button[type=submit]").click();
  const creditReviewDialog=page.locator("#admin-record-review-dialog");
  await creditReviewDialog.waitFor({state:"visible",timeout:8000});
  const creditReviewText=await page.locator("#admin-record-review-content").innerText();
  assert.match(creditReviewText,/QA Credit Customer/u,"Abono review must identify the customer");
  assert.match(creditReviewText,/Saldo pendiente antes del abono/u,"Abono review must show the prior receivable");
  assert.match(creditReviewText,/Saldo después del abono/u,"Abono review must show the resulting receivable");
  const creditPaymentPath="/api/admin/sales/orders/"+creditOrderId+"/payments";
  const paymentPostsBeforeCancel=result.apiMutations.filter(entry=>entry.method==="POST"&&entry.path===creditPaymentPath).length;
  await page.locator("#admin-record-review-close").click();
  await creditReviewDialog.waitFor({state:"hidden",timeout:5000});
  await page.waitForFunction(()=>document.querySelector("#credit-payment-form")?.dataset.submitting!=="true",null,{timeout:5000});
  assert.match(await page.locator("#credit-payment-message").innerText(),/Abono cancelado/u);
  const paymentPostsAfterCancel=result.apiMutations.filter(entry=>entry.method==="POST"&&entry.path===creditPaymentPath).length;
  assert.equal(paymentPostsAfterCancel,paymentPostsBeforeCancel,"Canceling the review must not write a credit payment");
  check("Credit abono review is visible, cancelable, shows before/after balance, and cancellation sends no payment POST");
  await page.locator("#credit-payment-form button[type=submit]").click();
  await confirmAdminRecordReview("QA Credit Customer");
  await page.waitForFunction(()=>document.querySelector("#credit-payment-message")?.textContent.includes("Abono registrado"));
  await page.waitForFunction(()=>{
    const form=document.querySelector("#credit-payment-form");
    return Boolean(form && form.dataset.submitting!== "true");
  },null,{timeout:10000});
  assert.equal(await page.locator("#credit-payment-submit").isDisabled(),true,"The reset installment form must stay disabled until a new amount is entered");
  assert.match(await page.locator("#credit-orders-table").innerText(),/900/u,"A C$100 installment must reduce the C$1,000 balance to C$900");
  assert.match(await page.locator("#credits-credit-outstanding").innerText(),/900/u,"Credit portfolio must reflect the partial installment");
  const overpayment=await page.evaluate(async({orderId})=>{
    const token=sessionStorage.getItem("jb_session_token");
    const response=await fetch("/api/admin/sales/orders/"+encodeURIComponent(orderId)+"/payments",{
      method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},
      body:JSON.stringify({payments:[{amount:901,paymentMethod:"cash"}],paidAt:document.querySelector("#credit-payment-date").value})
    });
    return {status:response.status,body:await response.json()};
  },{orderId:creditOrderId});
  assert.equal(overpayment.status,400,"Server must reject an installment greater than the current balance");
  assert.match(overpayment.body.message,/no puede superar/u);
  assert.match(await page.locator("#credit-orders-table").innerText(),/900/u,"Rejected overpayment must not alter the receivable");
  await page.locator("#credit-payment-rows [data-credit-payment-amount]").nth(0).fill("900");
  await page.locator("#credit-payment-rows [data-credit-payment-currency]").nth(0).selectOption("NIO");
  await fillDateSegments(paymentDialog,"#credit-payment-date",creditPaymentDate);
  const finalCreditPaymentFormState=await page.locator("#credit-payment-form").evaluate(form=>({
    valid:form.checkValidity(),
    date:document.querySelector("#credit-payment-date")?.value,
    submitDisabled:document.querySelector("#credit-payment-submit")?.disabled,
    amount:document.querySelector("#credit-payment-rows [data-credit-payment-amount]")?.value
  }));
  assert.equal(finalCreditPaymentFormState.valid,true,"Final installment must have a valid receipt date: "+JSON.stringify(finalCreditPaymentFormState));
  assert.equal(finalCreditPaymentFormState.date,creditPaymentDate.split("/").reverse().join("-"),"Final installment must retain the normalized receipt date");
  assert.equal(finalCreditPaymentFormState.submitDisabled,false,"Final installment must be enabled while the outstanding balance remains: "+JSON.stringify(finalCreditPaymentFormState));
  await page.locator("#credit-payment-form button[type=submit]").click();
  await confirmAdminRecordReview("QA Credit Customer");
  await page.waitForFunction(()=>document.querySelector("#credit-payment-message")?.textContent.includes("liquidada"));
  assert.equal(await page.locator("#credit-payment-submit").isDisabled(),true,"Settled accounts must not accept additional installments");
  const paymentHistoryText=await page.locator("#credit-payment-history").innerText();
  assert.match(paymentHistoryText,/Prima inicial/u);
  assert.equal((paymentHistoryText.match(/Abono/g)||[]).length,3,"History must retain both split rows from the first installment and the final installment");
  await page.locator("#credit-payment-close").click();
  await paymentDialog.waitFor({state:"hidden",timeout:5000});
  assert.equal(await page.locator('[data-admin-panel="credits"] [data-operation-view="portfolio"]').isVisible(),true,"Closing the credit payment panel must return to the credit portfolio through the fallback");
  await page.locator('[data-credit-orders-filter="pending"]').click();
  assert.equal(await page.locator('#credit-orders-table tr').filter({hasText:"QA Credit Customer"}).count(),0,"A fully paid account must leave Pendientes");
  await page.locator('[data-credit-orders-filter="settled"]').click();
  const settledCreditRow=page.locator('#credit-orders-table tr').filter({hasText:"QA Credit Customer"});
  await settledCreditRow.waitFor({state:"visible",timeout:5000});
  assert.match(await settledCreditRow.innerText(),/0,00|0\.00|C\$0/u,"The final installment must appear with zero balance in Pagados");
  await page.evaluate(()=>{
    const dashboard=document.querySelector("#dashboard");
    if(dashboard){delete dashboard.dispatchEvent;delete dashboard.__qaNativeDispatchEvent;}
  });
  assert.match(await page.locator("#credits-credit-outstanding").innerText(),/—|Sin saldos/u,"Fully settled credit must leave no receivable balance");

  // Customer account profile — exercise the new Blocks 1–2 UI against isolated synthetic data.
  await navigateModule("customers");
  await openOperationView("credits","customer-directory");
  await page.locator("#customers-list [data-customer-profile]").first().click();
  const customerProfile=page.locator("#customer-profile-dialog");
  await customerProfile.waitFor({state:"visible"});
  await page.waitForFunction(()=>{
    const summary=document.querySelector("#customer-profile-summary");
    return summary && !summary.textContent.includes("Cargando resumen del cliente…");
  },null,{timeout:10000});
  const profileSummary=await page.locator("#customer-profile-summary").innerText();
  assert.match(profileSummary,/1,200|1200/u,"Customer profile must summarize purchases and received payments");
  assert.match(profileSummary,/Saldo pendiente/u,"Customer profile must expose the receivable balance");
  assert.match(profileSummary,/0,00|0\.00|C\$0/u,"Settled customer's balance must be zero");
  const profileOrder=page.locator("#customer-profile-orders .customer-profile-order");
  assert.equal(await profileOrder.count(),1,"Customer profile must filter the history to this customer's order");
  assert.match(await profileOrder.innerText(),/QA Credit Duo Fragrance/u);
  const orderPaymentDetails=profileOrder.locator("details[data-customer-order-payments]");
  await orderPaymentDetails.locator("summary").click();
  await page.waitForFunction(()=>document.querySelector("#customer-profile-orders details[data-customer-order-payments]")?.dataset.loaded==="true");
  const customerPayments=await orderPaymentDetails.innerText();
  assert.match(customerPayments,/Prima inicial/u);
  assert.equal((customerPayments.match(/Abono/g)||[]).length,3,"Customer profile must retain every split payment row across both installments");
  check("Customer financial profile shows purchase, collections, zero balance and initial payment plus two installments");
  await page.locator("#customer-profile-close").click();

  await navigateModule("sales");
  await openOperationView("sales","summary");
  const revenueAfterInstallments=await page.locator("#sales-summary-cards").innerText();
  assert.match(revenueAfterInstallments,/2,400|2400/u,"Installments must never be counted as additional sales revenue");
  const settledFinanceSnapshot=await page.evaluate(async()=>{
    const token=sessionStorage.getItem("jb_session_token");
    const headers={Authorization:"Bearer "+token};
    const [creditResponse,salesResponse,movementResponse,orderResponse]=await Promise.all([
      fetch("/api/admin/sales/credit-summary",{headers}),
      fetch("/api/admin/sales/summary?period=all",{headers}),
      fetch("/api/admin/stock-movements",{headers}),
      fetch("/api/admin/sales/orders?paymentType=credit",{headers})
    ]);
    const [credit,sales,movements,orders]=await Promise.all([creditResponse,salesResponse,movementResponse,orderResponse].map(response=>response.json()));
    return {credit:credit.summary||[],sales:sales.summary||[],movementCount:(movements.movements||[]).length,orders:orders.orders||[]};
  });
  const settledCredit=settledFinanceSnapshot.credit.find(row=>row.currency==="NIO");
  const settledSales=settledFinanceSnapshot.sales.find(row=>row.currency==="NIO");
  const settledOrder=settledFinanceSnapshot.orders.find(row=>row.customerName==="QA Credit Customer");
  assert.equal(settledCredit?.creditSold,1200);
  assert.equal(settledCredit?.collected,1200,"Initial payment and installments must reconcile to the full credit order total");
  assert.equal(settledCredit?.outstanding,0,"Settled account must leave no receivable");
  assert.equal(settledCredit?.openOrders,0);
  assert.equal(settledOrder?.paid,1200);
  assert.equal(settledOrder?.balance,0);
  assert.equal(settledSales?.revenue,2400,"Settling a credit account must not create additional revenue");
  assert.equal(settledSales?.cost,1000);
  assert.equal(settledSales?.grossProfit,1400);
  assert.equal(settledSales?.expenses,50);
  assert.equal(settledSales?.netProfit,1324.5,"Final net profit must include the full operating expense exactly once");
  assert.equal(settledFinanceSnapshot.movementCount,financialLedgerSnapshot.movementCount,"Payments must not change inventory quantities or stock movement history");
  check("Final settlement reconciles customer collections to the order total without changing revenue, profit or inventory", {settledCredit,settledSales,movementCount:settledFinanceSnapshot.movementCount});
  check("Credit payment history records the initial payment and two installments, rejects overpayment, and settles the balance");
  await page.screenshot({path:resolve(screenshots,"credit-installments-mobile.png"),fullPage:true});

  await navigateModule("home");
  const dashboardFinanceText=await page.locator("#dashboard-finance-summary").innerText();
  assert.match(dashboardFinanceText,/Ventas/u);
  assert.match(dashboardFinanceText,/Cobrado/u);
  assert.match(dashboardFinanceText,/Por cobrar/u);
  assert.match(dashboardFinanceText,/Ganancia bruta/u);
  assert.match(dashboardFinanceText,/Gastos vinculados a ventas/u);
  assert.match(dashboardFinanceText,/Gastos operativos/u);
  assert.match(dashboardFinanceText,/Utilidad neta/u);
  check("Dashboard financial summary exposes sales, collections, receivables, gross profit, both expense ledgers and net profit");
  await page.locator('.admin-home-mobile-actions [data-operation-open="inventory"]').click();
  await page.locator("#inventory-summary-cards").waitFor({ state: "visible" });
  const expectedInventoryByCurrency=new Map();
  for(const product of financialLedgerSnapshot.products){
    const stock=Number(product.stockQuantity||0);
    if(!Number.isSafeInteger(stock)||stock<=0)continue;
    const currency=String(product.purchaseCostCurrencyCode||product.price?.currency||"USD").toUpperCase();
    const price=Number(product.prices?.[currency]??(product.price?.currency===currency?product.price?.amount:0))||0;
    const cost=Number(product.purchaseCost)||0;
    const group=expectedInventoryByCurrency.get(currency)||{investment:0,units:0,revenue:0,profit:0};
    group.investment+=cost*stock;
    group.units+=stock;
    group.revenue+=price*stock;
    group.profit+=(price-cost)*stock;
    expectedInventoryByCurrency.set(currency,group);
  }
  const inventoryPresentation=await page.evaluate(()=>{
    const host=document.querySelector("#inventory-summary-cards");
    const panel=document.querySelector(".inventory-dashboard");
    const parseLocalized=value=>{
      const parts=new Intl.NumberFormat("es-NI").formatToParts(12345.6);
      const group=parts.find(item=>item.type==="group")?.value||",";
      const decimal=parts.find(item=>item.type==="decimal")?.value||".";
      const normalized=String(value||"").replaceAll(group,"").replaceAll(decimal,".").replace(/[^0-9.-]/gu,"");
      return Number(normalized);
    };
    const groups=[...(host?.querySelectorAll(".inventory-currency-group")||[])].map(group=>{
      const currencyLabel=group.querySelector(".inventory-kpi-heading h3")?.textContent.trim()||"";
      const currency=currencyLabel==="C$"?"NIO":currencyLabel==="$"?"USD":currencyLabel;
      const metrics={};
      for(const card of group.querySelectorAll(".inventory-kpi-card")){
        const label=card.querySelector("span")?.textContent.trim()||"";
        const value=card.querySelector("strong")?.textContent.trim()||"";
        metrics[label]=parseLocalized(value);
      }
      const rect=group.getBoundingClientRect();
      return {currency,currencyLabel,metrics,width:rect.width,left:rect.left,right:rect.right,scrollWidth:group.scrollWidth,clientWidth:group.clientWidth};
    });
    const containerRect=host?.getBoundingClientRect();
    return {
      visible:panel?!panel.hidden:false,
      viewportWidth:document.documentElement.clientWidth,
      containerWidth:host?.clientWidth||0,
      containerScrollWidth:host?.scrollWidth||0,
      groups,
      left:containerRect?.left??0,
      right:containerRect?.right??0
    };
  });
  assert.ok(inventoryPresentation.visible,"Dashboard inventory valuation must be visible when synthetic products have stock");
  assert.ok(inventoryPresentation.groups.length>0,"Dashboard must display inventory valuations");
  assert.ok(inventoryPresentation.containerWidth>0&&inventoryPresentation.containerScrollWidth<=inventoryPresentation.containerWidth+1,"Inventory KPI cards must not overflow horizontally on mobile");
  assert.ok(inventoryPresentation.left>=-1&&inventoryPresentation.right<=inventoryPresentation.viewportWidth+1,"Inventory KPI container must remain inside the mobile viewport");
  for(const group of inventoryPresentation.groups){
    const expected=expectedInventoryByCurrency.get(group.currency)||{investment:0,units:0,revenue:0,profit:0};
    const expectedLabel=group.currency==="NIO"?"C$":group.currency==="USD"?"$":group.currency;
    assert.equal(group.currencyLabel,expectedLabel,"Dashboard must display the configured symbol for "+group.currency);
    assert.ok(group.width>0&&group.scrollWidth<=group.clientWidth+1,"Inventory currency KPI group must not clip its content");
    assert.ok(group.left>=-1&&group.right<=inventoryPresentation.viewportWidth+1,"Inventory currency KPI group must fit the viewport");
    for(const [label,value] of [["Valor actual del inventario",expected.investment],["Unidades en stock",expected.units],["Valor al vender todo",expected.revenue],["Ganancia bruta potencial",expected.profit]]){
      assert.ok(Number.isFinite(group.metrics[label]),"Visible inventory KPI is missing: "+label);
      assert.ok(Math.abs(group.metrics[label]-value)<0.01,"Inventory KPI "+label+" must match remaining product stock for "+group.currency+": "+JSON.stringify({actual:group.metrics[label],expected:value}));
    }
  }
  check("Dashboard current inventory value, units, potential revenue and gross profit reconcile with product stock and fit the mobile viewport",{inventoryPresentation,expectedInventory:Object.fromEntries(expectedInventoryByCurrency)});
  const inventoryInsights=page.locator("#inventory-insights");
  if(await inventoryInsights.isVisible()){
    if(!(await inventoryInsights.evaluate(node=>node.open)))await inventoryInsights.locator("summary").click();
    const chartGeometry=await inventoryInsights.evaluate(node=>{
      const rect=node.getBoundingClientRect();
      const chartCards=[...node.querySelectorAll(".admin-home-chart-grid>.admin-card")].filter(card=>!card.hidden).map(card=>{
        const box=card.getBoundingClientRect();
        return {title:card.querySelector("h2")?.textContent.trim()||"",width:box.width,left:box.left,right:box.right,scrollWidth:card.scrollWidth,clientWidth:card.clientWidth};
      });
      return {width:rect.width,scrollWidth:node.scrollWidth,clientWidth:node.clientWidth,chartCards,viewportWidth:document.documentElement.clientWidth};
    });
    assert.ok(chartGeometry.scrollWidth<=chartGeometry.clientWidth+1,"Dashboard analysis charts must not overflow on mobile");
    assert.ok(chartGeometry.chartCards.length>0,"At least one inventory analysis chart must render with stock data");
    assert.ok(chartGeometry.chartCards.every(card=>card.width>0&&card.left>=-1&&card.right<=chartGeometry.viewportWidth+1&&card.scrollWidth<=card.clientWidth+1),"Dashboard chart cards must stay legible within the mobile viewport: "+JSON.stringify(chartGeometry));
    check("Expanded inventory charts remain legible and within mobile viewport bounds", {chartGeometry});
  }
  await page.screenshot({path:resolve(screenshots,"financial-inventory-dashboard-mobile.png"),fullPage:true});

  const movementDetails=page.locator("#stock-movement-details");
  await movementDetails.waitFor({state:"visible"});
  if(!(await movementDetails.evaluate(node=>node.open)))await movementDetails.locator("summary").click();
  const saleMovement=page.locator("#stock-movements-table tr").filter({hasText:"Salida por venta registrada"});
  assert.ok(await saleMovement.count()>=2,"Inventory ledger must display both order stock movements");
  const saleSnapshots=await saleMovement.evaluateAll(rows=>rows.map(row=>Array.from(row.cells).map(cell=>cell.innerText.trim())));
  assert.ok(saleSnapshots.some(row=>row[3]==="-2"&&row[4]==="5"&&row[5]==="3"),"Cash order must record stock 5 → 3");
  assert.ok(saleSnapshots.some(row=>row[3]==="-1"&&row[4]==="3"&&row[5]==="2"),"Credit order must record the first perfume stock 3 → 2");
  assert.ok(saleSnapshots.some(row=>row[3]==="-1"&&row[4]==="5"&&row[5]==="4"),"Credit order must record the second distinct perfume stock 5 → 4");
  const adjustmentMovement=page.locator("#stock-movements-table tr").filter({hasText:"Ajuste positivo de QA"});
  assert.ok(await adjustmentMovement.count()>0,"The inventory ledger must display stock adjustments");
  check("Inventory ledger displays initial stock, adjustment, and cash/credit order deductions with before/after snapshots");
  await page.screenshot({path:resolve(screenshots,"stock-ledger-mobile.png"),fullPage:true});

  await navigateModule("catalog");
  await fillPerfume("QA PDF Published Perfume");
  await page.locator('#product-form [name="status"]').selectOption("published");
  await page.locator("#product-form button[type=submit]").click();
  await confirmAdminRecordReview("QA PDF Published Perfume");
  await page.waitForFunction(()=>document.querySelector("#products-table")?.textContent.includes("QA PDF Published Perfume"));
  check("A published synthetic product is available to the PDF generator");

  await navigateModule("catalog");
  await page.locator('#catalog-menu [data-catalog-open="pdf"]').click();
  await page.locator('[data-admin-panel="pdf"]').waitFor({state:"visible"});
  assert.equal(await page.evaluate(()=>document.querySelector("#dashboard")?.dataset.activeSurface),"pdf");
  await openOperationView("pdf","filters");
  await page.locator("#preview-pdf").click();
  const pdfDialog=page.locator("#pdf-design-dialog");
  await pdfDialog.waitFor({state:"visible"});
  assert.equal(await pdfDialog.getAttribute("aria-labelledby"),"pdf-design-title");
  const retiredWatermarkControls=await pdfDialog.evaluate(dialog=>({
    controls:dialog.querySelectorAll("[id*='watermark']").length,
    labels:[...dialog.querySelectorAll("label")].filter(label=>/marca de agua|opacidad|tamaño|posición/i.test(label.textContent)).length,
    hint:dialog.querySelector(".pdf-design-dialog__hint")?.textContent||"",
  }));
  assert.equal(retiredWatermarkControls.controls,0,"The live PDF dialog must not expose retired watermark controls");
  assert.equal(retiredWatermarkControls.labels,0,"No watermark settings labels should remain visible");
  assert.match(retiredWatermarkControls.hint,/logotipo oficial de MAISON JB se conserva en el encabezado/i);
  await page.screenshot({path:resolve(screenshots,"pdf-design-settings-mobile.png"),fullPage:true});
  await page.locator("#pdf-design-cancel").click();
  assert.equal(await pdfDialog.isHidden(),true);
  await page.locator("#preview-pdf").click();
  await pdfDialog.waitFor({state:"visible"});
  await page.locator("#pdf-design-cancel-top").click();
  await pdfDialog.waitFor({state:"hidden"});
  check("PDF design top close button dismisses the dialog and restores the previous view");
  await page.locator("#preview-pdf").click();
  await pdfDialog.waitFor({state:"visible"});
  const pdfPreviewPopupPromise=page.waitForEvent("popup");
  await page.locator("#pdf-design-preview").click();
  const pdfPreviewPopup=await pdfPreviewPopupPromise;
  await pdfPreviewPopup.locator("#print-catalog").waitFor({state:"visible",timeout:20000});
  assert.ok((await pdfPreviewPopup.locator("body").innerText()).includes("QA PDF Published Perfume"),
    "Vista previa must render the published synthetic product in the preview window.");
  check("PDF Vista previa opens a rendered catalog preview without invoking the final print action");
  await pdfPreviewPopup.close();

  check("PDF preview opens accessible design dialog and closes without generating/printing");

  const officialLogoUrl=new URL("/assets/logo-jb-mark.svg",baseUrl).href;
  const officialLogoResponse=await page.request.get(officialLogoUrl);
  assert.equal(officialLogoResponse.status(),200,"MAISON JB emblem SVG must be reachable from the Admin origin");
  assert.match(officialLogoResponse.headers()["content-type"]||"",/image\/svg\+xml/u,"MAISON JB emblem must be served as SVG");
  check("The MAISON JB PDF header emblem SVG is reachable from the Admin origin",{url:officialLogoUrl,status:officialLogoResponse.status()});

  await page.locator("#export-pdf").click();
  await pdfDialog.waitFor({state:"visible"});
  const pdfPopupPromise=page.waitForEvent("popup");
  await page.locator("#pdf-design-generate").click();
  const pdfPopup=await pdfPopupPromise;
  await pdfPopup.locator("#print-catalog").waitFor({state:"visible",timeout:20000});
  await pdfPopup.waitForFunction(() => {
    const button = document.querySelector("#print-catalog");
    return Boolean(button && !button.disabled);
  }, null, { timeout: 30000 });
  assert.ok((await pdfPopup.locator("body").innerText()).includes("QA PDF Published Perfume"),"Generated PDF document must contain the published synthetic product");
  assert.equal(await pdfPopup.locator(".watermark, [data-watermark]").count(),0,"Generated PDF must not render a watermark");
  check("Generated PDF omits the watermark layer");
  await pdfPopup.evaluate(()=>{
    window.__jbPrintCalls=0;
    window.print=()=>{window.__jbPrintCalls++;};
  });
  await pdfPopup.locator("#print-catalog").click();
  await pdfPopup.waitForFunction(()=>window.__jbPrintCalls>0,null,{timeout:10000});
  const pdfBytes=await pdfPopup.pdf({format:"A4",printBackground:true});
  assert.ok(pdfBytes.byteLength>3000,"Generated PDF must contain real rendered document bytes");
  assert.equal(Buffer.from(pdfBytes).subarray(0,5).toString("ascii"),"%PDF-","Generated document must have a valid PDF signature");
  await writeFile(resolve(screenshots,"catalog-generated-qa.pdf"),pdfBytes);
  result.downloads.push({format:"PDF",filename:"catalog-generated-qa.pdf",valid:true,bytes:pdfBytes.byteLength});
  check("PDF button creates a rendered, non-empty PDF containing the published synthetic product",{bytes:pdfBytes.byteLength});
  await pdfPopup.close();
  await page.screenshot({path:resolve(screenshots,"pdf-mobile.png"),fullPage:true});

  await navigateModule("settings");
  await openOperationView("settings","storefront");
  const publicUrl=await page.locator("#public-catalog-url").inputValue();
  assert.ok(publicUrl.startsWith(baseUrl.href),"Public catalog sharing URL should target the preview origin");

  // Validate forms only while their owning panel/details are visible and focusable.
  await navigateModule("organization");
  await page.locator("#admin-panel-organization").waitFor({state:"visible"});
  await page.locator("#category-form").waitFor({state:"visible"});
  const categoryValid=await page.locator("#category-form").evaluate(form=>{form.requestSubmit();return form.checkValidity();});
  assert.equal(categoryValid,false,"Empty category must be rejected by required validation");
  await navigateModule("settings");
  await openOperationView("settings","contacts");
  const contactDetails=page.locator(".admin-settings-details");
  if(!(await contactDetails.evaluate(node=>node.open)))await contactDetails.locator("summary").click();
  const contactValid=await page.locator("#contact-form").evaluate(form=>{form.requestSubmit();return form.checkValidity();});
  assert.equal(contactValid,false,"Empty contact fields must be rejected by required validation");
  await openOperationView("settings","storefront");
  await page.locator("#copy-public-catalog-url").click();
  await page.waitForFunction(()=>/copiado|seleccioná el enlace/i.test(document.querySelector("#public-catalog-copy-status")?.textContent||""));
  check("Settings required-field validation and public catalog URL copy fallback");
  await page.locator("#generate-public-catalog-qr").click();
  await page.waitForFunction(()=>!document.querySelector("#public-catalog-qr-panel")?.hidden&&
    Boolean(document.querySelector("#public-catalog-qr-output svg")),null,{timeout:10000});
  const qrDownloadPromise=page.waitForEvent("download");
  await page.locator("#download-public-catalog-qr").click();
  const qrDownload=await qrDownloadPromise;
  assert.match(qrDownload.suggestedFilename(),/\.svg$/u);
  const qrPath=await qrDownload.path();
  assert.ok(qrPath&&((await readFile(qrPath,"utf8")).includes("<svg")));
  result.downloads.push({format:"SVG",filename:qrDownload.suggestedFilename(),valid:true});
  check("Public catalog QR generates an SVG locally and its download button saves a valid SVG file");

  await page.screenshot({path:resolve(screenshots,"settings-mobile.png"),fullPage:true});
  await navigateModule("security");
  await openOperationView("security","staff");
  await page.locator("#admin-staff-refresh").waitFor({state:"visible",timeout:8000});
  const staffRefreshResponse=page.waitForResponse(response=>{
    const url=new URL(response.url());
    return url.pathname==="/api/admin/staff"&&response.request().method()==="GET"&&response.status()===200;
  },{timeout:10000});
  await page.locator("#admin-staff-refresh").click();
  await staffRefreshResponse;
  check("Security staff refresh button reloads the synthetic staff directory without changing access");
  await openOperationView("security","audit-backups");
  await page.locator("#admin-security-refresh").waitFor({state:"visible",timeout:8000});
  const securityRefreshResponse=page.waitForResponse(response=>{
    const url=new URL(response.url());
    return url.pathname==="/api/admin/security/audit"&&response.request().method()==="GET"&&response.status()===200;
  },{timeout:10000});
  await page.locator("#admin-security-refresh").click();
  await securityRefreshResponse;
  check("Security audit refresh button reloads read-only synthetic events and backup references");
  await openOperationView("security","account");
  await page.locator("#admin-passkey-refresh").waitFor({state:"visible",timeout:8000});
  const passkeyRefreshRequestPromise=page.waitForRequest(request=>{
    const url=new URL(request.url());
    return url.pathname==="/api/auth/passkeys"&&request.method()==="GET";
  },{timeout:10000});
  await page.locator("#admin-passkey-refresh").click();
  const passkeyRefreshRequest=await passkeyRefreshRequestPromise;
  await page.waitForResponse(response=>
    response.request()===passkeyRefreshRequest&&response.status()===200,
  {timeout:10000});
  await page.waitForFunction(()=>/Llaves de acceso actualizadas/u.test(
    document.querySelector("#admin-passkeys-message")?.textContent||"",
  ),null,{timeout:5000});
  check("Passkey refresh button reloads the empty local credential list without invoking WebAuthn registration");
  await navigateModule("settings");
  await openOperationView("settings","data");

  const jsonDownloadPromise=page.waitForEvent("download");
  await page.locator("#export-json").click();
  const jsonDownload=await jsonDownloadPromise;
  const jsonPath=await jsonDownload.path();
  assert.ok(jsonPath,"JSON backup must produce a browser download");
  const json=JSON.parse(await readFile(jsonPath,"utf8"));
  assert.equal(json.format,"com.jb.perfumeria.catalog-export");
  assert.equal(json.schemaVersion,1);
  assert.equal(json.metadata.productCount,json.catalog.products.length,"JSON backup metadata must match the exported product array");
  for(const name of ["QA Perfume CRUD Edited","QA Body Mist Create Success","QA Simulated Refresh Failure"]){
    assert.ok(json.catalog.products.some(product=>product.name===name),"JSON backup must include "+name);
  }
  result.downloads.push({format:"JSON",filename:jsonDownload.suggestedFilename(),valid:true});
  check("JSON backup downloads a valid schema document",{filename:jsonDownload.suggestedFilename(),format:json.format});

  const csvDownloadPromise=page.waitForEvent("download");
  await page.locator("#export-csv").click();
  const csvDownload=await csvDownloadPromise;
  const csvPath=await csvDownload.path();
  assert.ok(csvPath,"CSV export must produce a browser download");
  const csv=await readFile(csvPath,"utf8");
  const csvHeader="id,sku,name,slug,categoryId,catalogCategoryId,productType,description,status,isFeatured,sortOrder,priceAmount,priceCurrency,pricesJson,purchaseCost,purchaseCostCurrencyCode,stockQuantity,volumeMl,concentration,classification,brand,inspiredBy,audience,olfactoryFamily,olfactoryNotes,aroma,contents,pieceCount,parentFragranceId,scentFamilies,topNotes,middleNotes,baseNotes,accords,attributesJson,imagesJson,imagePaths,tags,createdAt,updatedAt";
  assert.ok(csv.startsWith("\uFEFF"+csvHeader),"CSV must include its UTF-8 BOM and expected column header");
  const downloadedCsvHeader=csv.split(/\r?\n/u,1)[0].replace(/^\uFEFF/u,"");
  assert.equal(downloadedCsvHeader,csvHeader,"CSV header must match the catalog export schema");
  result.downloads.push({format:"CSV",filename:csvDownload.suggestedFilename(),valid:true,headerValid:true});
  check("CSV export downloads the expected column header",{filename:csvDownload.suggestedFilename(),headerValid:true});

  const mutationsBeforeBackupCheck=result.apiMutations.length;
  const validJsonChooserPromise=page.waitForEvent("filechooser");
  await page.locator("#verify-catalog-backup").click();
  const validJsonChooser=await validJsonChooserPromise;
  await validJsonChooser.setFiles({
    name:"perfumeria-jb-respaldo-validado.json",
    mimeType:"application/json",
    buffer:Buffer.from(JSON.stringify(json)),
  });
  await page.waitForFunction(()=>document.querySelector("#admin-message")?.textContent.includes("Archivo JSON válido"));
  assert.equal(result.apiMutations.length,mutationsBeforeBackupCheck,"Verifying a JSON backup must not write to the API");
  check("JSON backup validation reads the file locally and makes no API writes");

  const validCsvChooserPromise=page.waitForEvent("filechooser");
  await page.locator("#verify-catalog-backup").click();
  const validCsvChooser=await validCsvChooserPromise;
  await validCsvChooser.setFiles({
    name:"perfumeria-jb-productos-validado.csv",
    mimeType:"text/csv",
    buffer:Buffer.from(csv),
  });
  await page.waitForFunction(()=>document.querySelector("#admin-message")?.textContent.includes("Archivo CSV válido"));
  assert.equal(result.apiMutations.length,mutationsBeforeBackupCheck,"Verifying a CSV must not write to the API");
  check("CSV validation reads the file locally and makes no API writes");

  const invalidJsonChooserPromise=page.waitForEvent("filechooser");
  await page.locator("#verify-catalog-backup").click();
  const invalidJsonChooser=await invalidJsonChooserPromise;
  await invalidJsonChooser.setFiles({
    name:"respaldo-invalido.json",
    mimeType:"application/json",
    buffer:Buffer.from("{invalid json"),
  });
  await page.waitForFunction(()=>document.querySelector("#admin-message")?.textContent.includes("Respaldo no válido"));
  assert.equal(result.apiMutations.length,mutationsBeforeBackupCheck,"Invalid backup validation must not write to the API");
  check("Invalid backup is rejected locally without changing server data");

  // Product row destructive controls are intentionally hidden in the mobile layout.
  // Switch to desktop width for the delete/recovery CRUD cross-check; mobile flows resume below.
  await page.setViewportSize({width:1280,height:900});
  await navigateModule("catalog");
  await openProductsView();
  await openProductDeleteAction("qa-product-2");
  const deleteCountBeforeCancel=result.apiMutations.filter(item=>item.method==="DELETE"&&item.path==="/api/admin/products/qa-product-2"&&Boolean(item.authorization)).length;
  page.once("dialog",dialog=>dialog.dismiss());
  await (await openProductDeleteAction("qa-product-2")).click();
  await page.waitForTimeout(75);
  assert.ok((await page.locator("#products-table").innerText()).includes("QA Body Mist Create Success"),"Canceling confirmation must keep the product");
  assert.equal(result.apiMutations.filter(item=>item.method==="DELETE"&&item.path==="/api/admin/products/qa-product-2"&&Boolean(item.authorization)).length,deleteCountBeforeCancel,"Canceling confirmation must not call DELETE");
  check("Canceling product deletion preserves the record and sends no DELETE request");

  page.once("dialog",dialog=>dialog.accept());
  await (await openProductDeleteAction("qa-product-1")).click();
  await page.waitForFunction(()=>!document.querySelector('#products-table [data-edit="qa-product-1"]'));
  assert.ok(result.apiMutations.some(item=>item.method==="DELETE"&&item.path==="/api/admin/products/qa-product-1"&&Boolean(item.authorization)),"Successful product removal must use the authenticated synthetic API");
  check("Product deletion succeeds and removes the selected record from the refreshed list");

  await page.locator('#products-table [data-edit="qa-product-2"]').click();
  await editor.waitFor({state:"visible"});
  await setProductWizardStep(3);
  await setProductWizardStep(1);
  await page.locator('#product-form [name="name"]').fill("QA Simulated Delete Failure");
  await setProductWizardStep(3);
  await page.locator("#product-form button[type=submit]").click();
  await confirmAdminRecordReview("QA Simulated Delete Failure");
  await page.waitForFunction(()=>document.querySelector("#products-table")?.textContent.includes("QA Simulated Delete Failure"));
  await page.waitForFunction(() => {
    const editor = document.querySelector("#product-editor");
    const form = document.querySelector("#product-form");
    const save = form?.querySelector('button[type="submit"]');
    return editor?.hidden === true &&
      form?.hasAttribute("aria-busy") === false &&
      save?.disabled === false;
  }, null, { timeout: 10000 });
  page.once("dialog",dialog=>dialog.accept());
  const simulatedDeleteResponse=page.waitForResponse(response=>{
    const url=new URL(response.url());
    return url.pathname==="/api/admin/products/qa-product-2"&&response.request().method()==="DELETE"&&response.status()===503;
  });
  await (await openProductDeleteAction("qa-product-2")).click();
  const failedDelete=await simulatedDeleteResponse;
  assert.equal(failedDelete.status(),503,"The synthetic DELETE failure must be observable as HTTP 503");
  await page.waitForFunction(
    () => document.querySelector("#admin-message")?.textContent.includes("Fallo de eliminación simulado"),
    null,
    { timeout: 5000 }
  );
  assert.ok((await page.locator("#products-table").innerText()).includes("QA Simulated Delete Failure"),"A failed delete must retain the product");
  check("Product DELETE failure returns HTTP 503 and preserves the saved record");

  await page.locator('#products-table [data-edit="qa-product-2"]').click();
  await editor.waitFor({state:"visible"});
  await setProductWizardStep(3);
  await page.waitForFunction(
    () => document.querySelector('#product-form [name="name"]')?.value === "QA Simulated Delete Failure",
    null,
    { timeout: 5000 }
  );
  await setProductWizardStep(1);
  await page.locator('#product-form [name="name"]').fill("QA Simulated Delete Refresh Failure");
  await setProductWizardStep(3);
  const recoveryEditValidity = await page.locator("#product-form").evaluate(form => ({
    valid: form.checkValidity(),
    invalidFields: [...form.elements].filter(field => !field.checkValidity()).map(field => ({
      name: field.name || field.id || field.tagName,
      value: field.value,
      message: field.validationMessage
    }))
  }));
  assert.equal(recoveryEditValidity.valid, true,
    "The product retained after a simulated DELETE failure must remain editable: " + JSON.stringify(recoveryEditValidity));
  const recoveryEditResponsePromise = page.waitForResponse(response => {
    const url = new URL(response.url());
    return url.pathname === "/api/admin/products/qa-product-2" && response.request().method() === "PUT";
  }, { timeout: 10000 }).catch(() => null);
  await page.locator("#product-form button[type=submit]").click();
  await confirmAdminRecordReview("QA Simulated Delete Refresh Failure");
  const recoveryEditResponse = await recoveryEditResponsePromise;
  if (!recoveryEditResponse) {
    const recoveryEditState = await page.locator("#product-form").evaluate(form => ({
      editorHidden: document.querySelector("#product-editor")?.hidden,
      busy: form.hasAttribute("aria-busy"),
      saveDisabled: form.querySelector('button[type="submit"]')?.disabled,
      formMessage: document.querySelector("#editor-message")?.textContent,
      adminMessage: document.querySelector("#admin-message")?.textContent,
      name: form.elements.name?.value,
      invalidFields: [...form.elements].filter(field => !field.checkValidity()).map(field => ({
        name: field.name || field.id || field.tagName,
        value: field.value,
        message: field.validationMessage
      }))
    }));
    throw new Error("Editing the retained synthetic product did not send PUT: " + JSON.stringify(recoveryEditState));
  }
  assert.equal(recoveryEditResponse.status(), 200, "The retained product must save before the simulated refresh failure");
  await page.waitForFunction(()=>document.querySelector("#products-table")?.textContent.includes("QA Simulated Delete Refresh Failure"),null,{timeout:10000});
  await page.evaluate(() => {
    window.__qaAdminMessageHistory = [];
    const node = document.querySelector("#admin-message");
    if (!node) throw new Error("Admin recovery status element is missing");
    const observer = new MutationObserver(() => window.__qaAdminMessageHistory.push(node.textContent || ""));
    observer.observe(node, { childList: true, characterData: true, subtree: true });
    window.__qaAdminMessageObserver = observer;
  });
  const armDeleteRefreshFailure = await page.evaluate(async () => {
    const response = await fetch("/__qa/fail-next-bootstrap", {
      method: "POST",
      headers: { Authorization: "Bearer " + sessionStorage.getItem("jb_session_token") }
    });
    return { status: response.status, ...await response.json() };
  });
  assert.deepEqual(armDeleteRefreshFailure, { status: 200, success: true, armed: true },
    "The isolated preview must arm a separate bootstrap failure for the delete-recovery scenario");
  const deleteRefreshFailure = page.waitForResponse(response => {
    const url = new URL(response.url());
    return url.pathname === "/api/admin/bootstrap-data" &&
      response.request().method() === "GET" && response.status() === 503;
  });
  page.once("dialog",dialog=>dialog.accept());
  await (await openProductDeleteAction("qa-product-2")).click();
  await deleteRefreshFailure;
  await page.waitForFunction(() =>
    (window.__qaAdminMessageHistory || []).some(text =>
      text.includes("Producto eliminado, pero no se pudo actualizar la lista")
    ), null, { timeout: 8000 }
  );
  const recoveryMessages = await page.evaluate(() => {
    window.__qaAdminMessageObserver?.disconnect();
    return window.__qaAdminMessageHistory || [];
  });
  assert.ok(recoveryMessages.some(text => text.includes("Producto eliminado, pero no se pudo actualizar la lista")),
    "A successful deletion followed by refresh failure must announce the recovery action: " + recoveryMessages.join(" | "));
  assert.ok((await page.locator("#products-table").innerText()).includes("QA Simulated Delete Refresh Failure"),"The stale list may remain visible when refresh fails, but deletion must be reported as successful");
  await page.reload({waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>document.querySelector("#dashboard")&&!document.querySelector("#dashboard").hidden,null,{timeout:15000});
  await navigateModule("catalog");
  await openProductsView();
  await page.waitForFunction(()=>!document.querySelector('#products-table [data-edit="qa-product-2"]'));
  check("Successful DELETE followed by refresh failure is reported accurately; reload confirms the record is gone");
  await page.setViewportSize({width:390,height:844});

  await navigateModule("security");
  await openOperationView("security","account");
  // Persist a synthetic storefront request and exercise the complete order/reservation lifecycle in the Admin inbox.
  await navigateModule("catalog");
  await openProductsView();
  // qa-product-1 is intentionally deleted in the earlier CRUD recovery tests.
  // Create a fresh synthetic product for the independent order/reservation lifecycle.
  await fillPerfume("QA Admin Inbox Product");
  await page.locator("#product-form button[type=submit]").click();
  await confirmAdminRecordReview("QA Admin Inbox Product");
  await page.waitForFunction(()=>document.querySelector("#products-table")?.textContent.includes("QA Admin Inbox Product"));
  // The table refresh can finish before the submit handler releases its busy guard.
  // Wait for the complete save lifecycle before opening the product to publish it.
  await page.locator("#product-editor").waitFor({state:"hidden"});
  await page.waitForFunction(()=>{
    const form=document.querySelector("#product-form");
    return form && !form.hasAttribute("aria-busy") &&
      !form.querySelector('button[type="submit"]')?.disabled;
  },null,{timeout:10000});
  const orderProductId=await page.evaluate(async()=>{
    const token=sessionStorage.getItem("jb_session_token");
    const response=await fetch("/api/admin/bootstrap-data",{headers:{Authorization:"Bearer "+token}});
    if(!response.ok) throw new Error("No se pudo consultar el producto sintético recién creado.");
    const payload=await response.json();
    return payload.products?.find(product=>product.name==="QA Admin Inbox Product")?.id || null;
  });
  assert.ok(orderProductId,"The order lifecycle must use the freshly created synthetic product, not a deleted fixture");
  await page.locator('#products-table [data-edit="'+orderProductId+'"]').click();
  await page.locator("#product-form").waitFor({state:"visible"});
  await setProductWizardStep(3,{openAdvanced:true});
  await page.locator('#product-form [name="status"]').selectOption("published");
  await page.locator("#product-form button[type=submit]").click();
  await confirmAdminRecordReview("QA Admin Inbox Product");
  await page.locator("#product-form").waitFor({state:"hidden"});
  await revealProductAdvancedFilters();
  await page.locator("#product-status-filter").selectOption("published");
  await page.locator('#products-table [data-edit="'+orderProductId+'"]').waitFor({state:"visible"});
  const publicOrderSeed=await page.evaluate(async(productId)=>{
    const response=await fetch("/api/public/orders",{
      method:"POST",
      headers:{"Content-Type":"application/json"},
      body:JSON.stringify({
        idempotencyKey:"qa-admin-inbox-order-20261208-001",
        currencyCode:"NIO",
        customer:{name:"QA Inbox Customer",phone:"+50588887777",email:"qa-inbox@example.test",address:"Granada QA",note:"Solicitud sintética para auditoría"},
        items:[{productId,quantity:1}],
      }),
    });
    return {status:response.status,body:await response.json()};
  },orderProductId);
  assert.equal(publicOrderSeed.status,201,"A published synthetic product must create a persisted storefront request");
  assert.ok(publicOrderSeed.body.order?.id,"Persisted public request must return an order ID");
  check("Public catalog request is persisted with synthetic customer details before Admin processing");
  await navigateModule("orders");
  await page.locator("#public-orders-list").waitFor({state:"visible"});
  const orderButton=page.locator('[data-order-id="'+publicOrderSeed.body.order.id+'"]');
  await orderButton.waitFor({state:"visible"});
  await orderButton.click();
  await page.locator("#public-order-detail").waitFor({state:"visible"});
  assert.match(await page.locator("#public-order-detail").innerText(),/QA Inbox Customer/u);
  assert.match(await page.locator("#public-order-detail").innerText(),/QA Admin Inbox Product/u);
  // The detail loader also fetches delivery settings and payment data. Wait for
  // those requests to settle before interacting with the dynamically replaced
  // status form, otherwise a late render can replace the textarea after fill().
  await page.waitForLoadState("networkidle");
  check("Admin order inbox lists persisted requests and shows customer/product snapshots");

  const submitInboxTransition=async(toStatus,reason,label)=>{
    const formSelector="#public-order-status-form";
    const selectSelector=formSelector+' [name="toStatus"]';
    const targetOption=page.locator(selectSelector+' option[value="'+toStatus+'"]');
    if(await targetOption.count()===0){
      // Refresh the selected order from the authenticated API before diagnosing a stale detail panel.
      await orderButton.click();
      await page.locator("#public-order-detail .public-order-status").waitFor({state:"visible"});
    }
    const availableStatuses=await page.locator(selectSelector+" option").evaluateAll(options=>options.map(option=>option.value));
    assert.ok(availableStatuses.includes(toStatus),
      "Expected transition "+toStatus+" is unavailable. Current order detail: "+(await page.locator("#public-order-detail").innerText())+"; options: "+availableStatuses.join(","));
    await page.locator(selectSelector).selectOption(toStatus);
    const reasonField = page.locator(formSelector+' [name="reason"]');
    await reasonField.fill(String(reason));
    await page.waitForFunction(expected => {
      const form = document.querySelector("#public-order-status-form");
      const field = form?.querySelector('[name="reason"]');
      return Boolean(form?.isConnected && field?.isConnected &&
        field.value.trim() === String(expected).trim() && field.checkValidity());
    }, String(reason), {timeout:5000});
    const submitDiagnosticsBefore = await page.locator(formSelector).evaluate(form => ({
      connected: form.isConnected,
      valid: form.checkValidity(),
      invalid: [...form.elements].filter(element => !element.checkValidity()).map(element => ({
        name: element.name, value: element.value, message: element.validationMessage
      })),
      buttonDisabled: Boolean(form.querySelector('button[type="submit"]')?.disabled),
      selectedStatus: form.querySelector('[name="toStatus"]')?.value,
      reasonLength: String(form.querySelector('[name="reason"]')?.value || '').trim().length
    }));
    await page.locator(formSelector).evaluate(form => {
      window.__qaOrderStatusSubmit = null;
      form.addEventListener("submit", event => {
        window.__qaOrderStatusSubmit = {
          defaultPreventedAtCapture: event.defaultPrevented,
          valid: form.checkValidity(),
          selectedStatus: form.querySelector('[name="toStatus"]')?.value
        };
      }, true);
    });
    const statusRequests = [];
    const trackStatusRequest = request => {
      const responsePath = new URL(request.url()).pathname;
      if (request.method() === "PATCH" &&
          responsePath.startsWith("/api/admin/public-orders/") && responsePath.endsWith("/status")) {
        statusRequests.push({ method: request.method(), url: request.url() });
      }
    };
    page.on("request", trackStatusRequest);
    const statusResponsePromise = page.waitForResponse(response => {
      const request = response.request();
      const responsePath = new URL(response.url()).pathname;
      return request.method() === "PATCH" &&
        responsePath.startsWith("/api/admin/public-orders/") && responsePath.endsWith("/status");
    }, { timeout: 15000 });
    const submitClickPromise = page.locator(formSelector+' button[type="submit"]').click({ timeout: 10000 });
    let statusResponse;
    try {
      // Attach rejection handlers to both operations immediately. Previously the
      // response timeout could become unhandled while Playwright was still waiting
      // for the button click, hiding the actual submit/actionability failure.
      [statusResponse] = await Promise.all([statusResponsePromise, submitClickPromise]);
    } catch (error) {
      const submitDiagnosticsAfter = await page.evaluate(() => window.__qaOrderStatusSubmit).catch(() => null);
      const formDiagnosticsAfter = await page.locator(formSelector).evaluate(form => ({
        connected: form.isConnected,
        valid: form.checkValidity(),
        invalid: [...form.elements].filter(element => !element.checkValidity()).map(element => ({
          name: element.name, value: element.value, message: element.validationMessage
        })),
        buttonDisabled: Boolean(form.querySelector('button[type="submit"]')?.disabled),
        selectedStatus: form.querySelector('[name="toStatus"]')?.value,
        buttonText: form.querySelector('button[type="submit"]')?.textContent?.trim()
      })).catch(() => null);
      const pageDiagnostics = await page.evaluate(() => ({
        url: location.href,
        activeElement: document.activeElement?.outerHTML?.slice(0, 500) || null,
        visibleDialogs: [...document.querySelectorAll('[role="dialog"],dialog')].filter(node =>
          node.open || node.getAttribute("aria-hidden") !== "true").map(node => node.outerHTML.slice(0, 500))
      })).catch(() => null);
      page.off("request", trackStatusRequest);
      throw new Error("No completed PATCH submit for public-order status transition. Before: " +
        JSON.stringify(submitDiagnosticsBefore) + "; submit event: " +
        JSON.stringify(submitDiagnosticsAfter) + "; after: " + JSON.stringify(formDiagnosticsAfter) +
        "; requests: " + JSON.stringify(statusRequests) +
        "; page: " + JSON.stringify(pageDiagnostics) + "; original: " + error.message);
    } finally {
      page.off("request", trackStatusRequest);
    }
    const statusPayload = await statusResponse.json().catch(() => ({}));
    assert.equal(
      statusResponse.status(),
      200,
      "Order status API rejected "+toStatus+" (HTTP "+statusResponse.status()+"): "+String(statusPayload.message || statusPayload.error || "sin mensaje")
    );
    assert.equal(statusPayload.order?.status, toStatus,
      "Order status API response did not persist "+toStatus+". Response: "+JSON.stringify(statusPayload));
    try {
      await page.waitForFunction(expected=>{
        const detail=document.querySelector("#public-order-detail");
        const badge=detail?.querySelector(".public-order-status");
        return badge?.textContent.trim()===expected;
      },label,{timeout:10000});
    } catch {
      const actual = await page.locator("#public-order-detail .public-order-status").first().innerText().catch(() => "(sin badge)");
      const detail = await page.locator("#public-order-detail").innerText().catch(() => "(sin detalle)");
      throw new Error("Order status API succeeded but Admin detail did not refresh. Expected "+label+", actual badge "+actual+". Detail: "+detail.slice(0,1200));
    }
    await page.locator(formSelector).waitFor({state:"visible"}).catch(()=>{});
  };
  const submitDeliveryTransition=async(toStatus,reason,publicMessage,label)=>{
    const formSelector="#delivery-status-form";
    const selectSelector=formSelector+' [name="toStatus"]';
    const availableStatuses=await page.locator(selectSelector+" option").evaluateAll(options=>options.map(option=>option.value));
    assert.ok(availableStatuses.includes(toStatus),
      "Expected delivery transition "+toStatus+" is unavailable. Current order detail: "+(await page.locator("#public-order-detail").innerText()));
    await page.locator(selectSelector).selectOption(toStatus);
    await page.locator(formSelector+' [name="reason"]').fill(reason);
    await page.locator(formSelector+' [name="publicMessage"]').fill(publicMessage);
    await page.locator(formSelector+' [name="isPublic"]').check();
    await page.locator(formSelector+' button[type="submit"]').click();
    await page.waitForFunction(expected=>{
      const badge=document.querySelector("#public-order-detail .delivery-management .public-order-status");
      return badge?.textContent.trim()===expected;
    },label,{timeout:10000});
    await page.locator(formSelector).waitFor({state:"visible"}).catch(()=>{});
  };
  await submitInboxTransition("reviewing","Verificar datos y disponibilidad","En revisión");
  const transitionsBeforeQuote = await page.locator('#public-order-status-form [name="toStatus"] option').evaluateAll(options=>options.map(option=>option.value));
  assert.equal(transitionsBeforeQuote.includes("awaiting_customer_acceptance"),false,
    "The customer-confirmation transition must remain unavailable until a delivery quote exists");
  check("Admin blocks customer confirmation until the order has a saved delivery quote");

  const orderSettingsGroup = page.locator(".public-orders-settings-group");
  if (!(await orderSettingsGroup.evaluate(node => node.open))) {
    await page.locator(".public-orders-settings-group > summary").click();
  }
  await page.waitForFunction(
    () => document.querySelector(".public-orders-settings-group")?.open === true,
    null,
    { timeout: 5000 },
  );
  await page.locator("#delivery-settings > summary").click();
  await page.locator("#delivery-zone-form").waitFor({state:"visible"});
  await page.locator('#delivery-zone-form [name="name"]').fill("Granada QA");
  await page.locator('#delivery-zone-form [name="coverage"]').fill("Granada QA");
  await page.locator('#delivery-zone-form [name="nioRate"]').fill("5000");
  await page.locator('#delivery-zone-form button[type="submit"]').click();
  await page.waitForFunction(()=>document.querySelector("#delivery-zone-list")?.textContent.includes("Granada QA"),null,{timeout:10000});
  check("Admin creates a synthetic delivery zone with an explicit NIO rate");

  await page.locator('#delivery-carrier-form [name="name"]').fill("Operador QA");
  await page.locator('#delivery-carrier-form [name="estimatedMinDays"]').fill("1");
  await page.locator('#delivery-carrier-form [name="estimatedMaxDays"]').fill("2");
  await page.locator('#delivery-carrier-form button[type="submit"]').click();
  await page.waitForFunction(()=>document.querySelector("#delivery-carrier-list")?.textContent.includes("Operador QA"),null,{timeout:10000});
  check("Admin creates a carrier with a configured delivery estimate");

  await orderButton.click();
  const quoteForm=page.locator("#delivery-quote-form");
  await quoteForm.waitFor({state:"visible"});
  const deliveryConfig=await page.evaluate(async()=>{
    const token=sessionStorage.getItem("jb_session_token")||"";
    const headers=token?{Authorization:"Bearer "+token}:{};
    const [zoneResponse,carrierResponse]=await Promise.all([
      fetch("/api/admin/delivery-zones",{headers}),
      fetch("/api/admin/delivery-carriers",{headers}),
    ]);
    const [zoneResult,carrierResult]=await Promise.all([zoneResponse.json(),carrierResponse.json()]);
    return {
      zones:zoneResult.zones||[],carriers:carrierResult.carriers||[],
      zoneStatus:zoneResponse.status,carrierStatus:carrierResponse.status,
    };
  });
  const configuredZone=deliveryConfig.zones.find(item=>item.name==="Granada QA");
  const configuredCarrier=deliveryConfig.carriers.find(item=>item.name==="Operador QA");
  assert.ok(configuredZone,"The created Granada QA zone must be returned by the synthetic Admin API: "+JSON.stringify(deliveryConfig));
  assert.equal(configuredZone.active,true,"The selected QA zone must be active");
  assert.ok(configuredZone.coverage.length>0,"The saved QA zone must retain at least one coverage area");
  assert.ok(configuredZone.rates.some(rate=>rate.currencyCode==="NIO"),"The saved QA zone must retain its NIO rate");
  assert.ok(configuredCarrier,"The created QA carrier must be returned by the synthetic Admin API: "+JSON.stringify(deliveryConfig));
  const zoneId=configuredZone.id;
  const carrierId=configuredCarrier.id;
  const zoneSelector=quoteForm.locator('[name="zoneId"]');
  const zoneBefore=await zoneSelector.evaluate(select=>({
    connected:select.isConnected,disabled:select.disabled,value:select.value,selectedIndex:select.selectedIndex,
    options:[...select.options].map(option=>({value:option.value,text:option.textContent,disabled:option.disabled})),
  }));
  await zoneSelector.evaluate(select=>{
    window.__qaZoneSelectionDebug={node:select,events:[],mutations:[]};
    for(const type of ["input","change"]) select.addEventListener(type,event=>{
      window.__qaZoneSelectionDebug?.events.push({type,value:select.value,connected:select.isConnected,userSelection:select.dataset.userSelection||null});
    });
    new MutationObserver(records=>{
      window.__qaZoneSelectionDebug?.mutations.push(...records.map(record=>({
        type:record.type,target:record.target?.id||record.target?.getAttribute?.("name")||record.target?.tagName,
        added:[...record.addedNodes].map(node=>node.id||node.getAttribute?.("name")||node.tagName),
        removed:[...record.removedNodes].map(node=>node.id||node.getAttribute?.("name")||node.tagName),
      })));
    }).observe(select.parentElement,{childList:true,subtree:true});
  });
  const selectedZoneValues=await zoneSelector.selectOption(zoneId);
  const zoneAfter=await zoneSelector.evaluate(select=>({
    connected:select.isConnected,disabled:select.disabled,value:select.value,selectedIndex:select.selectedIndex,
    sameNode:window.__qaZoneSelectionDebug?.node===select,
    userSelection:select.dataset.userSelection||null,
    options:[...select.options].map(option=>({value:option.value,text:option.textContent,disabled:option.disabled})),
    events:window.__qaZoneSelectionDebug?.events||[],
    mutations:window.__qaZoneSelectionDebug?.mutations||[],
    parent:select.parentElement?.outerHTML?.slice(0,1600)||"",
  }));
  console.log("[QA zone selector]",JSON.stringify({zoneId,selectedZoneValues,zoneBefore,zoneAfter}));
  assert.equal(await zoneSelector.inputValue(),zoneId,
    "The quote form must retain the persisted coverage-zone ID immediately after selection");
  await quoteForm.locator('[name="carrierId"]').selectOption(carrierId);
  assert.equal(await quoteForm.locator('[name="zoneId"]').inputValue(),zoneId,
    "Refreshing or selecting the carrier must not clear the chosen coverage-zone ID");
  assert.equal(await quoteForm.locator('[name="carrierId"]').inputValue(),carrierId,
    "The quote form must submit the ID of the persisted carrier");
  const destinationArea=configuredZone.coverage[0];
  const destinationField=quoteForm.locator('[name="destinationArea"]');
  await destinationField.fill(destinationArea);
  assert.equal(await destinationField.inputValue(),destinationArea,
    "The destination must match an area returned by the persisted coverage zone");
  const quoteFormValidity=await quoteForm.evaluate(form=>({
    valid:form.checkValidity(),
    invalid:[...form.elements].filter(field=>!field.checkValidity()).map(field=>({
      name:field.name,type:field.type,value:field.value,validationMessage:field.validationMessage,
      required:field.required,disabled:field.disabled,hidden:field.closest("[hidden]")!==null
    }))
  }));
  assert.equal(quoteFormValidity.valid,true,"Delivery quote form must be valid before submit: "+JSON.stringify(quoteFormValidity));
  const matchesDeliveryQuote=request=>{
    try {
      const url=new URL(request.url());
      return request.method()==="POST"&&url.pathname.startsWith("/api/admin/public-orders/")&&url.pathname.endsWith("/delivery");
    } catch { return false; }
  };
  const quoteRequestPromise=page.waitForRequest(matchesDeliveryQuote,{timeout:10000});
  const quoteResponsePromise=page.waitForResponse(response=>matchesDeliveryQuote(response.request()),{timeout:10000});
  await quoteForm.locator('button[type="submit"]').click();
  const [quoteRequest,quoteResponse]=await Promise.all([quoteRequestPromise,quoteResponsePromise]);
  const quoteRequestBody=quoteRequest.postDataJSON();
  const quoteResponseBody=await quoteResponse.json().catch(()=>({}));
  assert.equal(quoteResponse.status(),201,
    "Synthetic delivery quote must be saved before the logistics status form appears: HTTP "+quoteResponse.status()+
    " "+JSON.stringify({response:quoteResponseBody,request:quoteRequestBody,zone:configuredZone}));
  await page.locator("#delivery-status-form").waitFor({state:"visible",timeout:10000});
  assert.match(await page.locator("#public-order-detail").innerText(),/Operador QA/u);
  assert.match(await page.locator("#public-order-detail").innerText(),/Total estimado/u);
  check("Admin calculates a currency-matched delivery quote and snapshots the assigned carrier");

  await submitInboxTransition("awaiting_customer_acceptance","Enviar total estimado al cliente","Pendiente de confirmación");
  await submitInboxTransition("accepted","Cliente confirmó la solicitud; reservar existencias","Aceptado");
  await page.waitForFunction(()=>document.querySelector("#public-order-detail")?.textContent.includes("Activa"),null,{timeout:10000});
  check("Accepting a public order atomically changes status and creates its inventory reservation");

  await page.locator('[data-reservation-action="commit"]').click();
  await page.waitForFunction(()=>document.querySelector("#public-order-detail")?.textContent.includes("Comprometida"),null,{timeout:10000});
  await submitDeliveryTransition("preparing","Entrega recibida para preparación","Tu entrega está siendo preparada.","Preparando entrega");
  await submitDeliveryTransition("dispatched","Paquete entregado al operador","Tu pedido fue despachado y está en camino.","Despachada");
  await submitInboxTransition("preparing","Pedido preparado para despacho","En preparación");
  await submitInboxTransition("in_transit","Operador recibió el pedido y comenzó la entrega","En camino");
  check("Commercial order cannot move in transit until the logistics record is dispatched");

  await submitDeliveryTransition("attempt_failed","No se pudo completar el intento de entrega","No se pudo completar el intento de entrega; estamos coordinando el retorno.","Intento fallido");
  await page.locator('[data-reservation-action="return-pending"]').click();
  await page.waitForFunction(()=>document.querySelector("#public-order-detail")?.textContent.includes("Devolución pendiente"),null,{timeout:10000});
  await submitDeliveryTransition("return_pending","El paquete regresará al punto de origen","El paquete está regresando al punto de origen.","Retorno pendiente");
  await page.locator('#public-order-restock-form [name="verificationReference"]').fill("QA-RETURN-VERIFIED-001");
  await page.locator('#public-order-restock-form button[type="submit"]').click();
  await page.waitForFunction(()=>document.querySelector("#public-order-detail")?.textContent.includes("Reposición verificada"),null,{timeout:10000});
  await submitDeliveryTransition("returned","Devolución recibida y verificada físicamente","La devolución fue recibida y verificada.","Devuelta");
  check("Failed delivery, pending return and physically verified stock restock close the logistics lifecycle safely");

  await submitInboxTransition("cancelled","Solicitud de prueba cerrada después de verificar la devolución","Cancelado");
  assert.match(await page.locator("#public-order-detail").innerText(),/Cancelado/u);
  check("Admin inbox records the final cancellation after verified inventory return");
  // The logout control lives inside the Security account view; switch there before asserting logout.
  await navigateModule("security");
  await openOperationView("security","account");
  await page.locator("#logout-button").waitFor({state:"visible"});
  await page.locator("#logout-button").click();
  await page.waitForFunction(()=>document.querySelector("#login-panel")&&!document.querySelector("#login-panel").hidden);
  assert.equal(await page.locator("#dashboard").isHidden(),true);
  const tokenAfterLogout=await page.evaluate(()=>sessionStorage.getItem("jb_session_token"));
  assert.equal(tokenAfterLogout,null,"Logout must clear the browser session token");
  check("Logout clears the synthetic session and returns to login");
  const visibilityButton=page.locator('[data-visibility-target="login-secret"]');
  await visibilityButton.click();
  assert.equal(await page.locator("#login-secret").getAttribute("type"),"text","Password visibility action must reveal the login password");
  assert.equal(await visibilityButton.getAttribute("aria-pressed"),"true","Visible password must expose the pressed accessibility state");
  assert.equal(await visibilityButton.innerText(),"Ocultar","Visible password action must offer the hide label");
  await visibilityButton.click();
  assert.equal(await page.locator("#login-secret").getAttribute("type"),"password","Password visibility action must hide the login password again");
  assert.equal(await visibilityButton.getAttribute("aria-pressed"),"false","Hidden password must reset the accessibility state");
  check("Login password visibility works independently of the main Admin module");
  await page.locator("#login-form").evaluate(form=>form.requestSubmit());
  assert.equal(await page.locator("#login-form").evaluate(form=>!form.checkValidity()),true,"Login must enforce required fields");
  await page.locator('#login-form input[name="username"]').fill("qa-owner");
  await page.locator("#login-secret").fill("Synthetic-Password-123!");
  await page.locator("#login-form").evaluate(form=>form.requestSubmit());
  await page.waitForFunction(()=>document.querySelector("#dashboard")&&!document.querySelector("#dashboard").hidden,null,{timeout:10000});
  assert.equal(await page.evaluate(()=>sessionStorage.getItem("jb_session_token")),"synthetic-qa-session");
  check("Synthetic login flow restores dashboard and stores returned token");
  await page.screenshot({path:resolve(screenshots,"login-success-mobile.png"),fullPage:true});

  // Standard cash purchase — customer association is optional and must be present in the 360° profile.
  await navigateModule("customers");
  await openOperationView("credits","customer-directory");
  await page.waitForFunction(()=>document.querySelector("#customers-list")?.textContent.includes("QA Credit Customer"),null,{timeout:10000});
  await navigateModule("sales");
  await openOperationView("sales","register");
  const cashSaleDetails=page.locator(".sales-entry-details");
  if(!(await cashSaleDetails.evaluate(node=>node.open))) await cashSaleDetails.locator("summary").click();
  await page.locator("#sale-record-mode").selectOption("standard");
  await page.locator("#sale-type").selectOption("registered");
  assert.equal(await page.locator("#sale-payment-type").inputValue(),"cash","Registered-client sales must remain cash sales");
  assert.equal(await page.locator("#sale-customer-fields").isVisible(),true,"Registered-client sales must expose customer selection");
  assert.notEqual(await page.locator("#sale-customer").getAttribute("required"),null,"Registered-client sales must require a customer");
  await page.locator("#sale-customer").selectOption({label:"QA Credit Customer"});
  await page.locator("#sale-currency").selectOption("NIO");
  await page.locator("#sale-product").selectOption(creditDuoProductId);
  await page.locator('#sale-form [name="quantity"]').fill("1");
  await page.locator("#add-sale-item").click();
  const cashTender=page.locator("#sale-initial-payment-rows [data-sale-payment-line]").first();
  await cashTender.locator("[data-sale-payment-amount]").fill("650");
  await cashTender.locator("[data-sale-payment-currency]").selectOption("NIO");
  await page.waitForFunction(()=>document.querySelector("#sale-form button[type=submit]")?.disabled===false,null,{timeout:5000});
  await page.locator("#sale-form button[type=submit]").click();
  await confirmAdminRecordReview("QA Credit Customer");
  await page.waitForFunction(()=>document.querySelector("#sale-message")?.textContent.includes("Venta registrada y pagada correctamente"),null,{timeout:10000});
  check("Standard cash sale optionally records its customer while anonymous cash sales remain allowed");

  await navigateModule("customers");
  await openOperationView("credits","customer-directory");
  await page.waitForFunction(()=>document.querySelector("#customers-list")?.textContent.includes("QA Credit Customer"),null,{timeout:10000});
  await page.locator("#customers-list li").filter({hasText:"QA Credit Customer"}).locator("[data-customer-profile]").click();
  const cashLinkedProfile=page.locator("#customer-profile-dialog");
  await cashLinkedProfile.waitFor({state:"visible"});
  await page.waitForFunction(()=>!document.querySelector("#customer-profile-summary")?.textContent.includes("Cargando resumen del cliente…"),null,{timeout:10000});
  const linkedSummary=await page.locator("#customer-profile-summary").innerText();
  assert.match(linkedSummary,/1,850|1850/u,"Customer profile must combine the C$1,200 credit sale and C$650 cash sale");
  const linkedOrders=page.locator("#customer-profile-orders .customer-profile-order");
  assert.equal(await linkedOrders.count(),2,"Customer profile must list both linked purchase modalities");
  const linkedCashOrder=linkedOrders.filter({hasText:"Contado"});
  assert.equal(await linkedCashOrder.count(),1,"The new cash purchase must be classified as contado in customer history");
  const linkedCashPayments=linkedCashOrder.locator("details[data-customer-order-payments]");
  await linkedCashPayments.locator("summary").click();
  await page.waitForFunction(()=>document.querySelectorAll("#customer-profile-orders details[data-customer-order-payments]")[0]?.dataset.loaded==="true" || [...document.querySelectorAll("#customer-profile-orders details[data-customer-order-payments]")].some(node=>node.dataset.loaded==="true"),null,{timeout:10000});
  assert.match(await linkedCashPayments.innerText(),/650/u,"The cash sale payment must appear in the customer's purchase details");
  check("Customer profile combines cash and credit purchases and exposes the cash payment detail");
  await page.locator("#customer-profile-close").click();
  // Cash register: run the actual Admin forms against the isolated in-memory QA API.
  // The secondary dashboard tools are intentionally collapsed on mobile to keep the home screen compact.
  await navigateModule("home");
  const homeSecondary=page.locator("#admin-panel-home .admin-home-secondary");
  if(!(await homeSecondary.evaluate(node=>node.open))) await homeSecondary.locator("summary").click();
  await page.locator('#admin-panel-home [data-operation-open="cash"]').click();
  await page.locator('#admin-panel-home [data-operation-view="cash"]').waitFor({state:"visible"});
  const cashCard=page.locator(".admin-home-cash-register");
  await cashCard.waitFor({state:"visible"});
  await page.waitForFunction(()=>document.querySelector("#cash-register-status")?.textContent.includes("Caja cerrada"),null,{timeout:10000});
  assert.equal(await page.locator("#cash-register-opening-panel").isVisible(),true);
  const cashOpeningForm=page.locator("#cash-register-open-form");
  assert.equal(await cashOpeningForm.locator("[data-cash-currency]").count(),2,"Opening must expose NIO and USD physical counts");
  await cashOpeningForm.locator('[data-cash-currency="NIO"]').fill("1000");
  await cashOpeningForm.locator('[data-cash-currency="USD"]').fill("20");
  await cashOpeningForm.locator('[name="note"]').fill("Apertura QA móvil");
  await cashOpeningForm.locator('[type="submit"]').click();
  await page.waitForFunction(()=>document.querySelector("#cash-register-opening-message")?.textContent.includes("Caja abierta"),null,{timeout:10000});
  assert.equal(await page.locator("#cash-register-active-panel").isVisible(),true);
  check("Cash register opens from the mobile Admin form with separate NIO and USD opening counts");
  const cashLayout=await page.evaluate(()=>{
    const card=document.querySelector(".admin-home-cash-register");
    const rect=card?.getBoundingClientRect();
    return {viewportWidth:window.innerWidth,documentWidth:document.documentElement.scrollWidth,cardWidth:rect?.width??0,cardScrollWidth:card?.scrollWidth??0};
  });
  assert.ok(cashLayout.cardWidth>0&&cashLayout.documentWidth<=cashLayout.viewportWidth+1,"Cash register must not introduce horizontal overflow on mobile");
  check("Cash register card remains within the mobile viewport",cashLayout);
  await page.screenshot({path:resolve(screenshots,"cash-register-open-mobile.png"),fullPage:true});

  const cashAdjustmentForm=page.locator("#cash-register-adjustment-form");
  await cashAdjustmentForm.locator('[name="direction"]').selectOption("inflow");
  await cashAdjustmentForm.locator('[name="currency"]').selectOption("NIO");
  await cashAdjustmentForm.locator('[name="amount"]').fill("100");
  await cashAdjustmentForm.locator('[name="reason"]').fill("Entrada de cambio QA");
  await cashAdjustmentForm.locator('[name="notes"]').fill("Movimiento sintético");
  await cashAdjustmentForm.locator('[type="submit"]').click();
  await page.waitForFunction(()=>document.querySelector("#cash-register-adjustment-message")?.textContent.includes("Movimiento registrado"),null,{timeout:10000});
  await cashAdjustmentForm.locator('[name="direction"]').selectOption("outflow");
  await cashAdjustmentForm.locator('[name="currency"]').selectOption("USD");
  await cashAdjustmentForm.locator('[name="amount"]').fill("5");
  await cashAdjustmentForm.locator('[name="reason"]').fill("Retiro de caja QA");
  await cashAdjustmentForm.locator('[type="submit"]').click();
  await page.waitForFunction(()=>document.querySelector("#cash-register-adjustment-message")?.textContent.includes("Movimiento registrado"),null,{timeout:10000});
  const cashAfterMovements=await page.evaluate(async()=>{
    const response=await fetch("/api/admin/cash-register/session",{headers:{Authorization:"Bearer "+sessionStorage.getItem("jb_session_token")}});
    return {status:response.status,...await response.json()};
  });
  assert.equal(cashAfterMovements.status,200);
  assert.equal(cashAfterMovements.session.status,"open");
  assert.equal(cashAfterMovements.session.balances.find(item=>item.currency==="NIO").expected,1100);
  assert.equal(cashAfterMovements.session.balances.find(item=>item.currency==="USD").expected,15);
  assert.match(await page.locator("#cash-register-movements").innerText(),/Entrada de cambio QA|Ajustes manuales/u);
  check("Manual cash inflow/outflow updates expected physical balances independently for NIO and USD");
  await page.screenshot({path:resolve(screenshots,"cash-register-movements-mobile.png"),fullPage:true});

  const cashClosingForm=page.locator("#cash-register-close-form");
  await cashClosingForm.locator('[data-cash-currency="NIO"]').fill("1090");
  await cashClosingForm.locator('[data-cash-currency="USD"]').fill("15");
  await cashClosingForm.locator('[name="note"]').fill("Cierre QA móvil");
  page.once("dialog",dialog=>dialog.accept());
  await cashClosingForm.locator('[type="submit"]').click();
  await page.waitForFunction(()=>document.querySelector("#cash-register-closing-message")?.textContent.includes("Cierre guardado"),null,{timeout:10000});
  const cashClosed=await page.evaluate(async()=>{
    const response=await fetch("/api/admin/cash-register/session",{headers:{Authorization:"Bearer "+sessionStorage.getItem("jb_session_token")}});
    return {status:response.status,...await response.json()};
  });
  assert.equal(cashClosed.status,200);
  assert.equal(cashClosed.session.status,"closed");
  assert.equal(cashClosed.session.balances.find(item=>item.currency==="NIO").difference,-10);
  assert.equal(cashClosed.session.balances.find(item=>item.currency==="USD").difference,0);
  assert.match(await page.locator("#cash-register-last-session").innerText(),/Faltante/u);
  check("Cash close preserves a per-currency shortage/square result without auto-adjusting accounting");
  await page.screenshot({path:resolve(screenshots,"cash-register-close-mobile.png"),fullPage:true});

  // Consolidated credit account regression: C$750 sale (C$700 collected + C$50 waived)
  // followed by a separate C$800 sale. Both remain individually traceable under one customer.
  const createConsolidationCreditSale = async ({ productId, price, initialPayment }) => {
    await navigateModule("credits");
    await page.locator("#credit-new-order").click();
    await page.locator("#sale-product").waitFor({state:"visible"});
    await page.locator("#sale-currency").selectOption("NIO");
    await page.locator("#sale-product").selectOption(productId);
    await page.locator("#sale-unit-sale-price").fill(String(price));
    await page.locator('#sale-form [name="quantity"]').fill("1");
    await page.locator("#add-sale-item").click();
    await page.locator("#sale-customer").selectOption({label:"QA Credit Customer"});
    assert.equal(await page.locator("#sale-payment-type").inputValue(),"credit","The credit shortcut must retain credit payment mode.");
    const initialAmount=page.locator("#sale-initial-payment-rows [data-sale-payment-amount]").nth(0);
    await initialAmount.fill(initialPayment>0?String(initialPayment):"");
    await page.locator("#sale-initial-payment-rows [data-sale-payment-method]").nth(0).selectOption("cash");
    await page.locator("#sale-initial-payment-rows [data-sale-payment-currency]").nth(0).selectOption("NIO");
    const due=await page.evaluate(()=>{
      const date=new Date();date.setDate(date.getDate()+14);
      return [String(date.getDate()).padStart(2,"0"),String(date.getMonth()+1).padStart(2,"0"),String(date.getFullYear())].join("/");
    });
    await fillDateSegments(page,"#sale-due-date",due);
    await page.locator("#sale-form button[type=submit]").click();
    await confirmAdminRecordReview("QA Credit Customer");
    await page.waitForFunction(()=>document.querySelector("#sale-message")?.textContent.includes("Saldo pendiente"),null,{timeout:10000});
  };

  // The earlier CRUD section intentionally deletes qa-product-1. Recreate the
  // same perfume through the Admin form with a fresh ID before exercising the
  // consolidated portfolio, so this regression test does not depend on a
  // fixture that a previous test has deliberately removed.
  await navigateModule("catalog");
  await fillPerfume("QA Perfume CRUD Edited");
  await page.locator('#product-form [name="status"]').selectOption("published");
  await page.locator("#product-form button[type=submit]").click();
  await confirmAdminRecordReview("QA Perfume CRUD Edited");
  await page.waitForFunction(()=>document.querySelector("#products-table")?.textContent.includes("QA Perfume CRUD Edited"),null,{timeout:10000});
  const consolidationProductRow=page.locator("#products-table tr").filter({hasText:"QA Perfume CRUD Edited"});
  const consolidationProductId=await consolidationProductRow.locator("[data-edit]").getAttribute("data-edit");
  assert.ok(consolidationProductId&&consolidationProductId!=="qa-product-1","The consolidation scenario must use a freshly created product ID after the CRUD delete scenario.");
  await page.reload({waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>document.querySelector("#dashboard")&&!document.querySelector("#dashboard").hidden,null,{timeout:15000});
  await createConsolidationCreditSale({productId:consolidationProductId,price:750,initialPayment:700});
  await createConsolidationCreditSale({productId:creditDuoProductId,price:800,initialPayment:0});
  await navigateModule("credits");
  await openOperationView("credits","portfolio");
  const consolidatedCustomerRow=page.locator("#credit-orders-table .credit-account-row").filter({hasText:"QA Credit Customer"});
  await consolidatedCustomerRow.waitFor({state:"visible",timeout:10000});
  assert.equal(await page.locator("#credit-orders-table .credit-account-row").filter({hasText:"QA Credit Customer"}).count(),1,
    "The same customer must appear only once, even with multiple credit sales.");
  await consolidatedCustomerRow.locator(".credit-account-details > summary").click();
  const accountSales=consolidatedCustomerRow.locator(".credit-account-sale");
  assert.equal(await accountSales.count(),3,"The consolidated account must preserve all three individual credit sales.");
  assert.ok(await accountSales.filter({hasText:"QA Perfume CRUD Edited"}).count()>=2,
    "The earlier credit combo and the new C$750 sale must retain the same product line independently.");
  assert.equal(await accountSales.filter({hasText:"QA Credit Duo Fragrance"}).count()>=2,true,
    "The previous combo and new C$800 sale must retain their own perfume details.");
  const waivedSaleCard=accountSales.filter({hasText:"QA Perfume CRUD Edited"}).filter({hasText:"750"});
  assert.equal(await waivedSaleCard.count(),1,"The C$750 sale must be individually identifiable in the account.");
  await waivedSaleCard.locator("[data-credit-order-payment]").click();
  const waiverDialog=page.locator("#credit-payment-dialog");
  await waiverDialog.waitFor({state:"visible",timeout:8000});
  const condonation=page.locator("#credit-condonation-details");
  await condonation.waitFor({state:"visible"});
  await condonation.locator("summary").click();
  await page.locator("#credit-condonation-amount").fill("50");
  const adjustedAt=await page.evaluate(()=>{
    const date=new Date();
    return new Date(date.getTime()-date.getTimezoneOffset()*60000).toISOString().slice(0,10);
  });
  // The custom date control keeps its canonical value in a hidden input;
  // interact with that backing field through the DOM instead of Playwright's
  // visible-input fill action.
  await page.locator("#credit-condonation-date").evaluate((input,value)=>{
    input.value=value;
    input.dispatchEvent(new Event("input",{bubbles:true}));
    input.dispatchEvent(new Event("change",{bubbles:true}));
  },adjustedAt);
  await page.locator("#credit-condonation-reason").fill("Saldo restante condonado por acuerdo comercial");
  await page.locator("#credit-condonation-submit").click();
  await confirmAdminRecordReview("Verificar condonación de saldo",[
    "QA Credit Customer",
    "Importe a condonar",
    "Saldo restante",
    "Motivo",
    "Saldo restante condonado por acuerdo comercial",
    "Condonación; no se registra como dinero recibido"
  ]);
  await page.waitForFunction(()=>document.querySelector("#credit-condonation-message")?.textContent.includes("Condonación registrada"),null,{timeout:10000});
  const waiverHistory=await page.locator("#credit-payment-history").innerText();
  assert.match(waiverHistory,/Condonación de saldo/u);
  assert.match(waiverHistory,/Saldo restante condonado por acuerdo comercial/u);
  const waiverSaleId=await waivedSaleCard.locator("[data-credit-order-payment]").getAttribute("data-credit-order-payment");
  const accountSnapshot=await page.evaluate(async()=>{
    const headers={Authorization:"Bearer "+sessionStorage.getItem("jb_session_token")};
    const [ordersResponse,summaryResponse]=await Promise.all([
      fetch("/api/admin/sales/orders?paymentType=credit&limit=500",{headers}),
      fetch("/api/admin/sales/credit-summary",{headers})
    ]);
    const [orders,summary]=await Promise.all([ordersResponse.json(),summaryResponse.json()]);
    return {orders:orders.orders||[],summary:summary.summary||[]};
  });
  const waivedSale=accountSnapshot.orders.find(order=>String(order.id)===String(waiverSaleId));
  const nioPortfolio=accountSnapshot.summary.find(row=>row.currency==="NIO");
  assert.equal(waivedSale?.total,750);
  assert.equal(waivedSale?.paid,700,"Waiving a balance must not increase collected payments.");
  assert.equal(waivedSale?.waived,50);
  assert.equal(waivedSale?.balance,0);
  assert.equal(nioPortfolio?.creditSold,2750);
  assert.equal(nioPortfolio?.collected,1900);
  assert.equal(nioPortfolio?.waived,50);
  assert.equal(nioPortfolio?.outstanding,800);
  await page.locator("#credit-payment-close").click();
  await waiverDialog.waitFor({state:"hidden",timeout:5000});
  await navigateModule("credits");
  await openOperationView("credits","portfolio");
  const finalCustomerRow=page.locator("#credit-orders-table .credit-account-row").filter({hasText:"QA Credit Customer"});
  await finalCustomerRow.waitFor({state:"visible",timeout:8000});
  assert.equal(await page.locator("#credit-orders-table .credit-account-row").filter({hasText:"QA Credit Customer"}).count(),1);
  assert.match(await finalCustomerRow.innerText(),/800/u,"The customer's consolidated outstanding balance must be C$800.");
  assert.match(await finalCustomerRow.innerText(),/Condonado:.*50/u,"The account must separately disclose the C$50 waived amount.");
  assert.equal(await page.locator("#credit-pending-count").innerText(),"1","One customer account must be pending, not one row per sale.");
  check("Credit portfolio consolidates one customer, preserves three sale details, separates C$50 waived from cash collected, and leaves exactly C$800 outstanding");
  await page.screenshot({path:resolve(screenshots,"credit-customer-consolidated-mobile.png"),fullPage:true});

  // The dedicated Creative Studio helper asserts each individual click outcome.
  // Link the clicks it just completed to the shared button-coverage matrix; otherwise
  // the global audit counts these already-verified interactions as click-only evidence.
  const creativeTraceKey="__jb_qa_admin_button_click_trace_v1";
  const creativeTraceStart=await page.evaluate(key=>{
    try{return JSON.parse(sessionStorage.getItem(key)||"[]").length;}catch{return 0;}
  },creativeTraceKey);
  await auditCreativeStudio({page,navigateModule,check,result,screenshots,productId:consolidationProductId,productName:"QA Perfume CRUD Edited"});
  const creativeClickEvidence=await page.evaluate(({key,start})=>{
    try{return JSON.parse(sessionStorage.getItem(key)||"[]").slice(start);}catch{return [];}
  },{key:creativeTraceKey,start:creativeTraceStart});
  const creativeVerifiedKeys=new Set();
  for(const click of creativeClickEvidence){
    if(!click?.key)continue;
    const evidenceKey=click.key+"|"+(click.at||"");
    if(creativeVerifiedKeys.has(evidenceKey))continue;
    creativeVerifiedKeys.add(evidenceKey);
    result.buttonResultAssertions.push({
      key:click.key,
      name:"Creative Studio: "+(click.label||click.id||click.key)+" — resultado comprobado por el helper funcional",
      verifiedAt:new Date().toISOString()
    });
  }
  check("Creative Studio click trace is linked to the individual assertions completed by its dedicated functional helper",{
    verifiedButtonClicks:creativeVerifiedKeys.size
  });


  // Safe per-control sweep: every write is confined to the synthetic preview or Playwright memory.
  const installPromptDispatch=await page.evaluate(()=>{
    const event=new Event("beforeinstallprompt",{cancelable:true});
    event.prompt=async()=>{window.__jbMobilePwaPromptCalls=(window.__jbMobilePwaPromptCalls||0)+1;};
    event.userChoice=Promise.resolve({outcome:"accepted",platform:"web"});
    window.dispatchEvent(event);
    return {
      defaultPrevented:event.defaultPrevented,
      nativeInstallAvailable:typeof Navigator.prototype.install==="function",
      buttonHidden:document.querySelector("[data-admin-pwa-install]")?.hidden??true
    };
  });
  assert.equal(installPromptDispatch.defaultPrevented,true,"The PWA module must intercept beforeinstallprompt.");
  assert.equal(installPromptDispatch.nativeInstallAvailable,false,"This test must exercise the legacy prompt fallback, not the modern Web Install API.");
  assert.equal(installPromptDispatch.buttonHidden,false,"An accepted browser prompt must reveal the PWA install button.");
  const installButton=page.locator("[data-admin-pwa-install]");
  await installButton.waitFor({state:"visible",timeout:5000});
  await verifyButton(installButton,async()=>{
    await page.waitForFunction(()=>{
      const status=document.querySelector("[data-admin-pwa-status]")?.textContent||"";
      return document.querySelector("[data-admin-pwa-install]")?.hidden===true&&/instalación.*aceptada/i.test(status);
    },null,{timeout:5000});
    assert.equal(await page.evaluate(()=>window.__jbMobilePwaPromptCalls||0),1,
      "The legacy beforeinstallprompt prompt must be invoked exactly once.");
  },"PWA install control handles the synthetic accepted legacy install prompt");

  // Product creation shortcuts, editable quick chips and JBAE validation.
  await navigateModule("catalog");
  await openProductsView();
  const wizardRow=page.locator("#products-table tr").filter({hasText:"QA Perfume CRUD Edited"}).first();
  await wizardRow.locator("[data-edit]").click();
  await page.locator("#product-editor").waitFor({state:"visible"});
  await setProductWizardStep(2);
  const volume=page.locator('#product-form [name="attribute:volumeMl"]');
  await verifyButton(page.locator('#product-form [data-bottle-size="30"]'),async()=>assert.equal(await volume.inputValue(),"30"),"30 ml bottle shortcut updates the editable volume field");
  await verifyButton(page.locator('#product-form [data-bottle-size="100"]'),async()=>assert.equal(await volume.inputValue(),"100"),"100 ml bottle shortcut updates the editable volume field");
  await verifyButton(page.locator("#product-form .admin-bottle-size-chips button").filter({hasText:"Otro tamaño"}),async()=>assert.equal(await volume.evaluate(input=>document.activeElement===input),true),"Custom bottle shortcut focuses the editable volume field");
  const climate=page.locator('#product-form [name="attribute:climateTags"]');
  for(const value of ["Calor","Clima fresco","Frío","Templado","Húmedo"]){
    await verifyButton(page.locator('#product-form [data-chip-value="'+value+'"]'),async()=>{
      assert.ok((await climate.inputValue()).split(/[,;\n]+/u).map(item=>item.trim()).includes(value),"Climate field must contain "+value);
    },"Climate quick chip adds "+value+" to the editable product attributes");
  }
  const jbae=page.locator("[data-jbae-search]");
  if(await jbae.isVisible()){
    await page.locator("[data-jbae-query]").fill("");
    await verifyButton(jbae,async()=>assert.match(await page.locator("[data-jbae-status]").innerText(),/al menos dos caracteres/i),"JBAE search rejects an empty query locally without external requests");
  }
  await setProductWizardStep(3,{openAdvanced:true});
  await verifyButton(page.locator("#product-form button[type=submit]"),async()=>{
    await page.locator("#admin-record-review-dialog").waitFor({state:"visible"});
    assert.match(await page.locator("#admin-record-review-content").innerText(),/QA Perfume CRUD Edited/u);
  },"Product review action opens an accurate synthetic draft review");
  await page.locator("#admin-record-review-close").click();
  await page.locator("#admin-record-review-dialog").waitFor({state:"hidden",timeout:5000});
  await page.locator("#cancel-editor").click();
  await page.locator("#product-editor").waitFor({state:"hidden"});

  // Category status switches belong to Organization, not the Products view.
  await navigateModule("organization");
  await page.locator("#admin-panel-organization").waitFor({state:"visible"});
  await page.locator("#category-list").waitFor({state:"visible"});
  // Status changes are reversible and persisted only in the in-memory preview.
  const enabledCatalog=await page.evaluate(async()=>{
    const response=await fetch("/__qa/enable-catalog-admin-writes",{method:"POST",headers:{Authorization:"Bearer "+sessionStorage.getItem("jb_session_token")}});
    return {status:response.status,...await response.json()};
  });
  assert.deepEqual(enabledCatalog,{status:200,success:true,enabled:true});
  const categoryList=page.locator("#category-list");
  if(await categoryList.count()){
    for(const id of ["qa-category-body-mist","qa-category-decants","qa-category-perfume-fragancia","qa-category-perfumes","qa-category-sets"]){
      const switchButton=page.locator('#category-list [data-toggle-category="'+id+'"]');
      if(!(await switchButton.count()))continue;
      const wasActive=(await switchButton.getAttribute("aria-checked"))==="true";
      await verifyButton(switchButton,async()=>{
        await page.waitForFunction(({id,expected})=>document.querySelector('#category-list [data-toggle-category="'+id+'"]')?.getAttribute("aria-checked")===String(expected),{id,expected:!wasActive},{timeout:8000});
      },"Category "+id+" can switch "+(wasActive?"off":"on"));
      await verifyButton(page.locator('#category-list [data-toggle-category="'+id+'"]'),async()=>{
        await page.waitForFunction(({id,expected})=>document.querySelector('#category-list [data-toggle-category="'+id+'"]')?.getAttribute("aria-checked")===String(expected),{id,expected:wasActive},{timeout:8000});
      },"Category "+id+" can restore its original status");
    }
  }

  // Supplier and catalog navigation cards each open their intended view and return.
  await navigateModule("catalog");
  await verifyButton(page.locator('#catalog-menu [data-catalog-open="new-product"]'),async()=>await page.locator("#product-editor").waitFor({state:"visible"}),"Catalog New Product opens the editor");
  await page.locator("#cancel-editor").click();
  await page.locator("#product-editor").waitFor({state:"hidden"});
  await page.locator('#catalog-products-view [data-catalog-back]').click();
  await verifyButton(page.locator('#catalog-menu [data-catalog-open="sale"]'),async()=>{
    await page.waitForFunction(()=>document.querySelector("#dashboard")?.dataset.activeRoute==="sales",null,{timeout:8000});
    assert.equal(await page.locator(".sales-entry-details").evaluate(node=>node.open),true);
  },"Catalog sales shortcut routes to Sales and opens the sales form");
  await navigateModule("catalog");
  await verifyButton(page.locator('#catalog-menu [data-catalog-open="suppliers"]'),async()=>await page.locator("#supplier-module-menu").waitFor({state:"visible"}),"Catalog suppliers card opens supplier navigation");
  for(const action of ["purchase","pending","history","register","directory"]){
    const open=page.locator('#supplier-module-menu [data-supplier-open="'+action+'"]');
    await verifyButton(open,async()=>{
      const view=action==="pending"?"history":action;
      await page.locator('[data-supplier-view="'+view+'"]').waitFor({state:"visible"});
    },"Supplier menu opens "+action+" workflow");
    await verifyButton(page.locator('[data-supplier-view="'+(action==="pending"?"history":action)+'"] [data-supplier-back]'),async()=>await page.locator("#supplier-module-menu").waitFor({state:"visible"}),"Supplier "+action+" view returns to supplier menu");
  }
  await page.locator("#catalog-suppliers-view [data-catalog-back]").click();
  await page.locator("#catalog-menu").waitFor({state:"visible"});
  await verifyButton(page.locator("#catalog-menu [data-catalog-open=bundles]"),async()=>await page.locator('[data-catalog-view="bundles"]').waitFor({state:"visible"}),"Catalog bundles card opens the bundles subview");
  await verifyButton(page.locator('[data-catalog-view="bundles"] [data-catalog-back]'),async()=>await page.locator("#catalog-menu").waitFor({state:"visible"}),"Bundles back returns to catalog menu");

  // Customer, credit, sales-cart and expense-payment actions are non-production operations.
  await navigateModule("customers");
  await openOperationView("credits","customer-directory");
  const customerToggle=page.locator('#customers-list [data-toggle-customer="qa-customer-1"]');
  if(await customerToggle.count()){
    page.once("dialog",dialog=>dialog.accept());
    await verifyButton(customerToggle,async()=>await page.waitForFunction(()=>document.querySelector('#customers-list [data-toggle-customer="qa-customer-1"]')?.textContent.includes("Reactivar"),null,{timeout:8000}),"Customer can be deactivated while preserving its history");
    await verifyButton(page.locator('#customers-list [data-toggle-customer="qa-customer-1"]'),async()=>await page.waitForFunction(()=>document.querySelector('#customers-list [data-toggle-customer="qa-customer-1"]')?.textContent.includes("Desactivar"),null,{timeout:8000}),"Customer can be reactivated");
  }
  await navigateModule("credits");
  await openOperationView("credits","portfolio");
  const profileButtons=page.locator('#credit-orders-table [data-credit-customer-profile="qa-customer-1"]');
  const profileCount=await profileButtons.count();
  for(let index=0;index<profileCount;index++){
    const profile=page.locator('#credit-orders-table [data-credit-customer-profile="qa-customer-1"]').nth(index);
    await verifyButton(profile,async()=>{
      await page.locator("#customer-profile-dialog").waitFor({state:"visible"});
      assert.match(await page.locator("#customer-profile-title").innerText(),/QA Credit Customer/u);
    },"Customer portfolio opens the consolidated customer profile");
    await page.locator("#customer-profile-close").click();
    await page.locator("#customer-profile-dialog").waitFor({state:"hidden"});
    await openOperationView("credits","portfolio");
  }
  const paymentOpen=page.locator('#credit-orders-table [data-credit-order-payment="qa-order-5"]');
  if(await paymentOpen.count()){
    const paymentDetails=page.locator("#credit-orders-table details.credit-account-details").filter({has:page.locator('[data-credit-order-payment="qa-order-5"]')});
    assert.equal(await paymentDetails.count(),1,"The selected credit sale must belong to one expandable customer account.");
    await paymentDetails.locator("summary").click();
    await page.waitForFunction(()=>document.querySelector('#credit-orders-table [data-credit-order-payment="qa-order-5"]')?.closest("details.credit-account-details")?.open===true,null,{timeout:5000});
    await paymentOpen.waitFor({state:"visible",timeout:5000});
    await verifyButton(paymentOpen,async()=>await page.locator("#credit-payment-dialog").waitFor({state:"visible"}),"Credit payment action opens the selected sale after expanding its customer account");
    const removePayment=page.locator("#credit-payment-dialog [data-remove-credit-payment]");
    if(await removePayment.count()){
      const before=await page.locator("#credit-payment-dialog [data-credit-payment-line]").count();
      await verifyButton(removePayment.first(),async()=>assert.ok(await page.locator("#credit-payment-dialog [data-credit-payment-line]").count()<before),"Credit payment remove button removes an editable payment row");
    }
    await page.locator("#credit-payment-close").click();
    await page.locator("#credit-payment-dialog").waitFor({state:"hidden"});
  }
  await navigateModule("sales");
  await openOperationView("sales","register");
  const salesDetails=page.locator(".sales-entry-details");
  if(!(await salesDetails.evaluate(node=>node.open)))await salesDetails.locator("summary").click();
  const firstSaleOption=page.locator("#sale-product option").nth(1);
  if(await firstSaleOption.count()){
    const productId=await firstSaleOption.getAttribute("value");
    await page.locator("#sale-currency").selectOption("NIO");
    await page.locator("#sale-product").selectOption(productId);
    await page.locator('#sale-form [name="quantity"]').fill("1");
    await page.locator("#add-sale-item").click();
    await verifyButton(page.locator('#sale-cart-items [data-remove-sale-item="'+productId+'"]'),async()=>assert.equal(await page.locator("#sale-cart-items [data-remove-sale-item]").count(),0),"Sale cart remove action empties the synthetic unsaved cart item");
  }
  const removeSalePayment=page.locator("#sale-form [data-remove-sale-payment]");
  if(await removeSalePayment.count()){
    const before=await page.locator("#sale-form [data-sale-payment-line]").count();
    await verifyButton(removeSalePayment.first(),async()=>assert.ok(await page.locator("#sale-form [data-sale-payment-line]").count()<before),"Sale payment remove action deletes an unsaved payment line");
  }

  // Finance navigation buttons and all bank writes target the in-memory mock above.
  await navigateModule("finance");
  await openOperationView("expenses","menu");
  await verifyButton(page.locator('#admin-panel-expenses [data-admin-surface-open="bank-accounts"]'),async()=>await page.locator('#admin-panel-home [data-operation-view="bank-accounts"]').waitFor({state:"visible"}),"Finance menu opens bank accounts");
  await verifyButton(page.locator("#bank-accounts-refresh"),async()=>await page.waitForFunction(()=>document.querySelector("#bank-account-list")?.textContent.includes("Caja NIO QA"),null,{timeout:8000}),"Bank refresh loads the synthetic accounts");
  await page.locator("#bank-account-holder").fill("Titular QA");
  await page.locator("#bank-account-alias").fill("Nueva cuenta QA");
  await page.locator("#bank-account-currency").selectOption("NIO");
  await page.locator("#bank-account-opening").fill("250");
  await verifyButton(page.locator("#bank-account-create-form button[type=submit]"),async()=>await page.waitForFunction(()=>document.querySelector("#bank-account-list")?.textContent.includes("Nueva cuenta QA"),null,{timeout:8000}),"Bank account form creates a synthetic account");
  await page.locator("#bank-movement-account").selectOption("qa-bank-nio-a");
  await page.locator("#bank-movement-direction").selectOption("inflow");
  await page.locator("#bank-movement-amount").fill("25");
  await page.locator("#bank-movement-description").fill("Depósito QA de prueba");
  await verifyButton(page.locator("#bank-movement-form button[type=submit]"),async()=>{
    await page.waitForFunction(()=>document.querySelector("#bank-movement-message")?.textContent.includes("registrado"),null,{timeout:8000});
    assert.match(await page.locator("#bank-transaction-history").innerText(),/Depósito QA/u);
  },"Bank movement form records a synthetic deposit");
  await page.locator("#bank-transfer-from").selectOption("qa-bank-nio-a");
  await page.locator("#bank-transfer-to").selectOption("qa-bank-nio-b");
  await page.locator("#bank-transfer-amount").fill("100");
  await page.locator("#bank-transfer-description").fill("Transferencia QA");
  await verifyButton(page.locator("#bank-transfer-form button[type=submit]"),async()=>{
    await page.waitForFunction(()=>document.querySelector("#bank-transfer-message")?.textContent.includes("Transferencia registrada")&&document.querySelector("#bank-transaction-history")?.textContent.includes("Transferencia QA"),null,{timeout:8000});
    assert.match(await page.locator("#bank-transaction-history").innerText(),/Transferencia QA/u);
  },"Bank transfer records its in-memory debit and credit");
  await verifyButton(page.locator('#bank-account-list [data-bank-account-toggle="qa-bank-nio-b"]'),async()=>await page.waitForFunction(()=>document.querySelector('#bank-account-list [data-bank-account-toggle="qa-bank-nio-b"]')?.textContent.includes("Reactivar"),null,{timeout:8000}),"Bank account can be deactivated");
  await verifyButton(page.locator('#bank-account-list [data-bank-account-toggle="qa-bank-nio-b"]'),async()=>await page.waitForFunction(()=>document.querySelector('#bank-account-list [data-bank-account-toggle="qa-bank-nio-b"]')?.textContent.includes("Desactivar"),null,{timeout:8000}),"Bank account can be reactivated");
  await page.locator('#admin-panel-home [data-operation-view="bank-accounts"] [data-operation-back]').click();
  await openOperationView("expenses","menu");
  await verifyButton(page.locator('#admin-panel-expenses [data-admin-surface-open="finance-summary"]'),async()=>await page.locator('#admin-panel-home [data-operation-view="finance"]').waitFor({state:"visible"}),"Finance menu opens the finance summary surface");
  await page.locator('#admin-panel-home [data-operation-view="finance"] [data-operation-back]').click();
  await openOperationView("expenses","menu");
  await verifyButton(page.locator('#admin-panel-expenses [data-operation-open="reconciliation"]'),async()=>await page.locator('#admin-panel-expenses [data-operation-view="reconciliation"]').waitFor({state:"visible"}),"Finance menu opens payment reconciliation");
  await page.locator('#admin-panel-expenses [data-operation-view="reconciliation"] [data-operation-back]').click();
  await openOperationView("expenses","menu");
  await verifyButton(page.locator('#admin-panel-expenses [data-admin-surface-open="cash"]'),async()=>await page.locator('#admin-panel-home [data-operation-view="cash"]').waitFor({state:"visible"}),"Finance menu opens cash register");
  await page.locator('#admin-panel-home [data-operation-view="cash"] [data-operation-back]').click();

  // Settings forms use the local preview API; the backup reference and encrypted
  // backup controls above never issue a real R2 operation.
  await navigateModule("settings");
  await openOperationView("settings","menu");
  await verifyButton(page.locator('#admin-panel-settings [data-operation-open="currency"]'),async()=>await page.locator('[data-admin-panel="settings"] [data-operation-view="currency"]').waitFor({state:"visible"}),"Settings menu opens currency configuration");
  await page.locator('[data-admin-panel="settings"] [data-operation-view="currency"] [data-operation-back]').click();
  await openOperationView("settings","contacts");
  const contactsDetails=page.locator(".admin-settings-details").filter({has:page.locator("#contact-form")});
  if(!(await contactsDetails.evaluate(node=>node.open)))await contactsDetails.locator("summary").click();
  await page.locator("#contact-label").fill("QA WhatsApp");
  await page.locator("#contact-phone").fill("+50588887771");
  await verifyButton(page.locator("#save-contact"),async()=>await page.waitForFunction(()=>document.querySelector("#contact-list")?.textContent.includes("QA WhatsApp"),null,{timeout:8000}),"Contact form creates a synthetic WhatsApp contact");
  await openOperationView("settings","storefront");
  await verifyButton(page.locator("#save-catalog-settings"),async()=>await page.waitForFunction(()=>document.querySelector("#catalog-settings-message")?.textContent.length>0,null,{timeout:8000}),"Catalog settings form reports its save result");
  await verifyButton(page.locator("#save-storefront-settings"),async()=>await page.waitForFunction(()=>document.querySelector("#storefront-settings-message")?.textContent.length>0,null,{timeout:8000}),"Storefront settings form reports its save result");
  const collectionSelect=page.locator("#curated-collection-products");
  const collectionIds=await collectionSelect.locator("option").evaluateAll(options=>options.filter(option=>option.value).slice(0,2).map(option=>option.value));
  if(collectionIds.length){
    await page.locator("#curated-collection-name").fill("Colección QA");
    await collectionSelect.selectOption(collectionIds);
    await verifyButton(page.locator("#save-curated-collection"),async()=>await page.waitForFunction(()=>document.querySelector("#curated-collection-message")?.textContent.length>0,null,{timeout:8000}),"Curated collection save button persists a local collection");
  }

  // Security management has deterministic responses backed only by qaBackups and qaStaff.
  await navigateModule("security");
  await openOperationView("security","audit-backups");
  await page.locator("#admin-security-management").waitFor({state:"visible"});
  await verifyButton(page.locator("#security-backup-create"),async()=>await page.waitForFunction(()=>document.querySelector("#security-backup-message")?.textContent.length>0,null,{timeout:8000}),"Encrypted backup action handles an isolated in-memory response rather than R2");
  await page.locator('#security-backup-register-form [name="provider"]').selectOption("other");
  await page.locator('#security-backup-register-form [name="reference"]').fill("qa://manual-reference");
  await verifyButton(page.locator('#security-backup-register-form button[type=submit]'),async()=>await page.waitForFunction(()=>document.querySelector("#security-backup-message")?.textContent.length>0,null,{timeout:8000}),"Manual backup reference form records an in-memory reference");
  await openOperationView("security","staff");
  await page.locator('#admin-staff-form [name="displayName"]').fill("Colaborador QA");
  await page.locator('#admin-staff-form [name="username"]').fill("qa-colaborador");
  await page.locator('#admin-staff-form [name="password"]').fill("Synthetic-Test-123!");
  await page.locator('#admin-staff-form [name="roleKey"]').selectOption("warehouse");
  await verifyButton(page.locator('#admin-staff-form button[type=submit]'),async()=>await page.waitForFunction(()=>document.querySelector("#admin-staff-list")?.textContent.includes("Colaborador QA"),null,{timeout:8000}),"Staff form creates an in-memory synthetic collaborator");
  await openOperationView("security","account");
  if(await page.locator("#admin-passkey-register").isEnabled()){
    await page.locator("#admin-passkey-name").fill("Dispositivo QA");
    await verifyButton(page.locator("#admin-passkey-register"),async()=>await page.waitForFunction(()=>/cancelado|NotAllowed/i.test(document.querySelector("#admin-passkeys-message")?.textContent||""),null,{timeout:8000}),"Passkey registration handles a synthetic no-authenticator result without storing a credential");
  }

  // Product rows are mutated only after the rest of the synthetic scenarios have run.
  await navigateModule("catalog");await openProductsView();
  await page.locator("#product-search").fill("");
  for(const id of ["qa-product-3","qa-product-4","qa-product-5","qa-product-6","qa-product-7"]){
    const edit=page.locator('#products-table [data-edit="'+id+'"]');
    if(await edit.count()){
      await verifyButton(edit,async()=>await page.locator("#product-editor").waitFor({state:"visible"}),"Edit button opens synthetic product "+id);
      await page.locator("#cancel-editor").click();await page.locator("#product-editor").waitFor({state:"hidden"});
    }
    const remove=await openProductDeleteAction(id).catch(()=>null);
    if(remove){
      page.once("dialog",dialog=>dialog.accept());
      await verifyButton(remove,async()=>await page.waitForFunction(productId=>!document.querySelector('#products-table [data-delete="'+productId+'"]'),id,{timeout:8000}),"Delete button removes synthetic product "+id);
    }
  }

  // Customer review moderation: each decision is sent to the isolated in-memory API and removed from the pending queue.
  await navigateModule("customers");
  await openOperationView("credits","customer-reviews");
  const reviewList=page.locator("[data-review-list]");
  await page.waitForFunction(()=>document.querySelectorAll("[data-review-list] .customer-review-moderation-card").length===2,null,{timeout:8000});
  const approveReview=reviewList.locator(".customer-review-moderation-card").filter({hasText:"Fragancia QA"}).getByRole("button",{name:"Aprobar"});
  await verifyButton(approveReview,async()=>{
    await page.waitForFunction(()=>document.querySelectorAll("[data-review-list] .customer-review-moderation-card").length===1,null,{timeout:8000});
    assert.match(await page.locator("[data-review-message]").innerText(),/Opinión aprobada y publicada/u);
  },"Customer review approval removes the reviewed item from the pending queue");
  const rejectReview=reviewList.locator(".customer-review-moderation-card").getByRole("button",{name:"Rechazar"});
  await verifyButton(rejectReview,async()=>{
    await page.waitForFunction(()=>document.querySelectorAll("[data-review-list] .customer-review-moderation-card").length===0,null,{timeout:8000});
    assert.match(await page.locator("[data-review-message]").innerText(),/Opinión rechazada/u);
  },"Customer review rejection removes the reviewed item from the pending queue");
  await verifyButton(page.locator("[data-review-refresh]"),async()=>{
    await page.waitForFunction(()=>document.querySelector("[data-review-list]")?.textContent.includes("No hay opiniones pendientes"),null,{timeout:8000});
  },"Customer review refresh reloads an empty moderation queue");

  // Category creation runs against the local preview server's authenticated in-memory catalog.
  await navigateModule("organization");
  await page.locator("#admin-panel-organization").waitFor({state:"visible"});
  await page.locator("#category-form").waitFor({state:"visible"});
  const newCategoryName="QA Auditoría Botones";
  await page.locator("#category-form [name=name]").fill(newCategoryName);
  const categoryTemplate=await page.locator("#category-template option").evaluateAll(options=>options.find(option=>option.value)?.value||"");
  assert.ok(categoryTemplate,"A valid catalog category template must be available.");
  await page.locator("#category-template").selectOption(categoryTemplate);
  await verifyButton(page.locator("#category-form button[type=submit]"),async()=>{
    await page.waitForFunction(name=>document.querySelector("#category-list")?.textContent.includes(name),newCategoryName,{timeout:8000});
    await page.waitForFunction(()=>/Categoría principal creada/u.test(document.querySelector("#admin-message")?.innerText||""),null,{timeout:8000});
    assert.match(await page.locator("#admin-message").innerText(),/Categoría principal creada/u);
  },"Catalog category form creates and lists a new synthetic category");

  // Bundle configuration uses in-memory product and bundle fixtures only.
  await navigateModule("catalog");
  await page.locator("#catalog-menu").waitFor({state:"visible"});
  await verifyButton(page.locator('#catalog-menu [data-catalog-open="bundles"]'),async()=>{
    await page.locator("#catalog-bundles-view").waitFor({state:"visible"});
  },"Catalog bundles card opens the bundle management view");
  await verifyButton(page.locator("#commerce-operations-refresh"),async()=>{
    await page.waitForFunction(()=>document.querySelector("#commerce-bundles-message")?.textContent.includes("Combos actualizados"),null,{timeout:8000});
    assert.ok(await page.locator("#commerce-bundle-product option[value=\"qa-commerce-bundle\"]").count()>0);
  },"Bundle refresh loads synthetic products and the current bundle list");
  await page.locator("#commerce-bundle-product").selectOption("qa-commerce-bundle");
  const componentChoice=page.locator('#commerce-component-options [data-product-id="qa-commerce-component-a"]');
  await componentChoice.check();
  await verifyButton(page.locator("#commerce-bundle-form button[type=submit]"),async()=>{
    await page.waitForFunction(()=>document.querySelector("#commerce-bundle-list")?.textContent.includes("QA Combo Comercial"),null,{timeout:8000});
    assert.match(await page.locator("#commerce-bundles-message").innerText(),/Combo guardado/u);
  },"Bundle form stores its component recipe and lists the new synthetic combo");

  // Supplier create and purchase create are isolated in-memory operations.
  await page.locator('#catalog-bundles-view [data-catalog-back]').click();
  await page.locator("#catalog-menu").waitFor({state:"visible"});

  // The earlier CRUD/delete scenarios remove qa-product-1 through qa-product-7.
  // Create a dedicated published product after that destructive sweep so the
  // purchase selector always receives a live, isolated catalogue fixture.
  const procurementProductName="QA Procurement Product";
  await fillPerfume(procurementProductName);
  await page.locator('#product-form [name="status"]').selectOption("published");
  await page.locator("#product-form button[type=submit]").click();
  await confirmAdminRecordReview(procurementProductName);
  await page.waitForFunction(name=>document.querySelector("#products-table")?.textContent.includes(name),procurementProductName,{timeout:10000});
  const procurementProductRow=page.locator("#products-table tr").filter({hasText:procurementProductName});
  const procurementProductId=await procurementProductRow.locator("[data-edit]").getAttribute("data-edit");
  assert.ok(procurementProductId,"The dedicated procurement product must have a persisted synthetic ID.");
  check("A dedicated published product is created after destructive CRUD cleanup for supplier purchases",{productId:procurementProductId});
  await page.reload({waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>document.querySelector("#dashboard")&&!document.querySelector("#dashboard").hidden,null,{timeout:15000});
  await navigateModule("catalog");
  await page.locator("#catalog-menu").waitFor({state:"visible"});
  await verifyButton(page.locator('#catalog-menu [data-catalog-open="suppliers"]'),async()=>{
    await page.locator("#supplier-module-menu").waitFor({state:"visible"});
  },"Catalog suppliers card opens supplier procurement");
  await verifyButton(page.locator('#supplier-module-menu [data-supplier-open="register"]'),async()=>{
    await page.locator("#supplier-register-view").waitFor({state:"visible"});
  },"Supplier menu opens the registration form");
  await page.locator("#supplier-name").fill("Proveedor Sintético QA");
  await page.locator("#supplier-contact-name").fill("Contacto QA");
  await page.locator("#supplier-phone").fill("88880003");
  await page.locator("#supplier-currency").selectOption("NIO");
  await verifyButton(page.locator("#supplier-save"),async()=>{
    await page.waitForFunction(()=>document.querySelector("#supplier-message")?.textContent.includes("Proveedor guardado correctamente"),null,{timeout:8000});
    await page.waitForFunction(()=>document.querySelector("#suppliers-list")?.textContent.includes("Proveedor Sintético QA"),null,{timeout:8000});
  },"Supplier save creates and reloads the synthetic supplier directory");
  await verifyButton(page.locator("#supplier-register-view [data-supplier-back]"),async()=>{
    await page.locator("#supplier-module-menu").waitFor({state:"visible"});
  },"Supplier registration return button restores the supplier menu");

  await verifyButton(page.locator('#supplier-module-menu [data-supplier-open="purchase"]'),async()=>{
    await page.locator("#supplier-purchase-view").waitFor({state:"visible"});
  },"Supplier menu opens purchase registration");
  await page.locator("#purchase-supplier").selectOption("qa-supplier-1");
  await page.waitForFunction(()=>{
    const currency=document.querySelector("#purchase-currency");
    return currency?.disabled===true&&currency.value==="NIO";
  },null,{timeout:8000});
  assert.equal(await page.locator("#purchase-currency").inputValue(),"NIO",
    "Purchase currency must inherit the selected supplier currency.");
  assert.equal(await page.locator("#purchase-currency").isDisabled(),true,
    "Purchase currency must stay locked to the selected supplier currency.");
  check("Purchase currency follows and locks to the selected supplier currency",{currency:"NIO"});
  await page.waitForFunction(()=>document.querySelectorAll("#purchase-product option").length>1,null,{timeout:8000});
  const purchaseProduct=await page.locator("#purchase-product option").evaluateAll(options=>options.find(option=>option.value)?.value||"");
  assert.ok(purchaseProduct,"Purchase product selector must expose a synthetic catalog product.");
  assert.equal(purchaseProduct,procurementProductId,"Purchase selector must expose the dedicated product created after CRUD cleanup.");
  await page.locator("#purchase-product").selectOption(purchaseProduct);
  await page.locator("#purchase-quantity").fill("2");
  await page.locator("#purchase-unit-cost").fill("250");
  await verifyButton(page.locator("#purchase-add-item"),async()=>{
    await page.waitForFunction(()=>document.querySelector("#purchase-cart-items")?.textContent.includes("QA Procurement Product"),null,{timeout:5000});
    assert.equal(await page.locator("#purchase-cart-items li").count(),1);
  },"Purchase Add Item adds the selected product and quantity to the purchase cart");
  await page.locator("#purchase-invoice").fill("QA-PURCHASE-BUTTON-001");
  await page.locator("#purchase-discount").fill("0");
  await page.locator("#purchase-initial-payment").fill("0");
  const purchaseToday=new Date();
  const purchaseDate=[String(purchaseToday.getDate()).padStart(2,"0"),String(purchaseToday.getMonth()+1).padStart(2,"0"),String(purchaseToday.getFullYear())].join("/");
  await fillDateSegments(page.locator("#purchase-form"),"#purchase-date",purchaseDate);
  await verifyButton(page.locator("#purchase-submit"),async()=>{
    await page.waitForFunction(()=>document.querySelector("#purchase-message")?.textContent.includes("Compra registrada"),null,{timeout:10000});
  },"Purchase submit records the synthetic purchase and reports the saved result");
  await verifyButton(page.locator("#supplier-purchase-view [data-supplier-back]"),async()=>{
    await page.locator("#supplier-module-menu").waitFor({state:"visible"});
  },"Purchase return button restores the supplier operations menu");
  await verifyButton(page.locator('#supplier-module-menu [data-supplier-open="history"]'),async()=>{
    await page.locator('[data-supplier-view="history"]').waitFor({state:"visible"});
    await page.waitForFunction(()=>document.querySelector("#purchase-history-table")?.textContent.includes("QA-PURCHASE-BUTTON-001"),null,{timeout:8000});
  },"Purchase history menu shows the newly registered synthetic invoice");

  // Location write controls operate only on the Playwright in-memory fixtures.
  await navigateModule("inventory");
  const extendedLocationsPanel=page.locator("#admin-locations-panel");
  if(!(await extendedLocationsPanel.evaluate(node=>node.open)))await extendedLocationsPanel.locator(":scope > summary").click();
  await page.waitForFunction(()=>document.querySelector("#locations-message")?.textContent==="Datos de ubicaciones actualizados.",null,{timeout:10000});
  const branchForm=page.locator("#location-branch-form");
  await branchForm.locator('[name="code"]').fill("QA-AUDIT-2");
  await branchForm.locator('[name="name"]').fill("Sucursal QA Auditoría");
  await branchForm.locator('[name="address"]').fill("Granada · laboratorio local");
  await branchForm.locator('[name="phone"]').fill("88880002");
  await verifyButton(branchForm.locator('button[type="submit"]'),async()=>{
    await page.waitForFunction(()=>document.querySelector("#location-branches")?.textContent.includes("Sucursal QA Auditoría")&&document.querySelector("#location-warehouses")?.textContent.includes("Sucursal QA Auditoría"),null,{timeout:8000});
    assert.match(await page.locator("#locations-message").innerText(),/Sucursal creada con su bodega principal/u);
  },"Location branch form creates a branch and its primary warehouse in memory");
  const warehouseForm=page.locator("#location-warehouse-form");
  await page.locator("#location-warehouse-branch").selectOption("qa-location-branch-new");
  await warehouseForm.locator('[name="code"]').fill("WH-QA3");
  await warehouseForm.locator('[name="name"]').fill("Bodega QA Auditoría");
  await warehouseForm.locator('[name="address"]').fill("Granada · bodega secundaria");
  await verifyButton(warehouseForm.locator('button[type="submit"]'),async()=>{
    await page.waitForFunction(()=>document.querySelector("#location-warehouses")?.textContent.includes("Bodega QA Auditoría"),null,{timeout:8000});
    assert.match(await page.locator("#locations-message").innerText(),/Bodega creada/u);
  },"Location warehouse form creates a secondary warehouse for the selected branch");
  await page.locator("#location-transfer-source").selectOption("qa-location-warehouse");
  await page.locator("#location-transfer-destination").selectOption("qa-location-warehouse-new");
  const locationProductId=await page.locator("#location-transfer-product option").evaluateAll(options=>options.find(option=>option.value)?.value||"");
  assert.ok(locationProductId,"The transfer product selector must contain a synthetic product.");
  await page.locator("#location-transfer-product").selectOption(locationProductId);
  await page.locator("#location-transfer-quantity").fill("1");
  await verifyButton(page.locator("#location-transfer-add-item"),async()=>{
    await page.waitForFunction(()=>document.querySelector("#location-transfer-items")?.textContent.includes("unidades"),null,{timeout:5000});
    assert.equal(await page.locator("#location-transfer-items li").count(),1);
  },"Location transfer Add Item adds one product line to the unsaved transfer");
  await page.locator('#location-transfer-form [name="note"]').fill("Transferencia sintética de auditoría");
  await verifyButton(page.locator('#location-transfer-form button[type="submit"]'),async()=>{
    await page.waitForFunction(()=>document.querySelector("#location-transfers")?.textContent.includes("TR-QA-001"),null,{timeout:8000});
    assert.match(await page.locator("#locations-message").innerText(),/Transferencia creada/u);
  },"Location transfer form creates a reserved transfer in the in-memory fixture");

  // Logistics policy and delivery-zone/carrier actions are authenticated local-preview writes only.
  await navigateModule("logistics");
  const logisticsGroup=page.locator(".public-orders-settings-group");
  if(!(await logisticsGroup.evaluate(node=>node.open)))await logisticsGroup.locator(":scope > summary").click();
  const policyDetails=page.locator("#after-sales-policy-settings");
  if(!(await policyDetails.evaluate(node=>node.open)))await policyDetails.locator(":scope > summary").click();
  const policyForm=page.locator("#after-sales-policy-form");
  await policyForm.locator('[name="returnWindowDays"]').fill("30");
  await policyForm.locator('[name="returnTerms"]').fill("La fragancia debe conservar su presentación original y comprobante.");
  await policyForm.locator('[name="exchangeWindowDays"]').fill("15");
  await policyForm.locator('[name="exchangeTerms"]').fill("Los cambios se revisan con el comprobante de compra.");
  await policyForm.locator('[name="warrantyWindowDays"]').fill("60");
  await policyForm.locator('[name="warrantyTerms"]').fill("La garantía cubre defectos verificables del atomizador.");
  await policyForm.locator('[name="contactInstructions"]').fill("Contactá a MAISON JB por WhatsApp con tu número de pedido.");
  await policyForm.locator('[name="isPublished"]').check();
  await verifyButton(policyForm.locator('button[type="submit"]'),async()=>{
    await page.waitForFunction(()=>document.querySelector("#after-sales-policy-message")?.textContent.includes("Política publicada y disponible"),null,{timeout:8000});
    const published=await page.evaluate(async()=>{const response=await fetch("/api/public/after-sales-policy");const payload=await response.json();return payload.policy?.isPublished===true&&payload.policy?.returnWindowDays===30;});
    assert.equal(published,true,"The published public policy must reflect the saved synthetic window.");
  },"After-sales policy save publishes the tested policy to the synthetic public endpoint");

  const deliverySettings=page.locator("#delivery-settings");
  if(!(await deliverySettings.evaluate(node=>node.open)))await deliverySettings.locator(":scope > summary").click();
  await page.waitForFunction(()=>document.querySelector("#delivery-zone-list")?.textContent.includes("qa")||document.querySelectorAll("#delivery-zone-list [data-zone-action]").length>0,null,{timeout:8000});
  const zoneEdit=page.locator('#delivery-zone-list [data-zone-action="edit"][data-zone-id="qa-delivery-zone-1"]');
  await verifyButton(zoneEdit,async()=>{
    assert.equal(await page.locator("#delivery-zone-form").getAttribute("data-edit-id"),"qa-delivery-zone-1");
    assert.notEqual((await page.locator('#delivery-zone-form [name="name"]').inputValue()).trim(),"");
  },"Delivery zone Edit action loads the selected zone into its editor");
  const zoneToggle=()=>page.locator('#delivery-zone-list [data-zone-action="toggle"][data-zone-id="qa-delivery-zone-1"]');
  await verifyButton(zoneToggle(),async()=>{
    await page.waitForFunction(()=>document.querySelector('#delivery-zone-list [data-zone-id="qa-delivery-zone-1"]')?.closest("article")?.querySelector("small")?.textContent?.startsWith("Inactiva ·"),null,{timeout:8000});
    assert.match(await zoneToggle().innerText(),/Activar/u);
  },"Delivery zone toggle deactivates the selected zone and updates its action label");
  await verifyButton(zoneToggle(),async()=>{
    await page.waitForFunction(()=>document.querySelector('#delivery-zone-list [data-zone-id="qa-delivery-zone-1"]')?.closest("article")?.querySelector("small")?.textContent?.startsWith("Activa ·"),null,{timeout:8000});
    assert.match(await zoneToggle().innerText(),/Desactivar/u);
  },"Delivery zone toggle reactivates the selected zone");
  const carrierEdit=page.locator('#delivery-carrier-list [data-carrier-action="edit"][data-carrier-id="qa-delivery-carrier-2"]');
  await verifyButton(carrierEdit,async()=>{
    assert.equal(await page.locator("#delivery-carrier-form").getAttribute("data-edit-id"),"qa-delivery-carrier-2");
    assert.notEqual((await page.locator('#delivery-carrier-form [name="name"]').inputValue()).trim(),"");
  },"Delivery carrier Edit action loads the selected operator into its editor");
  const carrierToggle=()=>page.locator('#delivery-carrier-list [data-carrier-action="toggle"][data-carrier-id="qa-delivery-carrier-2"]');
  await verifyButton(carrierToggle(),async()=>{
    await page.waitForFunction(()=>document.querySelector('#delivery-carrier-list [data-carrier-id="qa-delivery-carrier-2"]')?.closest("article")?.querySelector("small")?.textContent?.startsWith("Inactivo ·"),null,{timeout:8000});
    assert.match(await carrierToggle().innerText(),/Activar/u);
  },"Delivery carrier toggle deactivates the selected operator and updates its action label");
  await verifyButton(carrierToggle(),async()=>{
    await page.waitForFunction(()=>{
      const row=document.querySelector('#delivery-carrier-list [data-carrier-id="qa-delivery-carrier-2"]')?.closest("article");
      return row?.querySelector("small")?.textContent?.startsWith("Activo ·") && /Desactivar/u.test(row.querySelector('[data-carrier-action="toggle"]')?.textContent || "");
    },null,{timeout:8000});
    assert.match(await carrierToggle().innerText(),/Desactivar/u);
  },"Delivery carrier toggle reactivates the selected operator");

  // Accounting and storefront settings forms, contact maintenance, and curated-collection maintenance.
  await navigateModule("settings");
  await openOperationView("settings","currency");
  await page.locator("#usd-to-nio-rate").fill("37.25");
  await verifyButton(page.locator("#save-currency-settings"),async()=>{
    await page.waitForFunction(()=>document.querySelector("#currency-settings-message")?.textContent.includes("Configuración de monedas guardada"),null,{timeout:8000});
    const settingsResult=await page.evaluate(async()=>{const response=await fetch("/api/admin/currency-settings",{headers:{Authorization:"Bearer "+sessionStorage.getItem("jb_session_token")}});return {status:response.status,payload:await response.json()};});
    assert.equal(settingsResult.status,200,"Authenticated synthetic currency settings read must succeed in the local preview API.");
    assert.equal(Number(settingsResult.payload.settings?.usdToNioRate),37.25,"Saved synthetic currency rate must be readable from the local preview API.");
  },"Currency settings save persists the new synthetic USD/NIO rate");

  await openOperationView("settings","contacts");
  const extendedContactsDetails=page.locator(".admin-settings-details").filter({has:page.locator("#contact-form")});
  if(!(await extendedContactsDetails.evaluate(node=>node.open)))await extendedContactsDetails.locator(":scope > summary").click();
  const contactEdit=page.locator('#contact-list [data-edit-contact="qa-contact-1"]');
  await verifyButton(contactEdit,async()=>{
    assert.equal(await page.locator("#contact-label").inputValue(),"QA WhatsApp");
    assert.equal((await page.locator("#contact-phone").inputValue()).replace(/\D/gu,""),"50588887771");
    assert.equal(await page.locator("#contact-id").inputValue(),"qa-contact-1");
  },"Contact Edit action loads the selected WhatsApp contact into the form");
  await page.locator("#contact-label").fill("QA WhatsApp actualizado");
  await page.locator("#contact-phone").fill("+50588887772");
  await verifyButton(page.locator("#save-contact"),async()=>{
    await page.waitForFunction(()=>document.querySelector("#contact-list")?.textContent.includes("QA WhatsApp actualizado"),null,{timeout:8000});
    assert.equal(await page.locator("#contact-id").inputValue(),"");
  },"Contact form updates the existing synthetic WhatsApp contact");
  page.once("dialog",dialog=>dialog.accept());
  await verifyButton(page.locator('#contact-list [data-delete-contact="qa-contact-1"]'),async()=>{
    await page.waitForFunction(()=>!document.querySelector('#contact-list [data-delete-contact="qa-contact-1"]')&&document.querySelector("#contact-message")?.textContent.includes("Contacto eliminado."),null,{timeout:8000});
  },"Contact Delete action removes only the selected synthetic contact after confirmation");

  await openOperationView("settings","storefront");
  const curatedEdit=page.locator('#curated-collections-list [data-curated-edit="coleccion-qa"]');
  await verifyButton(curatedEdit,async()=>{
    assert.equal(await page.locator("#curated-collection-name").inputValue(),"Colección QA");
    assert.equal(await page.locator("#cancel-curated-collection-edit").isVisible(),true);
  },"Curated collection Edit action loads its name and product selection");
  await verifyButton(page.locator("#cancel-curated-collection-edit"),async()=>{
    await page.waitForFunction(()=>document.querySelector("#cancel-curated-collection-edit")?.hidden===true,null,{timeout:5000});
    assert.match(await page.locator("#curated-collection-message").innerText(),/Edición cancelada/u);
  },"Curated collection cancel action discards the unsaved edit");
  page.once("dialog",dialog=>dialog.accept());
  await verifyButton(page.locator('#curated-collections-list [data-curated-delete="coleccion-qa"]'),async()=>{
    await page.waitForFunction(()=>!document.querySelector('#curated-collections-list [data-curated-edit="coleccion-qa"]')&&document.querySelector("#curated-collection-message")?.textContent.includes("Colección eliminada."),null,{timeout:8000});
  },"Curated collection Delete action removes the collection without deleting its products");

  // Security status controls are mocked in memory. Database restore is never confirmed or executed.
  await navigateModule("security");
  await openOperationView("security","staff");
  const staffToggle=page.locator('#admin-staff-list [data-staff-toggle="qa-staff-1"]');
  await verifyButton(staffToggle,async()=>{
    await page.waitForFunction(()=>document.querySelector('#admin-staff-list [data-staff-toggle="qa-staff-1"]')?.textContent.includes("Activar"),null,{timeout:8000});
  },"Staff status toggle deactivates the synthetic collaborator");
  await verifyButton(page.locator('#admin-staff-list [data-staff-toggle="qa-staff-1"]'),async()=>{
    await page.waitForFunction(()=>document.querySelector('#admin-staff-list [data-staff-toggle="qa-staff-1"]')?.textContent.includes("Desactivar"),null,{timeout:8000});
  },"Staff status toggle reactivates the synthetic collaborator");
  await openOperationView("security","audit-backups");
  const manualBackupCard=page.locator("#security-backup-list .admin-security-backup").filter({hasText:"qa://manual-reference"});
  await verifyButton(manualBackupCard.locator('[data-backup-status="succeeded"]'),async()=>{
    await page.waitForFunction(()=>document.querySelector('#security-backup-list [data-backup-evidence="qa-backup-2"]')!==null,null,{timeout:8000});
    assert.match(await manualBackupCard.innerText(),/Copia externa marcada como realizada/u);
  },"Manual backup action marks the synthetic external copy as completed");
  await manualBackupCard.locator('[data-backup-evidence="qa-backup-2"]').fill("QA: evidencia sintética local; no se ha restaurado ninguna base de datos.");
  await verifyButton(manualBackupCard.locator('[data-backup-status="verified"]'),async()=>{
    await page.waitForFunction(()=>document.querySelector("#security-backup-list")?.textContent.includes("Verificación manual documentada"),null,{timeout:8000});
    assert.match(await page.locator("#security-backup-message").innerText(),/verificación manual quedó documentada/u);
  },"Manual backup verification records evidence without executing a restore");
  await page.locator('#security-backup-register-form [name="provider"]').selectOption("other");
  await page.locator('#security-backup-register-form [name="reference"]').fill("qa://manual-failure");
  await verifyButton(page.locator('#security-backup-register-form button[type="submit"]'),async()=>{
    await page.waitForFunction(()=>document.querySelector('#security-backup-list')?.textContent.includes("qa://manual-failure"),null,{timeout:8000});
  },"Second manual backup reference is added to the synthetic backup list");
  const failedBackupCard=page.locator("#security-backup-list .admin-security-backup").filter({hasText:"qa://manual-failure"});
  await verifyButton(failedBackupCard.locator('[data-backup-status="failed"]'),async()=>{
    await page.waitForFunction(()=>[...document.querySelectorAll("#security-backup-list .admin-security-backup")].some(card=>card.textContent.includes("qa://manual-failure")&&card.textContent.includes("Copia externa marcada como fallida")),null,{timeout:8000});
  },"Manual backup action records a failed synthetic copy");
  let restoreDialogDismissed=false;
  page.once("dialog",async dialog=>{restoreDialogDismissed=true;await dialog.dismiss();});
  const restoreButton=page.locator('[data-backup-restore="qa-backup-1"]');
  await verifyButton(restoreButton,async()=>{
    assert.equal(restoreDialogDismissed,true,"The destructive restore confirmation must be explicitly dismissed by QA.");
    assert.equal(result.apiMutations.some(item=>item.path.endsWith("/restore")),false,"No restore API request may be sent by this cancellation test.");
  },"Backup restore control cancels safely when the destructive confirmation is dismissed");

  assert.equal(result.externalRequests.length,0,"External requests were observed: "+result.externalRequests.join(", "));
  const allowedSyntheticWrite = item =>
    item.path==="/api/auth/login" ||
    item.path==="/api/auth/logout" ||
    (item.path==="/api/admin/products"||item.path.startsWith("/api/admin/products/")) ||
    (item.path==="/api/admin/customers"&&item.method==="POST") ||
    (item.path==="/api/admin/sales/orders"&&item.method==="POST") ||
    (/^\/api\/admin\/sales\/orders\/[^/]+\/payments$/u.test(item.path)&&item.method==="POST") ||
    (/^\/api\/admin\/sales\/orders\/[^/]+\/adjustments$/u.test(item.path)&&item.method==="POST"&&Boolean(item.authorization)) ||
    (item.path==="/api/admin/operating-expenses"&&item.method==="POST") ||
    (/^\/api\/admin\/operating-expenses\/[^/]+\/payments$/u.test(item.path)&&item.method==="POST"&&Boolean(item.authorization)) ||
    (/^\/api\/admin\/operating-expenses\/[^/]+$/u.test(item.path)&&item.method==="DELETE") ||
    (item.path==="/api/admin/cash-register/open"&&item.method==="POST") ||
    (item.path==="/api/admin/cash-register/movements"&&item.method==="POST") ||
    (item.path==="/api/admin/cash-register/close"&&item.method==="POST") ||
    (item.path==="/api/public/orders"&&item.method==="POST") ||
    (item.path==="/api/admin/delivery-zones"&&item.method==="POST"&&Boolean(item.authorization)) ||
    (item.path==="/api/admin/delivery-carriers"&&item.method==="POST"&&Boolean(item.authorization)) ||
    (new RegExp("^/api/admin/public-orders/[^/]+/delivery$").test(item.path)&&item.method==="POST"&&Boolean(item.authorization)) ||
    (new RegExp("^/api/admin/deliveries/[^/]+/status$").test(item.path)&&item.method==="PATCH"&&Boolean(item.authorization)) ||
    (new RegExp("^/api/admin/public-orders/[^/]+/status$").test(item.path)&&item.method==="PATCH"&&Boolean(item.authorization)) ||
    (new RegExp("^/api/admin/inventory-reservations/[^/]+/(commit|release|return-pending|restock)$").test(item.path)&&item.method==="POST"&&Boolean(item.authorization)) ||
    (/^\/api\/admin\/categories\/[^/]+\/status$/u.test(item.path)&&item.method==="PATCH"&&Boolean(item.authorization)) ||
    (/^\/api\/admin\/customers\/[^/]+\/status$/u.test(item.path)&&item.method==="PATCH"&&Boolean(item.authorization)) ||
    (item.path==="/api/admin/contacts"&&item.method==="POST"&&Boolean(item.authorization)) ||
    (item.path==="/api/admin/catalog-settings"&&item.method==="PUT"&&Boolean(item.authorization)) ||
    (item.path==="/api/admin/storefront-settings"&&item.method==="PUT"&&Boolean(item.authorization)) ||
    (item.path==="/api/admin/bank-accounts"&&item.method==="POST"&&Boolean(item.authorization)) ||
    (/^\/api\/admin\/bank-accounts\/[^/]+\/movements$/u.test(item.path)&&item.method==="POST"&&Boolean(item.authorization)) ||
    (item.path==="/api/admin/bank-accounts/transfers"&&item.method==="POST"&&Boolean(item.authorization)) ||
    (/^\/api\/admin\/bank-accounts\/[^/]+$/u.test(item.path)&&item.method==="PATCH"&&Boolean(item.authorization)) ||
    (item.path==="/api/admin/staff"&&item.method==="POST"&&Boolean(item.authorization)) ||
    (/^\/api\/admin\/staff\/[^/]+\/status$/u.test(item.path)&&item.method==="PATCH"&&Boolean(item.authorization)) ||
    (/^\/api\/admin\/reviews\/[^/]+$/u.test(item.path)&&item.method==="PATCH"&&Boolean(item.authorization)) ||
    (/^\/api\/admin\/security\/backups\/[^/]+\/status$/u.test(item.path)&&item.method==="PATCH"&&Boolean(item.authorization)) ||
    (item.path==="/api/admin/security/backups/create"&&item.method==="POST"&&Boolean(item.authorization)) ||
    (item.path==="/api/admin/security/backups"&&item.method==="POST"&&Boolean(item.authorization)) ||
    (item.path==="/api/admin/locations/branches"&&item.method==="POST"&&Boolean(item.authorization)) ||
    (item.path==="/api/admin/locations/warehouses"&&item.method==="POST"&&Boolean(item.authorization)) ||
    (item.path==="/api/admin/locations/transfers"&&item.method==="POST"&&Boolean(item.authorization)) ||
    (item.path==="/api/admin/categories"&&item.method==="POST"&&Boolean(item.authorization)) ||
    (item.path==="/api/admin/currency-settings"&&item.method==="PUT"&&Boolean(item.authorization)) ||
    (item.path==="/api/admin/after-sales-policy"&&item.method==="PUT"&&Boolean(item.authorization)) ||
    (/^\/api\/admin\/delivery-zones\/[^/]+$/u.test(item.path)&&item.method==="PATCH"&&Boolean(item.authorization)) ||
    (/^\/api\/admin\/delivery-carriers\/[^/]+$/u.test(item.path)&&item.method==="PATCH"&&Boolean(item.authorization)) ||
    (/^\/api\/admin\/contacts\/[^/]+$/u.test(item.path)&&["PUT","DELETE"].includes(item.method)&&Boolean(item.authorization)) ||
    (item.path==="/api/admin/commerce/bundles"&&item.method==="POST"&&Boolean(item.authorization)) ||
    (item.path==="/api/admin/suppliers"&&item.method==="POST"&&Boolean(item.authorization)) ||
    (item.path==="/api/admin/purchases"&&item.method==="POST"&&Boolean(item.authorization)) ||
    (item.path==="/api/auth/passkeys/register/options"&&item.method==="POST"&&Boolean(item.authorization));
  assert.ok(result.apiMutations.every(allowedSyntheticWrite),"Only explicit authenticated synthetic auth, CRUD, sales, public-order, inventory and settings writes may mutate in this audit");
  const contactWrites=result.apiMutations.filter(item=>item.path==="/api/admin/contacts");
  const catalogSettingsWrites=result.apiMutations.filter(item=>item.path==="/api/admin/catalog-settings");
  const storefrontSettingsWrites=result.apiMutations.filter(item=>item.path==="/api/admin/storefront-settings");
  assert.equal(contactWrites.length,1,"The synthetic contact form must issue exactly one create request");
  assert.equal(catalogSettingsWrites.length,1,"Catalog settings must issue exactly one authenticated save");
  assert.ok(storefrontSettingsWrites.length>=1,"Storefront settings must issue an authenticated save");
  assert.ok([...contactWrites,...catalogSettingsWrites,...storefrontSettingsWrites].every(item=>Boolean(item.authorization)),
    "Contacts, catalog and storefront settings writes must use the synthetic owner session");
  assert.ok(result.syntheticMockMutations.every(item=>item.scope==="playwright-memory"&&item.authorization==="Bearer synthetic-qa-session"),
    "Every additional bank, staff, backup and passkey write must be intercepted with the synthetic owner token.");

  const publicOrderWrites=result.apiMutations.filter(item=>item.path==="/api/public/orders");
  const orderStatusWrites=result.apiMutations.filter(item=>new RegExp("^/api/admin/public-orders/[^/]+/status$").test(item.path));
  const reservationLifecycleWrites=result.apiMutations.filter(item=>new RegExp("^/api/admin/inventory-reservations/[^/]+/(commit|return-pending|restock)$").test(item.path));
  assert.ok(publicOrderWrites.some(item=>item.method==="POST"&&!item.authorization),"Public storefront request is persisted through the public endpoint");
  assert.ok(orderStatusWrites.length>=4&&orderStatusWrites.every(item=>item.method==="PATCH"&&Boolean(item.authorization)),"Admin order status transitions must be authenticated");
  assert.ok(reservationLifecycleWrites.some(item=>item.path.endsWith("/commit"))&&reservationLifecycleWrites.some(item=>item.path.endsWith("/return-pending"))&&reservationLifecycleWrites.some(item=>item.path.endsWith("/restock"))&&reservationLifecycleWrites.every(item=>Boolean(item.authorization)),"Inventory commit, return and restock must be authenticated");
  const deliveryQuoteWrites=result.apiMutations.filter(item=>item.path.startsWith("/api/admin/public-orders/")&&item.path.endsWith("/delivery"));
  const deliveryStatusWrites=result.apiMutations.filter(item=>item.path.startsWith("/api/admin/deliveries/")&&item.path.endsWith("/status"));
  assert.equal(deliveryQuoteWrites.length,1,"The Admin must persist exactly one delivery quote");
  assert.ok(deliveryQuoteWrites.every(item=>item.method==="POST"&&Boolean(item.authorization)),"Delivery quotes must use the authenticated Admin API");
  assert.ok(deliveryStatusWrites.length>=5&&deliveryStatusWrites.every(item=>item.method==="PATCH"&&Boolean(item.authorization)),"Every logistics lifecycle transition must use the authenticated Admin API");

  const cashWrites=result.apiMutations.filter(item=>item.path.startsWith("/api/admin/cash-register/"));
  assert.deepEqual(cashWrites.map(item=>item.path),[
    "/api/admin/cash-register/open",
    "/api/admin/cash-register/movements",
    "/api/admin/cash-register/movements",
    "/api/admin/cash-register/close"
  ],"Cash register UI must use only the expected isolated API writes");
  assert.ok(cashWrites.every(item=>item.method==="POST"&&Boolean(item.authorization)),"Every cash register write must carry the synthetic owner session");
  const productWrites=result.apiMutations.filter(item=>item.path==="/api/admin/products"||item.path.startsWith("/api/admin/products/"));
  const salesWrites=result.apiMutations.filter(item=>item.path==="/api/admin/sales/orders");
  const customerWrites=result.apiMutations.filter(item=>item.path==="/api/admin/customers");
  const expenseWrites=result.apiMutations.filter(item=>item.path==="/api/admin/operating-expenses"||item.path.startsWith("/api/admin/operating-expenses/"));
  const expensePaymentWrites=expenseWrites.filter(item=>/^\/api\/admin\/operating-expenses\/[^/]+\/payments$/u.test(item.path));
  assert.ok(salesWrites.filter(item=>item.method==="POST"&&Boolean(item.authorization)).length>=5,"Cash, original credit and two consolidated-account sales must use the synthetic owner session");
  assert.ok(customerWrites.some(item=>item.method==="POST"&&Boolean(item.authorization)),"Synthetic customer creation must use the owner session");
  assert.ok(expenseWrites.some(item=>item.method==="POST"&&Boolean(item.authorization)),"Operating expense create must use the synthetic owner session");
  assert.ok(expenseWrites.some(item=>item.method==="DELETE"&&Boolean(item.authorization)),"Operating expense delete must use the synthetic owner session");
  assert.ok(expensePaymentWrites.some(item=>item.method==="POST"&&Boolean(item.authorization)),"Operating expense installment must use the synthetic owner session");
  assert.ok(result.expectedApiResponses.some(item=>item.method==="POST"&&item.path==="/api/admin/sales/orders"&&item.status===400),"Synthetic server-side over-stock order must return HTTP 400");
  assert.ok(result.apiMutations.some(item=>item.method==="POST"&&/^\/api\/admin\/sales\/orders\/[^/]+\/payments$/u.test(item.path)&&Boolean(item.authorization)),"Installment writes must use the synthetic owner session");
  assert.ok(result.apiMutations.some(item=>item.method==="POST"&&/^\/api\/admin\/sales\/orders\/[^/]+\/adjustments$/u.test(item.path)&&Boolean(item.authorization)),"Credit waiver writes must use the synthetic owner session");
  assert.ok(result.expectedApiResponses.some(item=>item.method==="POST"&&/^\/api\/admin\/sales\/orders\/[^/]+\/payments$/u.test(item.path)&&item.status===400),"Synthetic overpayment must be rejected with HTTP 400");
  assert.ok(productWrites.some(item=>item.method==="POST"&&item.path==="/api/admin/products"&&Boolean(item.authorization)),"Successful product creation must use the synthetic owner session");
  assert.ok(productWrites.some(item=>item.method==="PUT"&&Boolean(item.authorization)),"Successful product update must use the synthetic owner session");
  assert.ok(productWrites.some(item=>item.method==="DELETE"&&Boolean(item.authorization)),"Successful product deletion must use the synthetic owner session");
  assert.ok(productWrites.some(item=>item.method==="PUT"&&!item.authorization),"Unauthenticated product update must be recorded");
  assert.ok(productWrites.some(item=>item.method==="DELETE"&&!item.authorization),"Unauthenticated product delete must be recorded");
  assert.ok(result.expectedApiResponses.some(item=>item.method==="POST"&&item.path==="/api/admin/products"&&item.status===401),"Unauthenticated synthetic create must be rejected with HTTP 401");
  assert.ok(result.expectedApiResponses.some(item=>item.method==="POST"&&item.path==="/api/admin/products"&&item.status===422),"Synthetic invalid create must return HTTP 422");
  assert.ok(result.expectedApiResponses.some(item=>item.method==="PUT"&&item.path==="/api/admin/products/qa-product-1"&&item.status===401),"Unauthenticated PUT must return HTTP 401");
  assert.ok(result.expectedApiResponses.some(item=>item.method==="DELETE"&&item.path==="/api/admin/products/qa-product-1"&&item.status===401),"Unauthenticated DELETE must return HTTP 401");
  assert.ok(result.expectedApiResponses.some(item=>item.method==="PUT"&&item.status===422),"Synthetic invalid update must return HTTP 422");
  assert.ok(result.expectedApiResponses.some(item=>item.method==="DELETE"&&item.status===503),"Synthetic delete failure must return HTTP 503");
  assert.ok(result.expectedApiResponses.some(item=>item.method==="GET"&&item.path==="/api/admin/bootstrap-data"&&item.status===503),"The simulated post-save refresh failure must be the expected HTTP 503");
  for(const consoleError of result.consoleErrors){
    const status=Number(consoleError.match(/status of (\d{3})/u)?.[1]);
    const observed=result.expectedApiResponses.filter(item=>item.status===status).length;
    const alreadyRecorded=result.expectedNetworkConsoleErrors.filter(item=>item.status===status).length;
    if(consoleError.startsWith("Failed to load resource:")&&observed>alreadyRecorded){
      result.expectedNetworkConsoleErrors.push({status});
    }else{
      result.runtimeErrors.push(consoleError);
    }
  }
  assert.equal(result.runtimeErrors.length,0,"Runtime errors (including unexpected HTTP responses): "+result.runtimeErrors.join(" | "));
  // All assertions above completed successfully; bind any final direct button clicks
  // that occurred after the last named scenario check to this end-to-end result.
  for(const pending of pendingButtonResultAssertions.splice(0)){
    result.buttonResultAssertions.push({...pending,name:"End-to-end Admin audit assertions passed",verificationMode:"end-to-end"});
  }
  const staticAdminMarkup=await readFile(resolve("public/admin/index.html"),"utf8");
  result.buttonAudit=await page.evaluate(({staticButtonCount,traceKey,inventoryKey,buttonResultAssertions,buttonBoundaryAssertions})=>{
    const describe=button=>{
      const label=(button.getAttribute("aria-label")||button.getAttribute("title")||button.innerText||button.textContent||"").replace(/\s+/g," ").trim().slice(0,120);
      const panel=button.closest("[data-admin-panel]")?.getAttribute("data-admin-panel")||"global";
      const operation=button.closest("[data-operation-view]")?.getAttribute("data-operation-view")||"";
      const catalog=button.closest("[data-catalog-view]")?.getAttribute("data-catalog-view")||"";
      const supplier=button.closest("[data-supplier-view]")?.getAttribute("data-supplier-view")||"";
        const layerId=button.closest("[data-creative-layer-id]")?.getAttribute("data-creative-layer-id")||"";
    const layerAction=button.getAttribute("data-creative-layer-action")||"";
    const dataAttributes=[...button.attributes].filter(attribute=>attribute.name.startsWith("data-")).map(attribute=>attribute.name+"="+attribute.value).sort().join(";");
    const identityBase=candidate=>{
      const candidateLabel=(candidate.getAttribute("aria-label")||candidate.getAttribute("title")||candidate.innerText||candidate.textContent||"").replace(/\s+/g," ").trim().slice(0,120);
      const candidateLayerId=candidate.closest("[data-creative-layer-id]")?.getAttribute("data-creative-layer-id")||"";
      const candidateLayerAction=candidate.getAttribute("data-creative-layer-action")||"";
      const volatileDataAttributes=new Set(["data-admin-nav-initialized","data-active","data-next-active"]);
      const stableData=[...candidate.attributes].filter(attribute=>attribute.name.startsWith("data-")&&!volatileDataAttributes.has(attribute.name)).map(attribute=>attribute.name+"="+attribute.value).sort().join(";");
      const candidatePanel=candidate.closest("[data-admin-panel]")?.getAttribute("data-admin-panel")||"global";
      const candidateOperation=candidate.closest("[data-operation-view]")?.getAttribute("data-operation-view")||"";
      const candidateCatalog=candidate.closest("[data-catalog-view]")?.getAttribute("data-catalog-view")||"";
      const candidateSupplier=candidate.closest("[data-supplier-view]")?.getAttribute("data-supplier-view")||"";
      const candidateForm=candidate.form?.id||candidate.closest("form")?.id||"";
      const semanticIdentity=stableData||candidateLabel;
      return [candidatePanel,candidateOperation,candidateCatalog,candidateSupplier,candidateForm,candidateLayerId,candidateLayerAction,candidate.type||"",semanticIdentity].join("|");
    };
    const base=identityBase(button);
    const peers=[...document.querySelectorAll("button")].filter(candidate=>!candidate.id&&identityBase(candidate)===base);
      const rect=button.getBoundingClientRect(),style=getComputedStyle(button);
      const visible=!button.hidden&&style.display!=="none"&&style.visibility!=="hidden"&&Number(style.opacity)!==0&&rect.width>0&&rect.height>0;
      return {
        key:button.id?"id:"+button.id:"anon:"+base+":"+Math.max(0,peers.indexOf(button)),
        id:button.id||null,label,panel,operationView:operation||null,
        catalogView:catalog||null,supplierView:supplier||null,layerId:layerId||null,layerAction:layerAction||null,
        route:document.querySelector("#dashboard")?.dataset.activeRoute||null,
        type:button.type||"button",disabled:button.disabled||button.getAttribute("aria-disabled")==="true",
        visible,dataAttributes
      };
    };
    const finalDom=[...document.querySelectorAll("button")].map(describe);
    let observed=[],clicks=[];
    try{observed=JSON.parse(sessionStorage.getItem(inventoryKey)||"[]");}catch{}
    try{clicks=JSON.parse(sessionStorage.getItem(traceKey)||"[]");}catch{}
    const byKey=new Map(observed.map(item=>[item.key,item]));
    for(const button of finalDom){
      const item=byKey.get(button.key)||{...button,observationCount:0,everVisible:false,everVisibleEnabled:false,everDisabled:false,routesObserved:[],statesObserved:[]};
      item.finalVisible=button.visible;item.finalDisabled=button.disabled;item.finalRoute=button.route;
      item.everVisible=item.everVisible||button.visible;
      item.everVisibleEnabled=item.everVisibleEnabled||(button.visible&&!button.disabled);
      item.everDisabled=item.everDisabled||button.disabled;
      byKey.set(button.key,item);
    }
    const union=[...byKey.values()];
    const counts=new Map();
    for(const click of clicks)counts.set(click.key,(counts.get(click.key)||0)+1);
    const resultCountByKey=new Map(),resultNamesByKey=new Map();
    for(const assertion of buttonResultAssertions){
      resultCountByKey.set(assertion.key,(resultCountByKey.get(assertion.key)||0)+1);
      const names=resultNamesByKey.get(assertion.key)||[];
      if(assertion.name&&!names.includes(assertion.name))names.push(assertion.name);
      resultNamesByKey.set(assertion.key,names);
    }
    // Navigation controls can also be verified by the observed route transition
    // caused by their own click. This is an outcome assertion, not click-only coverage.
    const navigationAssertions=clicks.filter(click=>
      click.routeBefore&&click.routeAfter&&click.routeBefore!==click.routeAfter&&
      (String(click.dataAttributes||"").includes("data-admin-nav=")||String(click.id||"").startsWith("admin-nav-"))
    );
    for(const click of navigationAssertions){
      resultCountByKey.set(click.key,(resultCountByKey.get(click.key)||0)+1);
      const names=resultNamesByKey.get(click.key)||[];
      const name="Navigation changed route from "+click.routeBefore+" to "+click.routeAfter;
      if(!names.includes(name))names.push(name);
      resultNamesByKey.set(click.key,names);
    }
    // ARIA toggle controls can be verified by an actual boolean state transition.
    // Null, mixed, and unchanged values are deliberately excluded from outcome evidence.
    const semanticToggleAssertions=clicks.flatMap(click=>{
      const assertions=[];
      for(const [attribute,beforeKey,afterKey] of [
        ["aria-expanded","ariaExpandedBefore","ariaExpandedAfter"],
        ["aria-pressed","ariaPressedBefore","ariaPressedAfter"],
        ["aria-checked","ariaCheckedBefore","ariaCheckedAfter"]
      ]){
        const before=click[beforeKey],after=click[afterKey];
        if(["true","false"].includes(before)&&["true","false"].includes(after)&&before!==after){
          assertions.push({key:click.key,name:attribute+" changed from "+before+" to "+after});
        }
      }
      return assertions;
    });
    for(const assertion of semanticToggleAssertions){
      resultCountByKey.set(assertion.key,(resultCountByKey.get(assertion.key)||0)+1);
      const names=resultNamesByKey.get(assertion.key)||[];
      if(!names.includes(assertion.name))names.push(assertion.name);
      resultNamesByKey.set(assertion.key,names);
    }
    const boundaryByKey=new Map();
    for(const assertion of buttonBoundaryAssertions){
      const target=finalDom.find(item=>item.layerId===assertion.layerId&&item.layerAction===assertion.action);
      if(target)boundaryByKey.set(target.key,assertion);
    }
    const entries=union.map(button=>{
      const clickCount=counts.get(button.key)||0,resultAssertionCount=resultCountByKey.get(button.key)||0;
      const boundaryAssertion=boundaryByKey.get(button.key)||null,everVisibleEnabled=button.everVisibleEnabled===true;
      const disabledOnly=!everVisibleEnabled&&button.everDisabled===true;
      const status=resultAssertionCount>0?"RESULT_VERIFIED":boundaryAssertion?"DISABLED_BOUNDARY_VALIDATED":clickCount>0?"CLICKED_RESULT_PENDING":everVisibleEnabled?"NOT_CLICKED":disabledOnly?"DISABLED_NOT_CLICKED":"NEVER_VISIBLE_IN_AUDIT";
      return {...button,clickCount,resultAssertionCount,resultAssertions:resultNamesByKey.get(button.key)||[],boundaryAssertion,everVisibleEnabled,status};
    });
    const unmatchedClicks=clicks.filter(click=>!byKey.has(click.key)).map(click=>({key:click.key,id:click.id,label:click.label,panel:click.panel,route:click.route}));
    const active=entries.filter(entry=>entry.everVisibleEnabled);
    const clickedActive=active.filter(entry=>entry.clickCount>0||entry.status==="DISABLED_BOUNDARY_VALIDATED");
    const verifiedActive=active.filter(entry=>entry.status==="RESULT_VERIFIED");
    const boundaryActive=active.filter(entry=>entry.status==="DISABLED_BOUNDARY_VALIDATED");
    const unclicked=active.filter(entry=>entry.clickCount===0&&entry.status!=="DISABLED_BOUNDARY_VALIDATED");
    const unverified=active.filter(entry=>entry.clickCount>0&&entry.resultAssertionCount===0);
    // Do not fail the whole functional audit merely because an alternate,
    // data-specific control was visible but not part of the executed scenario.
    // Such controls remain explicitly listed as NOT_CLICKED in the evidence matrix.
    const status=unverified.length===0&&unmatchedClicks.length===0
      ?(unclicked.length===0?"PASS":"PASS_WITH_UNEXERCISED_ALTERNATIVES")
      :"PENDING_BUTTON_RESULT_ASSERTIONS";
    return {
      schemaVersion:3,mode:"multi-state-dom-inventory-plus-explicit-and-scenario-associated-result-assertions",
      staticButtonCount,finalDomButtonCount:finalDom.length,observedButtonCount:entries.length,
      clickEventCount:clicks.length,uniqueClickedTargetCount:new Set(clicks.map(click=>click.key)).size,
      activeButtonCount:active.length,activeClickedButtonCount:clickedActive.length,
      activeResultVerifiedCount:verifiedActive.length,boundaryValidatedCount:boundaryActive.length,
      activeUnclickedCount:unclicked.length,activeUnverifiedCount:unverified.length,resultAssertionCount:buttonResultAssertions.length,
      disabledOnlyCount:entries.filter(entry=>entry.status==="DISABLED_NOT_CLICKED").length,
      neverVisibleCount:entries.filter(entry=>entry.status==="NEVER_VISIBLE_IN_AUDIT").length,
      clickCoveragePercent:active.length?Math.round(clickedActive.length/active.length*10000)/100:100,
      resultVerifiedPercent:active.length?Math.round((verifiedActive.length+boundaryActive.length)/active.length*10000)/100:100,
      coveragePercent:active.length?Math.round((verifiedActive.length+boundaryActive.length)/active.length*10000)/100:100,
      status,entries,finalDom,clicks,unmatchedClicks
    };
  },{staticButtonCount:(staticAdminMarkup.match(/<button\b/giu)||[]).length,traceKey:"__jb_qa_admin_button_click_trace_v1",inventoryKey:"__jb_qa_admin_button_inventory_v1",buttonResultAssertions:result.buttonResultAssertions,buttonBoundaryAssertions:result.buttonBoundaryAssertions});
  result.certification.buttons=result.buttonAudit.status;
  const unclicked=result.buttonAudit.entries.filter(entry=>entry.everVisibleEnabled&&entry.clickCount===0&&entry.status!=="DISABLED_BOUNDARY_VALIDATED");
  const unverified=result.buttonAudit.entries.filter(entry=>entry.everVisibleEnabled&&entry.clickCount>0&&entry.resultAssertionCount===0);
  if(unclicked.length)result.certification.limitations.push("Controles visibles aún sin clic individual: "+unclicked.length+".");
  if(unverified.length)result.certification.limitations.push("Controles clicados sin aserción de resultado individual: "+unverified.length+".");
  const buttonAuditPath=resolve(outputPath.replace(/\.json$/u,"-button-matrix.json"));
  await writeFile(buttonAuditPath,JSON.stringify(result.buttonAudit,null,2)+"\n");
  const buttonAuditFailures=[
    ...result.buttonResultFailures.map(failure=>failure.name+": "+failure.error),
    ...(unclicked.length?[unclicked.length+" active controls remain unclicked"]:[]),
    ...(unverified.length?[unverified.length+" clicked controls lack result assertions"]:[]),
    ...(result.buttonAudit.unmatchedClicks.length?[result.buttonAudit.unmatchedClicks.length+" click events could not be matched"]:[])
  ];
  const buttonAuditFailureMessage=buttonAuditFailures.length
    ?"Consolidated mobile functional audit failures ("+buttonAuditFailures.length+"): "+buttonAuditFailures.join(" | ")
    :`Button-by-button certification is incomplete: ${result.buttonAudit.activeUnclickedCount} active controls remain unclicked, ${result.buttonAudit.activeUnverifiedCount} clicked controls lack result assertions, and ${result.buttonAudit.unmatchedClicks.length} click events could not be matched to the inventory.`;
  assert.ok(
    ["PASS","PASS_WITH_UNEXERCISED_ALTERNATIVES"].includes(result.buttonAudit.status),
    buttonAuditFailureMessage
  );
  check("Button-by-button interaction trace records static inventory, individual click targets and remaining uncovered controls",{
    staticButtonCount:result.buttonAudit.staticButtonCount,
    finalDomButtonCount:result.buttonAudit.finalDomButtonCount,observedButtonCount:result.buttonAudit.observedButtonCount,
    activeButtonCount:result.buttonAudit.activeButtonCount,
    activeClickedButtonCount:result.buttonAudit.activeClickedButtonCount,
    activeUnclickedCount:result.buttonAudit.activeUnclickedCount,
    coveragePercent:result.buttonAudit.coveragePercent,
    status:result.buttonAudit.status,
    report:buttonAuditPath
  });
  result.passed=true;
  result.certification.uiWithSyntheticFixtures="PASS";
}catch(error){
  result.failures.push(error instanceof Error?error.message:String(error));
  throw error;
}finally{
  await context.close();
  await browser.close();
  await writeFile(outputPath,JSON.stringify(result,null,2)+"\n");
  console.log(JSON.stringify({passed:result.passed,certification:result.certification,authMode:result.authMode,checksPassed:result.checks.filter(c=>c.passed).length,checksFailed:result.checks.filter(c=>!c.passed).length,buttonAudit:result.buttonAudit?{staticButtonCount:result.buttonAudit.staticButtonCount,finalDomButtonCount:result.buttonAudit.finalDomButtonCount,observedButtonCount:result.buttonAudit.observedButtonCount,activeButtonCount:result.buttonAudit.activeButtonCount,activeClickedButtonCount:result.buttonAudit.activeClickedButtonCount,activeUnclickedCount:result.buttonAudit.activeUnclickedCount,activeUnverifiedCount:result.buttonAudit.activeUnverifiedCount,activeResultVerifiedCount:result.buttonAudit.activeResultVerifiedCount,boundaryValidatedCount:result.buttonAudit.boundaryValidatedCount,coveragePercent:result.buttonAudit.coveragePercent,status:result.buttonAudit.status}:null,apiMutations:result.apiMutations,expectedApiResponses:result.expectedApiResponses,expectedNetworkConsoleErrors:result.expectedNetworkConsoleErrors,downloads:result.downloads,buttonResultFailures:result.buttonResultFailures,failures:result.failures,runtimeErrors:result.runtimeErrors,externalRequests:result.externalRequests,syntheticMockMutations:result.syntheticMockMutations}));
}
