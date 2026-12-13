import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const admin=readFileSync(new URL("../public/assets/admin-v2.js",import.meta.url),"utf8");
const html=readFileSync(new URL("../public/admin/index.html",import.meta.url),"utf8");
const styles=readFileSync(new URL("../public/assets/admin-mobile-pwa.css",import.meta.url),"utf8");
const worker=readFileSync(new URL("../public/admin/sw.js",import.meta.url),"utf8");
const studio=readFileSync(new URL("../public/assets/product-image-studio.js",import.meta.url),"utf8");

test("product editor offers automatic recommendations and four selectable studio presets",()=>{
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

test("studio selector renders the three exact visual scene templates as selectable cards",()=>{
  assert.match(admin,/Elegí una de las 3 plantillas MAISON JB/u);
  assert.match(admin,/data-image-studio-select/u);
  assert.match(admin,/burgundy-marble-light\.svg/u);
  assert.match(admin,/burgundy-marble-black\.svg/u);
  assert.match(admin,/blue-night-marble\.svg/u);
  assert.match(styles,/\.product-image-studio__template-grid/u);
  assert.match(styles,/\.product-image-studio__template\[aria-pressed="true"\]/u);
  assert.match(html,/template-picker=20261213-v1/u);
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
  assert.match(admin,/No usa IA externa/u);
  assert.match(admin,/credentials:"omit",cache:"no-store"/u);
  assert.doesNotMatch(studio,/https?:\/\//u);
});

test("Admin PWA ships the studio module and invalidates the previous shell cache",()=>{
  assert.match(html,/admin-mobile-pwa\.css\?v=20261213-studio-template-grounding-v2/u);
  assert.match(html,/admin-v2\.js\?v=20261213-scene-templates-grounding-v2&saved-photo-review=20261213-v5/u);
  assert.match(worker,/perfumeria-jb-admin-shell-v95/u);
  assert.match(admin,/product-image-studio\.js\?v=20261213-scene-templates-grounding-v2/u);
  assert.match(studio,/drawStudioPedestal/u);
  assert.match(studio,/drawBottleSurfaceReflection/u);
  assert.match(studio,/drawStudioFloor/u);
  assert.match(studio,/drawMarbleStudioFloor/u);
  assert.match(studio,/black-burgundy-marble/u);
  assert.match(studio,/midnight-blue-marble/u);
  assert.match(studio,/ivory-rose-marble/u);
  assert.ok(studio.includes("studio-scenes/burgundy-marble-light.svg"));
  assert.ok(studio.includes("studio-scenes/burgundy-marble-black.svg"));
  assert.ok(studio.includes("studio-scenes/blue-night-marble.svg"));
  assert.match(studio,/PRODUCT_IMAGE_STUDIO_LAYOUT/u);
  assert.match(admin,/superficie visible con sombra de contacto/u);
  assert.match(worker,/"\/assets\/product-image-studio\.js"/u);
  assert.match(styles,/\.product-image-studio__comparison/u);
  assert.match(styles,/\.product-image-studio__adjustments/u);
  assert.match(styles,/\.product-image-studio__catalog-stage/u);
  assert.match(styles,/@media\(max-width:650px\)[\s\S]*?product-image-studio__actions/u);
});
