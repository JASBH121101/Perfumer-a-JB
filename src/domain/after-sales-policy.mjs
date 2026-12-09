const POLICY_FIELDS = Object.freeze([
  ["returnWindowDays", "Plazo de devoluciones"],
  ["exchangeWindowDays", "Plazo de cambios"],
  ["warrantyWindowDays", "Plazo de garantía"],
]);

function optionalWindow(value, label) {
  if (value === null || value === undefined || value === "") return null;
  const days = Number(value);
  if (!Number.isSafeInteger(days) || days < 1 || days > 365) {
    throw new TypeError(label + " debe estar entre 1 y 365 días, o quedar sin definir");
  }
  return days;
}
function boundedText(value, label, maxLength, { required = false } = {}) {
  const text = String(value ?? "").replace(/[\u0000-\u001f\u007f]/gu, " ").replace(/\s+/gu, " ").trim();
  if (text.length > maxLength || (required && text.length < 5)) {
    throw new TypeError(label + (required ? " debe contener entre 5 y " : " admite hasta ") + maxLength + " caracteres");
  }
  return text;
}

export const DEFAULT_AFTER_SALES_POLICY = Object.freeze({
  returnWindowDays: null,
  returnTerms: "",
  exchangeWindowDays: null,
  exchangeTerms: "",
  warrantyWindowDays: null,
  warrantyTerms: "",
  contactInstructions: "",
  isPublished: false,
});

export function normalizeAfterSalesPolicy(input = {}) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new TypeError("La política posventa debe ser un objeto");
  }
  if (input.isPublished !== undefined && typeof input.isPublished !== "boolean") {
    throw new TypeError("El estado de publicación debe ser verdadero o falso");
  }
  const policy = {
    returnWindowDays: optionalWindow(input.returnWindowDays, "El plazo de devolución"),
    returnTerms: boundedText(input.returnTerms, "Las condiciones de devolución", 1500),
    exchangeWindowDays: optionalWindow(input.exchangeWindowDays, "El plazo de cambios"),
    exchangeTerms: boundedText(input.exchangeTerms, "Las condiciones de cambios", 1500),
    warrantyWindowDays: optionalWindow(input.warrantyWindowDays, "El plazo de garantía"),
    warrantyTerms: boundedText(input.warrantyTerms, "Las condiciones de garantía", 1500),
    contactInstructions: boundedText(input.contactInstructions, "Las instrucciones de contacto", 500),
    isPublished: input.isPublished === true,
  };
  if (policy.isPublished) {
    for (const [windowKey, label] of POLICY_FIELDS) {
      const termsKey = windowKey.replace("WindowDays", "Terms");
      if (!policy[termsKey] || policy[termsKey].length < 5) {
        throw new TypeError(label + ": escribí las condiciones antes de publicar la política");
      }
    }
  }
  return Object.freeze(policy);
}
