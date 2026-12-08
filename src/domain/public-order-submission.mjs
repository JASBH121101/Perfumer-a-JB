const isRecord = value => value !== null && typeof value === "object" && !Array.isArray(value);

function cleanText(value, label, { min = 0, max = 200 } = {}) {
  const normalized = String(value ?? "").replace(/[\u0000-\u001f\u007f]/gu, " ").replace(/\s+/gu, " ").trim();
  if (normalized.length < min || normalized.length > max) {
    throw new TypeError(label + " must contain between " + min + " and " + max + " characters");
  }
  return normalized;
}

export function normalizePublicOrderSubmission(input) {
  if (!isRecord(input)) throw new TypeError("Public order request must be an object");
  const idempotencyKey = cleanText(input.idempotencyKey, "Idempotency key", { min: 16, max: 128 });
  const currencyCode = cleanText(input.currencyCode, "Currency code", { min: 3, max: 3 }).toUpperCase();
  if (!/^[A-Z]{3}$/u.test(currencyCode)) throw new TypeError("Currency code must be a three-letter code");

  if (!Array.isArray(input.items) || input.items.length < 1 || input.items.length > 20) {
    throw new TypeError("A public request must contain between 1 and 20 different products");
  }
  const items = input.items.map((item, index) => {
    if (!isRecord(item)) throw new TypeError("Public order item " + (index + 1) + " must be an object");
    const productId = cleanText(item.productId, "Product id", { min: 1, max: 128 });
    const quantity = Number(item.quantity);
    if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > 20) {
      throw new TypeError("Each requested quantity must be an integer between 1 and 20");
    }
    return { productId, quantity };
  });
  if (new Set(items.map(item => item.productId)).size !== items.length) {
    throw new TypeError("Each product may appear only once in a public request");
  }

  const customerInput = input.customer;
  if (!isRecord(customerInput)) throw new TypeError("Customer contact details are required");
  const name = cleanText(customerInput.name, "Customer name", { min: 2, max: 100 });
  const phone = String(customerInput.phone ?? "").replace(/\D/gu, "");
  if (phone.length < 8 || phone.length > 15) {
    throw new TypeError("Customer WhatsApp phone must contain 8 to 15 digits including country code");
  }
  const email = cleanText(customerInput.email, "Customer email", { max: 160 });
  if (email && (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/u.test(email) || email.length > 160)) {
    throw new TypeError("Customer email is invalid");
  }
  const note = cleanText(customerInput.note, "Customer note", { max: 500 });
  if (customerInput.consent !== true) {
    throw new TypeError("Customer consent is required before storing the request");
  }

  return {
    idempotencyKey,
    currencyCode,
    items,
    customer: {
      name,
      phone,
      email: email || null,
      note,
      consent: true,
    },
    sourceChannel: "whatsapp",
    privacyNoticeVersion: "2026-12-08",
  };
}

export async function fingerprintPublicOrderSubmission(submission) {
  const canonical = JSON.stringify({
    currencyCode: submission.currencyCode,
    items: submission.items,
    customer: submission.customer,
    sourceChannel: submission.sourceChannel,
    privacyNoticeVersion: submission.privacyNoticeVersion,
  });
  if (!globalThis.crypto?.subtle) throw new Error("Secure request fingerprinting is unavailable");
  const bytes = new TextEncoder().encode(canonical);
  const digest = await globalThis.crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, "0")).join("");
}
