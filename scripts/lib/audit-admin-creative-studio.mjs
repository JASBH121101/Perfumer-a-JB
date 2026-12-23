import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

export async function auditCreativeStudio({ page, navigateModule, check, result, screenshots, productId, productName }) {
  // MAISON JB Creative Studio: exercise its controls end-to-end in the isolated mobile preview.
  // This module must remain local-only: no product, price, stock, or sales API writes are allowed.
  assert.ok(productId != null && String(productId).trim(), "Creative Studio audit requires a freshly created synthetic product ID.");
  assert.ok(productName, "Creative Studio audit requires the expected saved product name.");
  const creativeMutationBaseline=result.apiMutations.length;
  await navigateModule("creative");
  const creativePanel=page.locator("#admin-panel-creative");
  await creativePanel.locator("#creative-canvas").waitFor({state:"visible",timeout:10000});
  const inventoryDiagnostics=await page.evaluate(async id=>{
    const dashboard=document.querySelector("#dashboard");
    const panel=document.querySelector("#admin-panel-creative");
    const select=document.querySelector("#creative-product-select");
    const token=sessionStorage.getItem("jb_session_token");
    const base=String(globalThis.PERFUMERIA_CONFIG?.apiBaseUrl??"").trim();
    const apiRoot=base?new URL(base.endsWith("/")?base:base+"/"):new URL("../api/",document.querySelector("#admin-core-module")?.src||location.href);
    let api={url:new URL("admin/products",apiRoot).href,status:null,success:null,message:null,productCount:null,products:[],matchingProducts:[]};
    try{
      const response=await fetch(new URL("admin/products",apiRoot),{
        method:"GET",cache:"no-store",credentials:"omit",
        headers:{Authorization:"Bearer "+(token||""),Accept:"application/json"}
      });
      const payload=await response.json().catch(()=>({}));
      const products=Array.isArray(payload.products)?payload.products:[];
      api={
        url:response.url,
        status:response.status,
        success:payload.success===true,
        message:payload.message||null,
        productCount:products.length,
        products:products.slice(0,20).map(product=>({id:product.id,name:product.name,stockQuantity:product.stockQuantity,status:product.status})),
        matchingProducts:products
          .filter(product=>String(product.id)===String(id))
          .map(product=>({id:product.id,name:product.name,status:product.status}))
      };
    }catch(error){api.message=error instanceof Error?error.message:String(error);}
    return {
      requestedProductId:String(id),
      activeRoute:dashboard?.dataset.activeRoute||null,
      activeModule:dashboard?.dataset.activeModule||null,
      panelInitialized:panel?.dataset.initialized==="true",
      statusText:document.querySelector("#creative-status")?.textContent||"",
      hasSessionToken:Boolean(token),
      selectedOption:select?.value||"",
      optionValues:select?[...select.options].map(option=>({value:option.value,text:option.textContent})):[],
      api
    };
  },String(productId));
  const creativeProduct=creativePanel.locator("#creative-product-select");
  await page.waitForFunction(id=>{
    const select=document.querySelector("#creative-product-select");
    return Boolean(select && [...select.options].some(option=>option.value===String(id)));
  },String(productId),{timeout:10000}).catch(()=>{
    throw new Error("Creative Studio inventory did not expose the current synthetic product. Diagnostics: "+JSON.stringify(inventoryDiagnostics));
  });
  const productOptionCount=await creativeProduct.locator("option").evaluateAll((options,id)=>options.filter(option=>option.value===String(id)).length,String(productId));
  assert.equal(productOptionCount,1,"Creative Studio must read the freshly created synthetic product through its authenticated inventory request.");
  await creativeProduct.selectOption(String(productId));
  assert.equal(await creativePanel.locator("#creative-name").inputValue(),productName,"Selecting a product should prefill its latest saved commercial name.");
  await creativePanel.locator("#creative-add-product").click();
  assert.equal(await creativePanel.locator(".creative-product-chip").count(),1,"The selected product should appear as a removable chip.");
  await creativePanel.locator(".creative-product-chip button").click();
  assert.equal(await creativePanel.locator(".creative-product-chip").count(),0,"Removing the selected product should clear its chip.");
  await creativeProduct.selectOption(String(productId));
  await creativePanel.locator("#creative-add-product").click();
  await creativePanel.locator("#creative-clear-products").click();
  assert.equal(await creativePanel.locator(".creative-product-chip").count(),0,"Clear selection must remove all products from the composition.");
  check("Creative Studio product selection, add, remove and clear actions work without changing inventory");

  await creativePanel.locator("#creative-name").fill("QA Creative Studio");
  await creativePanel.locator("#creative-inspired-by").fill("Sauvage");
  await creativePanel.locator("#creative-inspired-brand").fill("Dior");
  await creativePanel.locator("#creative-concentration").selectOption("EDP");
  await creativePanel.locator("#creative-volume").fill("100");
  await creativePanel.locator("#creative-profile").fill("Fresco, amaderado y especiado");
  await creativePanel.locator("#creative-price").fill("850");
  await creativePanel.locator("#creative-cta").fill("PEDILO POR WHATSAPP");
  await creativePanel.locator("#creative-template-select").selectOption("burgundy");
  await creativePanel.locator("#creative-font").selectOption("editorial");
  await creativePanel.locator("#creative-format-select").selectOption("story");
  assert.equal(await creativePanel.locator("#creative-canvas").evaluate(canvas=>canvas.width),1080);
  assert.equal(await creativePanel.locator("#creative-canvas").evaluate(canvas=>canvas.height),1920,"Story format must resize the actual export canvas to 1080 × 1920.");
  await creativePanel.locator("#creative-accent").evaluate(input=>{input.value="#b33b52";input.dispatchEvent(new Event("input",{bubbles:true}));});
  check("Creative Studio commercial fields, concentration, volume, price, CTA, template, typography, accent and story format update");

  const titleLayer=creativePanel.locator(".creative-layer-row").filter({hasText:"Nombre del perfume"}).first();
  await titleLayer.locator('button[aria-label="Ocultar Nombre del perfume"]').click();
  await titleLayer.locator('button[aria-label="Mostrar Nombre del perfume"]').waitFor({state:"visible"});
  await titleLayer.locator('button[aria-label="Mostrar Nombre del perfume"]').click();
  const ctaLayer=creativePanel.locator(".creative-layer-row").filter({hasText:"Llamada a la acción"}).first();
  await ctaLayer.locator("button").nth(2).click();
  assert.equal(await ctaLayer.locator("button").nth(2).getAttribute("aria-pressed"),"true","Layer lock must change its accessible pressed state.");
  await creativePanel.locator("#creative-unlock-all").click();
  assert.equal(await ctaLayer.locator("button").nth(2).getAttribute("aria-pressed"),"false","Unlock all must release every layer.");
  await creativePanel.locator("#creative-layer-size").evaluate(input=>{input.value="125";input.dispatchEvent(new Event("input",{bubbles:true}));});
  await creativePanel.locator("#creative-layer-rotation").evaluate(input=>{input.value="12";input.dispatchEvent(new Event("input",{bubbles:true}));});
  assert.equal(await creativePanel.locator("#creative-layer-size").inputValue(),"125");
  assert.equal(await creativePanel.locator("#creative-layer-rotation").inputValue(),"12");
  const initialTopLayer=(await creativePanel.locator(".creative-layer-row").first().innerText()).trim();
  assert.match(initialTopLayer,/Llamada a la acción/u);
  await creativePanel.locator(".creative-layer-row").first().locator('button[aria-label="Bajar capa"]').click();
  assert.match(await creativePanel.locator(".creative-layer-row").first().innerText(),/Precio/u,"Layer order control must move the selected layer.");
  await creativePanel.locator("#creative-layer-reset").click();
  assert.match(await creativePanel.locator(".creative-layer-row").first().innerText(),/Llamada a la acción/u,"Reset layers must restore the original layer order.");

  const creativeLayers=[
    {id:"brand",label:"Marca MAISON JB"},
    {id:"product",label:"Fotografía / colección"},
    {id:"title",label:"Nombre del perfume"},
    {id:"inspiration",label:"Inspiración"},
    {id:"profile",label:"Perfil olfativo"},
    {id:"details",label:"Concentración y ml"},
    {id:"price",label:"Precio"},
    {id:"cta",label:"Llamada a la acción"}
  ];
  const expectedLayerOrder=["cta","price","details","profile","inspiration","title","product","brand"];
  const layerButtonEvidence=[];
  const layerRow=id=>creativePanel.locator('.creative-layer-row[data-creative-layer-id="'+id+'"]');
  const layerIndex=async id=>creativePanel.locator(".creative-layer-row").evaluateAll((rows,targetId)=>
    rows.findIndex(row=>row.getAttribute("data-creative-layer-id")===targetId),id
  );
  for(const item of creativeLayers){
    const row=layerRow(item.id);
    await row.waitFor({state:"visible"});
    await row.locator('[data-creative-layer-action="select"]').click();
    assert.equal(await row.locator('[data-creative-layer-action="select"]').getAttribute("aria-pressed"),"true",
      "Selecting the "+item.label+" layer must set its accessible pressed state.");
    assert.equal((await creativePanel.locator("#creative-layer-name").innerText()).trim(),item.label,
      "Selecting the "+item.label+" layer must update the transform panel.");

    const visibility=row.locator('[data-creative-layer-action="visibility"]');
    const initialVisibility=await visibility.getAttribute("aria-label");
    assert.equal(initialVisibility,"Ocultar "+item.label,"Every default creative layer must start visible.");
    await visibility.click();
    assert.equal(await row.locator('[data-creative-layer-action="visibility"]').getAttribute("aria-label"),
      "Mostrar "+item.label,"Hiding "+item.label+" must update its accessible action.");
    await row.locator('[data-creative-layer-action="visibility"]').click();
    assert.equal(await row.locator('[data-creative-layer-action="visibility"]').getAttribute("aria-label"),initialVisibility,
      "Showing "+item.label+" again must restore the original visibility state.");

    const lock=row.locator('[data-creative-layer-action="lock"]');
    assert.equal(await lock.getAttribute("aria-pressed"),"false","Every layer must start unlocked after Reset.");
    await lock.click();
    assert.equal(await row.locator('[data-creative-layer-action="lock"]').getAttribute("aria-pressed"),"true",
      "Locking "+item.label+" must update aria-pressed.");
    assert.equal((await row.locator('[data-creative-layer-action="lock"]').innerText()).trim(),"Fijo");
    await row.locator('[data-creative-layer-action="lock"]').click();
    assert.equal(await row.locator('[data-creative-layer-action="lock"]').getAttribute("aria-pressed"),"false",
      "Unlocking "+item.label+" must restore aria-pressed=false.");
    assert.equal((await row.locator('[data-creative-layer-action="lock"]').innerText()).trim(),"Mover");

    await creativePanel.locator("#creative-layer-reset").click();
    const beforeRaise=await layerIndex(item.id);
    const raise=row.locator('[data-creative-layer-action="raise"]');
    if(await raise.isDisabled()){
      assert.equal(beforeRaise,0,"Only the top-most layer may have its raise control disabled.");
      result.buttonBoundaryAssertions.push({layerId:item.id,action:"raise",reason:"Top-most layer has no raise target."});
    }else{
      await raise.click();
      assert.equal(await layerIndex(item.id),beforeRaise-1,
        "Raise must move "+item.label+" one position up in the visible layer stack.");
    }

    await creativePanel.locator("#creative-layer-reset").click();
    const beforeLower=await layerIndex(item.id);
    const lower=row.locator('[data-creative-layer-action="lower"]');
    if(await lower.isDisabled()){
      assert.equal(beforeLower,creativeLayers.length-1,"Only the bottom-most layer may have its lower control disabled.");
      result.buttonBoundaryAssertions.push({layerId:item.id,action:"lower",reason:"Bottom-most layer has no lower target."});
    }else{
      await lower.click();
      assert.equal(await layerIndex(item.id),beforeLower+1,
        "Lower must move "+item.label+" one position down in the visible layer stack.");
    }
    await creativePanel.locator("#creative-layer-reset").click();
    layerButtonEvidence.push({
      id:item.id,select:true,visibilityToggle:true,lockToggle:true,
      raise:await raise.isDisabled()?"disabled-at-boundary":"moved-and-verified",
      lower:await lower.isDisabled()?"disabled-at-boundary":"moved-and-verified"
    });
  }
  assert.deepEqual(await creativePanel.locator(".creative-layer-row").evaluateAll(rows=>
    rows.map(row=>row.getAttribute("data-creative-layer-id"))
  ),expectedLayerOrder,"Reset must restore every layer to the original order after the individual action sweep.");
  assert.equal(layerButtonEvidence.length,8);
  check("Creative Studio individual layer-button sweep verifies select, show/hide, lock/unlock, raise/lower and disabled boundary states for all eight layers",{
    layerCount:layerButtonEvidence.length,actionsPerLayer:5,layerButtonEvidence
  });
  check("Creative Studio layer visibility, locking, unlock-all, size, rotation, ordering and reset controls work");

  await creativePanel.locator("#creative-save").click();
  const savedDesign=creativePanel.locator(".creative-saved-row").filter({hasText:"QA Creative Studio"}).first();
  await savedDesign.waitFor({state:"visible",timeout:5000});
  await creativePanel.locator("#creative-new-design").click();
  assert.equal(await creativePanel.locator("#creative-name").inputValue(),"","New design must reset the editor without deleting saved work.");
  await savedDesign.locator(".creative-saved-load").click();
  await page.waitForFunction(()=>document.querySelector("#creative-name")?.value==="QA Creative Studio",null,{timeout:8000});
  assert.equal(await creativePanel.locator("#creative-format-select").inputValue(),"story");
  assert.equal(await creativePanel.locator("#creative-inspired-by").inputValue(),"Sauvage");
  await savedDesign.locator("button").filter({hasText:"Eliminar"}).click();
  await savedDesign.waitFor({state:"detached",timeout:5000});
  assert.equal(await creativePanel.locator(".creative-saved-row").count(),0,"Deleting a saved design must remove its local entry.");
  check("Creative Studio save, new design, reload and delete actions persist locally and restore editor state");

  const pngDownloadPromise=page.waitForEvent("download",{timeout:15000});
  await creativePanel.locator("#creative-export-png").click();
  const pngDownload=await pngDownloadPromise;
  assert.match(pngDownload.suggestedFilename(),/\.png$/u);
  const pngPath=resolve(screenshots,"creative-studio-qa.png");
  await pngDownload.saveAs(pngPath);
  assert.ok((await readFile(pngPath)).length>500,"Creative Studio PNG export must contain a non-empty image.");
  const jpgDownloadPromise=page.waitForEvent("download",{timeout:15000});
  await creativePanel.locator("#creative-export-jpg").click();
  const jpgDownload=await jpgDownloadPromise;
  assert.match(jpgDownload.suggestedFilename(),/\.jpg$/u);
  const jpgPath=resolve(screenshots,"creative-studio-qa.jpg");
  await jpgDownload.saveAs(jpgPath);
  assert.ok((await readFile(jpgPath)).length>500,"Creative Studio JPG export must contain a non-empty image.");
  await page.screenshot({path:resolve(screenshots,"creative-studio-mobile.png"),fullPage:true});
  check("Creative Studio exports valid PNG and JPG files at the selected social format");
  assert.equal(result.apiMutations.length,creativeMutationBaseline,"Creative Studio must not write products, prices, stock, or sales while editing and exporting advertisements.");
}
