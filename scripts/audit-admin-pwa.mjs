import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
const { chromium } = await import("playwright");
const args=process.argv.slice(2);
const readArg=(name,fallback)=>{const value=args.find(arg=>arg.startsWith("--"+name+"="));return value?value.slice(name.length+3):fallback;};
const baseUrl=new URL(readArg("url",process.env.TARGET_URL||"http://127.0.0.1:8787/"));
const outputPath=resolve(readArg("output",".jb-expert-qa/reports/admin-pwa.json"));
if(!["127.0.0.1","localhost"].includes(baseUrl.hostname))throw new Error("PWA audit is restricted to the isolated local preview");
const adminUrl=new URL("admin/",baseUrl).href;
const result={schemaVersion:1,target:baseUrl.origin,passed:false,checks:[],runtimeErrors:[],apiMutations:[],failures:[]};
const check=(name,details={})=>result.checks.push({name,passed:true,...details});
await mkdir(resolve(outputPath,".."),{recursive:true});

const browser=await chromium.launch({headless:true});
const context=await browser.newContext({
  viewport:{width:390,height:844},
  serviceWorkers:"allow",
  colorScheme:"light"
});
try{
  // Exercise the legacy Chromium event path independently of the modern Web Install API.
  await context.addInitScript(()=>{
    try{Object.defineProperty(Navigator.prototype,"install",{value:undefined,configurable:true});}catch{}
  });
  const page=await context.newPage();
  page.on("pageerror",error=>result.runtimeErrors.push(error.message));
  page.on("request",request=>{
    const url=new URL(request.url());
    if(url.pathname.startsWith("/api/")&&!["GET","HEAD","OPTIONS"].includes(request.method())&&url.pathname!=="/api/auth/login")result.apiMutations.push({method:request.method(),path:url.pathname});
  });
  await page.goto(adminUrl,{waitUntil:"load",timeout:30000});
  await page.waitForFunction(()=>Boolean(document.querySelector('link[rel="manifest"]')));

  const manifest=await page.evaluate(async()=>{
    const link=document.querySelector('link[rel="manifest"]');
    const response=await fetch(link.href,{cache:"no-store"});
    const json=await response.json();
    const icons=await Promise.all((json.icons||[]).map(async icon=>{
      if(icon.src.startsWith("data:")){
        const image=new Image();
        image.src=icon.src;
        await image.decode();
        return {
          src:"data:image/png;base64,[embedded]",
          embedded:true,
          status:200,
          type:icon.type,
          sizes:icon.sizes,
          width:image.naturalWidth,
          height:image.naturalHeight
        };
      }
      const response=await fetch(new URL(icon.src,location.origin));
      return {src:icon.src,status:response.status,type:response.headers.get("content-type"),sizes:icon.sizes,embedded:false};
    }));
    const appleTouchLink=document.querySelector('link[rel="apple-touch-icon"]');
    let appleTouchIcon=null;
    if(appleTouchLink){
      const appleTouchResponse=await fetch(appleTouchLink.href);
      const appleTouchBlob=await appleTouchResponse.blob();
      const appleTouchUrl=URL.createObjectURL(appleTouchBlob);
      const appleTouchImage=new Image();
      appleTouchImage.src=appleTouchUrl;
      await appleTouchImage.decode();
      appleTouchIcon={
        href:appleTouchLink.getAttribute("href"),
        status:appleTouchResponse.status,
        type:appleTouchResponse.headers.get("content-type"),
        width:appleTouchImage.naturalWidth,
        height:appleTouchImage.naturalHeight
      };
      URL.revokeObjectURL(appleTouchUrl);
    }
    return {status:response.status,id:json.id,display:json.display,startUrl:json.start_url,scope:json.scope,appleTouchIcon,icons};
  });
  assert.equal(manifest.status,200,"Admin manifest must load");
  assert.equal(manifest.display,"standalone","Admin PWA must use standalone display");
  assert.equal(manifest.id,"/admin/","Admin PWA identity must be scoped to /admin/");
  assert.equal(manifest.scope,"/admin/","Admin manifest scope must be restricted to /admin/");
  assert.equal(manifest.startUrl,"/admin/?source=pwa");
  assert.ok(new URL(manifest.startUrl,baseUrl).pathname.startsWith(manifest.scope),"PWA start URL must remain inside its manifest scope");
  assert.equal(manifest.appleTouchIcon?.status,200,"Apple touch icon must load successfully");
  assert.ok(manifest.appleTouchIcon?.type?.includes("image/png"),"Apple touch icon must be served as PNG");
  assert.equal(manifest.appleTouchIcon?.width,180,"Apple touch icon must decode at 180px wide");
  assert.equal(manifest.appleTouchIcon?.height,180,"Apple touch icon must decode at 180px high");
  assert.ok(manifest.icons.some(icon=>icon.status===200&&icon.type?.includes("image/svg+xml")&&icon.src.includes("pwa-admin-icon.svg")));
  assert.ok(manifest.icons.some(icon=>icon.status===200&&icon.type?.includes("image/svg+xml")&&icon.src.includes("pwa-admin-maskable.svg")));
  assert.ok(manifest.icons.some(icon=>icon.embedded&&icon.status===200&&icon.type?.includes("image/png")&&icon.sizes==="192x192"&&icon.width===192&&icon.height===192),"A valid 192x192 PNG install icon must decode");
  assert.ok(manifest.icons.some(icon=>icon.embedded&&icon.status===200&&icon.type?.includes("image/png")&&icon.sizes==="512x512"&&icon.width===512&&icon.height===512),"A valid 512x512 PNG install icon must decode");
  check("Manifest and icons load",manifest);

  // The install controls live inside the authenticated dashboard. Authenticate this
  // legacy-browser context with an in-memory owner so the event is tested in its
  // actual visible UI state, without touching production credentials or data.
  await page.route("**/api/auth/login",async route=>{
    let body={};
    try{body=route.request().postDataJSON()||{};}catch{}
    if(body.username==="qa-owner"&&body.password==="Synthetic-Password-123!"){
      await route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({success:true,sessionToken:"synthetic-qa-session",user:{id:"qa-owner",username:"qa-owner",displayName:"Cuenta de prueba"}})});
    }else{
      await route.fulfill({status:401,contentType:"application/json",body:JSON.stringify({message:"Credenciales inválidas en laboratorio."})});
    }
  });
  await page.locator("#login-panel").waitFor({state:"visible",timeout:10000});
  await page.locator('#login-form [name="username"]').fill("qa-owner");
  await page.locator('#login-form [name="password"]').fill("Synthetic-Password-123!");
  await page.locator('#login-form button[type="submit"]').click();
  await page.waitForFunction(()=>Boolean(document.querySelector("#dashboard")&&!document.querySelector("#dashboard").hidden),null,{timeout:15000});
  assert.equal(await page.evaluate(()=>sessionStorage.getItem("jb_session_token")),"synthetic-qa-session","Legacy install audit must enter Admin through the visible synthetic login form.");
  check("Legacy install flow authenticates through the visible login form");

  // Exercise the modern Web Install API with a deterministic browser stub.
  const modernContext=await browser.newContext({
    viewport:{width:390,height:844},
    serviceWorkers:"block"
  });
  try{
    await modernContext.addInitScript(()=>{
      // Model a fresh browser explicitly; Playwright may expose standalone state on
      // either the media query or the Navigator instance.
      const nativeMatchMedia=window.matchMedia.bind(window);
      Object.defineProperty(window,"matchMedia",{
        configurable:true,
        writable:true,
        value:query=>query==="(display-mode: standalone)"
          ? {matches:false,media:query}
          : nativeMatchMedia(query)
      });
      Object.defineProperty(Navigator.prototype,"standalone",{configurable:true,value:false});
      Object.defineProperty(window.navigator,"standalone",{configurable:true,value:false});
      const install=async function(){
        window.__jbWebInstallCalls=(window.__jbWebInstallCalls||0)+1;
      };
      Object.defineProperty(Navigator.prototype,"install",{configurable:true,value:install});
      Object.defineProperty(window.navigator,"install",{configurable:true,value:install});
    });
    const modernPage=await modernContext.newPage();
    await modernPage.route("**/api/auth/login",async route=>{
      let body={};
      try{body=route.request().postDataJSON()||{};}catch{}
      if(body.username==="qa-owner"&&body.password==="Synthetic-Password-123!"){
        await route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({success:true,sessionToken:"synthetic-qa-session",user:{id:"qa-owner",username:"qa-owner",displayName:"Cuenta de prueba"}})});
      }else{
        await route.fulfill({status:401,contentType:"application/json",body:JSON.stringify({message:"Credenciales inválidas en laboratorio."})});
      }
    });
    await modernPage.goto(adminUrl,{waitUntil:"load",timeout:30000});
    await modernPage.locator("#login-panel").waitFor({state:"visible",timeout:10000});
    await modernPage.locator('#login-form [name="username"]').fill("qa-owner");
    await modernPage.locator('#login-form [name="password"]').fill("Synthetic-Password-123!");
    await modernPage.locator('#login-form button[type="submit"]').click();
    await modernPage.waitForFunction(()=>Boolean(document.querySelector("#dashboard")&&!document.querySelector("#dashboard").hidden),null,{timeout:15000});
    assert.equal(await modernPage.evaluate(()=>sessionStorage.getItem("jb_session_token")),"synthetic-qa-session","Install audit must enter Admin through the visible synthetic login form.");
    check("Modern install flow authenticates through the visible login form");
    const modernButton=modernPage.locator("[data-admin-pwa-install]");
    await modernButton.waitFor({state:"visible",timeout:5000}).catch(async error=>{
      const state=await modernPage.evaluate(()=>({
        hidden:document.querySelector("[data-admin-pwa-install]")?.hidden,
        displayModeStandalone:window.matchMedia("(display-mode: standalone)").matches,
        navigatorStandalone:navigator.standalone===true,
        prototypeInstall:typeof Navigator.prototype.install,
        instanceInstall:typeof navigator.install,
        scripts:[...document.scripts].map(script=>script.src).filter(src=>src.includes("admin-pwa-install"))
      }));
      throw new Error("Modern install test environment is not a fresh installable browser: "+JSON.stringify(state)+"; "+error.message);
    });
    await modernButton.click();
    const modernResult=await modernPage.evaluate(()=>({
      calls:window.__jbWebInstallCalls||0,
      hidden:document.querySelector("[data-admin-pwa-install]")?.hidden,
      status:document.querySelector("[data-admin-pwa-status]")?.textContent||""
    }));
    assert.equal(modernResult.calls,1,"Web Install API must be invoked from the install button");
    assert.equal(modernResult.hidden,true,"Install button must hide after Web Install API success");
    assert.match(modernResult.status,/instalada o abierta/i);
    check("Modern Web Install API flow",modernResult);
  }finally{
    await modernContext.close();
  }

  await page.waitForFunction(async()=>{
    if(!("serviceWorker" in navigator))return false;
    const registration=await navigator.serviceWorker.getRegistration("/admin/");
    return Boolean(registration?.active);
  },null,{timeout:20000});
  await page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller),null,{timeout:15000});
  const sw=await page.evaluate(async()=>{
    const registration=await navigator.serviceWorker.ready;
    const cacheNames=await caches.keys();
    const cachedUrls=[];
    for(const name of cacheNames){
      const cache=await caches.open(name);
      for(const request of await cache.keys())cachedUrls.push(new URL(request.url).pathname);
    }
    return {scope:registration.scope,active:Boolean(registration.active),controlled:Boolean(navigator.serviceWorker.controller),cacheNames,cachedUrls};
  });
  assert.equal(new URL(sw.scope).pathname,"/admin/","Service worker scope must be exactly /admin/");
  assert.ok(sw.active&&sw.controlled,"Admin page must be controlled by an active service worker");
  assert.ok(sw.cachedUrls.includes("/admin/offline.html"),"Offline fallback must be precached");
  assert.ok(sw.cachedUrls.includes("/manifest-admin.json"),"Manifest must be precached");
  assert.ok(sw.cachedUrls.includes("/assets/pwa-admin-apple-touch-icon.png"),"Apple touch icon must be precached");
  assert.ok(!sw.cachedUrls.some(path=>path==="/admin/"||path==="/admin/index.html"),"Authenticated Admin HTML must never be precached");
  assert.ok(!sw.cachedUrls.some(path=>path.startsWith("/api/")||path.includes("bootstrap-data")), "API and owner bootstrap data must not be cached");
  check("Service worker registration, exact scope and privacy-safe cache",sw);

  // Separate installed-app simulation: standalone display mode, active service worker,
  // synthetic owner session, and an in-memory product-create API only.
  const standaloneProductContext=await browser.newContext({
    viewport:{width:390,height:844},
    serviceWorkers:"allow",
    colorScheme:"light"
  });
  try{
    await standaloneProductContext.addInitScript(()=>{
      const originalMatchMedia=window.matchMedia.bind(window);
      window.matchMedia=query=>query==="(display-mode: standalone)"
        ? {matches:true,media:query,onchange:null,addListener(){},removeListener(){},addEventListener(){},removeEventListener(){},dispatchEvent(){return false;}}
        : originalMatchMedia(query);
    });
    const standalonePage=await standaloneProductContext.newPage();
    standalonePage.on("pageerror",error=>result.runtimeErrors.push(error.message));
    standalonePage.on("request",request=>{
      const url=new URL(request.url());
      if(url.pathname.startsWith("/api/")&&!["GET","HEAD","OPTIONS"].includes(request.method()))result.apiMutations.push({method:request.method(),path:url.pathname,standalone:true});
    });
    await standalonePage.route("**/api/auth/login",async route=>{
  let body={};
  try{body=route.request().postDataJSON()||{};}catch{}
  if(body.username==="qa-owner"&&body.password==="Synthetic-Password-123!"){
    await route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({success:true,sessionToken:"synthetic-qa-session",user:{id:"qa-owner",username:"qa-owner",displayName:"Cuenta de prueba"}})});
  }else{
    await route.fulfill({status:401,contentType:"application/json",body:JSON.stringify({message:"Credenciales inválidas en laboratorio."})});
  }
});
    await standalonePage.goto(adminUrl,{waitUntil:"load",timeout:30000});
    await standalonePage.locator("#login-panel").waitFor({state:"visible",timeout:10000});
await standalonePage.locator('#login-form [name="username"]').fill("qa-owner");
await standalonePage.locator('#login-form [name="password"]').fill("Synthetic-Password-123!");
await standalonePage.locator('#login-form button[type="submit"]').click();
await standalonePage.waitForFunction(()=>Boolean(document.querySelector("#dashboard")&&!document.querySelector("#dashboard").hidden),null,{timeout:15000});
assert.equal(await standalonePage.evaluate(()=>sessionStorage.getItem("jb_session_token")),"synthetic-qa-session","Admin audit must persist its session through the visible login form.");
    check("Standalone PWA authenticates through the visible password form");
    await standalonePage.waitForFunction(async()=>{
      const registration=await navigator.serviceWorker.getRegistration("/admin/");
      return Boolean(registration?.active&&navigator.serviceWorker.controller);
    },null,{timeout:20000});
    assert.equal(await standalonePage.evaluate(()=>window.matchMedia("(display-mode: standalone)").matches),true);
    await standalonePage.waitForFunction(()=>document.querySelector(".admin-nav")?.dataset.initialized==="true",null,{timeout:10000});
    const openStandaloneNavigation = async () => {
      const toggle=standalonePage.locator("#admin-menu-toggle");
      if(await toggle.count() && await toggle.isVisible()){
        if(await toggle.getAttribute("aria-expanded")!=="true") await toggle.click();
        await standalonePage.waitForFunction(()=>{
          const navigation=document.querySelector(".admin-nav");
          return document.body.classList.contains("admin-nav-open") &&
            document.querySelector("#admin-menu-toggle")?.getAttribute("aria-expanded")==="true" &&
            navigation?.getAttribute("aria-hidden")==="false" &&
            getComputedStyle(navigation).visibility==="visible";
        },null,{timeout:5000});
      }
    };
    await openStandaloneNavigation();
    await standalonePage.locator('.admin-nav [data-admin-nav="catalog"]').click();
    const standaloneAddMenu=standalonePage.locator('[data-catalog-open="new-product"]');
    assert.equal(await standaloneAddMenu.getAttribute("type"),"button","PWA add-product menu trigger must not submit a form");
    assert.equal(await standaloneAddMenu.isEnabled(),true,"PWA add-product menu trigger must be enabled");
    const editor=standalonePage.locator("#product-editor");
    await standaloneAddMenu.click();
    await editor.waitFor({state:"visible",timeout:5000});
    const standaloneAddButton=standalonePage.locator("#new-product");
    assert.equal(await standaloneAddButton.getAttribute("type"),"button","PWA product editor trigger must not submit a form");
    assert.equal(await standaloneAddButton.isEnabled(),true,"PWA product editor trigger must remain enabled");
    assert.equal(await editor.getAttribute("role"),"region");
    assert.equal(await editor.getAttribute("data-catalog-view"),"product-editor");
    const form=standalonePage.locator("#product-form");
    await standalonePage.locator("#template-category").selectOption("qa-category-perfume-fragancia");
    await form.locator('[name="name"]').fill("QA PWA Product Create Success");
    await standalonePage.locator("[data-product-wizard-next]").click();
    await standalonePage.locator('[data-product-wizard-step="2"]').waitFor({state:"visible"});
    await form.locator('[name="attribute:classification"]').selectOption("Genérico");
    await form.locator('[name="attribute:brand"]').fill("JB QA");
    await form.locator('[name="attribute:concentration"]').selectOption("EDP");
    await form.locator('[name="attribute:volumeMl"]').fill("100");
    await form.locator('[name="attribute:audience"]').selectOption("Unisex");
    await form.locator('[name="attribute:olfactoryFamily"]').fill("Amaderada");
    await standalonePage.locator("[data-product-wizard-next]").click();
    await standalonePage.locator('[data-product-wizard-step="3"]').waitFor({state:"visible"});
    await form.locator('[name="priceCurrency"]').selectOption("NIO");
    await form.locator('[name="priceAmount"]').fill("650");
    await form.locator('[name="purchaseCost"]').fill("250");
    await form.locator('[name="stockQuantity"]').fill("5");
    await form.locator(".product-advanced-fields > summary").click();
    await form.locator('[name="status"]').selectOption("draft");
    await standalonePage.locator("#product-form button[type=submit]").click();
    const recordReview=standalonePage.locator("#admin-record-review-dialog");
    await recordReview.waitFor({state:"visible",timeout:5000});
    assert.equal(await recordReview.getAttribute("role"),"region","Product review must use full-page region semantics");
    assert.equal(await recordReview.getAttribute("data-catalog-view"),"product-review");
    assert.equal(await editor.isVisible(),false,"Product editor must be suspended while its full-page review is active");
    assert.match(await recordReview.locator("#admin-record-review-title").innerText(),/Verificar nuevo producto/u);
    assert.ok((await recordReview.locator("#admin-record-review-content").innerText()).includes("QA PWA Product Create Success"));
    await recordReview.locator("#admin-record-review-confirm").click();
    await standalonePage.waitForFunction(()=>document.querySelector("#admin-message")?.textContent.includes("Producto guardado correctamente."),null,{timeout:15000});
    assert.ok((await standalonePage.locator("#products-table").innerText()).includes("QA PWA Product Create Success"));
    check("Standalone PWA successfully creates a synthetic product with an active service worker");
    await standalonePage.reload({waitUntil:"load"});
    await standalonePage.waitForFunction(()=>document.querySelector("#dashboard")&&!document.querySelector("#dashboard").hidden,null,{timeout:15000});
    await openStandaloneNavigation();
    await standalonePage.locator('.admin-nav [data-admin-nav="catalog"]').click();
    assert.ok((await standalonePage.locator("#products-table").innerText()).includes("QA PWA Product Create Success"),"Product must remain visible after reload through the live synthetic API, not an offline cache");
    check("Standalone PWA product list survives reload and is not API-cache backed");
  }finally{
    await standaloneProductContext.close();
  }

  const promptDispatch=await page.evaluate(()=>{
    const event=new Event("beforeinstallprompt",{cancelable:true});
    event.prompt=async()=>{window.__jbPwaPromptCalls=(window.__jbPwaPromptCalls||0)+1;};
    event.userChoice=Promise.resolve({outcome:"accepted"});
    window.dispatchEvent(event);
    return {prevented:event.defaultPrevented};
  });
  assert.equal(promptDispatch.prevented,true,"Install prompt must be intercepted for the install button");
  const installButton=page.locator("[data-admin-pwa-install]");
  await installButton.waitFor({state:"visible",timeout:5000});
  await installButton.click();
  await page.waitForFunction(()=>document.querySelector("[data-admin-pwa-install]")?.hidden===true);
  const accepted=await page.evaluate(()=>({
    promptCalls:window.__jbPwaPromptCalls||0,
    status:document.querySelector("[data-admin-pwa-status]")?.textContent||""
  }));
  assert.equal(accepted.promptCalls,1,"Native install prompt must be called once");
  assert.match(accepted.status,/instalación.*aceptada/i);
  check("Legacy beforeinstallprompt accepted flow",accepted);

  await page.evaluate(()=>window.dispatchEvent(new Event("appinstalled")));
  const installed=await page.evaluate(()=>({
    hidden:document.querySelector("[data-admin-pwa-install]")?.hidden,
    status:document.querySelector("[data-admin-pwa-status]")?.textContent||""
  }));
  assert.equal(installed.hidden,true);
  assert.match(installed.status,/quedó instalada/i);
  check("Installed event state",installed);

  await page.reload({waitUntil:"load"});
  const declinedPrompt=await page.evaluate(()=>{
    const event=new Event("beforeinstallprompt",{cancelable:true});
    event.prompt=async()=>{};
    event.userChoice=Promise.resolve({outcome:"dismissed"});
    window.dispatchEvent(event);
    return event.defaultPrevented;
  });
  assert.equal(declinedPrompt,true,"Declined install prompt must still be intercepted");
  await page.locator("[data-admin-pwa-install]").click();
  const declined=await page.evaluate(()=>({
    hidden:document.querySelector("[data-admin-pwa-install]")?.hidden,
    status:document.querySelector("[data-admin-pwa-status]")?.textContent||""
  }));
  assert.equal(declined.hidden,true);
  assert.match(declined.status,/instalación no se completó/i);
  check("Install prompt declined flow",declined);

  await page.reload({waitUntil:"load"});
  const failedPrompt=await page.evaluate(()=>{
    const event=new Event("beforeinstallprompt",{cancelable:true});
    event.prompt=async()=>{throw new Error("simulated browser prompt error");};
    event.userChoice=Promise.resolve({outcome:"accepted"});
    window.dispatchEvent(event);
    return event.defaultPrevented;
  });
  assert.equal(failedPrompt,true);
  await page.locator("[data-admin-pwa-install]").click();
  const failed=await page.evaluate(()=>({
    hidden:document.querySelector("[data-admin-pwa-install]")?.hidden,
    status:document.querySelector("[data-admin-pwa-status]")?.textContent||""
  }));
  assert.equal(failed.hidden,true);
  assert.match(failed.status,/No se pudo iniciar la instalación/i);
  check("Install prompt error recovery message",failed);

  const iosContext=await browser.newContext({
    viewport:{width:390,height:844},
    userAgent:"Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
    serviceWorkers:"block"
  });
  try{
    // Playwright is still Chromium with an iOS user-agent override; disable its install API to model Safari.
    await iosContext.addInitScript(()=>{
      try{Object.defineProperty(Navigator.prototype,"install",{value:undefined,configurable:true});}catch{}
    });
    const iosPage=await iosContext.newPage();
    await iosPage.goto(adminUrl,{waitUntil:"load",timeout:30000});
    const iosGuidance=await iosPage.evaluate(()=>({
      helpHidden:document.querySelector("[data-admin-pwa-ios-help]")?.hidden,
      installButtonHidden:document.querySelector("[data-admin-pwa-install]")?.hidden,
      helpText:document.querySelector("[data-admin-pwa-ios-help]")?.textContent||""
    }));
    assert.equal(iosGuidance.helpHidden,false,"iOS Safari must show manual Add to Home Screen guidance");
    assert.equal(iosGuidance.installButtonHidden,true,"iOS Safari must not show an unsupported native install prompt");
    assert.match(iosGuidance.helpText,/Compartir.*Añadir a pantalla de inicio/i);
    check("iOS Safari manual installation guidance",iosGuidance);
  }finally{
    await iosContext.close();
  }

  const standaloneContext=await browser.newContext({
    viewport:{width:390,height:844},
    userAgent:"Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
    serviceWorkers:"block"
  });
  try{
    await standaloneContext.addInitScript(()=>{
      const originalMatchMedia=window.matchMedia.bind(window);
      window.matchMedia=query=>query==="(display-mode: standalone)"
        ? {matches:true,media:query,onchange:null,addListener(){},removeListener(){},addEventListener(){},removeEventListener(){},dispatchEvent(){return false;}}
        : originalMatchMedia(query);
    });
    const standalonePage=await standaloneContext.newPage();
    await standalonePage.goto(adminUrl,{waitUntil:"load",timeout:30000});
    const standaloneState=await standalonePage.evaluate(()=>({
      installButtonHidden:document.querySelector("[data-admin-pwa-install]")?.hidden,
      iosHelpHidden:document.querySelector("[data-admin-pwa-ios-help]")?.hidden
    }));
    assert.equal(standaloneState.installButtonHidden,true,"Standalone mode must not show an install action");
    assert.equal(standaloneState.iosHelpHidden,true,"Standalone mode must not show Add to Home Screen instructions");
    check("Standalone mode suppresses install prompts",standaloneState);
  }finally{
    await standaloneContext.close();
  }

  await context.setOffline(true);
  await page.goto(adminUrl,{waitUntil:"domcontentloaded",timeout:15000});
  await page.locator('body[data-offline-state="true"]').waitFor({state:"visible",timeout:10000});
  const offline=await page.locator("body").innerText();
  assert.match(offline,/Necesitás conexión para continuar/);
  assert.match(offline,/no guarda sesiones ni respuestas de la API/);
  check("Offline navigation serves static fallback only",{offlineFallbackVisible:true,containsNoAccountData:true});

  const apiRequest=await page.evaluate(async()=>{
    try{
      const response=await fetch("/api/catalog",{cache:"no-store"});
      return {reachedNetwork:true,status:response.status};
    }catch(error){
      return {reachedNetwork:false,error:error.name};
    }
  });
  assert.equal(apiRequest.reachedNetwork,false,"API must not be served from offline cache");
  check("API is not served from offline cache",apiRequest);
  assert.ok(result.apiMutations.some(item=>item.method==="POST"&&item.path==="/api/admin/products"),"PWA product creation must exercise the synthetic API POST");
  result.passed=true;
}catch(error){
  result.failures.push(error instanceof Error?error.message:String(error));
  throw error;
}finally{
  await context.close();
  await browser.close();
  await writeFile(outputPath,JSON.stringify(result,null,2)+"\n");
}
