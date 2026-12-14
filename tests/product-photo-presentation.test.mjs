import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const read=path=>readFile(new URL("../"+path,import.meta.url),"utf8");
test("Admin stores one of the two real MAISON JB bottle models without adding a label editor",async()=>{
 const [html,admin]=await Promise.all([read("public/admin/index.html"),read("public/assets/admin-v2.js")]);
 assert.match(html,/id="product-bottle-model" name="bottleModel"/u);
 assert.match(html,/value="signature-dark"/u);assert.match(html,/value="signature-clear"/u);
 assert.match(html,/vinil adhesivo ya aplicado forma parte del frasco/u);
 assert.match(admin,/attributes\.bottleModel=bottleModel/u);
 assert.match(admin,/form\.elements\.bottleModel\.value=product\?\.attributes\?\.bottleModel\|\|""/u);
 assert.doesNotMatch(html,/editor de etiquetas|diseñar etiqueta|imprimir etiqueta/iu);
});
test("Admin assigns primary, ambient and additional photo roles and persists them with R2 image metadata",async()=>{
 const admin=await read("public/assets/admin-v2.js");
 assert.match(admin,/roleSelect\.dataset\.imageRole/u);
 assert.match(admin,/\["primary","Principal"\],\["ambient","Ambiental"\],\["gallery","Adicional"\]/u);
 assert.match(admin,/role:item\.role\|\|"gallery"/u);
 assert.match(admin,/roleOrder=\{primary:0,ambient:1,gallery:2\}/u);
 assert.match(admin,/item\.role=nextRole/u);
});
test("public product detail identifies primary and ambient photos accessibly",async()=>{
 const detail=await read("public/assets/product-detail-page.mjs");
 assert.match(detail,/Fotografía principal/u);assert.match(detail,/Fotografía ambiental/u);
 assert.match(detail,/roleOrder=\{primary:0,ambient:1,gallery:2\}/u);
});
test("photo guidance preserves the physical vinyl and avoids a second label",async()=>{
 const html=await read("public/admin/index.html");
 assert.match(html,/no se agrega una etiqueta superpuesta/u);
 assert.match(html,/vinil adhesivo aplicado al envase debe permanecer intacto y visible/u);
});
