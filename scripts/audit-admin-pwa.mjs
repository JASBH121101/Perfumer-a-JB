import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const playwrightModule=process.env.PLAYWRIGHT_MODULE;
if(!playwrightModule)throw new Error("PLAYWRIGHT_MODULE is required");
const {chromium}=await import(pathToFileURL(resolve(playwrightModule)).href);
const args=process.argv.slice(2);
const readArg=(name,fallback)=>{const value=args.find(arg=>arg.startsWith("--"+name+"="));return value?value.slice(name.length+3):fallback;};
const baseUrl=new URL(readArg("url",process.env.TARGET_URL||"http://127.0.0.1:8787/"));
const outputPath=resolve(readArg("output",".jb-expert-qa/reports/admin-pwa.json"));
if(!["127.0.0.1","localhost"].includes(baseUrl.hostname))throw new Error("PWA audit is restricted to the isolated local preview");
const adminUrl=new URL("admin/",baseUrl).href;
const result={schemaVersion:1,target:baseUrl.origin,passed:false,checks:[],runtimeErrors:[],failures:[]};
const check=(name,details={})=>result.checks.push({name,passed:true,...details});
await mkdir(resolve(outputPath,".."),{recursive:true});

const browser=await chromium.launch({headless:true});
const context=await browser.newContext({
  viewport:{width:390,height:844},
  serviceWorkers:"allow",
  colorScheme:"light"
});
try{
  const page=await context.newPage();
  page.on("pageerror",error=>result.runtimeErrors.push(error.message));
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
    return {status:response.status,display:json.display,startUrl:json.start_url,scope:json.scope,icons};
  });
  assert.equal(manifest.status,200,"Admin manifest must load");
  assert.equal(manifest.display,"standalone","Admin PWA must use standalone display");
  assert.equal(manifest.startUrl,"/admin/?source=pwa");
  assert.ok(manifest.icons.some(icon=>icon.status===200&&icon.type?.includes("image/svg+xml")&&icon.src.includes("pwa-admin-icon.svg")));
  assert.ok(manifest.icons.some(icon=>icon.status===200&&icon.type?.includes("image/svg+xml")&&icon.src.includes("pwa-admin-maskable.svg")));
  assert.ok(manifest.icons.some(icon=>icon.embedded&&icon.status===200&&icon.type?.includes("image/png")&&icon.sizes==="192x192"&&icon.width===192&&icon.height===192),"A valid 192x192 PNG install icon must decode");
  assert.ok(manifest.icons.some(icon=>icon.embedded&&icon.status===200&&icon.type?.includes("image/png")&&icon.sizes==="512x512"&&icon.width===512&&icon.height===512),"A valid 512x512 PNG install icon must decode");
  check("Manifest and icons load",manifest);

  await page.waitForFunction(async()=>{
    if(!("serviceWorker" in navigator))return false;
    const registration=await navigator.serviceWorker.getRegistration("./");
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
  assert.ok(sw.scope.endsWith("/admin/"),"Service worker scope must be restricted to /admin/");
  assert.ok(sw.active&&sw.controlled,"Admin page must be controlled by an active service worker");
  assert.ok(sw.cachedUrls.includes("/admin/offline.html"),"Offline fallback must be precached");
  assert.ok(sw.cachedUrls.includes("/manifest-admin.json"),"Manifest must be precached");
  assert.ok(!sw.cachedUrls.some(path=>path.startsWith("/api/")||path.includes("bootstrap-data")), "API and owner bootstrap data must not be cached");
  check("Service worker registration, scope and privacy-safe cache",sw);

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
  check("Install prompt accepted flow",accepted);

  await page.evaluate(()=>window.dispatchEvent(new Event("appinstalled")));
  const installed=await page.evaluate(()=>({
    hidden:document.querySelector("[data-admin-pwa-install]")?.hidden,
    status:document.querySelector("[data-admin-pwa-status]")?.textContent||""
  }));
  assert.equal(installed.hidden,true);
  assert.match(installed.status,/quedó instalada/i);
  check("Installed event state",installed);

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
  assert.equal(apiRequest.reachedNetwork,false,"API must remain unavailable offline, not replay cached data");
  check("API is not served from offline cache",apiRequest);
  result.passed=true;
}catch(error){
  result.failures.push(error instanceof Error?error.message:String(error));
  throw error;
}finally{
  await context.close();
  await browser.close();
  await writeFile(outputPath,JSON.stringify(result,null,2)+"\n");
}
