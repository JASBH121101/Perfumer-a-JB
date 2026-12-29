const DAY_MS = 24 * 60 * 60 * 1000;

export function normalizeCustomerCodeSearch(value) {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/gu, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/gu, "");
}

export function getCustomerInactivityDays(lastPurchaseAt, now = new Date()) {
  if (!lastPurchaseAt) return null;
  const match = String(lastPurchaseAt).match(/^(\d{4})-(\d{2})-(\d{2})/u);
  if (!match) return null;
  const [, year, month, day] = match;
  const purchaseTime = Date.UTC(Number(year), Number(month) - 1, Number(day));
  const current = now instanceof Date ? now : new Date(now);
  if (!Number.isFinite(current.getTime())) return null;
  const todayTime = Date.UTC(current.getFullYear(), current.getMonth(), current.getDate());
  if (!Number.isFinite(purchaseTime)) return null;
  return Math.max(0, Math.floor((todayTime - purchaseTime) / DAY_MS));
}

export function getCustomerReminderStage(daysInactive) {
  const days = Number(daysInactive);
  if (!Number.isFinite(days) || days < 30) return null;
  if (days >= 90) return "expired";
  if (days >= 75) return "75";
  if (days >= 60) return "60";
  return "30";
}

export function buildCustomerReminderMessage(customer, stage, daysInactive = Number(stage)) {
  const firstName = String(customer?.fullName ?? "cliente").trim().split(/\s+/u)[0] || "cliente";
  const days = Number.isFinite(Number(daysInactive)) ? Math.max(0, Math.floor(Number(daysInactive))) : Number(stage);
  const remaining = Math.max(0, 90 - days);
  const greeting = "¡Hola, " + firstName + "! 👋 Te saludamos de MAISON JB. ";
  if (stage === "30") {
    return greeting + "Han transcurrido al menos 30 días desde tu última compra y queríamos agradecerte por formar parte de nuestro programa de fidelización. ¡Esperamos verte pronto!";
  }
  if (stage === "60") {
    return greeting + "Han transcurrido al menos 60 días desde tu última compra. Recordá que basta con realizar al menos una compra dentro de cada período de 90 días para conservar la continuidad de tus sellos. ¡Será un gusto atenderte de nuevo!";
  }
  if (stage === "75") {
    return greeting + "Han transcurrido " + days + " días desde tu última compra. Te quedan " + remaining +
      " días antes de cumplir 90 días sin compras y reiniciar el progreso de sellos pendiente. Tu código, historial y premios ya ganados se conservan. ¡Te esperamos!";
  }
  throw new TypeError("El recordatorio de fidelización no es válido.");
}

export function buildWhatsAppDraftUrl(phone, message) {
  let digits = String(phone ?? "").replace(/\D/gu, "");
  if (!digits) return null;
  if (digits.length === 8) digits = "505" + digits;
  if (digits.length < 8 || digits.length > 15) return null;
  return "https://wa.me/" + digits + "?text=" + encodeURIComponent(String(message ?? ""));
}
