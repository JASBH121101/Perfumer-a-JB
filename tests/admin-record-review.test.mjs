import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source=readFileSync(new URL("../public/assets/admin-v2.js",import.meta.url),"utf8");

test("product save asks for review before uploading images or writing the product",()=>{
  const start=source.indexOf('$("#product-form").addEventListener("submit"');
  const end=source.indexOf('$("#catalog-settings-form").addEventListener("submit"',start);
  assert.ok(start>=0&&end>start);
  const handler=source.slice(start,end);
  const review=handler.indexOf("await confirmAdminRecordReview(");
  const upload=handler.indexOf("await uploadAllProductImages()");
  const apiWrite=handler.indexOf("await api(url,{method:editingId?");
  assert.ok(review>=0&&upload>review&&apiWrite>review);
  assert.match(handler,/Verificar nuevo producto/u);
  assert.match(handler,/Verificar cambios del producto/u);
  assert.match(handler,/No se subieron fotografías ni se modificó el producto/u);
  assert.match(handler,/Fotografías/u);
  assert.match(handler,/Costo de compra/u);
  assert.match(handler,/Existencias/u);
});

test("credit installment review shows account balance and payment breakdown before POST",()=>{
  const start=source.indexOf('$("#credit-payment-form")?.addEventListener("submit"');
  const end=source.indexOf("const customerProfileMethods",start);
  assert.ok(start>=0&&end>start);
  const handler=source.slice(start,end);
  const review=handler.indexOf("await confirmAdminRecordReview(");
  const apiWrite=handler.indexOf('await api("/api/admin/sales/orders/"');
  assert.ok(review>=0&&apiWrite>review);
  assert.match(handler,/form\.dataset\.submitting==="true"/u);
  assert.match(handler,/form\.dataset\.submitting="true"/u);
  assert.match(handler,/form\.dataset\.submitting=""/u);
  assert.match(handler,/Saldo pendiente antes del abono/u);
  assert.match(handler,/Detalle del abono/u);
  assert.match(handler,/Saldo después del abono/u);
  assert.match(handler,/Abono cancelado\. No se registró ningún pago/u);
  assert.match(handler,/if\(!payload\.payments\.length\)/u);
});

test("both operations use the shared escaped Admin review dialog",()=>{
  assert.match(source,/function confirmAdminRecordReview\(title, rows, extraContent = ""\)/u);
  assert.match(source,/escapeHtml\(label\)/u);
  assert.match(source,/escapeHtml\(value/u);
});
