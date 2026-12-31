import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { ADMIN_ROUTE_PANEL_MAP } from "../public/assets/admin-route-access.mjs";

const { chromium } = await import("playwright");
const args=process.argv.slice(2);
const readArg=(name,fallback)=>{const value=args.find(arg=>arg.startsWith("--"+name+"="));return value?value.slice(name.length+3):fallback;};
const baseUrl=new URL(readArg("url",process.env.TARGET_URL||"http://127.0.0.1:8787/"));
const outputPath=resolve(readArg("output",".jb-expert-qa/reports/admin-module-responsive.json"));
const screenshotRoot=resolve(readArg("screenshots",".jb-expert-qa/reports/admin-module-responsive-evidence"));
if(!["127.0.0.1","localhost"].includes(baseUrl.hostname))throw new Error("Admin module audit is restricted to the isolated local preview");
const adminUrl=new URL("admin/",baseUrl).href;
const viewports=[
  {name:"narrow-mobile",width:320,height:740},
  {name:"compact-mobile",width:360,height:800},
  {name:"mobile",width:390,height:844},
  {name:"tablet",width:768,height:1024},
  {name:"desktop-min-1280",width:1280,height:900},
  {name:"desktop",width:1365,height:900},
  {name:"desktop-1440",width:1440,height:900},
  {name:"wide-desktop-1920",width:1920,height:1080}
];
const themes=["light","dark"];
const routes=[
  {key:"home",panel:"home",owner:"home"},
  {key:"catalog",panel:"catalog",owner:"catalog"},
  {key:"organization",panel:"organization",owner:"organization"},
  {key:"promotions",panel:"promotions",owner:"promotions"},
  {key:"purchases",panel:"catalog",owner:"catalog"},
  {key:"inventory",panel:"home",owner:"home"},
  {key:"sales",panel:"sales",owner:"sales"},
  {key:"orders",panel:"orders",owner:"orders"},
  {key:"logistics",panel:"orders",owner:"orders"},
  {key:"customers",panel:"credits",owner:"credits"},
  {key:"credits",panel:"credits",owner:"credits"},
  {key:"finance",panel:"expenses",owner:"expenses"},
  {key:"reports",panel:"home",owner:"home"},
  {key:"settings",panel:"settings",owner:"settings"},
  {key:"security",panel:"security",owner:"security"},
  {key:"creative",panel:"creative",owner:"creative"},
];
for (const route of routes) {
  const allowedPanels = ADMIN_ROUTE_PANEL_MAP[route.key];
  assert.ok(
    Array.isArray(allowedPanels) && allowedPanels.includes(route.panel),
    `Responsive audit route map is stale for ${route.key}: ${route.panel} is not registered in ADMIN_ROUTE_PANEL_MAP.`,
  );
}
// Capture form overflow offenders as evidence; do not hide or silently waive visual findings.
const result={schemaVersion:1,target:baseUrl.origin,viewports:[],creditLedgerViewports:[],catalogViewports:[],operationViewports:[],productFormViewports:[],checks:[],runtimeErrors:[],passed:false};
const check=(name,details={})=>result.checks.push({name,passed:true,...details});

await mkdir(screenshotRoot,{recursive:true});
const browser=await chromium.launch({headless:true});
try{
  for(const viewport of viewports){
    for(const theme of themes){
      const context=await browser.newContext({viewport:{width:viewport.width,height:viewport.height},deviceScaleFactor:1,colorScheme:theme,reducedMotion:"reduce",serviceWorkers:"block"});
      const page=await context.newPage();
      page.on("pageerror",error=>result.runtimeErrors.push({viewport:viewport.name,theme,message:error.message}));
      await page.route("**/api/auth/login",async route=>{
  let body={};
  try{body=route.request().postDataJSON()||{};}catch{}
  if(body.username==="qa-owner"&&body.password==="Synthetic-Password-123!"){
    await route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({success:true,sessionToken:"synthetic-qa-session",user:{id:"qa-owner",username:"qa-owner",displayName:"Cuenta de prueba"}})});
  }else{
    await route.fulfill({status:401,contentType:"application/json",body:JSON.stringify({message:"Credenciales inválidas en laboratorio."})});
  }
});
      await page.goto(adminUrl,{waitUntil:"domcontentloaded",timeout:30000});
      await page.locator("#login-panel").waitFor({state:"visible",timeout:10000});
await page.locator('#login-form [name="username"]').fill("qa-owner");
await page.locator('#login-form [name="password"]').fill("Synthetic-Password-123!");
await page.locator('#login-form button[type="submit"]').click();
await page.waitForFunction(()=>Boolean(document.querySelector("#dashboard")&&!document.querySelector("#dashboard").hidden),null,{timeout:15000});
assert.equal(await page.evaluate(()=>sessionStorage.getItem("jb_session_token")),"synthetic-qa-session","Admin audit must persist its session through the visible login form.");
      check("Admin responsive matrix authenticates through the visible password form",{viewport:viewport.name,theme});
       await page.waitForFunction(()=>{
         const dashboard=document.querySelector("#dashboard");
         const navigation=document.querySelector(".admin-nav");
         return navigation?.dataset.initialized==="true" &&
           dashboard?.dataset.operationNavigationInitialized==="true" &&
           dashboard?.dataset.activeRoute==="home" &&
           dashboard?.dataset.activeModule==="home";
       },null,{timeout:10000});
      const nav=page.locator(".admin-nav");
      assert.equal(await nav.count(),1,"Admin navigation exists");
      const openMobileNavigation = async () => {
        if(viewport.width>900) return;
        const toggle=page.locator("#admin-menu-toggle");
        if(!(await toggle.count())||!(await toggle.isVisible())) return;
        if(await toggle.getAttribute("aria-expanded")!=="true") await toggle.click();
        await page.waitForFunction(()=>{
          const navigation=document.querySelector(".admin-nav");
          return document.body.classList.contains("admin-nav-open") &&
            document.querySelector("#admin-menu-toggle")?.getAttribute("aria-expanded")==="true" &&
            navigation?.getAttribute("aria-hidden")==="false" &&
            getComputedStyle(navigation).visibility==="visible" &&
            navigation.getBoundingClientRect().width>0;
        },null,{timeout:5000});
      };
      for(const route of routes){
         const module=route.key;
         const panelKey=route.panel;
         const owner=route.owner;
         if(module!=="home") {
           await openMobileNavigation();
           await nav.locator(`[data-admin-nav="${module}"]`).evaluate(button=>{
             if(!button.getClientRects().length || button.closest('[aria-hidden="true"]')) {
               throw new Error("Admin navigation control is not rendered or is inert");
             }
             button.click();
           });
           if(viewport.width<=900){
             await page.waitForFunction(()=>!document.body.classList.contains("admin-nav-open") &&
               document.querySelector(".admin-nav")?.getAttribute("aria-hidden")==="true",null,{timeout:5000});
           }
         }
         try {
           await page.waitForFunction(({key,panel,owner})=>{
             const dashboard=document.querySelector("#dashboard");
             const region=document.querySelector(`[data-admin-panel="${panel}"]`);
             if(dashboard?.dataset.activeRoute!==key || dashboard?.dataset.activeModule!==owner || !region || region.hidden) return false;
             const style=getComputedStyle(region);
             const rect=region.getBoundingClientRect();
             return style.display!=="none" && style.visibility!=="hidden" && rect.width>0 && rect.height>0;
           },route,{timeout:5000});
         } catch(error) {
           const state=await page.evaluate(({key,panel,owner})=>{
             const dashboard=document.querySelector("#dashboard");
             const region=document.querySelector(`[data-admin-panel="${panel}"]`);
             const button=document.querySelector(`.admin-nav [data-admin-nav="${key}"]`);
             const rect=region?.getBoundingClientRect();
             const style=region?getComputedStyle(region):null;
             return {
               expectedRoute:key,
               expectedPanel:panel,
               expectedOwner:owner,
               activeRoute:dashboard?.dataset.activeRoute,
               activeModule:dashboard?.dataset.activeModule,
               hash:location.hash,
               navigationInitialized:document.querySelector(".admin-nav")?.dataset.initialized,
               operationNavigationInitialized:dashboard?.dataset.operationNavigationInitialized,
               ariaCurrent:button?.getAttribute("aria-current"),
               buttonDisabled:button?.disabled,
               panelHidden:region?.hidden,
               display:style?.display,
               visibility:style?.visibility,
               width:rect?.width,
               height:rect?.height,
               dashboardHidden:dashboard?.hidden,
               dashboardStyle:dashboard?getComputedStyle(dashboard).display:null,
               dashboardRect:dashboard?(()=>{const box=dashboard.getBoundingClientRect();return {width:box.width,height:box.height,left:box.left,right:box.right};})():null,
               shellRect:dashboard?.parentElement?(()=>{const box=dashboard.parentElement.getBoundingClientRect();return {width:box.width,height:box.height};})():null,
               viewport:{innerWidth,innerHeight,documentWidth:document.documentElement.scrollWidth},
               parentHidden:Boolean(region?.parentElement.closest("[hidden]"))
             };
           },route);
           throw new Error(`Responsive navigation failed for ${viewport.name}/${theme}/${module}: ${JSON.stringify(state)}; ${error.message}`);
         }
        const panel=page.locator(`[data-admin-panel="${panelKey}"]`);
        const panelVisibility=await panel.evaluate(node=>{
          const style=getComputedStyle(node);
          const rect=node.getBoundingClientRect();
          return {hidden:node.hidden,display:style.display,visibility:style.visibility,width:rect.width,height:rect.height,parentHidden:Boolean(node.parentElement.closest("[hidden]"))};
        });
        assert.ok(panelVisibility.width>0&&panelVisibility.height>0&&!panelVisibility.parentHidden,
          `${viewport.name}/${theme}/${module}: active panel is not rendered: ${JSON.stringify(panelVisibility)}`);
        if(module==="purchases"){
          const supplierView=page.locator("#catalog-suppliers-view");
          await supplierView.waitFor({state:"visible"});
          assert.equal(await page.locator("#supplier-module-menu").isVisible(),true,
            "Purchases route must open the supplier and purchase operation menu");
        }
        if(module==="inventory"){
          const inventoryView=page.locator('#admin-panel-home [data-operation-view="inventory"]');
          await inventoryView.waitFor({state:"visible"});
          assert.equal(await page.locator("#admin-locations-panel").count(),1,
            "Multi-location management must be retained under Inventory");
        }
        if(module==="logistics"){
          const logisticsMode=await page.locator("#dashboard").getAttribute("data-admin-logistics-mode");
          assert.equal(logisticsMode,"true","Logistics must activate its dedicated route mode");
          assert.equal(await page.locator("#admin-panel-orders .public-orders-settings-group").evaluate(node=>node.open),true,
            "Logistics must open delivery and after-sales settings");
          assert.equal(await page.locator("#admin-panel-orders .public-orders-layout").isVisible(),false,
            "Logistics must not show the public-order inbox as its primary view");
        }
        if(module==="home"){
          const disclosures=await page.evaluate(()=>{
            const insights=document.querySelector("#inventory-insights");
            const movements=document.querySelector("#stock-movement-details");
            const chartCount=[...document.querySelectorAll("#inventory-insights .admin-home-chart-grid>.admin-card")].filter(card=>!card.hidden).length;
            const movementCount=document.querySelectorAll("#stock-movements-table tr").length;
            return {insightsOpen:insights?.open===true,insightsHidden:insights?.hidden===true,chartCount,movementsHidden:movements?.hidden===true,movementCount};
          });
          assert.equal(disclosures.insightsOpen,false,"Dashboard charts must stay collapsed until the owner opens them");
          assert.equal(disclosures.insightsHidden,disclosures.chartCount===0,"Dashboard must hide the chart disclosure only when it has no chart data");
          assert.equal(disclosures.movementsHidden,disclosures.movementCount===0,"Dashboard must hide an empty movement history");
        }
        if(module==="home"&&viewport.width<=767){
          const quickActions=page.locator(".admin-home-mobile-actions");
          assert.equal(await quickActions.isVisible(),true,"Mobile home must display its four primary quick actions");
          const quickLabels=await quickActions.locator("button").allTextContents();
          assert.equal(quickLabels.length,4,"Mobile home must show exactly four primary actions");
          for(const label of ["Registrar venta","Nuevo producto","Pedidos pendientes","Inventario / stock"]){
            assert.ok(quickLabels.some(value=>value.includes(label)),`Mobile home is missing the quick action: ${label}`);
          }
          const quickActionHeights=await quickActions.locator("button").evaluateAll(nodes=>nodes.map(node=>node.getBoundingClientRect().height));
          assert.ok(quickActionHeights.every(height=>height>=44),"Mobile home quick actions must remain at least 44px tall");
          assert.equal(await page.locator(".admin-home-secondary").evaluate(node=>node.open),false,"Secondary dashboard information must start collapsed on mobile");
        }
        if(module==="catalog"){
          const catalogMenu=page.locator("#catalog-menu");
          assert.ok(await catalogMenu.isVisible(),"Catalog should open on its operations menu");
          const menuButtons=await catalogMenu.locator("[data-catalog-open]").evaluateAll(nodes=>nodes.map(node=>({
            action:node.dataset.catalogOpen,
            label:node.innerText.trim(),
            height:node.getBoundingClientRect().height
          })));
          assert.deepEqual(menuButtons.map(item=>item.action),[
            "products","new-product","sale","suppliers","bundles","pdf"
          ],"Catalog menu exposes products, new product, sale, suppliers, bundles and PDF");
          assert.ok(menuButtons.every(item=>item.height>=44),"Catalog operation cards must be touch-friendly");
          const productsMenuCard=page.locator('[data-catalog-open="products"]');
          await productsMenuCard.click();
          await page.locator("#catalog-products-view").waitFor({state:"visible"});
          assert.equal(await page.locator("#catalog-products-view [data-catalog-back]").evaluate(node=>document.activeElement===node),true,"Opening Products moves keyboard focus to its back control");
          const toolbar=page.locator(".product-list-toolbar");
          const advancedFilters=toolbar.locator("details.product-advanced-filters");
          assert.equal(await advancedFilters.count(),1,"Compact catalog exposes one advanced filter disclosure");
          const filterSummary=advancedFilters.locator(":scope > summary");
          assert.ok(await filterSummary.isVisible(),"Advanced filter disclosure summary remains visible");
          const summaryHeight=await filterSummary.evaluate(node=>node.getBoundingClientRect().height);
          assert.ok(summaryHeight>=44,"Advanced filter disclosure meets the 44px touch target");
          if(!(await advancedFilters.evaluate(node=>node.open))) await filterSummary.click();
          await page.waitForFunction(()=>document.querySelector(".product-advanced-filters")?.open===true);
          const controls=await toolbar.locator("input,select").evaluateAll(nodes=>nodes.map(node=>{
            const rect=node.getBoundingClientRect();
            return {visible:rect.width>0&&rect.height>0,height:rect.height,left:rect.left,right:rect.right};
          }));
          const geometry=await toolbar.evaluate(node=>{
            const rect=node.getBoundingClientRect(),style=getComputedStyle(node);
            return {
              width:node.clientWidth,scrollWidth:node.scrollWidth,viewportWidth:document.documentElement.clientWidth,
              left:Number(rect.left.toFixed(1)),right:Number(rect.right.toFixed(1)),
              gridTemplateColumns:style.gridTemplateColumns,minWidth:style.minWidth,
              children:[...node.children].map(child=>{
                const box=child.getBoundingClientRect(),computed=getComputedStyle(child);
                return {className:String(child.className||""),left:Number(box.left.toFixed(1)),right:Number(box.right.toFixed(1)),
                  width:Number(box.width.toFixed(1)),scrollWidth:child.scrollWidth,minWidth:computed.minWidth};
              })
            };
          });
          assert.equal(controls.length,5,"Product search, three filters and sorting must remain present");
          assert.ok(controls.every(item=>item.visible&&item.height>=44),"All product filters must remain visible and touch-friendly");
          assert.ok(controls.every(item=>item.left>=0&&item.right<=geometry.viewportWidth+1),"Product filters must stay inside the viewport");
          if(geometry.scrollWidth>geometry.width+1){
            await page.screenshot({path:resolve(screenshotRoot,"product-filter-toolbar-overflow-"+viewport.name+"-"+theme+".png"),fullPage:true});
            console.error("Product filter toolbar overflow evidence:",JSON.stringify({viewport:viewport.name,theme,geometry,controls}));
          }
          assert.ok(geometry.scrollWidth<=geometry.width+1,
            "Product filter toolbar must not overflow horizontally: "+JSON.stringify({viewport:viewport.name,theme,geometry,controls}));
          // Mobile uses the fixed filter sheet and its explicit close control; wider layouts use the disclosure summary.
          if(viewport.width<=700){
            const closeFilters=page.locator("#catalog-products-view [data-close-product-filters]");
            assert.equal(await closeFilters.isVisible(),true,"Mobile filter sheet must expose a visible close action");
            await closeFilters.click();
          }else{
            await filterSummary.click();
          }
          await page.waitForFunction(()=>document.querySelector("#catalog-products-view .product-advanced-filters")?.open===false,null,{timeout:5000});
          const catalogBackButton=page.locator("#catalog-products-view [data-catalog-back]");
          // Keep a real pointer click clear of the sticky header and mobile navigation.
          await catalogBackButton.evaluate(node=>node.scrollIntoView({
            block:"center",inline:"nearest",behavior:"instant"
          }));
          await catalogBackButton.click();
          await page.locator("#catalog-menu").waitFor({state:"visible"});
          assert.equal(await productsMenuCard.evaluate(node=>document.activeElement===node),true,"Returning from Products restores focus to its menu card");
          await page.locator('[data-catalog-open="new-product"]').click();
          const editor=page.locator("#product-editor");
          await editor.waitFor({state:"visible"});
          const formGeometry=await editor.evaluate(node=>{
            const rect=node.getBoundingClientRect(),viewport=document.documentElement.clientWidth;
            const fields=[...node.querySelectorAll("input:not([type=checkbox]):not([type=file]),select,textarea")].filter(el=>el.getClientRects().length).map(el=>{
              const box=el.getBoundingClientRect();return {right:box.right,left:box.left,width:box.width};
            });
            return {left:rect.left,right:rect.right,width:rect.width,viewport,fieldCount:fields.length,fieldOverflow:fields.some(box=>box.left<rect.left-1||box.right>rect.right+1)};
          });
          assert.ok(formGeometry.left>=-1&&formGeometry.right<=formGeometry.viewport+1,"Product editor must fit the viewport: "+JSON.stringify(formGeometry));
          assert.ok(!formGeometry.fieldOverflow,"Product form controls must stay inside modal bounds");
          const measureProductForm=()=>editor.evaluate(node=>{
            const visible=element=>element.getClientRects().length>0&&!element.closest("[hidden]");
            const text=value=>String(value||"").replace(/\s+/gu," ").trim().slice(0,90);
            const controls=[...node.querySelectorAll("input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=file]),select,textarea")]
              .filter(visible).map(element=>{
                const box=element.getBoundingClientRect(),style=getComputedStyle(element);
                const label=element.labels?.[0]||element.closest("label");
                return {
                  id:element.id||"",name:element.name||"",type:element.type||element.tagName.toLowerCase(),
                  label:text(label?.childNodes?.[0]?.textContent||label?.textContent||element.getAttribute("aria-label")),
                  height:Number(box.height.toFixed(1)),width:Number(box.width.toFixed(1)),
                  fontSize:Number.parseFloat(style.fontSize),minHeight:style.minHeight,
                  labelFontSize:label?Number.parseFloat(getComputedStyle(label).fontSize):null,
                  left:Number(box.left.toFixed(1)),right:Number(box.right.toFixed(1))
                };
              });
            const labels=[...node.querySelectorAll(".product-form-fields label")].filter(visible).map(label=>({
              text:text(label.childNodes?.[0]?.textContent||label.textContent),
              fontSize:Number.parseFloat(getComputedStyle(label).fontSize)
            }));
            const supportingText=[...node.querySelectorAll(".product-form-fields small,.product-required-hint,.product-photo-limit,.product-photo-guidance,.admin-product-gallery-summary")]
              .filter(visible).map(element=>({text:text(element.textContent),fontSize:Number.parseFloat(getComputedStyle(element).fontSize)}));
            const actions=[...node.querySelectorAll(".product-form-actions button,.product-photo-picker,.admin-quick-chip")]
              .filter(visible).map(element=>({text:text(element.textContent),height:Number(element.getBoundingClientRect().height.toFixed(1)),fontSize:Number.parseFloat(getComputedStyle(element).fontSize)}));
            const steps=[...node.querySelectorAll("[data-product-wizard-step]")].filter(visible).map(step=>step.dataset.productWizardStep);
            const editorBounds=node.getBoundingClientRect();
            return {
              visibleStepCount:steps.length,visibleSteps:steps,controlCount:controls.length,controls,labels,supportingText,actions,
              undersizedControls:controls.filter(item=>item.height<(innerWidth<=767?44:40)).length,
              smallLabels:labels.filter(item=>item.fontSize<12).length,
              smallSupportingText:supportingText.filter(item=>item.fontSize<11).length,
              undersizedActions:actions.filter(item=>item.height<44).length,
              horizontalOverflow:document.documentElement.scrollWidth>document.documentElement.clientWidth+1,
              pageOverflowElements:[...document.body.querySelectorAll("*")].map(element=>{
                const box=element.getBoundingClientRect(),style=getComputedStyle(element);
                return {tag:element.tagName,id:element.id,className:String(element.className||"").slice(0,100),text:text(element.innerText||element.getAttribute("aria-label")),left:Number(box.left.toFixed(1)),right:Number(box.right.toFixed(1)),width:Number(box.width.toFixed(1)),scrollWidth:element.scrollWidth,display:style.display,position:style.position};
              }).filter(item=>item.display!=="none"&&item.width>0&&(item.left < -1 || item.right > document.documentElement.clientWidth+1)).slice(0,12),
              editorOverflowElements:[...node.querySelectorAll("*")].map(element=>{
                const box=element.getBoundingClientRect(),style=getComputedStyle(element);
                return {tag:element.tagName,id:element.id,className:String(element.className||"").slice(0,100),text:text(element.innerText||element.getAttribute("aria-label")),left:Number(box.left.toFixed(1)),right:Number(box.right.toFixed(1)),width:Number(box.width.toFixed(1)),scrollWidth:element.scrollWidth,clientWidth:element.clientWidth,display:style.display};
              }).filter(item=>item.display!=="none"&&item.width>0&&(item.left < editorBounds.left-1 || item.right > editorBounds.right+1 || item.scrollWidth > item.width+2)).slice(0,12)
            };
          });
          let formVisualMetrics=await measureProductForm();
          const recordProductFormStep=async(wizardStep)=>{
            assert.ok(formVisualMetrics.controlCount>0,"Product registration form must expose measurable controls in "+wizardStep);
            result.productFormViewports.push({viewport:viewport.name,width:viewport.width,theme,wizardStep,...formGeometry,...formVisualMetrics});
            check("Product registration form exposes measurable visual metrics",{viewport:viewport.name,theme,wizardStep,visibleSteps:formVisualMetrics.visibleSteps,controlCount:formVisualMetrics.controlCount,smallLabels:formVisualMetrics.smallLabels,smallSupportingText:formVisualMetrics.smallSupportingText,undersizedControls:formVisualMetrics.undersizedControls,undersizedActions:formVisualMetrics.undersizedActions,horizontalOverflow:formVisualMetrics.horizontalOverflow});
            if((viewport.width===390||viewport.width===1365)&&theme==="light"){
              await editor.screenshot({path:resolve(screenshotRoot,"product-form-"+viewport.name+"-"+theme+"-"+wizardStep+".png")});
            }
          };
          await recordProductFormStep(viewport.width<=767?"step-1-product-and-photos":"desktop-all-steps");
          if(viewport.width<=767){
            for(let nextStep=2;nextStep<=3;nextStep++){
              await editor.evaluate(()=>{
                const active=document.querySelector('[data-product-wizard-step]:not([hidden])');
                const controls=[...(active?.querySelectorAll("input[required],select[required],textarea[required]")||[])]
                  .filter(element=>!element.disabled&&!element.closest("[hidden]"));
                for(const element of controls){
                  const type=String(element.type||element.tagName).toLowerCase();
                  if(element instanceof HTMLSelectElement){
                    const candidate=[...element.options].find(option=>!option.disabled&&option.value!=="");
                    if(candidate){
                      if(element.multiple)candidate.selected=true;
                      else element.value=candidate.value;
                    }
                  }else if(element instanceof HTMLInputElement&&type==="checkbox"){
                    element.checked=true;
                  }else if(element instanceof HTMLInputElement&&type==="radio"){
                    element.checked=true;
                  }else if(type==="file"){
                    // Product photography is optional for this visual-only pass. Never upload or submit files.
                    continue;
                  }else if(type==="number"){
                    const minimum=Number(element.min);
                    element.value=Number.isFinite(minimum)&&element.min!==""?String(minimum):"1";
                  }else if(type==="email"){
                    element.value="qa-visual@example.invalid";
                  }else if(type==="url"){
                    element.value="https://example.invalid";
                  }else if(element instanceof HTMLTextAreaElement){
                    element.value="Texto sintético para auditoría visual; no se guarda.";
                  }else{
                    element.value="QA visual temporal";
                  }
                  element.dispatchEvent(new Event("input",{bubbles:true}));
                  element.dispatchEvent(new Event("change",{bubbles:true}));
                }
              });
              await editor.locator("[data-product-wizard-next]").click();
              await page.waitForFunction(expectedStep=>{
                const target=document.querySelector('[data-product-wizard-step="'+expectedStep+'"]');
                return Boolean(target&&!target.hidden&&getComputedStyle(target).display!=="none");
              },nextStep,{timeout:5000});
              formVisualMetrics=await measureProductForm();
              await recordProductFormStep(nextStep===2?"step-2-details-and-olfactory-profile":"step-3-inventory-and-publication");
              if(nextStep===3){
                const advanced=editor.locator(".product-advanced-fields");
                if(await advanced.count()){
                  await advanced.locator("summary").click();
                  await page.waitForFunction(()=>document.querySelector(".product-advanced-fields")?.open===true,null,{timeout:3000});
                  formVisualMetrics=await measureProductForm();
                  await recordProductFormStep("step-3-advanced-expanded");
                }
              }
            }
          }

          result.productFormViewports.push({viewport:viewport.name,width:viewport.width,theme,...formGeometry,...formVisualMetrics});
          check("Product registration form exposes measurable visual metrics",{viewport:viewport.name,theme,controlCount:formVisualMetrics.controlCount,smallLabels:formVisualMetrics.smallLabels,smallSupportingText:formVisualMetrics.smallSupportingText,undersizedControls:formVisualMetrics.undersizedControls,undersizedActions:formVisualMetrics.undersizedActions});
          if((viewport.width===390||viewport.width===1365)&&theme==="light"){
            await editor.screenshot({path:resolve(screenshotRoot,"product-form-"+viewport.name+"-"+theme+".png")});
          }
          await page.locator("#cancel-editor").click();
          await page.locator("#catalog-products-view").waitFor({state:"visible"});
          await page.locator("#catalog-products-view [data-catalog-back]").click();
          const suppliersMenuCard=page.locator('[data-catalog-open="suppliers"]');
          await suppliersMenuCard.click();
          await page.locator("#catalog-suppliers-view").waitFor({state:"visible"});
          for(const operation of ["register","directory","purchase","history","pending"]){
            const supplierMenuCard=page.locator('[data-supplier-open="'+operation+'"]');
            await supplierMenuCard.click();
            const viewName=operation==="pending"?"history":operation;
            const view=page.locator('[data-supplier-view="'+viewName+'"]');
            await view.waitFor({state:"visible"});
            if(operation==="pending")assert.equal(await page.locator("#supplier-history-heading").innerText(),"Cuentas pendientes de proveedores","Pending-payables shortcut opens the filtered history view");
            assert.equal(await view.locator("[data-supplier-back]").evaluate(node=>document.activeElement===node),true,"Opening "+operation+" moves keyboard focus to its back control");
            const geometry=await view.evaluate(node=>{const r=node.getBoundingClientRect();return {left:r.left,right:r.right,width:r.width,scrollWidth:node.scrollWidth,viewport:document.documentElement.clientWidth};});
            assert.ok(geometry.width>0&&geometry.left>=-1&&geometry.right<=geometry.viewport+1,"Supplier "+operation+" view stays within viewport: "+JSON.stringify(geometry));
            assert.ok(geometry.scrollWidth<=geometry.width+1,"Supplier "+operation+" view has no horizontal overflow");
            result.catalogViewports.push({viewport:viewport.name,theme,operation,...geometry});
            await view.locator("[data-supplier-back]").click();
            await page.locator("#supplier-module-menu").waitFor({state:"visible"});
            assert.equal(await supplierMenuCard.evaluate(node=>document.activeElement===node),true,"Returning from "+operation+" restores focus to its menu card");
          }
          await page.locator("#catalog-suppliers-view [data-catalog-back]").click();
          await page.locator("#catalog-menu").waitFor({state:"visible"});
          assert.equal(await suppliersMenuCard.evaluate(node=>document.activeElement===node),true,"Returning from Suppliers restores focus to its catalog menu card");
          await page.locator('[data-catalog-open="sale"]').click();
          await page.locator('[data-admin-panel="sales"]').waitFor({state:"visible"});
          const salesDetails=page.locator(".sales-entry-details");
          assert.ok(await salesDetails.evaluate(node=>node.open===true),"Catalog sale shortcut should open the sale form");
          await openMobileNavigation();
          await nav.locator('[data-admin-nav="catalog"]').click();
          await page.locator("#catalog-menu").waitFor({state:"visible"});
          assert.equal(await page.locator("#catalog-menu [data-catalog-open]").first().evaluate(node=>document.activeElement===node),true,"Re-entering Catalog starts at the menu with keyboard focus restored");
          check("Catalog progressive menus, focus restoration and product editor fit responsive viewport",{viewport:viewport.name,theme,menuButtons,formGeometry,supplierSubviewCount:5});
        }
        if(module==="credits"&&viewport.width<=650){
          await page.locator('[data-admin-panel="credits"] [data-operation-open="portfolio"]').click();
          await page.locator('[data-admin-panel="credits"] [data-operation-view="portfolio"]').waitFor({state:"visible"});
          const ledger=await page.evaluate(()=>{
            const panel=document.querySelector('[data-admin-panel="credits"]');
            const wrap=panel?.querySelector(".credits-order-history .table-wrap");
            const table=panel?.querySelector(".credits-order-history table");
            const body=table?.querySelector("tbody");
            const row=body?.querySelector("tr");
            const heading=panel?.querySelector(".credits-order-history .card-heading");
            const count=panel?.querySelector("#credit-orders-count");
            const bounds=node=>node?node.getBoundingClientRect():null;
            const tableRect=bounds(table),headingRect=bounds(heading);
            return {
              viewportWidth:document.documentElement.clientWidth,
              wrapperWidth:wrap?.clientWidth??0,
              wrapperScrollWidth:wrap?.scrollWidth??0,
              wrapperOverflowX:wrap?getComputedStyle(wrap).overflowX:"",
              tableWidth:tableRect?.width??0,
              tableMinWidth:table?getComputedStyle(table).minWidth:"",
              tableDisplay:table?getComputedStyle(table).display:"",
              headDisplay:table?.querySelector("thead")?getComputedStyle(table.querySelector("thead")).display:"",
              bodyDisplay:body?getComputedStyle(body).display:"",
              rowDisplay:row?getComputedStyle(row).display:"",
              rowWidth:bounds(row)?.width??0,
              headingWidth:headingRect?.width??0,
              headingScrollWidth:heading?.scrollWidth??0,
              countText:count?.textContent?.trim()??""
            };
          });
          assert.ok(ledger.wrapperWidth>0,"Credit ledger wrapper must be visible");
          assert.ok(ledger.wrapperScrollWidth<=ledger.wrapperWidth+1,"Credit ledger must not need horizontal scrolling on mobile: "+JSON.stringify(ledger));
          assert.ok(ledger.tableWidth<=ledger.wrapperWidth+1,"Credit ledger table must fit its mobile card: "+JSON.stringify(ledger));
          assert.equal(ledger.tableMinWidth,"0px","Credit ledger must drop the desktop minimum table width on mobile");
          assert.equal(ledger.headDisplay,"none","Mobile credit cards must hide the desktop table header");
          assert.equal(ledger.bodyDisplay,"grid","Mobile credit rows must use the card grid layout");
          assert.equal(ledger.rowDisplay,"grid","Each mobile credit row must render as a card");
          assert.ok(ledger.headingScrollWidth<=ledger.headingWidth+1,"Credit ledger title and account count must fit the heading");
          result.creditLedgerViewports.push({name:viewport.name,theme,...ledger});
          check("Credit ledger becomes full-width responsive cards without horizontal scrolling",{viewport:viewport.name,theme,...ledger});
          // Return to the operation menu before testing the other credit subviews.
          const portfolioBack=page.locator('[data-admin-panel="credits"] [data-operation-view="portfolio"] [data-operation-back]');
          await portfolioBack.click();
          await page.locator('[data-admin-panel="credits"] [data-operation-view="credit-menu"]').waitFor({state:"visible",timeout:5000});
        }
        const operationViews = {
          sales: { panel:"sales", menu:"menu", views:["register","summary","history"] },
          finance: { panel:"expenses", menu:"menu", views:["register","summary","history"] },
          credits: { panel:"credits", menu:"credit-menu", views:["portfolio"] },
          customers: { panel:"credits", menu:"customer-menu", views:["customer-form","customer-directory","customer-reviews"] },
          security: { panel:"security", menu:"security-menu", views:["staff","audit-backups","account"] },
          reports: { panel:"home", menu:"menu", views:["analytics"] }
        };
        if (operationViews[module]) {
          const operationConfig=operationViews[module];
          for (const view of operationConfig.views) {
            const operationPanel = page.locator('[data-admin-panel="' + operationConfig.panel + '"]');
            const operationView = operationPanel.locator('[data-operation-view="' + view + '"]');
            if (module === "reports") {
              // The Reports route is configured to activate Analytics directly, not through the folded home menu.
              await operationView.waitFor({state:"visible",timeout:5000});
              assert.equal(await operationPanel.getAttribute("data-active-operation"), view,
                "Reports navigation must activate its configured analytics subview directly");
              check("Reports route opens the analytics subview directly",
                {viewport:viewport.name,theme,activeOperation:view});
            } else {
              const menuCard = operationPanel.locator('[data-operation-view="' + operationConfig.menu + '"] [data-operation-open="' + view + '"]');
              await menuCard.click();
              await operationView.waitFor({state:"visible",timeout:5000});
            }
            const geometry = await operationView.evaluate(node => {
              const rect = node.getBoundingClientRect();
              const html = document.documentElement;
              const rendered = element => element.getClientRects().length > 0 && !element.closest("[hidden]");
              return {
                viewportWidth: html.clientWidth,
                documentWidth: html.scrollWidth,
                left: rect.left,
                right: rect.right,
                width: rect.width,
                scrollWidth: node.scrollWidth,
                backButtonHeight: node.querySelector("[data-operation-back]")?.getBoundingClientRect().height ?? 0,
                actionHeights: [...node.querySelectorAll("button,a.button")]
                  .filter(rendered)
                  .map(button => Number(button.getBoundingClientRect().height.toFixed(1)))
              };
            });
            assert.ok(geometry.width > 0, `${viewport.name}/${theme}/${module}/${view}: operation view is not visible`);
            assert.ok(geometry.left >= -1 && geometry.right <= geometry.viewportWidth + 1,
              `${viewport.name}/${theme}/${module}/${view}: operation view exceeds viewport bounds: ${JSON.stringify(geometry)}`);
            assert.ok(geometry.documentWidth <= geometry.viewportWidth + 1,
              `${viewport.name}/${theme}/${module}/${view}: operation view causes horizontal page overflow: ${JSON.stringify(geometry)}`);
            assert.ok(geometry.backButtonHeight >= 43,
              `${viewport.name}/${theme}/${module}/${view}: back action is not touch-friendly: ${JSON.stringify(geometry)}`);
            assert.ok(geometry.actionHeights.every(height => height >= 43),
              `${viewport.name}/${theme}/${module}/${view}: action target is smaller than 44px: ${JSON.stringify(geometry)}`);
            result.operationViewports.push({viewport:viewport.name,theme,module,view,...geometry,passed:true});
            await operationView.locator("[data-operation-back]").click();
            await operationPanel.locator('[data-operation-view="' + operationConfig.menu + '"]').waitFor({state:"visible"});
          }
          check("Every financial, customer, security and analytics subview fits its responsive viewport",
            {viewport:viewport.name,theme,module,views:operationViews[module].views});
        }
        // Measure the drawer while open: its closed transform intentionally places it off-screen.
        await openMobileNavigation();
        const metrics=await page.evaluate(({panelKey})=>{
          const nav=document.querySelector(".admin-nav");
          const panel=document.querySelector(`[data-admin-panel="${panelKey}"]`);
          const navRect=nav.getBoundingClientRect();
          const panelRect=panel.getBoundingClientRect();
          const navStyle=getComputedStyle(nav);
          const html=document.documentElement;
          const isRendered=node=>node.getClientRects().length>0&&!node.closest("[hidden]");
          const buttonTargets=[...panel.querySelectorAll("button,a.button")].filter(isRendered).map(node=>({
            label:(node.innerText||node.getAttribute("aria-label")||"").trim().slice(0,60),
            height:Number(node.getBoundingClientRect().height.toFixed(1))
          }));
          const visibleHeadings=[...panel.querySelectorAll("h2")].filter(isRendered);
          // Main route/subview headings and card headings intentionally use separate
          // typographic tiers. Card headings use a compact 15–18px scale.
          const primaryHeadingSizes=visibleHeadings.filter(node=>!node.closest(".card-heading,.admin-locations-module .admin-settings-heading")).map(node=>Number.parseFloat(getComputedStyle(node).fontSize));
          const cardHeadingSizes=visibleHeadings.filter(node=>node.closest(".card-heading,.admin-locations-module .admin-settings-heading")).map(node=>Number.parseFloat(getComputedStyle(node).fontSize));
          const headingSizes=visibleHeadings.map(node=>Number.parseFloat(getComputedStyle(node).fontSize));
          const headingDetails=visibleHeadings.map(node=>{
            const rect=node.getBoundingClientRect();
            const card=node.closest(".card-heading,.admin-locations-module .admin-settings-heading");
            const operation=node.closest(".admin-operation-subview-heading,.admin-operation-menu-intro");
            const ancestors=[];
            for(let parent=node.parentElement;parent&&ancestors.length<5;parent=parent.parentElement){
              ancestors.push({tag:parent.tagName,id:parent.id||"",className:String(parent.className||"").slice(0,120)});
            }
            return {id:node.id||"",text:(node.innerText||node.textContent||"").replace(/\\s+/gu," ").trim().slice(0,100),className:String(node.className||""),fontSize:Number.parseFloat(getComputedStyle(node).fontSize),lineHeight:getComputedStyle(node).lineHeight,width:Number(rect.width.toFixed(1)),height:Number(rect.height.toFixed(1)),cardHeadingClass:card?String(card.className||""):null,operationHeadingClass:operation?String(operation.className||""):null,ancestors};
          });
          return {
            scrollWidth:html.scrollWidth,
            buttonTargets,
            headingSizes,
            headingDetails,
            primaryHeadingSizes,
            cardHeadingSizes,
            viewportWidth:html.clientWidth,
            panelWidth:panelRect.width,
            panelLeft:panelRect.left,
            panelRight:panelRect.right,
            navPosition:navStyle.position,
            navOverflowY:navStyle.overflowY,
            navMaxHeight:navStyle.maxHeight,
            navScrollHeight:nav.scrollHeight,
            navClientHeight:nav.clientHeight,
            navLeft:navRect.left,
            navRight:navRect.right,
            navTop:navRect.top,
            navBottom:navRect.bottom,
            viewportHeight:innerHeight,
            overflowElements:[...document.querySelectorAll("body *")].map(node=>({node,rect:node.getBoundingClientRect(),style:getComputedStyle(node)}))
              .filter(item=>item.style.display!=="none"&&item.style.visibility!=="hidden"&&item.rect.width>0&&(item.rect.left < -1 || item.rect.right > html.clientWidth+1))
              .sort((a,b)=>(b.rect.right-html.clientWidth)-(a.rect.right-html.clientWidth))
              .slice(0,12)
              .map(item=>({tag:item.node.tagName,id:item.node.id,className:String(item.node.className||"").slice(0,120),text:(item.node.innerText||item.node.getAttribute("aria-label")||"").slice(0,80),left:Math.round(item.rect.left),right:Math.round(item.rect.right),width:Math.round(item.rect.width),scrollWidth:item.node.scrollWidth,minWidth:item.style.minWidth,whiteSpace:item.style.whiteSpace,position:item.style.position}))
          };
        },{panelKey});
        if(metrics.scrollWidth>metrics.viewportWidth+1&&viewport.width===360&&module==="settings"&&theme==="light"){
          await page.screenshot({path:resolve(screenshotRoot,"settings-compact-overflow.png"),fullPage:true});
        }
        assert.ok(metrics.scrollWidth<=metrics.viewportWidth+1,`${viewport.name}/${theme}/${module}: horizontal page overflow ${metrics.scrollWidth} > ${metrics.viewportWidth}; offenders=${JSON.stringify(metrics.overflowElements)}`);
        assert.ok(metrics.panelWidth>0,`${viewport.name}/${theme}/${module}: panel has no visible width`);
        assert.ok(metrics.panelLeft>=-1&&metrics.panelRight<=metrics.viewportWidth+1,`${viewport.name}/${theme}/${module}: module exceeds viewport bounds`);
        assert.ok(metrics.buttonTargets.every(item=>item.height>=43),`${viewport.name}/${theme}/${module}: a visible action button is smaller than 44px: ${JSON.stringify(metrics.buttonTargets)}`);
         if(!(metrics.primaryHeadingSizes.length>0&&metrics.primaryHeadingSizes.every(size=>size>=18&&size<=23))){
           if(viewport.width===320&&theme==="light"&&module==="inventory"){
             await page.screenshot({path:resolve(screenshotRoot,"narrow-mobile-light-inventory-heading-failure.png"),fullPage:true});
           }
           assert.fail(`${viewport.name}/${theme}/${module}: primary heading typography is inconsistent: ${JSON.stringify({primaryHeadingSizes:metrics.primaryHeadingSizes,headingDetails:metrics.headingDetails})}`);
         }
        assert.ok(metrics.cardHeadingSizes.every(size=>size>=15&&size<=22),`${viewport.name}/${theme}/${module}: card heading typography is outside the compact readable range: ${JSON.stringify(metrics.cardHeadingSizes)}`);
        if(viewport.width<=900){
          assert.equal(metrics.navPosition,"fixed",`${viewport.name}/${theme}: mobile drawer is not fixed`);
          assert.ok(metrics.navLeft>=0&&metrics.navRight<=metrics.viewportWidth+1,`${viewport.name}/${theme}: navigation exceeds screen width`);
          assert.ok(metrics.navTop<metrics.navBottom&&metrics.navBottom<=metrics.viewportHeight+1,`${viewport.name}/${theme}: navigation is outside viewport`);
        }else{
          assert.equal(metrics.navPosition,"sticky",`${viewport.name}/${theme}: desktop sidebar is not sticky`);
          assert.ok(metrics.navTop>=-1&&metrics.navBottom<=metrics.viewportHeight+1,
            `${viewport.name}/${theme}: desktop sidebar exceeds the vertical viewport: ${JSON.stringify({top:metrics.navTop,bottom:metrics.navBottom,viewportHeight:metrics.viewportHeight,scrollHeight:metrics.navScrollHeight,clientHeight:metrics.navClientHeight,maxHeight:metrics.navMaxHeight})}`);
          assert.equal(metrics.navOverflowY,"auto",
            `${viewport.name}/${theme}: desktop sidebar must support internal vertical scrolling`);
        }
        const name=`${viewport.name}/${theme}/${module}`;
        result.viewports.push({name,...metrics,passed:true});
        if(viewport.width<=900 && await page.locator("#admin-menu-toggle").count()) {
          // The drawer overlays the toggle while open; Escape is the supported dismissal path.
          await page.keyboard.press("Escape");
          await page.waitForFunction(()=>
            document.querySelector("#admin-menu-toggle")?.getAttribute("aria-expanded")==="false" &&
            !document.body.classList.contains("admin-nav-open"),
            null,{timeout:5000});
        }
        if(viewport.width===390&&theme==="light"){
          await page.screenshot({path:resolve(screenshotRoot,`${module}-mobile.png`),fullPage:true});
        }
      }
      check("All fourteen logical Admin routes render without horizontal overflow",{viewport:viewport.name,theme,routes:routes.map(route=>route.key)});
      if(viewport.width<=900)check("Mobile Admin drawer stays within viewport",{viewport:viewport.name,theme});
      await context.close();
    }
  }
  assert.equal(result.runtimeErrors.length,0,"No uncaught Admin page errors");
  result.passed=true;
}catch(error){
  result.failure=error instanceof Error?error.message:String(error);
  throw error;
}finally{
  await browser.close();
  await writeFile(outputPath,JSON.stringify(result,null,2)+"\n");
}
