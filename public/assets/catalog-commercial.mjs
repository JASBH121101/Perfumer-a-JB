const cleanLine = value => String(value ?? "").replace(/[\r\n\t]+/gu, " ").replace(/\s+/gu, " ").trim();

const AVAILABILITY_LABELS = Object.freeze({
  available: "Disponible",
  on_order: "Bajo pedido",
  "on-order": "Bajo pedido",
  out_of_stock: "Agotado",
  "out-of-stock": "Agotado",
});

function safeHttpUrl(value) {
  const raw = cleanLine(value);
  if (!raw) return "";
  try {
    const url = new URL(raw);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : "";
  } catch {
    return "";
  }
}

export function buildCatalogOrderMessage(items, {
  catalogUrl = "",
  orderReference = "",
  customerName = "",
  customerPhone = "",
} = {}) {
  if (!Array.isArray(items) || items.length < 1 || items.length > 20) {
    throw new TypeError("El pedido debe contener entre 1 y 20 productos diferentes.");
  }
  const lines = items.map((item, index) => {
    const name = cleanLine(item?.name);
    const quantity = Number(item?.quantity);
    const price = cleanLine(item?.price) || "Consultar precio";
    const availability = AVAILABILITY_LABELS[String(item?.availability ?? "available")] || "Consultar disponibilidad";
    if (!name || name.length > 160) throw new TypeError("Uno de los productos no tiene un nombre válido.");
    if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > 20) {
      throw new TypeError("La cantidad de cada producto debe estar entre 1 y 20.");
    }
    if (availability === "Agotado") {
      throw new TypeError("El producto agotado “" + name + "” no se puede incluir en el pedido.");
    }
    const url = safeHttpUrl(item?.url);
    return [
      (index + 1) + ". " + name + " × " + quantity,
      "   Precio publicado: " + price,
      "   Disponibilidad: " + availability,
      ...(url ? ["   Ficha: " + url] : []),
    ].join("\n");
  });
  const catalogLink = safeHttpUrl(catalogUrl);
  const reference = cleanLine(orderReference);
  const customer = cleanLine(customerName);
  const phoneDigits = String(customerPhone ?? "").replace(/\\D/gu, "");
  if (reference.length > 40) throw new TypeError("La referencia de solicitud no es válida.");
  if (customer.length > 100) throw new TypeError("El nombre de cliente no es válido.");
  if (phoneDigits && (phoneDigits.length < 8 || phoneDigits.length > 15)) {
    throw new TypeError("El WhatsApp de contacto debe contener entre 8 y 15 dígitos.");
  }
  return [
    "Hola, Perfumería JB. Quisiera continuar con esta solicitud:",
    ...(reference ? ["Referencia: " + reference] : []),
    ...(customer ? ["Cliente: " + customer] : []),
    ...(phoneDigits ? ["WhatsApp de contacto: +" + phoneDigits] : []),
    "",
    ...lines,
    "",
    ...(catalogLink ? ["Catálogo: " + catalogLink, ""] : []),
    "Por favor, confirmen disponibilidad, precio final y opciones de entrega.",
    "Esta es una solicitud; no confirma una compra ni un pago.",
  ].join("\n");
}

export function buildCatalogOrderWhatsAppUrl(phone, items, options = {}) {
  const digits = String(phone ?? "").replace(/\D/gu, "");
  if (digits.length < 8 || digits.length > 15) {
    throw new TypeError("El WhatsApp principal debe tener entre 8 y 15 dígitos con código de país.");
  }
  const message = buildCatalogOrderMessage(items, options);
  return "https://wa.me/" + digits + "?text=" + encodeURIComponent(message);
}
