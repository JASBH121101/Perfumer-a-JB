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
