import test from "node:test";
import assert from "node:assert/strict";
import {
  detectAutomationIntent,
  evaluateAutomation,
  normalizeAutomationText,
  renderAutomationTemplate,
} from "../src/automation/rule-engine.mjs";

const catalog = [
  { id: "p1", name: "Sauvage clásico", priceLabel: "C$ 850", stockOnHand: 3, olfactoryProfile: "Amaderado y fresco." },
  { id: "p2", name: "Invictus", priceLabel: "C$ 800", stockOnHand: 0 },
];

test("normalizes accents and punctuation deterministically", () => {
  assert.equal(normalizeAutomationText("¿Cuánto cuesta?"), "cuanto cuesta");
  assert.equal(detectAutomationIntent("¿Tienen disponible Invictus?"), "availability");
  assert.equal(detectAutomationIntent("¿Cuánto cuesta Invictus?"), "price");
  assert.equal(detectAutomationIntent("¿Tienen Invictus y cuánto cuesta?"), "price_and_availability");
});

test("detects a greeting without external inference", () => {
  const result = evaluateAutomation({ message: "Hola, buenas tardes" });
  assert.equal(result.action, "send_reply");
  assert.match(result.reply, /MAISON JB/u);
});

test("answers a known product price using the supplied catalog value", () => {
  const result = evaluateAutomation({ message: "¿Cuánto cuesta Sauvage clásico?", catalog });
  assert.equal(result.action, "send_reply");
  assert.match(result.reply, /C\$ 850/u);
  assert.doesNotMatch(result.reply, /Disponibilidad/u);
  assert.equal(result.productId, "p1");
});

test("answers a price-only question even when stock data is not available", () => {
  const result = evaluateAutomation({
    message: "¿Cuál es el precio de Invictus?",
    catalog: [{ id: "p3", name: "Invictus", priceLabel: "C$ 800" }],
  });
  assert.equal(result.action, "send_reply");
  assert.match(result.reply, /C\$ 800/u);
  assert.doesNotMatch(result.reply, /Disponibilidad/u);
});

test("never invents a price when the catalog has no price", () => {
  const result = evaluateAutomation({
    message: "¿Cuánto cuesta Invictus?",
    catalog: [{ id: "p3", name: "Invictus", stockOnHand: 2 }],
  });
  assert.equal(result.action, "handoff");
  assert.equal(result.reason, "catalog_price_missing");
});

test("reports out-of-stock without leaking stock quantity", () => {
  const result = evaluateAutomation({ message: "¿Tienen Invictus?", catalog });
  assert.equal(result.action, "send_reply");
  assert.match(result.reply, /Agotado/u);
  assert.doesNotMatch(result.reply, /0 unidades/u);
});

test("asks the customer to identify a product when no catalog match exists", () => {
  const result = evaluateAutomation({ message: "¿Cuánto cuesta el perfume azul?", catalog });
  assert.equal(result.action, "ask_clarification");
  assert.equal(result.reason, "product_not_identified");
});

test("escalates complaints, payment proofs and explicit human requests", () => {
  for (const message of ["Quiero hacer un reclamo", "Te envío el comprobante", "Quiero hablar con una persona"]) {
    assert.equal(evaluateAutomation({ message }).action, "handoff");
  }
});

test("payment method questions are answered from configured business information, not escalated as payment proofs", () => {
  assert.equal(detectAutomationIntent("¿Aceptan transferencia bancaria?"), "payment_methods");
  const result = evaluateAutomation({ message: "¿Aceptan transferencia?", businessInfo: { paymentMethods: "Aceptamos transferencia bancaria." } });
  assert.equal(result.action, "send_reply");
  assert.match(result.reply, /transferencia bancaria/u);
});

test("manual takeover and pause always prevent automatic replies", () => {
  assert.equal(evaluateAutomation({ message: "Hola", mode: "manual" }).reason, "manual_takeover");
  assert.equal(evaluateAutomation({ message: "Hola", paused: true }).reason, "automation_paused");
});

test("custom rules are ordered by priority and restricted to their channel", () => {
  const rules = [
    { id: "late", priority: 20, channel: "all", intent: "greeting", action: "reply", responseTemplate: "Hola {{contact.name}}" },
    { id: "first", priority: 1, channel: "whatsapp", intent: "greeting", action: "reply", responseTemplate: "Bienvenido {{contact.name}}" },
  ];
  const result = evaluateAutomation({ message: "Hola", channel: "whatsapp", rules, contact: { name: "Ana" } });
  assert.equal(result.matchedRuleId, "first");
  assert.equal(result.reply, "Bienvenido Ana");
  const messenger = evaluateAutomation({ message: "Hola", channel: "messenger", rules, contact: { name: "Ana" } });
  assert.equal(messenger.matchedRuleId, "late");
});

test("custom handoff rules never send an automatic response", () => {
  const result = evaluateAutomation({
    message: "Hola, necesito ayuda",
    rules: [{ id: "r1", intent: "greeting", action: "handoff", priority: 1 }],
  });
  assert.equal(result.action, "handoff");
});

test("template interpolation does not execute expressions", () => {
  assert.equal(renderAutomationTemplate("Hola {{contact.name}} {{globalThis.process.exit()}}", { contact: { name: "Luis" } }), "Hola Luis {{globalThis.process.exit()}}");
});

test("recommendation requests ask for useful preferences instead of requiring a product name", () => {
  const result = evaluateAutomation({ message: "Recomiéndame algo para diario", catalog });
  assert.equal(result.action, "ask_clarification");
  assert.equal(result.reason, "recommendation_preferences_needed");
  assert.match(result.reply, /frescos, dulces, amaderados o intensos/u);
});

test("template interpolation cannot read inherited or prototype-related properties", () => {
  const context = { contact: { name: "Ana" } };
  assert.equal(
    renderAutomationTemplate("{{contact.name}}|{{contact.constructor}}|{{contact.__proto__}}|{{constructor}}", context),
    "Ana|||",
  );
});
