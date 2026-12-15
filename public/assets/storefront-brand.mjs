export const DEFAULT_STOREFRONT_BRAND = Object.freeze({
  name: "MAISON JB",
  shortName: "MAISON JB",
  tagline: "Tu estilo, tu esencia.",
  description: "Perfumería MAISON JB: fragancias que dejan huella. Esencias para cada ocasión. Consultá disponibilidad y recibí atención personalizada.",
  catalogTitle: "Catálogo",
  aboutTitle: "Tu estilo, tu esencia.",
  aboutDescription: "Una selección de fragancias para acompañarte en cada momento, con atención cercana y asesoría personalizada.",
  contactMessage: "Hola, MAISON JB. Me gustaría realizar una consulta.",
  logoPath: "./assets/logo-jb-mark.svg",
  logoAlt: "Isotipo JB de MAISON JB",
});

const MAX_TEXT = 120;

function cleanText(value, fallback, max = MAX_TEXT) {
  const text = String(value ?? fallback).replace(/[\u0000-\u001f\u007f]/gu, "").trim();
  return text.slice(0, max);
}

function safeAssetPath(value, fallback) {
  const path = cleanText(value, fallback, 240);
  if (!path || /^(?:javascript|data|https?):/iu.test(path) || path.startsWith("//")) return fallback;
  return path;
}

export function normalizeStorefrontBrand(input = {}) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new TypeError("La identidad de la tienda debe ser un objeto");
  }
  const defaults = DEFAULT_STOREFRONT_BRAND;
  return Object.freeze({
    name: cleanText(input.name, defaults.name, 60) || defaults.name,
    shortName: cleanText(input.shortName, defaults.shortName, 24) || defaults.shortName,
    tagline: cleanText(input.tagline, defaults.tagline, 100) || defaults.tagline,
    description: cleanText(input.description, defaults.description, 180) || defaults.description,
    catalogTitle: cleanText(input.catalogTitle, defaults.catalogTitle, 60) || defaults.catalogTitle,
    aboutTitle: cleanText(input.aboutTitle, defaults.aboutTitle, 100) || defaults.aboutTitle,
    aboutDescription: cleanText(input.aboutDescription, defaults.aboutDescription, 180) || defaults.aboutDescription,
    contactMessage: cleanText(input.contactMessage, defaults.contactMessage, 180) || defaults.contactMessage,
    logoPath: safeAssetPath(input.logoPath, defaults.logoPath),
    logoAlt: cleanText(input.logoAlt, defaults.logoAlt, 100) || defaults.logoAlt,
  });
}

export function applyStorefrontBrand(input = {}, root = globalThis.document) {
  const brand = normalizeStorefrontBrand(input);
  if (!root) return brand;
  const setText = (selector, value) => {
    const node = root.querySelector(selector);
    if (node) node.textContent = value;
  };
  const setMeta = (selector, value) => {
    const node = root.querySelector(selector);
    if (node) node.setAttribute("content", value);
  };
  const displayName = brand.name || brand.shortName;
  const pageTitle = brand.name ? brand.name + " — " + brand.catalogTitle : brand.shortName + " — " + brand.catalogTitle;
  root.title = pageTitle;
  setMeta('meta[name="description"]', brand.description);
  setMeta('meta[property="og:site_name"]', displayName);
  setMeta('meta[property="og:title"]', pageTitle);
  setMeta('meta[property="og:description"]', brand.description);
  setMeta('meta[name="twitter:title"]', pageTitle);
  setMeta('meta[name="twitter:description"]', brand.description);
  setMeta('meta[property="og:image"]', new URL(brand.logoPath, root.baseURI).href);
  setMeta('meta[name="twitter:image"]', new URL(brand.logoPath, root.baseURI).href);
  setMeta('meta[property="og:image:alt"]', brand.logoAlt);
  root.querySelectorAll("[data-brand-name]").forEach(node => { node.textContent = brand.name || brand.shortName; });
  root.querySelectorAll("[data-brand-short]").forEach(node => { node.textContent = brand.shortName; });
  root.querySelectorAll("[data-brand-tagline]").forEach(node => { node.textContent = brand.tagline; });
  root.querySelectorAll("[data-brand-catalog-title]").forEach(node => { node.textContent = brand.catalogTitle; });
  root.querySelectorAll("[data-brand-about-title]").forEach(node => { node.textContent = brand.aboutTitle; });
  root.querySelectorAll("[data-brand-about-description]").forEach(node => { node.textContent = brand.aboutDescription; });
  root.querySelectorAll("[data-brand-logo]").forEach(node => {
    node.setAttribute("src", brand.logoPath);
    node.setAttribute("alt", brand.logoAlt);
  });
  root.querySelectorAll("[data-brand-year]").forEach(node => { node.textContent = String(new Date().getFullYear()); });
  return brand;
}
