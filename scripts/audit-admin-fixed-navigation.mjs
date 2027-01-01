import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
const { chromium } = await import("playwright");
const args=process.argv.slice(2);
const readArg=(name,fallback)=>{const value=args.find(arg=>arg.startsWith("--"+name+"="));return value?value.slice(name.length+3):fallback;};
const baseUrl=new URL(readArg("url",process.env.TARGET_URL||"http://127.0.0.1:8787/"));
const outputPath=resolve(readArg("output",".jb-expert-qa/reports/admin-fixed-navigation.json"));
const screenshotRoot=resolve(readArg("screenshots",".jb-expert-qa/reports/admin-fixed-navigation-evidence"));
if(!["127.0.0.1","localhost"].includes(baseUrl.hostname))throw new Error("Navigation audit is restricted to the isolated local preview");
const adminUrl=new URL("admin/",baseUrl).href;
const viewports=[
  {name:"small-mobile",width:320,height:640},
  {name:"compact-mobile",width:360,height:800},
  {name:"mobile",width:390,height:844},
  {name:"tablet",width:768,height:1024},
  {name:"tablet-wide",width:900,height:800},
  {name:"mobile-landscape",width:640,height:360},
  {name:"desktop",width:1365,height:900}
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
const result={schemaVersion:1,target:baseUrl.origin,viewports:[],checks:[],runtimeErrors:[],failures:[],passed:false};
const assertCheck=(name,details={})=>result.checks.push({name,passed:true,...details});

await mkdir(screenshotRoot,{recursive:true});
const browser=await chromium.launch({headless:true});
try{
  for(const viewport of viewports){
    for(const theme of themes){
      const context=await browser.newContext({
        viewport:{width:viewport.width,height:viewport.height},
        deviceScaleFactor:1,
        colorScheme:theme,
        reducedMotion:"reduce",
        serviceWorkers:"block"
      });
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
      assertCheck("Admin navigation audit authenticates through the visible password form",{viewport:viewport.name,theme});
      // Deterministic interaction checks: honor reduced-motion mode across all Admin stylesheets.
      await page.addStyleTag({content:"html{scroll-behavior:auto!important}*,*::before,*::after{animation:none!important;transition:none!important}"});

      await page.waitForFunction(()=>document.querySelector(".admin-nav")?.dataset.initialized==="true",null,{timeout:10000});
      const nav=page.locator(".admin-nav");
      assert.equal(await nav.count(),1,"Exactly one Admin navigation is present");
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
      const closeMobileNavigation = async () => {
        if(viewport.width>900) return;
        const toggle=page.locator("#admin-menu-toggle");
        if(await toggle.count() && await toggle.getAttribute("aria-expanded")==="true"){
          await page.keyboard.press("Escape");
          await page.waitForFunction(()=>document.querySelector("#admin-menu-toggle")?.getAttribute("aria-expanded")==="false" && !document.body.classList.contains("admin-nav-open"),null,{timeout:5000});
        }
        // Wait for the actual scroll lock to release, not just the drawer ARIA state.
        await page.waitForFunction(()=>{ const body=document.body; const root=document.documentElement; return !body.classList.contains("admin-nav-open") && !body.classList.contains("admin-nav-scroll-locked") && !root.classList.contains("admin-nav-scroll-locked") && body.style.position!=="fixed" && body.style.overflow!=="hidden"; },null,{timeout:5000});
        await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
      };
            const selectModule = async route => {
        await openMobileNavigation();
        await nav.locator('[data-admin-nav="' + route.key + '"]').click();
        await page.waitForFunction(key=>document.querySelector("#dashboard")?.dataset.activeRoute===key,route.key,{timeout:5000});
        await page.locator('[data-admin-panel="' + route.panel + '"]').waitFor({state:"visible",timeout:5000});
      };
      const position=await nav.evaluate(node=>getComputedStyle(node).position);
      assert.equal(position,viewport.width<=900?"fixed":"sticky",`${viewport.name}/${theme}: unexpected navigation positioning ${position}`);

      for(const route of routes){
        await selectModule(route);
        await openMobileNavigation();
        const state=await page.evaluate(({key,panel})=>{
          const nav=document.querySelector(".admin-nav");
          const dashboard=document.querySelector("#dashboard");
          const button=nav.querySelector(`[data-admin-nav="${key}"]`);
          const navRect=nav.getBoundingClientRect();
          const buttonRect=button.getBoundingClientRect();
          const active=dashboard.querySelector(`[data-admin-panel="${panel}"]`);
          const shown=[...dashboard.querySelectorAll("[data-admin-panel]")].filter(item=>!item.hidden);
          const style=getComputedStyle(nav);
          return {
            activeRoute:dashboard.dataset.activeRoute,
            activeModule:dashboard.dataset.activeModule,
            navActiveModule:nav.dataset.activeModule,
            ariaCurrent:button.getAttribute("aria-current"),
            shownModules:shown.map(item=>item.dataset.adminPanel),
            navPosition:style.position,
            navLeft:navRect.left,
            navRight:navRect.right,
            navTop:navRect.top,
            navBottom:navRect.bottom,
            navHeight:navRect.height,
            navPaddingBottom:parseFloat(style.paddingBottom)||0,
            buttonWidth:buttonRect.width,
            buttonHeight:buttonRect.height,
            buttonLeft:buttonRect.left,
            buttonRight:buttonRect.right,
            viewportWidth:document.documentElement.clientWidth,
            viewportHeight:innerHeight,
            bodyPaddingBottom:parseFloat(getComputedStyle(document.body).paddingBottom)||0,
            panelWidth:active.getBoundingClientRect().width,
            panelRight:active.getBoundingClientRect().right
          };
        },route);
        assert.equal(state.activeRoute,route.key,`${viewport.name}/${theme}: logical route mismatch`);
        assert.equal(state.activeModule,route.owner,`${viewport.name}/${theme}: owning module mismatch`);
        assert.equal(state.navActiveModule,route.key,`${viewport.name}/${theme}: nav active route mismatch`);
        assert.equal(state.ariaCurrent,"page",`${viewport.name}/${theme}: active nav button lacks aria-current`);
        assert.deepEqual(state.shownModules,[route.panel],`${viewport.name}/${theme}: inactive physical panels are still visible`);
        assert.ok(state.buttonWidth>=44,`${viewport.name}/${theme}: ${route.key} button width below 44px (${state.buttonWidth})`);
        assert.ok(state.buttonHeight>=44,`${viewport.name}/${theme}: ${route.key} button height below 44px (${state.buttonHeight})`);
        assert.ok(state.navLeft>=0&&state.navRight<=state.viewportWidth+1,`${viewport.name}/${theme}: nav exceeds horizontal viewport`);
        assert.ok(state.panelWidth>0&&state.panelRight<=state.viewportWidth+1,`${viewport.name}/${theme}: module panel exceeds viewport`);
        if(viewport.width<=900){
          assert.equal(state.navPosition,"fixed",`${viewport.name}/${theme}: mobile/tablet nav is not fixed`);
          assert.ok(state.navBottom<=state.viewportHeight+1,`${viewport.name}/${theme}: nav bottom is outside the viewport`);
          assert.ok(state.navPaddingBottom>=(viewport.name==="mobile-landscape"?3:6),`${viewport.name}/${theme}: drawer safe-area padding is missing`);
          assert.ok(state.navTop>=-1&&state.navBottom<=state.viewportHeight+1, `${viewport.name}/${theme}: drawer exceeds vertical viewport bounds`);
        }else{
          assert.equal(state.navPosition,"sticky",`${viewport.name}/${theme}: desktop navigation is not sticky`);
        }
        result.viewports.push({name:`${viewport.name}/${theme}/${route.key}`,...state,passed:true});
        await closeMobileNavigation();
      }

      // Module transitions write shareable hash routes and participate in browser history.
      await selectModule(routes.find(route=>route.key==="catalog"));
      await selectModule(routes.find(route=>route.key==="finance"));
      assert.equal(new URL(page.url()).hash,"#finance",`${viewport.name}/${theme}: active logical route was not written to the URL`);
      await page.goBack();
      await page.waitForFunction(()=>location.hash==="#catalog"&&document.querySelector("#dashboard")?.dataset.activeRoute==="catalog");
      assert.equal(await nav.locator('[data-admin-nav="catalog"]').getAttribute("aria-current"),"page");
      await page.goForward();
      await page.waitForFunction(()=>location.hash==="#finance"&&document.querySelector("#dashboard")?.dataset.activeRoute==="finance");
      assert.equal(await nav.locator('[data-admin-nav="finance"]').getAttribute("aria-current"),"page");
      assertCheck("Logical route URLs synchronize with browser back and forward",{viewport:viewport.name,theme,back:"#catalog",forward:"#finance"});

      // Confirm that the fixed drawer remains anchored when the document scrolls.
      // The open drawer locks body scrolling, so inspect its closed fixed-position shell here.
      await closeMobileNavigation();
      const before=await nav.evaluate(node=>{
        const rect=node.getBoundingClientRect();
        return {x:rect.x,y:rect.y,width:rect.width,height:rect.height};
      });
      const scrollState=await page.evaluate(async()=>{
        const spacer=document.createElement("div"); spacer.dataset.navigationAuditSpacer="true"; spacer.style.cssText="height:1800px;width:1px;pointer-events:none;opacity:0";
        const dashboard=document.querySelector("#dashboard"); dashboard.dataset.navigationAuditOriginalMinHeight=dashboard.style.minHeight; dashboard.style.minHeight="2400px"; document.body.append(spacer);
        await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
        const scroller=document.scrollingElement; const available={scrollHeight:scroller?.scrollHeight||0,clientHeight:scroller?.clientHeight||0}; if(scroller) scroller.scrollTop=1600;
        await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
        return {scrollY:window.scrollY,...available,bodyPosition:getComputedStyle(document.body).position,bodyInlinePosition:document.body.style.position,bodyInlineTop:document.body.style.top,bodyInlineOverflow:document.body.style.overflow,bodyClasses:[...document.body.classList],rootClasses:[...document.documentElement.classList],dashboardMinHeight:getComputedStyle(dashboard).minHeight};
      });
      const scrollY=scrollState.scrollY;
      assert.ok(scrollY>1400,`${viewport.name}/${theme}: audit page did not scroll far enough to exercise sticky navigation (${scrollY}px); state=${JSON.stringify(scrollState)}`);
            const after=await nav.evaluate(node=>{
        const rect=node.getBoundingClientRect();
        return {x:rect.x,y:rect.y,width:rect.width,height:rect.height};
      });
      const stickyDiagnostics=await nav.evaluate(node=>{
        const ancestors=[];
        let current=node;
        while(current){
          const style=getComputedStyle(current);
          const rect=current.getBoundingClientRect();
          ancestors.push({
            tag:current.tagName,
            id:current.id||null,
            className:String(current.className||"").slice(0,100),
            position:style.position,
            overflowX:style.overflowX,
            overflowY:style.overflowY,
            top:Number(rect.top.toFixed(1)),
            bottom:Number(rect.bottom.toFixed(1)),
            height:Number(rect.height.toFixed(1))
          });
          current=current.parentElement;
        }
        const style=getComputedStyle(node);
        return {
          scrollY:window.scrollY,
          navPosition:style.position,
          navTop:style.top,
          navRect:{top:node.getBoundingClientRect().top,bottom:node.getBoundingClientRect().bottom},
          ancestors
        };
      });
      if(viewport.width<=900){
        assert.ok(Math.abs(before.y-after.y)<=1,`${viewport.name}/${theme}: fixed nav moved during scroll`);
      }else{
        const stickyTop=await nav.evaluate(node=>parseFloat(getComputedStyle(node).top)||0);
        assert.ok(Math.abs(after.y-stickyTop)<=2,`${viewport.name}/${theme}: desktop sticky nav did not remain at its top offset during scroll (${after.y}px vs ${stickyTop}px); diagnostics=${JSON.stringify(stickyDiagnostics)}`);
      }
      await selectModule(routes.find(route=>route.key==="catalog"));
      const returnedTop=await page.evaluate(()=>window.scrollY);
      assert.ok(returnedTop<=1,`${viewport.name}/${theme}: switching modules did not return to the top`);

      // Validate keyboard activation using the native button behavior.
      await openMobileNavigation();
      const keyboardButton=nav.locator('[data-admin-nav="sales"]');
      await keyboardButton.focus();
      await keyboardButton.press("Enter");
      await page.waitForFunction(()=>document.querySelector("#dashboard")?.dataset.activeModule==="sales");
      assert.equal(await keyboardButton.getAttribute("aria-current"),"page");

      // Dashboard quick actions outside the drawer must synchronize with the active navigation state.
      await selectModule(routes.find(route=>route.key==="home"));
      const homeQuickSale=viewport.width<=767
        ? page.locator('.admin-home-mobile-actions [data-admin-nav="sales"]')
        : page.locator('.admin-home-actions [data-admin-nav="sales"]');
      await homeQuickSale.click();
      await page.waitForFunction(()=>document.querySelector("#dashboard")?.dataset.activeModule==="sales");
      assert.equal(await nav.locator('[data-admin-nav="sales"]').getAttribute("aria-current"),"page");
      await selectModule(routes.find(route=>route.key==="catalog"));
      await page.locator('#admin-panel-catalog [data-catalog-open="sale"]').click();
      await page.waitForFunction(()=>document.querySelector("#dashboard")?.dataset.activeModule==="sales"&&location.hash==="#sales");
      assert.equal(await page.locator(".sales-entry-details").evaluate(node=>node.open),true);
       await page.locator('#admin-panel-sales [data-operation-view="register"] [data-operation-back]').click();
       await page.locator('#admin-panel-sales [data-operation-view="menu"]').waitFor({state:"visible"});
       await page.locator('#admin-panel-sales [data-operation-open="summary"]').click();
       await page.locator('#admin-panel-sales [data-operation-view="summary"]').waitFor({state:"visible"});
      const salesInventoryShortcut=page.locator('#admin-panel-sales [data-admin-nav="catalog"]');
      await salesInventoryShortcut.waitFor({state:"visible"});
      await salesInventoryShortcut.evaluate(button=>button.click());
      await page.waitForFunction(()=>document.querySelector("#dashboard")?.dataset.activeModule==="catalog"&&location.hash==="#catalog");
      assert.equal(await nav.locator('[data-admin-nav="catalog"]').getAttribute("aria-current"),"page");

      await selectModule(routes.find(route=>route.key==="home"));
      const finalHomeSale=viewport.width<=767
        ? page.locator('.admin-home-mobile-actions [data-open-sale-form]')
        : page.locator('.admin-home-actions [data-open-sale-form]');
      await finalHomeSale.click();
      await page.waitForFunction(()=>document.querySelector("#dashboard")?.dataset.activeModule==="sales");
      assert.equal(await page.locator(".sales-entry-details").evaluate(node=>node.open),true);

      await page.evaluate(()=>{
        const dashboard=document.querySelector("#dashboard");
        dashboard.style.minHeight=dashboard.dataset.navigationAuditOriginalMinHeight||"";
        delete dashboard.dataset.navigationAuditOriginalMinHeight;
        document.querySelector("[data-navigation-audit-spacer]")?.remove();
        document.querySelector("[data-navigationAuditSpacer]")?.remove();
      });
      if(viewport.name==="small-mobile"&&theme==="light"){
        await page.screenshot({path:resolve(screenshotRoot,"fixed-navigation-320px.png"),fullPage:true});
      }
      assertCheck("Navigation state and touch targets",{
        viewport:viewport.name,theme,routes:routes.map(route=>route.key),fixed:viewport.width<=900
      });
      assertCheck("Navigation remains positioned during scroll and supports keyboard/quick actions",{
        viewport:viewport.name,theme
      });
      await context.close();
    }
  }
  assert.equal(result.runtimeErrors.length,0,"No uncaught Admin runtime errors");
  result.passed=true;
}catch(error){
  result.failures.push(error instanceof Error?error.message:String(error));
  throw error;
}finally{
  await browser.close();
  await writeFile(outputPath,JSON.stringify(result,null,2)+"\n");
}
