import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const admin=readFileSync(new URL("../public/assets/admin-v2.js",import.meta.url),"utf8");
const html=readFileSync(new URL("../public/admin/index.html",import.meta.url),"utf8");
const styles=readFileSync(new URL("../public/assets/admin-mobile-pwa.css",import.meta.url),"utf8");
const worker=readFileSync(new URL("../public/admin/sw.js",import.meta.url),"utf8");
const studio=readFileSync(new URL("../public/assets/product-image-studio.js",import.meta.url),"utf8");

test("product editor offers automatic recommendations and three flat studio templates and the original charcoal scene",()=>{
  assert.match(studio,/burgundy-luxury/u);
  assert.match(studio,/blue-night/u);
  assert.match(studio,/champagne-luxury/u);
  assert.match(studio,/charcoal-gold/u);
  assert.match(admin,/recommendProductImageStudioFile/u);
  assert.match(admin,/data-image-studio-select/u);
  assert.match(admin,/data-image-studio-adjust/u);
  assert.match(admin,/VISTA PREVIA EN CATÁLOGO/u);
  assert.match(admin,/Recomendación automática/u);
});


test("studio selector presents the three existing SVG scenes and keeps automatic/original modes separate",()=>{
  assert.match(admin,/Elegí una de las 3 plantillas MAISON JB/u);
  assert.match(admin,/data-image-studio-select/u);
  assert.match(admin,/selectionMode==="auto"/u);
  assert.match(admin,/studioSelectionMode=item\.studioSelectionMode\|\|"auto"/u);
  assert.match(admin,/burgundy-marble-light\.svg/u);
  assert.match(admin,/burgundy-marble-black\.svg/u);
  assert.match(admin,/blue-night-marble\.svg/u);
  assert.match(styles,/product-image-studio__template-grid/u);
  assert.match(styles,/product-image-studio__template\.is-selected/u);
  assert.match(html,/studio-template-picker=20261215-v1/u);
  assert.match(html,/photo-template-picker=20261215-v1/u);
});

test("studio workflow compares original and preview and requires an explicit approval",()=>{
  assert.match(admin,/Fotografía original sin modificar/u);
  assert.match(admin,/Vista previa del fondo de estudio/u);
  assert.match(admin,/data-image-studio-apply/u);
  assert.match(admin,/function applyProductImageStudio\(item\)/u);
  assert.match(admin,/item\.kind="new";/u);
  assert.match(admin,/pendingImageCount=editingImages\.filter\(item=>item\.kind==="new"&&item\.file\)/u);
});

test("local studio keeps originals intact and does not call an external image service",()=>{
  assert.match(admin,/la original quedará conservada en R2/u);
  assert.match(admin,/item\.studioOriginalFile=originalFile/u);
  assert.match(admin,/const originalForStorage=item\.studioApplied&&item\.studioOriginalFile/u);
  assert.match(admin,/reason:"studio-export-preserved"/u);
  assert.match(admin,/form\.append\("original", originalForStorage, originalForStorage\.name\)/u);
  assert.match(admin,/No usa IA externa/u);
  assert.match(admin,/credentials:"omit",cache:"no-store"/u);
  assert.doesNotMatch(studio,/https?:\/\//u);
});

test("Admin PWA ships the studio module and invalidates the previous shell cache",()=>{
  assert.match(html,/admin-mobile-pwa\.css\?v=20261214-product-photo-roles-v1/u);
  assert.match(html,/admin-v2\.js\?v=20261216-multi-occasion-picker-v1&jbae-autofill=20261217-research-evidence-v1&jbae-local-cache=20261217-b2-local-cache-v1&product-photo-roles=20261214-v1&saved-photo-review=20261213-v5/u);
  assert.match(worker,/perfumeria-jb-admin-shell-v104/u);
  assert.match(admin,/product-image-studio\.js\?v=20261215-template-picker-v1&bottle-framing=20261215-v1/u);
  assert.match(admin,/product-image-background-removal\.js\?v=20261213-cutout-fidelity-v5/u);
  assert.match(html,/studio-quality=20261213-v2/u);
  assert.match(studio,/context\.imageSmoothingQuality = "high"/u);
  assert.match(studio,/drawStudioTemplate/u);
  assert.match(studio,/drawBottleSurfaceReflection/u);
  assert.match(studio,/drawBottleContactShadow/u);
  assert.match(studio,/maxBottleHeightRatio: 0.90/u);
  assert.match(studio,/maxBottleWidthRatio: 0.78/u);
  assert.doesNotMatch(studio,/black-burgundy-marble|midnight-blue-marble|ivory-rose-marble/u);
  assert.ok(studio.includes("studio-scenes/burgundy-marble-light.svg"));
  assert.ok(studio.includes("studio-scenes/burgundy-marble-black.svg"));
  assert.ok(studio.includes("studio-scenes/blue-night-marble.svg"));
  assert.match(studio,/PRODUCT_IMAGE_STUDIO_LAYOUT/u);
  assert.match(admin,/fondo limpio de estudio con una sombra suave de apoyo/u);
  assert.match(admin,/sin mesas ni objetos/u);
  assert.match(admin,/Borgoña · mármol claro/u);
  assert.match(admin,/Borgoña · mármol negro/u);
  assert.match(admin,/Azul noche · mármol azul/u);
  assert.match(worker,/"\/assets\/product-image-studio\.js"/u);
  assert.match(styles,/\.product-image-studio__comparison/u);
  assert.match(styles,/\.product-image-studio__adjustments/u);
  assert.match(styles,/\.product-image-studio__catalog-stage/u);
  assert.match(styles,/@media\(max-width:650px\)[\s\S]*?product-image-studio__actions/u);
});


test("studio composition uses a high-resolution output and does not overwrite the original image",()=>{
  assert.match(studio,/outputWidth = PRODUCT_IMAGE_STUDIO_QUALITY\.outputWidth/u);
  assert.match(studio,/outputHeight = PRODUCT_IMAGE_STUDIO_QUALITY\.outputHeight/u);
  assert.match(studio,/canvasToBlob\(canvas, "image\/png"\)/u);
  assert.match(studio,/webpFallbackQualities: Object\.freeze\(\[0\.98, 0\.95\]\)/u);
  assert.match(admin,/item\.studioOriginalFile=originalFile/u);
  assert.match(admin,/const optimized=item\.studioApplied/u);
});


test("cutout edge refinement is versioned separately from the approved studio backdrop",()=>{
  assert.match(admin,/product-image-background-removal\.js\?v=20261213-cutout-fidelity-v5/u);
  assert.match(admin,/product-image-studio\.js\?v=20261215-template-picker-v1&bottle-framing=20261215-v1/u);
  assert.match(studio,/imageSmoothingQuality = "high"/u);
});
