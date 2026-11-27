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
const outputPath=resolve(readArg("output",".jb-expert-qa/reports/admin-module-responsive.json"));
const screenshotRoot=resolve(readArg("screenshots",".jb-expert-qa/reports/admin-module-responsive-evidence"));
if(!["127.0.0.1","localhost"].includes(baseUrl.hostname))throw new Error("Admin module audit is restricted to the isolated local preview");
const adminUrl=new URL("admin/",baseUrl).href;
const viewports=[
  {name:"narrow-mobile",width:320,height:740},
  {name:"compact-mobile",width:360,height:800},
  {name:"mobile",width:390,height:844},
  {name:"tablet",width:768,height:1024},
  {name:"desktop",width:1365,height:900}
];
const themes=["light","dark"];
const modules=["home","catalog","sales","pdf","settings"];
const result={schemaVersion:1,target:baseUrl.origin,viewports:[],checks:[],runtimeErrors:[],passed:false};
const check=(name,details={})=>result.checks.push({name,passed:true,...details});

await mkdir(screenshotRoot,{recursive:true});
const browser=await chromium.launch({headless:true});
try{
  for(const viewport of viewports){
    for(const theme of themes){
      const context=await browser.newContext({viewport:{width:viewport.width,height:viewport.height},deviceScaleFactor:1,colorScheme:theme,reducedMotion:"reduce",serviceWorkers:"block"});
      const page=await context.newPage();
      page.on("pageerror",error=>result.runtimeErrors.push({viewport:viewport.name,theme,message:error.message}));
      await page.goto(adminUrl,{waitUntil:"domcontentloaded",timeout:30000});
      await page.waitForFunction(()=>{const node=document.querySelector("#dashboard");return node&&!node.hidden;},null,{timeout:15000});
      const nav=page.locator(".admin-nav");
      assert.equal(await nav.count(),1,"Admin navigation exists");
      for(const module of modules){
        await nav.locator(`[data-admin-nav="${module}"]`).click();
        const panel=page.locator(`[data-admin-panel="${module}"]`);
        await panel.waitFor({state:"visible",timeout:5000});
        const metrics=await page.evaluate(({module})=>{
          const nav=document.querySelector(".admin-nav");
          const panel=document.querySelector(`[data-admin-panel="${module}"]`);
          const navRect=nav.getBoundingClientRect();
          const panelRect=panel.getBoundingClientRect();
          const navStyle=getComputedStyle(nav);
          const html=document.documentElement;
          return {
            scrollWidth:html.scrollWidth,
            viewportWidth:html.clientWidth,
            panelWidth:panelRect.width,
            panelLeft:panelRect.left,
            panelRight:panelRect.right,
            navPosition:navStyle.position,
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
        },{module});
        if(metrics.scrollWidth>metrics.viewportWidth+1&&viewport.width===360&&module==="settings"&&theme==="light"){
          await page.screenshot({path:resolve(screenshotRoot,"settings-compact-overflow.png"),fullPage:true});
        }
        assert.ok(metrics.scrollWidth<=metrics.viewportWidth+1,`${viewport.name}/${theme}/${module}: horizontal page overflow ${metrics.scrollWidth} > ${metrics.viewportWidth}; offenders=${JSON.stringify(metrics.overflowElements)}`);
        assert.ok(metrics.panelWidth>0,`${viewport.name}/${theme}/${module}: panel has no visible width`);
        assert.ok(metrics.panelLeft>=-1&&metrics.panelRight<=metrics.viewportWidth+1,`${viewport.name}/${theme}/${module}: module exceeds viewport bounds`);
        if(viewport.width<=900){
          assert.equal(metrics.navPosition,"fixed",`${viewport.name}/${theme}: bottom navigation is not fixed`);
          assert.ok(metrics.navLeft>=0&&metrics.navRight<=metrics.viewportWidth+1,`${viewport.name}/${theme}: navigation exceeds screen width`);
          assert.ok(metrics.navTop<metrics.navBottom&&metrics.navBottom<=metrics.viewportHeight+1,`${viewport.name}/${theme}: navigation is outside viewport`);
        }
        const name=`${viewport.name}/${theme}/${module}`;
        result.viewports.push({name,...metrics,passed:true});
        if(viewport.width===390&&theme==="light"){
          await page.screenshot({path:resolve(screenshotRoot,`${module}-mobile.png`),fullPage:true});
        }
      }
      check("All Admin modules render without horizontal overflow",{viewport:viewport.name,theme,modules:[...modules]});
      if(viewport.width<=900)check("Fixed bottom navigation stays within viewport",{viewport:viewport.name,theme});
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
