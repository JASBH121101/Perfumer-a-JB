import assert from "node:assert/strict";
import test from "node:test";
import {
  classifyAdminFeedback,
  getAdminOperationLabel,
} from "../public/assets/admin-feedback.js";

test("operation feedback recognizes saving and upload progress", () => {
  assert.equal(classifyAdminFeedback("Guardando producto…"), "loading");
  assert.equal(classifyAdminFeedback("Registrando abono…"), "loading");
  assert.equal(classifyAdminFeedback("Subiendo fotografías y guardando producto…"), "loading");
});

test("operation feedback recognizes confirmed successful operations", () => {
  assert.equal(classifyAdminFeedback("Producto guardado correctamente."), "success");
  assert.equal(classifyAdminFeedback("Abono registrado. El saldo pendiente fue actualizado."), "success");
  assert.equal(classifyAdminFeedback("Compra registrada."), "success");
  assert.equal(classifyAdminFeedback("Cuenta liquidada."), "success");
});

test("a refresh error takes precedence over a success word in the same message", () => {
  assert.equal(
    classifyAdminFeedback("Producto guardado, pero no se pudo actualizar la lista.", false),
    "error",
  );
  assert.equal(classifyAdminFeedback("El servidor no confirmó el guardado del producto."), "error");
  assert.equal(classifyAdminFeedback("No se pudo guardar el abono.", true), "error");
});

test("cancelled operations are informational, not successful saves", () => {
  assert.equal(classifyAdminFeedback("Guardado cancelado. No se modificó el producto."), "info");
  assert.equal(classifyAdminFeedback("Abono cancelado. No se registró ningún pago."), "info");
});

test("operation labels use the matching business form", () => {
  assert.equal(getAdminOperationLabel("product-form"), "Guardando producto…");
  assert.equal(getAdminOperationLabel("credit-payment-form"), "Registrando abono…");
  assert.equal(getAdminOperationLabel("purchase-payment-form"), "Registrando abono…");
  assert.equal(getAdminOperationLabel("purchase-form"), "Guardando compra…");
});

test("operation labels have a useful fallback for other forms", () => {
  assert.equal(getAdminOperationLabel("custom-form", "Guardar contacto"), "Guardar contacto…");
  assert.equal(getAdminOperationLabel("custom-form", "Registrar pago"), "Registrando abono…");
});

import { readFile } from "node:fs/promises";

const adminHtml = await readFile(new URL("../public/admin/index.html", import.meta.url), "utf8");
const adminNavigation = await readFile(new URL("../public/assets/admin-navigation.js", import.meta.url), "utf8");
const adminCore = await readFile(new URL("../public/assets/admin-v2.js", import.meta.url), "utf8");
const feedbackCss = await readFile(new URL("../public/assets/admin-feedback.css", import.meta.url), "utf8");

test("global feedback is loaded after the existing Admin styles and modules", () => {
  assert.match(adminHtml, /admin-feedback\.css\?v=20261231-global-operation-feedback-v1/u);
  assert.match(adminHtml, /admin-feedback\.js\?v=20261231-global-operation-feedback-v1/u);
  assert.match(adminCore, /MaisonJBAdminFeedback\?\.report\?\.\(node,String\(text\|\|""\),error\)/u);
});

test("navigation carries over the JB Collections sidebar and drawer gestures", () => {
  assert.match(adminNavigation, /maison-jb-admin-nav-collapsed/u);
  assert.match(adminNavigation, /admin-nav-collapsed/u);
  assert.match(adminNavigation, /admin-nav-scroll-locked/u);
  assert.match(adminNavigation, /pointerdown/u);
  assert.match(adminNavigation, /pointerup/u);
  assert.match(adminNavigation, /window\.scrollTo\(\{ top: scrollY, left: 0, behavior: "auto" \}\)/u);
  assert.match(feedbackCss, /admin-nav-collapsed #dashboard/u);
});

test("feedback is fixed to the viewport and does not depend on page scroll", () => {
  assert.match(feedbackCss, /#admin-feedback-root\s*\{[\s\S]*?position:fixed/u);
  assert.match(feedbackCss, /admin-feedback-pending::after/u);
  assert.match(feedbackCss, /prefers-reduced-motion:reduce/u);
});

test("a local image preview change is not announced as a saved operation", () => {
  assert.equal(
    classifyAdminFeedback("Fondo aplicado a la vista previa. Se subirá como una fotografía nueva al guardar; la original quedará conservada en R2."),
    "info",
  );
});

test("the sidebar adopts the MAISON JB identity while remaining compact when collapsed", () => {
  assert.match(adminHtml, /class="admin-nav-brand" aria-label="MAISON JB, centro de control"/u);
  assert.match(adminHtml, /admin-nav-brand-copy[^>]*><strong>MAISON JB<\/strong>/u);
  assert.match(feedbackCss, /\.admin-nav-brand\s*\{/u);
  assert.match(feedbackCss, /admin-nav-collapsed \.admin-nav-brand-copy\{display:none!important\}/u);
});
