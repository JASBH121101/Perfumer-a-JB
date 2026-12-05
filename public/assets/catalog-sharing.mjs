import { normalizeCatalogAvailability } from "./catalog-publication.js?v=20261205-availability-normalization-v1";

const AVAILABILITY = Object.freeze({
  available: Object.freeze({ key: "available", label: "Disponible" }),
  on_order: Object.freeze({ key: "on-order", label: "Bajo pedido" }),
  out_of_stock: Object.freeze({ key: "out-of-stock", label: "Agotado" }),
  unknown: Object.freeze({ key: "unknown", label: "Por confirmar" }),
});

export function getAvailabilityPresentation(value) {
  const key = normalizeCatalogAvailability(value);
  return AVAILABILITY[key] || AVAILABILITY.unknown;
}

export function buildProductInquiryMessage({ name, price, availability } = {}) {
  const safeName = String(name ?? "").trim() || "este producto";
  const safePrice = String(price ?? "").trim() || "consultar precio";
  const safeAvailability = getAvailabilityPresentation(availability).label;
  return [
    "Hola, me interesa " + safeName + ".",
    "Precio publicado: " + safePrice + ".",
    "Disponibilidad: " + safeAvailability + ".",
    "¿Me pueden confirmar y ayudar con el pedido?",
  ].join(" ");
}

export function buildCatalogWhatsAppShareUrl(catalogUrl) {
  let url;
  try {
    url = new URL(String(catalogUrl ?? ""));
  } catch {
    throw new TypeError("Catalog URL must be an absolute HTTP or HTTPS URL");
  }
  if (!["http:", "https:"].includes(url.protocol)) {
    throw new TypeError("Catalog URL must use HTTP or HTTPS");
  }
  const message = "Te comparto el catálogo de Perfumería JB: " + url.href;
  return "https://wa.me/?text=" + encodeURIComponent(message);
}
