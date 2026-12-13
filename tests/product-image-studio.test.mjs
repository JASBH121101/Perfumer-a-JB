import test from "node:test";
import assert from "node:assert/strict";
import {
  PRODUCT_IMAGE_STUDIO_PRESETS,
  getProductImageStudioPreset,
  recommendProductImageStudioPreset,
  renderProductImageStudio,
  PRODUCT_IMAGE_STUDIO_LAYOUT,
  getProductImageStudioLayout,
  findProductImageStudioSupportBaseline,
} from "../public/assets/product-image-studio.js";
import { analyzeExistingProductTransparency } from "../public/assets/product-image-background-removal.js";

function cutoutWithColor(red, green, blue) {
  const width=32,height=32,data=new Uint8ClampedArray(width*height*4);
  for(let y=3;y<29;y++)for(let x=5;x<27;x++){
    const offset=(y*width+x)*4;
    data[offset]=red;data[offset+1]=green;data[offset+2]=blue;data[offset+3]=255;
  }
  return {data,width,height};
}

test("studio preset catalog exposes the MAISON JB luxury finishes",()=>{
  assert.deepEqual(PRODUCT_IMAGE_STUDIO_PRESETS.map(item=>item.id),[
    "burgundy-luxury","blue-night","champagne-luxury","charcoal-gold",
  ]);
  for(const item of PRODUCT_IMAGE_STUDIO_PRESETS){
    assert.ok(item.label.length>0);
    assert.ok(item.description.length>0);
    assert.equal(getProductImageStudioPreset(item.id),item);
  }
  assert.equal(getProductImageStudioPreset("missing"),null);
});

test("automatic recommendation selects blue ambience from the bottle body",()=>{
  const image=cutoutWithColor(75,126,210);
  const result=recommendProductImageStudioPreset(image,image.width,image.height);
  assert.equal(result.preset,"blue-night");
  assert.equal(result.reason,"cool-blue-bottle");
  assert.ok(result.sampleCount>0);
  assert.match(result.ambienceColor,/^#[0-9A-F]{6}$/u);
  assert.ok(result.dominantHue>=210&&result.dominantHue<=230);
});

test("automatic recommendation selects champagne for light neutral bottles",()=>{
  const image=cutoutWithColor(215,205,190);
  const result=recommendProductImageStudioPreset(image,image.width,image.height);
  assert.equal(result.preset,"champagne-luxury");
  assert.equal(result.reason,"light-or-neutral-bottle");
});

test("automatic recommendation keeps dark neutral bottles on the approved charcoal finish",()=>{
  const image=cutoutWithColor(34,28,38);
  const result=recommendProductImageStudioPreset(image,image.width,image.height);
  assert.equal(result.preset,"charcoal-gold");
  assert.equal(result.reason,"dark-bottle");
});

test("automatic recommendation selects a deeper burgundy ambience for wine-toned bottles",()=>{
  const image=cutoutWithColor(132,30,58);
  const result=recommendProductImageStudioPreset(image,image.width,image.height);
  assert.equal(result.preset,"burgundy-luxury");
  assert.equal(result.reason,"warm-red-or-wine-bottle");
  assert.match(result.ambienceColor,/^#[0-9A-F]{6}$/u);
});

test("studio finishes preserve distinct palettes, flat templates and the original Carbón Premium scene",()=>{
  const templates=PRODUCT_IMAGE_STUDIO_PRESETS.filter(item=>item.scene.template);
  assert.equal(templates.length,3);
  assert.equal(new Set(templates.map(item=>item.colors.join("|"))).size,3);
  assert.ok(templates.every(item=>item.scene.architecture==="minimal"));
  assert.equal(getProductImageStudioPreset("charcoal-gold").scene.architecture,"gallery");
  assert.equal(getProductImageStudioPreset("charcoal-gold").scene.pedestal,"hexagonal");
  assert.equal(getProductImageStudioPreset("charcoal-gold").scene.template,undefined);
});

test("Borgoña, Azul Nocturno and Carbón Premium use their approved visual identities",()=>{
  const burgundy=getProductImageStudioPreset("burgundy-luxury");
  const blue=getProductImageStudioPreset("blue-night");
  const champagne=getProductImageStudioPreset("champagne-luxury");
  const charcoal=getProductImageStudioPreset("charcoal-gold");
  assert.equal(burgundy.scene.architecture,"minimal");
  assert.equal(blue.scene.architecture,"minimal");
  assert.equal(champagne.scene.architecture,"minimal");
  assert.equal(burgundy.scene.template,"./studio-scenes/burgundy-marble-black.svg?v=20261213-flat-luxury-studio-v2");
  assert.equal(blue.scene.template,"./studio-scenes/blue-night-marble.svg?v=20261213-flat-luxury-studio-v2");
  assert.equal(champagne.scene.template,"./studio-scenes/burgundy-marble-light.svg?v=20261213-flat-luxury-studio-v2");
  assert.equal(charcoal.scene.marble,undefined);
  assert.deepEqual(charcoal.colors,["#08090B","#303136","#101114"]);
  assert.equal(charcoal.scene.architecture,"gallery");
  assert.ok(burgundy.description.includes("sin mesas"));
  assert.ok(blue.description.includes("sin mesas"));
  assert.ok(champagne.description.includes("sin mesas"));
});


test("automatic color detection ignores a gold cap when the bottle body is blue",()=>{
  const width=60,height=100,data=new Uint8ClampedArray(width*height*4);
  for(let y=5;y<28;y++)for(let x=18;x<42;x++){
    const offset=(y*width+x)*4;
    data[offset]=218;data[offset+1]=172;data[offset+2]=65;data[offset+3]=255;
  }
  for(let y=28;y<94;y++)for(let x=14;x<46;x++){
    const offset=(y*width+x)*4;
    data[offset]=64;data[offset+1]=118;data[offset+2]=194;data[offset+3]=190;
  }
  const result=recommendProductImageStudioPreset({data},width,height);
  assert.equal(result.preset,"blue-night");
  assert.equal(result.reason,"cool-blue-bottle");
  assert.ok(result.dominantHue>=205&&result.dominantHue<=230);
});

test("amber perfume bottles use a warm champagne ambience",()=>{
  const image=cutoutWithColor(204,137,65);
  const result=recommendProductImageStudioPreset(image,image.width,image.height);
  assert.equal(result.preset,"champagne-luxury");
  assert.equal(result.reason,"amber-or-warm-golden-bottle");
  assert.match(result.ambienceColor,/^#[0-9A-F]{6}$/u);
});

test("automatic recommendation keeps a neutral fallback when subject pixels are unavailable",()=>{
  assert.equal(recommendProductImageStudioPreset(null,0,0).preset,"charcoal-gold");
  const empty={data:new Uint8ClampedArray(32*32*4),width:32,height:32};
  assert.equal(recommendProductImageStudioPreset(empty,32,32).reason,"subject-not-detected");
});

test("studio renderer rejects unknown finishes instead of silently substituting one",async()=>{
  await assert.rejects(
    renderProductImageStudio(new Blob(["photo"],{type:"image/webp"}),{preset:"not-a-preset"}),
    /Seleccioná un fondo de estudio MAISON JB válido/u,
  );
});


test("flat studio finishes use reusable background templates while Carbón keeps its original scene",()=>{
  const supports=PRODUCT_IMAGE_STUDIO_PRESETS.map(item=>item.scene.pedestal);
  assert.ok(getProductImageStudioPreset("burgundy-luxury").scene.template);
  assert.ok(getProductImageStudioPreset("blue-night").scene.template);
  assert.ok(getProductImageStudioPreset("champagne-luxury").scene.template);
  assert.equal(getProductImageStudioPreset("charcoal-gold").scene.template,undefined);
  assert.equal(getProductImageStudioPreset("charcoal-gold").scene.pedestal,"hexagonal");
});

test("Carbón Premium preserves its original conservative framing",()=>{
  const layout=getProductImageStudioLayout(900,1200,300,{presetId:"charcoal-gold"});
  assert.equal(PRODUCT_IMAGE_STUDIO_LAYOUT.surfaceYRatio,0.97);
  assert.ok(layout.platformWidth<=900*0.76);
  assert.equal(PRODUCT_IMAGE_STUDIO_LAYOUT.maxBottleHeightRatio,0.82);
  assert.equal(PRODUCT_IMAGE_STUDIO_LAYOUT.maxBottleWidthRatio,0.62);
  assert.equal(layout.faceHeight,0);
  assert.equal(layout.footHeight,0);
  assert.equal(layout.bottomY,layout.surfaceY);
  const bottleHeight=1200*PRODUCT_IMAGE_STUDIO_LAYOUT.maxBottleHeightRatio;
  const bottleTop=layout.surfaceY-bottleHeight;
  assert.ok(Math.abs(bottleTop-1200*0.15)<1e-9);
});


test("Invictus-style flat scenes fill nearly the full frame while Carbón retains its original scale",()=>{
  const reference=getProductImageStudioLayout(900,1200,300,{presetId:"blue-night"});
  for(const presetId of ["burgundy-luxury","champagne-luxury"]){
    const layout=getProductImageStudioLayout(900,1200,300,{presetId});
    assert.equal(layout.surfaceY,reference.surfaceY);
    assert.equal(layout.maxBottleHeightRatio,0.93);
    assert.equal(layout.maxBottleWidthRatio,0.82);
    assert.equal(layout.platformWidth,reference.platformWidth);
    assert.equal(layout.faceHeight,0);
    assert.equal(layout.footHeight,0);
  }
  const charcoal=getProductImageStudioLayout(900,1200,300,{presetId:"charcoal-gold"});
  assert.equal(reference.surfaceY,1164);
  assert.equal(charcoal.surfaceY,1164);
  assert.equal(charcoal.maxBottleHeightRatio,0.82);
  assert.equal(charcoal.maxBottleWidthRatio,0.62);
  assert.equal(charcoal.platformWidth,reference.platformWidth);
});

test("support baseline ignores a low-opacity cast shadow beneath the bottle",()=>{
  const width=80,height=50,data=new Uint8ClampedArray(width*height*4);
  for(let y=5;y<=34;y++){
    for(let x=20;x<=59;x++){
      const offset=(y*width+x)*4;
      data[offset]=180;data[offset+1]=90;data[offset+2]=70;data[offset+3]=255;
    }
  }
  for(let y=35;y<=45;y++){
    for(let x=10;x<=69;x++){
      const offset=(y*width+x)*4;
      data[offset]=20;data[offset+1]=20;data[offset+2]=20;data[offset+3]=32;
    }
  }
  assert.equal(
    findProductImageStudioSupportBaseline({data},width,height,{left:10,top:5,right:69,bottom:45}),
    34,
  );
});

test("Borgoña uses the same close framing and physical bottle baseline as every finish",()=>{
  const layout=getProductImageStudioLayout(900,1200,300,{presetId:"burgundy-luxury"});
  assert.equal(layout.platformWidth,getProductImageStudioLayout(900,1200,300).platformWidth);
  assert.equal(layout.surfaceY,1164);
  assert.ok(Math.abs(layout.radiusY-10.8)<1e-9);
  assert.equal(layout.faceHeight,0);
  assert.equal(layout.footHeight,0);
  assert.equal(layout.bottomY,layout.surfaceY);
});


test("studio framing normalizes narrow bottles to the Born in Roma visual width without distortion",()=>{
  const width=900,height=1200;
  const flatLayout=getProductImageStudioLayout(width,height,240,{presetId:"burgundy-luxury"});
  const targetWidth=width*flatLayout.maxBottleWidthRatio;
  const maxHeight=height*flatLayout.maxBottleHeightRatio;
  const narrowBottle={width:240,height:570};
  const fit=Math.min(targetWidth/narrowBottle.width,maxHeight/narrowBottle.height);
  const drawWidth=narrowBottle.width*fit;
  const drawHeight=narrowBottle.height*fit;
  assert.ok(Math.abs(drawHeight/height-0.93)<1e-9);
  assert.ok(drawHeight<=maxHeight);
  assert.ok(drawHeight/height<1);
  assert.ok(Math.abs(drawWidth/drawHeight-narrowBottle.width/narrowBottle.height)<1e-12);
});

test("pink and light neutral perfume bottles recommend the burgundy light-marble template",()=>{
  const image=cutoutWithColor(225,160,175);
  const result=recommendProductImageStudioPreset(image,image.width,image.height);
  assert.equal(result.preset,"champagne-luxury");
  assert.equal(result.reason,"light-warm-or-pink-bottle");
});
test("all new scene definitions point to bottle-free reusable assets",()=>{
  assert.equal(getProductImageStudioPreset("champagne-luxury").scene.template,"./studio-scenes/burgundy-marble-light.svg?v=20261213-flat-luxury-studio-v2");
  assert.equal(getProductImageStudioPreset("burgundy-luxury").scene.template,"./studio-scenes/burgundy-marble-black.svg?v=20261213-flat-luxury-studio-v2");
  assert.equal(getProductImageStudioPreset("blue-night").scene.template,"./studio-scenes/blue-night-marble.svg?v=20261213-flat-luxury-studio-v2");
  assert.equal(getProductImageStudioPreset("charcoal-gold").scene.template,undefined);
});
test("transparent PNG data is recognized without applying light-background removal again",()=>{
  const width=20,height=20,data=new Uint8ClampedArray(width*height*4);
  for(let y=4;y<16;y++)for(let x=6;x<14;x++){
    const offset=(y*width+x)*4;
    data[offset]=220;data[offset+1]=100;data[offset+2]=120;data[offset+3]=255;
  }
  const result=analyzeExistingProductTransparency({data},width,height);
  assert.equal(result.transparent,true);
  assert.equal(result.reason,"already-transparent");
  assert.ok(result.transparentRatio>0.01);
});
test("opaque photos do not get incorrectly treated as already transparent",()=>{
  const width=20,height=20,data=new Uint8ClampedArray(width*height*4);
  for(let i=0;i<width*height;i++)data[i*4+3]=255;
  const result=analyzeExistingProductTransparency({data},width,height);
  assert.equal(result.transparent,false);
});


test("reusable flat scene backgrounds align bottle contact shadow near the lower frame",()=>{
  for(const presetId of ["burgundy-luxury","blue-night","champagne-luxury"]){
    const preset=getProductImageStudioPreset(presetId);
    assert.equal(preset.scene.surfaceYRatio,0.97);
    assert.equal(preset.scene.maxBottleHeightRatio,0.93);
    assert.equal(preset.scene.maxBottleWidthRatio,0.82);
    assert.equal(preset.scene.maxBottleHeightRatio,0.93);
    assert.equal(preset.scene.maxBottleWidthRatio,0.82);
    const layout=getProductImageStudioLayout(900,1200,300,{presetId});
    assert.equal(layout.surfaceY,1164);
  }
  const charcoal=getProductImageStudioLayout(900,1200,300,{presetId:"charcoal-gold"});
  assert.equal(charcoal.surfaceY,1164);
});

test("flat burgundy background is reusable and Carbón Premium remains the original Bourbon Aroma scene",()=>{
  assert.equal(getProductImageStudioPreset("champagne-luxury").scene.template,"./studio-scenes/burgundy-marble-light.svg?v=20261213-flat-luxury-studio-v2");
  assert.equal(getProductImageStudioPreset("charcoal-gold").scene.template,undefined);
  assert.equal(getProductImageStudioPreset("charcoal-gold").scene.architecture,"gallery");
});
