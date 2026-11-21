import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { pathToFileURL } from "node:url";

const playwrightModule=process.env.PLAYWRIGHT_MODULE;
if(!playwrightModule)throw new Error("PLAYWRIGHT_MODULE is required");
const {chromium}=await import(pathToFileURL(resolve(playwrightModule)).href);
const args=process.argv.slice(2);
const readArg=(name,fallback)=>{const value=args.find(arg=>arg.startsWith("--"+name+"="));return value?value.slice(name.length+3):fallback;};
const baseUrl=new URL(readArg("url",process.env.TARGET_URL||"http://127.0.0.1:8787/"));
const outputPath=resolve(readArg("output",".jb-expert-qa/reports/admin-mobile-functional.json"));
const screenshots=resolve(readArg("screenshots",".jb-expert-qa/reports/admin-mobile-functional-evidence"));
if(!["127.0.0.1","localhost"].includes(baseUrl.hostname))throw new Error("Admin mobile functional audit is restricted to isolated local preview");
const adminUrl=new URL("admin/",baseUrl).href;
const result={schemaVersion:1,target:baseUrl.origin,passed:false,checks:[],runtimeErrors:[],externalRequests:[],apiMutations:[],downloads:[],failures:[]};
const check=(name,details={})=>result.checks.push({name,passed:true,...details});
await mkdir(screenshots,{recursive:true});
await mkdir(dirname(outputPath),{recursive:true});
const browser=await chromium.launch({headless:true});
const context=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:1,colorScheme:"light",reducedMotion:"reduce",acceptDownloads:true,serviceWorkers:"block"});
try{
  const page=await context.newPage();
  page.on("pageerror",error=>result.runtimeErrors.push(error.message));
  page.on("console",message=>{if(message.type()==="error")result.runtimeErrors.push(message.text());});
  page.on("request",request=>{
    const url=new URL(request.url());
    if(!["127.0.0.1","localhost"].includes(url.hostname))result.externalRequests.push(url.origin);
    if(url.pathname.startsWith("/api/")&&!["GET","HEAD","OPTIONS"].includes(request.method()))result.apiMutations.push({method:request.method(),path:url.pathname,authorization:request.headers()["authorization"]||null});
  });
  await page.route("**/api/auth/login",async route=>{
    let body={};
    try{body=route.request().postDataJSON()||{};}catch{body={};}
    if(body.username==="qa-owner"&&body.password==="Synthetic-Password-123!"){
      await route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({sessionToken:"mobile-functional-token",user:{id:"qa-owner",username:"qa-owner",displayName:"Cuenta de prueba"}})});
    }else await route.fulfill({status:401,contentType:"application/json",body:JSON.stringify({message:"Credenciales inválidas en laboratorio."})});
  });
  await page.route("**/api/auth/logout",route=>route.fulfill({status:200,contentType:"application/json",body:'{"success":true}'}));
  await page.goto(adminUrl,{waitUntil:"domcontentloaded",timeout:30000});
  await page.waitForFunction(()=>Boolean(document.querySelector("#dashboard")&&!document.querySelector("#dashboard").hidden),null,{timeout:15000});
  check("Synthetic preview opens the real Admin dashboard without production credentials");
  await page.screenshot({path:resolve(screenshots,"dashboard-mobile.png"),fullPage:true});

  const nav=page.locator(".admin-nav");
  const navPosition=await nav.evaluate(node=>getComputedStyle(node).position);
  assert.equal(navPosition,"fixed","Mobile Admin navigation must be fixed at the viewport bottom");
  const touchTargets=await page.locator(".admin-nav [data-admin-nav]").evaluateAll(nodes=>nodes.map(node=>({id:node.id,width:node.getBoundingClientRect().width,height:node.getBoundingClientRect().height})));
  assert.equal(touchTargets.length,5);
  assert.ok(touchTargets.every(target=>target.width>=44&&target.height>=44),"Every mobile navigation target must be at least 44×44 CSS px");
  check("Bottom navigation position and 44px minimum touch targets", {position:navPosition,touchTargets});

  for(const section of ["home","catalog","sales","pdf","settings"]){
    await page.locator(`.admin-nav [data-admin-nav="${section}"]`).click();
    const panel=page.locator(`[data-admin-panel="${section}"]`);
    assert.equal(await panel.isVisible(),true,`Admin panel ${section} should be visible`);
    assert.equal(await page.locator(`.admin-nav [data-admin-nav="${section}"]`).getAttribute("aria-current"),"page");
    assert.equal(await page.locator("[data-admin-panel]:not([hidden])").count(),1,"Only one module panel should be active");
  }
  check("All five modules navigate and expose the active ARIA state");

  await page.locator('.admin-nav [data-admin-nav="catalog"]').click();
  await page.locator("#new-product").click();
  const editor=page.locator("#product-editor");
  await editor.waitFor({state:"visible"});
  assert.equal(await editor.getAttribute("role"),"dialog");
  assert.equal(await editor.getAttribute("aria-modal"),"true");
  const invalidProduct=await page.locator("#product-form").evaluate(form=>{form.requestSubmit();return !form.checkValidity();});
  assert.equal(invalidProduct,true,"Empty product form must be blocked by native required-field validation");
  await page.locator("#cancel-editor").click();
  assert.equal(await editor.isHidden(),true);
  check("Product editor opens as accessible modal and blocks incomplete submit");
  await page.screenshot({path:resolve(screenshots,"catalog-editor-mobile.png"),fullPage:true});

  await page.locator('.admin-nav [data-admin-nav="sales"]').click();
  const saleDetails=page.locator(".sales-entry-details");
  if(!(await saleDetails.evaluate(node=>node.open)))await saleDetails.locator("summary").click();
  const invalidSale=await page.locator("#sale-form").evaluate(form=>{form.requestSubmit();return !form.checkValidity();});
  assert.equal(invalidSale,true,"Sale form must reject missing product and currency/date inputs before any API mutation");
  check("Sales form required fields reject incomplete submissions");
  await page.screenshot({path:resolve(screenshots,"sales-mobile.png"),fullPage:true});

  await page.locator('.admin-nav [data-admin-nav="pdf"]').click();
  await page.locator("#preview-pdf").click();
  const pdfDialog=page.locator("#pdf-design-dialog");
  await pdfDialog.waitFor({state:"visible"});
  assert.equal(await pdfDialog.getAttribute("aria-labelledby"),"pdf-design-title");
  await page.locator("#pdf-design-cancel").click();
  assert.equal(await pdfDialog.isHidden(),true);
  check("PDF preview opens accessible design dialog and closes without generating/printing");
  await page.screenshot({path:resolve(screenshots,"pdf-mobile.png"),fullPage:true});

  await page.locator('.admin-nav [data-admin-nav="settings"]').click();
  const publicUrl=await page.locator("#public-catalog-url").inputValue();
  assert.ok(publicUrl.startsWith(baseUrl.href),"Public catalog sharing URL should target the preview origin");

  // Validate forms only while their owning panel/details are visible and focusable.
  await page.locator('.admin-nav [data-admin-nav="catalog"]').click();
  const categoryValid=await page.locator("#category-form").evaluate(form=>{form.requestSubmit();return form.checkValidity();});
  assert.equal(categoryValid,false,"Empty category must be rejected by required validation");
  await page.locator('.admin-nav [data-admin-nav="settings"]').click();
  const contactDetails=page.locator(".admin-settings-details");
  if(!(await contactDetails.evaluate(node=>node.open)))await contactDetails.locator("summary").click();
  const contactValid=await page.locator("#contact-form").evaluate(form=>{form.requestSubmit();return form.checkValidity();});
  assert.equal(contactValid,false,"Empty contact fields must be rejected by required validation");
  await page.locator("#copy-public-catalog-url").click();
  await page.waitForFunction(()=>/copiado|seleccioná el enlace/i.test(document.querySelector("#public-catalog-copy-status")?.textContent||""));
  check("Settings required-field validation and public catalog URL copy fallback");
  await page.screenshot({path:resolve(screenshots,"settings-mobile.png"),fullPage:true});

  const jsonDownloadPromise=page.waitForEvent("download");
  await page.locator("#export-json").click();
  const jsonDownload=await jsonDownloadPromise;
  const jsonPath=await jsonDownload.path();
  assert.ok(jsonPath,"JSON backup must produce a browser download");
  const json=JSON.parse(await readFile(jsonPath,"utf8"));
  assert.equal(json.format,"com.jb.perfumeria.catalog-export");
  assert.equal(json.schemaVersion,1);
  assert.equal(json.metadata.productCount,0,"Synthetic preview intentionally contains no real Admin products");
  result.downloads.push({format:"JSON",filename:jsonDownload.suggestedFilename(),valid:true});
  check("JSON backup downloads a valid schema document",{filename:jsonDownload.suggestedFilename(),format:json.format});

  const csvDownloadPromise=page.waitForEvent("download");
  await page.locator("#export-csv").click();
  const csvDownload=await csvDownloadPromise;
  const csvPath=await csvDownload.path();
  assert.ok(csvPath,"CSV export must produce a browser download");
  const csv=await readFile(csvPath,"utf8");
  const csvHeader="id,sku,name,slug,categoryId,catalogCategoryId,productType,description,status,isFeatured,sortOrder,priceAmount,priceCurrency,purchaseCost,purchaseCostCurrencyCode,stockQuantity,tags,images";
  assert.ok(csv.startsWith("\uFEFF"+csvHeader),"CSV must include its UTF-8 BOM and expected column header");
  const downloadedCsvHeader=csv.split(/\r?\n/u,1)[0].replace(/^\uFEFF/u,"");
  assert.equal(downloadedCsvHeader,csvHeader,"CSV header must match the catalog export schema");
  result.downloads.push({format:"CSV",filename:csvDownload.suggestedFilename(),valid:true,headerValid:true});
  check("CSV export downloads the expected column header",{filename:csvDownload.suggestedFilename(),headerValid:true});

  await page.locator("#logout-button").click();
  await page.waitForFunction(()=>document.querySelector("#login-panel")&&!document.querySelector("#login-panel").hidden);
  assert.equal(await page.locator("#dashboard").isHidden(),true);
  const tokenAfterLogout=await page.evaluate(()=>sessionStorage.getItem("jb_session_token"));
  assert.equal(tokenAfterLogout,null,"Logout must clear the browser session token");
  check("Logout clears the synthetic session and returns to login");
  await page.locator("#login-form").evaluate(form=>form.requestSubmit());
  assert.equal(await page.locator("#login-form").evaluate(form=>!form.checkValidity()),true,"Login must enforce required fields");
  await page.locator('#login-form input[name="username"]').fill("qa-owner");
  await page.locator("#login-secret").fill("Synthetic-Password-123!");
  await page.locator("#login-form").evaluate(form=>form.requestSubmit());
  await page.waitForFunction(()=>document.querySelector("#dashboard")&&!document.querySelector("#dashboard").hidden,null,{timeout:10000});
  assert.equal(await page.evaluate(()=>sessionStorage.getItem("jb_session_token")),"mobile-functional-token");
  check("Synthetic login flow restores dashboard and stores returned token");
  await page.screenshot({path:resolve(screenshots,"login-success-mobile.png"),fullPage:true});

  assert.equal(result.externalRequests.length,0,"External requests were observed: "+result.externalRequests.join(", "));
  assert.ok(result.apiMutations.every(item=>["/api/auth/login","/api/auth/logout"].includes(item.path)),"Only mock auth requests may mutate in this audit");
  assert.equal(result.runtimeErrors.length,0,"Runtime errors: "+result.runtimeErrors.join(" | "));
  result.passed=true;
}catch(error){
  result.failures.push(error instanceof Error?error.message:String(error));
  throw error;
}finally{
  await context.close();
  await browser.close();
  await writeFile(outputPath,JSON.stringify(result,null,2)+"\n");
  console.log(JSON.stringify({passed:result.passed,checksPassed:result.checks.filter(c=>c.passed).length,checksFailed:result.checks.filter(c=>!c.passed).length,apiMutations:result.apiMutations,downloads:result.downloads,runtimeErrors:result.runtimeErrors,externalRequests:result.externalRequests}));
}
