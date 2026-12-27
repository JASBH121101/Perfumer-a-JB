const INTENT_PATTERNS = [
  ["human_request", /\b(persona|humano|asesor|agente|alguien|administrador|encargado)\b/u],
  ["complaint", /\b(reclamo|queja|devolucion|devolver|garantia|defectuoso|danado|problema|no llego|llego mal)\b/u],
  ["payment_proof", /\b(comprobante|pague|pago realizado|captura de pago|ya transferi|transferi el pago)\b/u],
  ["delivery", /\b(envio|envian|entrega|delivery|domicilio|llega a)\b/u],
  ["payment_methods", /\b(pago|pagos|efectivo|transferencia|deposito|tarjeta)\b/u],
  ["business_hours", /\b(horario|abren|cierran|abierto|atienden)\b/u],
  ["location", /\b(direccion|ubicacion|donde estan|como llego)\b/u],
  ["recommendation", /\b(recomiend|recomendacion|para regalar|para oficina|para diario|para salir|que perfume)\b/u],
  ["greeting", /\b(hola|buenas|buenos dias|buenas tardes|buenas noches|hey)\b/u],
  ["product_information", /\b(notas|aroma|familia olfativa|duracion|longevidad|concentracion|edp|edt)\b/u],
];

const HUMAN_INTENTS = new Set(["human_request", "complaint", "payment_proof"]);
const CATALOG_INTENTS = new Set(["price", "price_and_availability", "availability", "recommendation", "product_information"]);

export function normalizeAutomationText(value) {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/gu, "")
    .toLocaleLowerCase("es")
    .replace(/[^a-z0-9]+/gu, " ")
    .trim()
    .replace(/\s+/gu, " ");
}

export function detectAutomationIntent(message) {
  const normalized = normalizeAutomationText(message);
  if (!normalized) return "unknown";
  for (const [intent, pattern] of INTENT_PATTERNS.slice(0, 3)) {
    if (pattern.test(normalized)) return intent;
  }
  const asksPrice = /\b(precio|cuanto cuesta|cuanto vale|cuanto es)\b/u.test(normalized);
  const asksAvailability = /\b(tienen|hay|disponible|existencia|stock|queda|quedan)\b/u.test(normalized);
  if (asksPrice && asksAvailability) return "price_and_availability";
  if (asksPrice) return "price";
  if (asksAvailability) return "availability";
  for (const [intent, pattern] of INTENT_PATTERNS.slice(3)) {
    if (pattern.test(normalized)) return intent;
  }
  return "unknown";
}

function safePathValue(context, path) {
  const parts = path.split(".");
  if (parts.some(part => !/^[a-zA-Z][a-zA-Z0-9_]*$/u.test(part))) return "";
  const blocked = new Set(["__proto__", "prototype", "constructor"]);
  if (parts.some(part => blocked.has(part))) return "";
  let value = context;
  for (const part of parts) {
    if (!value || typeof value !== "object" || !Object.hasOwn(value, part)) return "";
    value = value[part];
  }
  return value === undefined || value === null ? "" : String(value);
}

/** Interpolates allow-listed dotted paths. It never evaluates JavaScript. */
export function renderAutomationTemplate(template, context = {}) {
  return String(template ?? "").replace(/\{\{\s*([a-zA-Z][a-zA-Z0-9_.]*)\s*\}\}/gu,
    (_match, path) => safePathValue(context, path));
}

function matchesRule(rule, { channel, intent, normalizedMessage }) {
  if (rule?.active === false || rule?.enabled === false) return false;
  if (rule?.channel && rule.channel !== "all" && rule.channel !== channel) return false;
  if (rule?.intent && rule.intent !== "any" && rule.intent !== intent) return false;
  const any = Array.isArray(rule.keywordsAny) ? rule.keywordsAny : [];
  const all = Array.isArray(rule.keywordsAll) ? rule.keywordsAll : [];
  if (any.length && !any.some(word => normalizedMessage.includes(normalizeAutomationText(word)))) return false;
  if (all.length && !all.every(word => normalizedMessage.includes(normalizeAutomationText(word)))) return false;
  return Boolean(rule?.intent || any.length || all.length);
}

function handoff(intent, reason, extra = {}) {
  return { status: "needs_human", action: "handoff", intent, handoff: true, reason, reply: null, ...extra };
}

function findCatalogProduct(message, catalog) {
  const normalized = normalizeAutomationText(message);
  return (Array.isArray(catalog) ? catalog : []).filter(product => {
    const name = normalizeAutomationText(product?.name);
    return name.length >= 2 && normalized.includes(name);
  });
}

function stockLabel(product) {
  if (typeof product.availabilityLabel === "string" && product.availabilityLabel.trim()) return product.availabilityLabel.trim();
  if (typeof product.available === "boolean") return product.available ? "Disponible" : "Agotado";
  if (product.stockOnHand !== null && product.stockOnHand !== undefined && product.stockOnHand !== "" &&
      Number.isFinite(Number(product.stockOnHand))) {
    return Number(product.stockOnHand) > 0 ? "Disponible" : "Agotado";
  }
  return null;
}

function catalogReply(intent, message, catalog) {
  const matches = findCatalogProduct(message, catalog);
  if (matches.length === 0) {
    if (intent === "recommendation") {
      return {
        status: "needs_clarification", action: "ask_clarification", intent, handoff: false,
        reason: "recommendation_preferences_needed",
        reply: "¡Claro! Para recomendarte algo que vaya con vos, ¿preferís aromas frescos, dulces, amaderados o intensos? ¿Lo buscás para uso diario o para una ocasión especial?",
      };
    }
    return {
      status: "needs_clarification", action: "ask_clarification", intent, handoff: false,
      reason: "product_not_identified",
      reply: "¡Claro! ¿Me confirmás el nombre de la fragancia que estás buscando para revisar el catálogo?",
    };
  }
  if (matches.length > 1) {
    const names = matches.slice(0, 4).map(item => item.name).join(", ");
    return {
      status: "needs_clarification", action: "ask_clarification", intent, handoff: false,
      reason: "multiple_products_matched",
      reply: "Encontré varias coincidencias: " + names + ". ¿Cuál de ellas te interesa?",
    };
  }
  const product = matches[0];
  const wantsPrice = intent === "price" || intent === "price_and_availability";
  const wantsAvailability = intent === "availability" || intent === "price_and_availability";
  const parts = ["¡Sí! Te comparto la información de " + product.name + "."];
  if (wantsPrice) {
    const price = product.priceLabel ?? product.price;
    if (price === undefined || price === null || String(price).trim() === "") {
      return handoff(intent, "catalog_price_missing", { productId: product.id ?? null });
    }
    parts.push("Precio: " + String(price).trim() + ".");
  }
  if (wantsAvailability) {
    const availability = stockLabel(product);
    if (!availability) return handoff(intent, "catalog_stock_missing", { productId: product.id ?? null });
    parts.push("Disponibilidad: " + availability + ".");
  }
  if (intent === "product_information") {
    const details = product.olfactoryProfile ?? product.description;
    if (!details) return handoff(intent, "catalog_details_missing", { productId: product.id ?? null });
    parts.push(String(details).trim());
  }
  parts.push("¿Te gustaría que te ayudemos a reservarlo?");
  return { status: "ready", action: "send_reply", intent, handoff: false, reply: parts.join("\n"), productId: product.id ?? null };
}

/**
 * Deterministic decision engine. It only decides; channel adapters and repositories
 * perform persistence and delivery. No model/API inference is used.
 */
export function evaluateAutomation({
  message,
  channel = "manual",
  mode = "automatic",
  paused = false,
  rules = [],
  catalog = [],
  businessInfo = {},
  contact = {},
} = {}) {
  const normalizedMessage = normalizeAutomationText(message);
  const intent = detectAutomationIntent(message);
  if (!normalizedMessage) return handoff(intent, "empty_message");
  if (paused || mode === "manual") return handoff(intent, paused ? "automation_paused" : "manual_takeover");
  if (HUMAN_INTENTS.has(intent)) return handoff(intent, "intent_requires_human");

  const context = { contact, business: businessInfo, message: String(message ?? ""), channel };
  const sortedRules = [...(Array.isArray(rules) ? rules : [])]
    .sort((a, b) => Number(a.priority ?? 100) - Number(b.priority ?? 100));
  for (const rule of sortedRules) {
    if (!matchesRule(rule, { channel, intent, normalizedMessage })) continue;
    if (rule.action === "handoff" || rule.requiresHuman === true) {
      return handoff(intent, "custom_rule_handoff", { matchedRuleId: rule.id ?? null });
    }
    const reply = renderAutomationTemplate(rule.responseTemplate, context).trim();
    if (rule.action === "reply" && reply) {
      return { status: "ready", action: "send_reply", intent, handoff: false, reply, matchedRuleId: rule.id ?? null };
    }
  }

  if (CATALOG_INTENTS.has(intent)) return catalogReply(intent, message, catalog);
  if (intent === "greeting") {
    return {
      status: "ready", action: "send_reply", intent, handoff: false,
      reply: "¡Hola! Gracias por escribir a MAISON JB. Puedo ayudarte con precios, disponibilidad, recomendaciones y pedidos. ¿Qué fragancia estás buscando?",
    };
  }

  const infoKey = {
    delivery: "deliveryPolicy",
    payment_methods: "paymentMethods",
    business_hours: "businessHours",
    location: "location",
  }[intent];
  if (infoKey) {
    const value = businessInfo?.[infoKey];
    if (typeof value === "string" && value.trim()) {
      return { status: "ready", action: "send_reply", intent, handoff: false, reply: value.trim() };
    }
    return handoff(intent, "business_information_not_configured");
  }

  return {
    status: "needs_clarification", action: "ask_clarification", intent, handoff: false,
    reason: "no_matching_rule",
    reply: "¡Con gusto te ayudo! ¿Podés contarme un poco más sobre lo que necesitás?",
  };
}
