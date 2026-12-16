import test from "node:test";
import assert from "node:assert/strict";
import { optimizeProductImage, PRODUCT_IMAGE_OPTIMIZATION } from "../public/assets/product-image-optimizer.js";

function sourceFile({type="image/jpeg",size=1_800_000,name="perfume-front.jpg"}={}) {
  return {type,size,name,lastModified:1000};
}
function fakeBitmap(width,height) {
  return {width,height,closed:false,close(){this.closed=true;}};
}
function fakeCanvasFactory({blobType="image/webp",blobSize=220_000}={}) {
  const state={width:0,height:0,drawn:false,quality:null,imageSmoothingQuality:null};
  return {
    state,
    factory(width,height) {
      state.width=width;state.height=height;
      return {
        getContext(){
          return {
            imageSmoothingEnabled:false,
            imageSmoothingQuality:"low",
            drawImage(){state.drawn=true;},
            set imageSmoothingQuality(value){state.imageSmoothingQuality=value;},
          };
        },
        toBlob(callback,type,quality){
          state.requestedType=type;state.quality=quality;
          callback(new Blob([new Uint8Array(blobSize)],{type:blobType}));
        },
      };
    },
  };
}

test("high-quality optimizer converts large product images to WebP without cropping or stretching", async () => {
  const source=sourceFile();
  const bitmap=fakeBitmap(4000,3000);
  const canvas=fakeCanvasFactory({blobSize:240_000});
  const result=await optimizeProductImage(source,{
    createBitmap:async()=>bitmap,
    canvasFactory:canvas.factory,
  });
  assert.equal(result.optimized,true);
  assert.equal(result.file.type,"image/webp");
  assert.equal(result.file.name,"perfume-front.webp");
  assert.equal(result.width,2200);
  assert.equal(result.height,1650);
  assert.equal(canvas.state.width,2200);
  assert.equal(canvas.state.height,1650);
  assert.equal(canvas.state.quality,0.90);
  assert.equal(canvas.state.imageSmoothingQuality,"high");
  assert.equal(canvas.state.drawn,true);
  assert.equal(bitmap.closed,true);
  assert.ok(result.outputSize<result.sourceSize);
});

test("preserves a small already-optimized WebP file without another lossy pass", async () => {
  const source=sourceFile({type:"image/webp",size:200_000,name:"perfume.webp"});
  const bitmap=fakeBitmap(1200,1600);
  const canvas=fakeCanvasFactory();
  const result=await optimizeProductImage(source,{
    createBitmap:async()=>bitmap,
    canvasFactory:canvas.factory,
  });
  assert.equal(result.file,source);
  assert.equal(result.optimized,false);
  assert.equal(result.reason,"already-optimized");
  assert.equal(bitmap.closed,true);
  assert.equal(canvas.state.drawn,false);
});

test("preserves the original when WebP output is larger than the source", async () => {
  const source=sourceFile({size:300_000});
  const bitmap=fakeBitmap(900,1200);
  const canvas=fakeCanvasFactory({blobSize:400_000});
  const result=await optimizeProductImage(source,{
    createBitmap:async()=>bitmap,
    canvasFactory:canvas.factory,
  });
  assert.equal(result.file,source);
  assert.equal(result.optimized,false);
  assert.equal(result.reason,"no-size-benefit");
});

test("preserves the original if the browser cannot encode WebP", async () => {
  const source=sourceFile();
  const bitmap=fakeBitmap(1600,2000);
  const canvas=fakeCanvasFactory({blobType:"image/png",blobSize:120_000});
  const result=await optimizeProductImage(source,{
    createBitmap:async()=>bitmap,
    canvasFactory:canvas.factory,
  });
  assert.equal(result.file,source);
  assert.equal(result.optimized,false);
  assert.equal(result.reason,"webp-encoder-unavailable");
});

test("keeps transparency-capable PNG input on the WebP alpha canvas path", async () => {
  const source=sourceFile({type:"image/png",size:1_200_000,name:"bottle-transparent.png"});
  const bitmap=fakeBitmap(1000,1600);
  const canvas=fakeCanvasFactory({blobSize:180_000});
  const result=await optimizeProductImage(source,{
    createBitmap:async()=>bitmap,
    canvasFactory:canvas.factory,
  });
  assert.equal(result.optimized,true);
  assert.equal(result.file.type,"image/webp");
  assert.equal(result.file.name,"bottle-transparent.webp");
});

test("validates image type and size before decoding", async () => {
  await assert.rejects(
    () => optimizeProductImage(sourceFile({type:"image/gif"})),
    /JPG, PNG, WebP o AVIF/u,
  );
  await assert.rejects(
    () => optimizeProductImage(sourceFile({size:12*1024*1024+1})),
    /12 MB/u,
  );
  assert.equal(PRODUCT_IMAGE_OPTIMIZATION.maxInputBytes,12*1024*1024);
  assert.equal(PRODUCT_IMAGE_OPTIMIZATION.maxUploadBytes,5*1024*1024);
  assert.equal(PRODUCT_IMAGE_OPTIMIZATION.maxDimension,2200);
  assert.equal(PRODUCT_IMAGE_OPTIMIZATION.webpQuality,0.90);
});

test("compresses a 6MB mobile photograph below the 5MB upload limit without changing aspect ratio", async () => {
  const source=sourceFile({size:6*1024*1024,name:"perfume-mobile.jpg"});
  const bitmap=fakeBitmap(3000,4000);
  const attempts=[];
  const FileConstructor=class {
    constructor(parts,name,options){
      this.name=name;this.type=options.type;this.lastModified=options.lastModified;
      this.size=parts.reduce((total,item)=>total+(item.size||0),0);
    }
  };
  const result=await optimizeProductImage(source,{
    createBitmap:async()=>bitmap,
    FileConstructor,
    canvasFactory(width,height){
      return {
        getContext(){return {drawImage(){},imageSmoothingEnabled:false,imageSmoothingQuality:"low"};},
        toBlob(callback,type,quality){
          attempts.push({width,height,quality});
          const size=Math.round(width*height*quality*1.75);
          callback(new Blob([new Uint8Array(size)],{type}));
        }
      };
    }
  });
  assert.equal(result.optimized,true);
  assert.equal(result.file.type,"image/webp");
  assert.ok(result.outputSize<=5*1024*1024);
  assert.equal(result.width/ result.height,3000/4000);
  assert.equal(result.file.name,"perfume-mobile.webp");
  assert.ok(attempts.some(item=>item.quality<0.90),"The optimizer should lower quality only as needed to meet the upload cap");
  assert.equal(bitmap.closed,true);
});

test("rejects an oversized source when this browser cannot compress it below the upload cap", async () => {
  const source=sourceFile({size:11*1024*1024});
  const bitmap=fakeBitmap(1600,2000);
  await assert.rejects(
    ()=>optimizeProductImage(source,{
      createBitmap:async()=>bitmap,
      FileConstructor:class { constructor(){this.size=6*1024*1024;this.type="image/webp";} },
      canvasFactory(width,height){return {getContext(){return {drawImage(){}};},toBlob(callback,type){callback(new Blob([new Uint8Array(6*1024*1024)],{type}));}};}
    }),
    /5 MB/u
  );
  assert.equal(bitmap.closed,true);
});

test("returns the source unchanged when the browser has no image decoder", async () => {
  const source=sourceFile();
  const result=await optimizeProductImage(source,{createBitmap:null});
  assert.equal(result.file,source);
  assert.equal(result.optimized,false);
  assert.equal(result.reason,"image-decoder-unavailable");
});


test("admin upload uses the optimizer before sending the image to R2", async () => {
  const { readFileSync } = await import("node:fs");
  const source = readFileSync(new URL("../public/assets/admin-v2.js", import.meta.url), "utf8");
  assert.equal(source.includes('import { optimizeProductImage } from "./product-image-optimizer.js";'), false);
  assert.ok(source.includes('import("./product-image-optimizer.js")'));
  assert.ok(source.includes("const optimized=item.studioApplied")); 
  assert.ok(source.includes("(item.optimizedFile || await optimizeProductImageFile(file))"));
  assert.ok(source.includes("const optimized=await optimizeProductImageFile(item.file);"), "the preparation step optimizes the selected item before preview");
  assert.ok(source.includes("optimized.file.size>5*1024*1024"), "The browser must not submit a photo that remains over the 5MB upload cap");
  assert.ok(source.includes('form.append("file", optimized.file, optimized.file.name)'));
});
