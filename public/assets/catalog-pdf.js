import { resolvePdfDesign } from "./campaign-templates.js?v=20261204-pdf-clean-v1";
import { formatCatalogPrice } from "./catalog-options.js?v=20261204-fragrance-terms-v2";
import { isCatalogProductPublic, resolveCatalogAvailability } from "./catalog-publication.js?v=20261205-availability-normalization-v1";
import { formatOlfactoryNotes } from "./olfactory-notes.js?v=20261205-olfactory-notes-v1";


const PERFUME_TYPES = new Set([
  "perfume", "traditional_attar", "concentrated_perfume_oil",
  "attar_labelled_perfume_oil", "attar_oil", "travel_spray", "manufacturer_sample",
]);
const TYPE_GROUPS = Object.freeze({
  perfumes: PERFUME_TYPES,
  "body-mist": new Set(["body_mist", "body_spray"]),
  sets: new Set(["perfume_set"]),
  decants: new Set(["decant"]),
});
const TYPE_LABELS = Object.freeze({
  perfume: "Perfume",
  traditional_attar: "Attar tradicional",
  concentrated_perfume_oil: "Aceite de perfume",
  attar_labelled_perfume_oil: "Aceite perfumado",
  attar_oil: "Aceite attar",
  travel_spray: "Atomizador de viaje",
  manufacturer_sample: "Muestra del fabricante",
  body_mist: "Body mist",
  body_spray: "Aerosol corporal",
  perfume_set: "Set",
  decant: "Decant",
});
const CONCENTRATION_LABELS = Object.freeze({
  Parfum: "Parfum",
  Extrait: "Extrait de Parfum",
  EDP: "Eau de Parfum (EDP)",
  EDT: "Eau de Toilette (EDT)",
  EDC: "Eau de Cologne (EDC)",
  "Eau Fraîche": "Eau Fraîche",
  "Aceite perfumado": "Aceite perfumado",
});
const escapeHtml = value => String(value ?? "").replace(/[&<>"']/gu, char => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
})[char]);
const PDF_VARIANT_STYLES = `
/* Bloques 3 y 4 — identidades reales de campaña y composición de plantillas PDF. */
.campaign-hero{position:relative;isolation:isolate;display:grid;grid-template-columns:minmax(0,1fr) 27%;align-items:center;min-height:40mm;margin:0 0 8mm;padding:7mm 9mm;overflow:hidden;border:1px solid var(--campaign-accent);border-left:5px solid var(--campaign-accent);background:linear-gradient(112deg,var(--campaign-paper),#fff);color:var(--campaign-ink)}
.campaign-hero__copy{position:relative;z-index:2;min-width:0}
.campaign-hero__kicker{margin:0 0 3px;color:var(--campaign-deep);font-size:6.5pt;font-weight:800;letter-spacing:.22em}
.campaign-hero__copy h2{margin:0 0 4px;color:var(--campaign-ink);font:500 22pt/1.04 Georgia,serif;letter-spacing:.01em}
.campaign-hero__copy>p:not(.campaign-hero__kicker){max-width:125mm;margin:0;color:var(--campaign-ink);font-size:8pt;line-height:1.3}
.campaign-hero__badge{display:inline-block;margin-top:6px;padding:3px 7px;border:1px solid var(--campaign-accent);color:var(--campaign-deep);font-size:6pt;font-weight:800;letter-spacing:.13em}
.campaign-hero__art{position:relative;z-index:1;min-height:24mm;display:grid;place-items:center;overflow:visible}
.campaign-hero__art::before{content:"";display:block;width:28mm;height:28mm;border:1px solid var(--campaign-accent);border-radius:50%;background:radial-gradient(circle,var(--campaign-accent) 0 3%,transparent 4% 48%,var(--campaign-accent) 49% 50%,transparent 51%);opacity:.23}
.campaign-hero__art::after{content:"";position:absolute;width:17mm;height:17mm;border:1px solid var(--campaign-accent);border-radius:50%;opacity:.42;transform:translate(9mm,-7mm)}
.campaign-hero__art span{position:absolute;z-index:2;color:var(--campaign-accent);font:400 43pt/1 Georgia,serif;text-shadow:0 2px 0 #ffffff55}
.campaign-hero__art i,.campaign-hero__art b{position:absolute;display:block;width:4mm;height:4mm;border-radius:50%;background:var(--campaign-accent);opacity:.45}
.campaign-hero__art i{transform:translate(-15mm,9mm)}
.campaign-hero__art b{transform:translate(15mm,10mm);width:2.5mm;height:2.5mm}
body.pdf-campaign-valentines .campaign-hero{background:radial-gradient(circle at 84% 18%,#ffffffbb 0 4%,transparent 4.5%),linear-gradient(120deg,#fff0f4,#f5d9e2 70%,#edc2d0);border-color:#c57991}
body.pdf-campaign-valentines .campaign-hero__art span::before{content:"♥"}
body.pdf-campaign-mothers-day .campaign-hero{background:radial-gradient(circle at 88% 22%,#ffffff 0 2%,transparent 2.5%),radial-gradient(circle at 78% 75%,#e7c5d0 0 5%,transparent 5.5%),linear-gradient(115deg,#fff8f7,#f4e1e6);border-color:#d1a2b0}
body.pdf-campaign-mothers-day .campaign-hero__art span::before{content:"✿"}
body.pdf-campaign-fathers-day .campaign-hero{background:linear-gradient(110deg,#eef3f8 0 68%,#d7e2ed 68% 70%,#f7fafc 70%);border-color:#8098b0}
body.pdf-campaign-fathers-day .campaign-hero__art span::before{content:"✦"}
body.pdf-campaign-agostinas .campaign-hero{background:repeating-conic-gradient(from 8deg at 85% 50%,#f6d7a8 0 8deg,#fff0d8 8deg 16deg);background-color:#fff0d8;border-color:#d29358}
body.pdf-campaign-agostinas .campaign-hero__art span::before{content:"☀"}
body.pdf-campaign-independence .campaign-hero{background:linear-gradient(180deg,#eaf1fa 0 22%,#fff 22% 78%,#eaf1fa 78%);border-color:#7593b8}
body.pdf-campaign-independence .campaign-hero__art span::before{content:"✦"}
body.pdf-campaign-halloween .campaign-hero{background:radial-gradient(circle at 83% 45%,#6f4b67 0 2%,transparent 2.5%),linear-gradient(120deg,#28202e,#3d2a3f);border-color:#a96b3f}
body.pdf-campaign-halloween .campaign-hero__copy h2,body.pdf-campaign-halloween .campaign-hero__copy>p:not(.campaign-hero__kicker){color:#fff0df}body.pdf-campaign-halloween .campaign-hero__kicker{color:#f0c18a}
body.pdf-campaign-halloween .campaign-hero__badge{color:#ffd39d;border-color:#b46b32}
body.pdf-campaign-halloween .campaign-hero__art span::before{content:"☾";color:#e2a45e}
body.pdf-campaign-black-november .campaign-hero{background:radial-gradient(circle at 86% 44%,#8d713d 0 1px,transparent 2px),linear-gradient(120deg,#211e1a,#393027);border-color:#b99a5d}
body.pdf-campaign-black-november .campaign-hero__copy h2,body.pdf-campaign-black-november .campaign-hero__copy>p:not(.campaign-hero__kicker){color:#fff5e3}body.pdf-campaign-black-november .campaign-hero__kicker{color:#e4c57e}
body.pdf-campaign-black-november .campaign-hero__badge{color:#f2d69b;border-color:#c5a15d}
body.pdf-campaign-black-november .campaign-hero__art span::before{content:"✦";color:#d8b66e}
body.pdf-campaign-christmas .campaign-hero{background:radial-gradient(circle at 82% 20%,#d2b66e 0 2px,transparent 3px),radial-gradient(circle at 92% 66%,#a84d43 0 3px,transparent 4px),linear-gradient(115deg,#edf5ef,#d7e8dc);border-color:#8aa995}
body.pdf-campaign-christmas .campaign-hero__art span::before{content:"✧";color:#b99550}
body.pdf-campaign-custom .campaign-hero{background:linear-gradient(120deg,#f8f2e8,#eee2d0);border-color:#b89a71}
body.pdf-campaign-custom .campaign-hero__art span::before{content:"✧"}
/* JB Clásica — estructura equilibrada y reconocible. */
body.pdf-template-classic .header{padding-bottom:8px;border-bottom:1px solid #d8c8b3}
body.pdf-template-classic .product-card{border-left:3px solid var(--pdf-accent);background:#fff}
/* Editorial — jerarquía de revista, líneas finas y fotografía con aire. */
body.pdf-template-editorial .header{display:grid;grid-template-columns:44px minmax(0,1fr) auto;align-items:end;gap:12px;padding:0 0 13px;border:0;border-bottom:1px solid #bfb3a4}
body.pdf-template-editorial .header-copy{padding-left:12px;border-left:1px solid var(--pdf-accent)}
body.pdf-template-editorial .eyebrow{letter-spacing:.25em}
body.pdf-template-editorial .section-title{border:0;color:#4f4438;text-transform:uppercase;letter-spacing:.16em;font:700 10pt Arial,sans-serif}
body.pdf-template-editorial .collection-intro{color:#4f4438}
body.pdf-template-editorial .product-card{border:0;border-bottom:1px solid #d8d0c6;padding:10px 2px;background:transparent}
body.pdf-template-editorial .product-visual{background:#f2eee8}
body.pdf-template-editorial .product-notes{grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}
body.pdf-template-editorial .product-notes div{display:block;border-left:1px solid #d9cfc3;padding-left:5px}
body.pdf-template-editorial .product-notes dt{display:block;margin-bottom:2px;color:#5f4b2f;text-transform:uppercase;letter-spacing:.08em;font-size:6pt}
/* Luxury — superficie oscura, marco dorado y contraste premium. */
body.pdf-template-luxury{background:#171411;color:#f7eddb}
body.pdf-template-luxury .page{background:transparent;color:#f7eddb}
body.pdf-template-luxury .header{background:#211d18;color:#fff7e8;padding:13px 15px;border:1px solid #9d7a43;border-bottom:3px solid #c5a15d}
body.pdf-template-luxury .header h1,body.pdf-template-luxury .date{color:#fff4df}
body.pdf-template-luxury .eyebrow,body.pdf-template-luxury .section-title,body.pdf-template-luxury .collection-title{color:#d3b16f}
body.pdf-template-luxury .section-title,body.pdf-template-luxury .collection-title{border-color:#8c6c3c}
body.pdf-template-luxury .intro,body.pdf-template-luxury .collection-intro{color:#cfc3ae}
body.pdf-template-luxury .product-card{background:#211d18;border:1px solid #8d7047;color:#f7eddb}
body.pdf-template-luxury .product-visual{background:#171411;border:1px solid #5f4b2f}
body.pdf-template-luxury .product-copy h2,body.pdf-template-luxury .product-notes dd,body.pdf-template-luxury .brand{color:#fff4df}
body.pdf-template-luxury .inspiration,body.pdf-template-luxury .product-notes dt,body.pdf-template-luxury .product-spec strong{color:#d8b978}
body.pdf-template-luxury .product-spec{background:#332a1e;border-color:#6e5735;color:#f6ebd8}
body.pdf-template-luxury .availability{background:#3c3021;color:#f0d49e}
body.pdf-template-luxury .availability.on-order{background:#493326;color:#f3c89d}body.pdf-template-luxury .availability.out-of-stock{background:#492b29;color:#f0b8b0}body.pdf-template-luxury .availability.unknown{background:#3c3021;color:#ded2ba}
body.pdf-template-luxury .price{color:#e3c27b}
body.pdf-template-luxury .footer{border-color:#6e5735;color:#cfc3ae}
body.pdf-template-luxury .footer strong,body.pdf-template-luxury .footer a{color:#e3c27b}body.pdf-template-luxury .footer-note{color:#cfc3ae}
body.pdf-template-luxury .whatsapp-action{background:#176b43}
/* Comercial — tarjetas con acento lateral y superficies suaves. */
body.pdf-template-modern .header{display:grid;grid-template-columns:52px minmax(0,1fr) auto;align-items:center;padding:12px;background:linear-gradient(105deg,#edf5f2,#fff);border-bottom:4px solid var(--pdf-accent)}
body.pdf-template-modern .product-card{background:#f2f7f5;border:0;border-left:5px solid var(--pdf-accent);border-radius:5px;padding:9px 11px}
body.pdf-template-modern .product-visual{background:#e6efeb;border-radius:4px}
body.pdf-template-modern .section-title{color:var(--campaign-deep);border-bottom:2px solid var(--pdf-accent);text-transform:uppercase;letter-spacing:.08em;font:700 11pt Arial,sans-serif}
body.pdf-template-modern .product-spec{border-color:#d2e1db;background:#e8f1ed}
body.pdf-template-modern .price{color:#28584f}
/* Minimalista — composición silenciosa, casi sin bordes ni ornamentos. */
body.pdf-template-minimal .header{display:grid;grid-template-columns:42px minmax(0,1fr) auto;align-items:end;gap:12px;padding:0 0 14px;border:0;border-bottom:1px solid #e5e5e5}
body.pdf-template-minimal .header-copy{padding-left:12px;border-left:1px solid #dedede}
body.pdf-template-minimal .eyebrow{color:#666;letter-spacing:.2em;font:700 6pt Arial,sans-serif}
body.pdf-template-minimal .header h1{color:#222;font:300 21pt/1.08 Arial,sans-serif;letter-spacing:-.035em}
body.pdf-template-minimal .date{color:#666;font:7pt Arial,sans-serif}
body.pdf-template-minimal .section-title,body.pdf-template-minimal .collection-title{border:0;color:#333;font:400 12pt Arial,sans-serif;letter-spacing:.12em;text-transform:uppercase}
body.pdf-template-minimal .collection-intro{color:#4f4438}
body.pdf-template-minimal .product-card{border:0;border-bottom:1px solid #ececec;padding:8px 0;background:#fff}
body.pdf-template-minimal .product-visual{background:#fafafa}
body.pdf-template-minimal .availability{background:#f4f4f4;color:#555;border-radius:0}
body.pdf-template-minimal .product-spec{background:#f7f7f7;border-color:#f0f0f0;color:#555;border-radius:0}
body.pdf-template-minimal .product-spec strong,body.pdf-template-minimal .product-notes dt{color:#555}
body.pdf-template-minimal .product-notes{font:7pt/1.3 Arial,sans-serif}
body.pdf-template-minimal .price{color:#222;font:700 11pt Arial,sans-serif}
body.pdf-template-minimal .footer{border-color:#ececec;color:#666}
/* Responsive/print rules preserve the campaign composition and A4 layout. */
@media screen and (max-width:600px){.campaign-hero{grid-template-columns:minmax(0,1fr) 25%;min-height:104px;padding:13px 14px;margin-bottom:14px}.campaign-hero__copy h2{font-size:18pt}.campaign-hero__copy>p:not(.campaign-hero__kicker){font-size:7pt}.campaign-hero__art span{font-size:31pt}}
@media print{.campaign-hero{min-height:27mm;margin:0 0 6mm;padding:5mm 7mm;break-inside:avoid;page-break-inside:avoid}.campaign-hero__copy h2{font-size:19pt}.campaign-hero__art{min-height:20mm}.campaign-hero__art::before{width:23mm;height:23mm}.campaign-hero__art span{font-size:36pt}}
`;

const clean = value => String(value ?? "").trim();
const availabilityOf = resolveCatalogAvailability;
const normalizeClassification = value => ["Original", "Inspiración", "Genérico"].includes(value) ? value : "";

export function filterCatalogProductsForPdf(products, categories, filters = {}) {
  const categoryList = Array.isArray(categories) ? categories : [];
  const categoryMap = new Map(categoryList.map(category => [String(category.id), category]));
  const availability = filters.availability || "both";
  const classification = filters.classification || "all";
  const productType = filters.productType || "all";
  const categoryId = filters.categoryId || "all";
  const typeSet = TYPE_GROUPS[productType];

  return (Array.isArray(products) ? products : [])
    .filter(product => {
      if (!isCatalogProductPublic(product)) return false;
      if (product.catalogCategoryId != null) {
        const category = categoryMap.get(String(product.catalogCategoryId));
        if (!category || category.isActive === false || category.is_active === false || category.active === false) return false;
      }
      if (availability !== "both" && availabilityOf(product) !== availability) return false;
      if (classification !== "all" && normalizeClassification(product.attributes?.classification) !== classification) return false;
      if (typeSet && !typeSet.has(product.productType)) return false;
      if (categoryId !== "all" && String(product.catalogCategoryId ?? product.categoryId ?? "") !== String(categoryId)) return false;
      return true;
    })
    .slice()
    .sort((a, b) =>
      Number(Boolean(b.isFeatured)) - Number(Boolean(a.isFeatured)) ||
      Number(a.sortOrder ?? 0) - Number(b.sortOrder ?? 0) ||
      String(a.name || "").localeCompare(String(b.name || ""), "es"),
    );
}

function formatMoney(product) {
  const raw = product?.prices || {};
  const entries = Array.isArray(raw)
    ? raw.filter(item => item && /^[A-Z]{3}$/u.test(String(item.currency || "")) && Number.isFinite(Number(item.amount)))
      .map(item => [item.currency, Number(item.amount)])
    : Object.entries(raw).filter(([currency, amount]) =>
      /^[A-Z]{3}$/u.test(currency) && Number.isFinite(Number(amount)),
    );
  if (!entries.length && product?.price?.currency && /^[A-Z]{3}$/u.test(product.price.currency) &&
      Number.isFinite(Number(product.price.amount))) {
    entries.push([product.price.currency, Number(product.price.amount)]);
  }
  return entries.map(([currency, amount]) =>
    formatCatalogPrice(amount, currency),
  ).join(" · ") || "Consultar";
}

function resolveDecantSource(product, allProducts) {
  const attributes = product?.attributes || {};
  const raw = clean(attributes.parentFragranceId || attributes.parentFragranceName ||
    attributes.sourceFragrance || attributes.perfumeOrigin);
  if (!raw) return "";
  const match = (Array.isArray(allProducts) ? allProducts : []).find(item =>
    [item.id, item.sku, item.slug].some(value => value != null && String(value) === raw),
  );
  if (match?.name) return String(match.name);
  // Never expose a UUID or an opaque database identifier in a customer-facing PDF.
  if (/^[0-9a-f]{8}-[0-9a-f-]{27,}$/iu.test(raw) || /^\d{6,}$/u.test(raw)) return "Consultar en tienda";
  return raw;
}

function productClassification(attributes) {
  const classification = normalizeClassification(attributes?.classification);
  if (!classification) return "";
  if (classification === "Original" && clean(attributes?.commercialFamily)) {
    return "Original · " + clean(attributes.commercialFamily);
  }
  return classification;
}

function productDetails(product, allProducts) {
  const attributes = product?.attributes || {};
  const details = [];
  const add = (label, value) => {
    const text = clean(value);
    if (text) details.push({ label, value: text });
  };
  const volume = attributes.volumeMl ?? attributes.contentMl;
  const isPerfume = PERFUME_TYPES.has(product?.productType);

  if (isPerfume) {
    const concentration = clean(attributes.concentration);
    add("Concentración", CONCENTRATION_LABELS[concentration] || concentration);
    if (volume !== null && volume !== undefined && clean(volume)) add("Contenido", clean(volume) + " ml");
    add("Público", attributes.audience);
  } else if (product?.productType === "body_mist") {
    if (volume !== null && volume !== undefined && clean(volume)) add("Contenido", clean(volume) + " ml");
    add("Público", attributes.audience);
    add("Aroma", attributes.aroma);
  } else if (product?.productType === "perfume_set") {
    add("Público", attributes.audience);
    add("Productos incluidos", attributes.contents);
    if (attributes.pieceCount !== null && attributes.pieceCount !== undefined && clean(attributes.pieceCount)) {
      add("Presentación", clean(attributes.pieceCount) + " piezas");
    }
  } else if (product?.productType === "decant") {
    if (volume !== null && volume !== undefined && clean(volume)) add("Contenido", clean(volume) + " ml");
    add("Perfume de origen", resolveDecantSource(product, allProducts));
  } else {
    if (volume !== null && volume !== undefined && clean(volume)) add("Contenido", clean(volume) + " ml");
    add("Público", attributes.audience);
  }
  return details;
}

function productNotes(product) {
  const attributes = product?.attributes || {};
  const notes = [
    { label: "Salida", value: formatOlfactoryNotes(attributes.topNotes) },
    { label: "Corazón", value: formatOlfactoryNotes(attributes.heartNotes) },
    { label: "Fondo", value: formatOlfactoryNotes(attributes.baseNotes) },
  ].filter(item => item.value);
  if (notes.length) return notes;
  const olfactoryNotes = formatOlfactoryNotes(attributes.olfactoryNotes);
  return olfactoryNotes ? [{ label: "Notas", value: olfactoryNotes }] : [];
}

function imageSource(item, resolver) {
  if (typeof resolver === "function") return clean(resolver(item));
  if (typeof item === "string") return item;
  return clean(item?.path || item?.image?.path);
}

function renderProduct(product, {
  allProducts, categories, imageUrl, contacts, publicUrl,
}) {
  const attributes = product.attributes || {};
  const image = (Array.isArray(product.images) ? product.images : [])
    .map(item => imageSource(item, imageUrl)).find(Boolean);
  const isInspiration = clean(attributes.classification) === "Inspiración";
  const inspirationName = isInspiration ? clean(attributes.inspiredBy) : "";
  const inspirationBrand = isInspiration ? clean(attributes.inspiredBrand) : "";
  const commercialBrand = !isInspiration ? clean(attributes.brand) : "";
  const availability = availabilityOf(product);
  const status = availability === "on_order" ? "Bajo pedido" : availability === "out_of_stock" ? "Agotado" : availability === "unknown" ? "Por confirmar" : "Disponible";
  const statusClass = availability === "on_order" ? "on-order" : availability === "out_of_stock" ? "out-of-stock" : availability === "unknown" ? "unknown" : "available";
  const details = productDetails(product, allProducts);
  const notes = productNotes(product);
  const visual = image
    ? '<img class="product-image" data-product-image-frame="true" src="' + escapeHtml(image) + '" alt="' + escapeHtml(product.name) + '" loading="eager" decoding="async">'
    : '<div class="product-placeholder">JB</div>';
  const detailMarkup = details.length
    ? '<div class="product-specs" aria-label="Características del producto">' + details.map(item =>
      '<span class="product-spec"><strong>' + escapeHtml(item.label) + '</strong> ' + escapeHtml(item.value) + '</span>',
    ).join("") + "</div>"
    : "";
  const notesMarkup = notes.length
    ? '<dl class="product-notes">' + notes.map(item =>
      '<div><dt>' + escapeHtml(item.label) + '</dt><dd>' + escapeHtml(item.value) + '</dd></div>',
    ).join("") + "</dl>"
    : "";
  const inspirationMarkup = inspirationName
    ? '<p class="inspiration"><strong>Inspirado en:</strong> ' + escapeHtml(inspirationName) + "</p>" +
      (inspirationBrand ? '<p class="brand"><strong>Marca de referencia:</strong> ' + escapeHtml(inspirationBrand) + "</p>" : "")
    : (commercialBrand ? '<p class="brand">' + escapeHtml(commercialBrand) + "</p>" : "");
  return '<article class="product-card"><div class="product-visual">' + visual + "</div>" +
    '<div class="product-copy">' +
    '<div class="product-title-row"><h2>' + escapeHtml(product.name) + '</h2><span class="availability ' + statusClass + '">' + status + "</span></div>" +
    inspirationMarkup + detailMarkup + notesMarkup +
    '<p class="price">' + escapeHtml(formatMoney(product)) + "</p>" +
    renderProductActions(product, contacts, publicUrl) + "</div></article>";
}

function buildProductAdvisorUrl(publicUrl, product) {
  const base = clean(publicUrl);
  if (!base) return "";
  try {
    const url = new URL(base);
    url.searchParams.set("asesoria", clean(product?.name));
    url.hash = "asesor";
    return url.href;
  } catch {
    return "";
  }
}

function renderProductActions(product, contacts, publicUrl) {
  const actions = [];
  const message = "Hola, Perfumería JB. Estoy interesado en " + clean(product?.name) +
    ". ¿Podrían brindarme más información?";
  for (const contact of Array.isArray(contacts) ? contacts : []) {
    const digits = contact.phone.replace(/\D/gu, "");
    const whatsappUrl = "https://wa.me/" + digits + "?text=" + encodeURIComponent(message);
    actions.push('<a class="product-action whatsapp-action whatsapp-' + escapeHtml(contact.carrier) +
      '" href="' + escapeHtml(whatsappUrl) +
      '" target="_blank" rel="noopener noreferrer">' + escapeHtml(contact.label) + '</a>');
  }
  const advisorUrl = buildProductAdvisorUrl(publicUrl, product);
  if (advisorUrl) {
    actions.push('<a class="product-action advisor-action" href="' + escapeHtml(advisorUrl) +
      '" target="_blank" rel="noopener noreferrer">Asesoría</a>');
  }
  return actions.length ? '<div class="product-actions">' + actions.join("") + "</div>" : "";
}

function formatContact(contact) {
  const phone = clean(contact?.phone);
  const digits = phone.replace(/\D/gu, "");
  if (!digits) return null;
  const rawLabel = clean(contact?.label);
  const normalizedLabel = rawLabel.normalize("NFD")
    .replace(/[\u0300-\u036f]/gu, "").toLocaleLowerCase("es");
  const carrier = /\bclaro\b/u.test(normalizedLabel) ? "claro"
    : /\btigo\b/u.test(normalizedLabel) ? "tigo" : "other";
  const label = carrier === "claro" ? "WhatsApp Claro"
    : carrier === "tigo" ? "WhatsApp Tigo"
    : "WhatsApp" + (rawLabel ? " " + rawLabel : "");
  return {
    label,
    carrier,
    phone,
    url: "https://wa.me/" + digits,
    primary: Boolean(contact.isPrimary ?? contact.is_primary),
  };
}

export function buildCatalogPdfHtml({
  products = [],
  categories = [],
  contacts = [],
  allProducts = products,
  imageUrl,
  logoUrl = "",
  publicUrl = "",
  coverImageUrl = "",
  dateLabel = new Date().toLocaleDateString("es-NI", { year: "numeric", month: "long", day: "numeric" }),
  filterDescription = "",
  design = {},
} = {}) {
  const contactList = (Array.isArray(contacts) ? contacts : [])
    .filter(contact => contact && (contact.showPublic ?? contact.show_public) !== false)
    .map(formatContact).filter(Boolean)
    .sort((a, b) => Number(b.primary) - Number(a.primary));
  const isInspirationProduct = product => clean(product?.attributes?.classification) === "Inspiración";
  const inspirationProducts = products.filter(isInspirationProduct);
  const standardProducts = products.filter(product => !isInspirationProduct(product));
  const renderGroups = items => [
    { key: "available", title: "Disponibles", products: items.filter(product => availabilityOf(product) === "available") },
    { key: "on_order", title: "Bajo pedido", products: items.filter(product => availabilityOf(product) === "on_order") },
    { key: "out_of_stock", title: "Agotados", products: items.filter(product => availabilityOf(product) === "out_of_stock") },
    { key: "unknown", title: "Por confirmar", products: items.filter(product => availabilityOf(product) === "unknown") },
  ].filter(group => group.products.length).map(group =>
    '<section class="catalog-section"><h2 class="section-title">' + group.title + '</h2>' +
    '<div class="grid">' + group.products.map(product => renderProduct(product, {
      allProducts, categories, imageUrl, contacts: contactList, publicUrl,
    })).join("") + "</div></section>",
  ).join("");
  const contactMarkup = contactList.length
    ? contactList.map(contact => '<a class="footer-whatsapp-link whatsapp-' + escapeHtml(contact.carrier) +
      '" href="' + escapeHtml(contact.url) + '" target="_blank" rel="noopener noreferrer">' +
      escapeHtml(contact.label) + " · " + escapeHtml(contact.phone) + "</a>").join("")
    : '<span>WhatsApp pendiente de configurar en Admin.</span>';
  const publicLink = clean(publicUrl)
    ? '<a class="catalog-link" href="' + escapeHtml(publicUrl) + '">' + escapeHtml(publicUrl) + "</a>"
    : "";
  const standardSections = renderGroups(standardProducts);
  const inspirationSections = inspirationProducts.length
    ? '<section class="inspiration-collection' + (standardProducts.length ? ' starts-new-page' : '') + '">' +
      '<h2 class="collection-title">Esencias de Inspiración JB</h2>' +
      '<p class="collection-intro">' + inspirationProducts.length + ' fragancias de inspiración disponibles en el catálogo.</p>' +
      renderGroups(inspirationProducts) + "</section>"
    : "";
  const sections = standardSections + inspirationSections;
  const safeLogo = clean(logoUrl)
    ? '<img class="logo" data-logo="true" src="' + escapeHtml(logoUrl) + '" alt="Perfumería JB">'
    : '<div class="logo-placeholder">JB</div>';
  const coverMarkup = clean(coverImageUrl)
    ? '<section class="pdf-cover" aria-label="Portada del catálogo"><img class="pdf-cover-image" data-cover="true" src="' + escapeHtml(coverImageUrl) + '" alt="Perfumería JB · Catálogo de fragancias de inspiración"></section>'
    : "";
  const pdfDesign = resolvePdfDesign(design);
  const campaignMarkup = pdfDesign.campaignId !== "none"
    ? '<section class="campaign-hero" aria-label="Edición ' + escapeHtml(pdfDesign.campaignName) + '">' +
      '<div class="campaign-hero__copy"><p class="campaign-hero__kicker">' + escapeHtml(pdfDesign.campaignKicker) + '</p>' +
      '<h2>' + escapeHtml(pdfDesign.campaignName) + '</h2><p>' + escapeHtml(pdfDesign.campaignSubtitle) + '</p>' +
      '<span class="campaign-hero__badge">' + escapeHtml(pdfDesign.campaignBadge) + '</span></div>' +
      '<div class="campaign-hero__art" aria-hidden="true"><span></span><i></i><b></b></div></section>'
    : "";


  return '<!doctype html><html lang="es"><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width,initial-scale=1"><title>Catálogo Perfumería JB</title><style>' +
    '@page{size:A4;margin:13mm}' + (coverMarkup ? '@page :first{margin:0}' : '') + '*{box-sizing:border-box}body{margin:0;color:#251e18;background:var(--pdf-paper,#fff);font:9pt/1.42 Arial,sans-serif}' +
    '.preview-toolbar{display:flex;align-items:center;justify-content:space-between;gap:12px;background:#251e18;color:#fff;padding:12px 16px;margin:-20px -20px 22px}' +
    '.preview-toolbar strong{font:500 13pt Georgia,serif}.preview-toolbar div{display:flex;gap:8px;flex-wrap:wrap}.preview-toolbar button{border:1px solid #d6c5ad;background:#fff;color:#251e18;padding:8px 12px;font:600 9pt Arial,sans-serif;cursor:pointer}.preview-toolbar button:disabled{opacity:.55;cursor:wait}' +
    '.pdf-cover{position:relative;z-index:1;width:210mm;height:297mm;margin:0 auto;overflow:hidden;background:#171411;break-after:page;page-break-after:always}.pdf-cover-image{display:block;width:100%;height:100%;object-fit:cover}.page{position:relative;z-index:1;max-width:900px;margin:0 auto}.product-actions{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}.product-action{display:inline-flex;align-items:center;justify-content:center;min-height:32px;padding:6px 11px;border:1px solid #9a7442;border-radius:999px;font-size:7.4pt;line-height:1.2;font-weight:700;text-decoration:none;white-space:nowrap}.whatsapp-action{background:linear-gradient(135deg,#1d7048,#155d3a);border-color:#176b43;color:#fff!important}.whatsapp-action.whatsapp-tigo{background:linear-gradient(135deg,#fff9ed,#efe3ca);border-color:#b49a6c;color:#59452a!important}.whatsapp-action.whatsapp-other{background:#f4f7f2;border-color:#a7b8a7;color:#254b35!important}.advisor-action{background:#f6f1e8;color:#76552e!important}.logo,.logo-placeholder{width:52px;height:52px;object-fit:contain;flex:0 0 52px}.logo-placeholder{display:grid;place-items:center;background:#f6f2ec;color:#9a7747;font:22pt Georgia,serif}.header-copy{flex:1;min-width:0}.eyebrow{margin:0 0 4px;color:#805d32;font-size:7pt;letter-spacing:.2em;font-weight:700}h1{margin:0;font:500 24pt/1.1 Georgia,serif}.date{color:#776d62;font-size:8pt;text-align:right;white-space:nowrap}' +
    '.intro{margin:0 0 14px;color:#70665c;font-size:8pt}.section-title{font:500 17pt Georgia,serif;color:#76552e;border-bottom:1px solid #b28b56;padding:0 0 6px;margin:17px 0 10px;break-after:avoid;page-break-after:avoid}.inspiration-collection.starts-new-page{break-before:page;page-break-before:always}.collection-title{font:500 20pt Georgia,serif;color:#76552e;border-bottom:2px solid #b28b56;padding:0 0 8px;margin:0 0 8px}.collection-intro{margin:0 0 12px;color:#70665c;font-size:8pt}.availability{display:inline-block;margin:2px 0 4px;padding:2px 6px;border-radius:3px;background:#f3eee6;color:#735a38;font-size:6.5pt;font-weight:700}.availability.on-order{background:#f3ece5;color:#8c6138}.availability.out-of-stock{background:#f3e8e7;color:#8b403a}.availability.unknown{background:#f2eee7;color:#705b3b}.grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}' +
    '.product-card{display:grid;grid-template-columns:32% minmax(0,1fr);gap:9px;border:1px solid #e8dfd4;padding:8px;break-inside:avoid;page-break-inside:avoid;min-width:0}.product-visual{min-width:0;min-height:116px;background:#f6f2ec;display:grid;place-items:center}.product-image,.product-placeholder{display:grid;width:100%;height:116px;object-fit:contain;place-items:center}.product-placeholder{font:23pt Georgia,serif;color:#805d32}' +
    '.product-copy{min-width:0;overflow-wrap:anywhere}.category{margin:0 0 3px;color:#805d32;font-size:6.5pt;letter-spacing:.1em;text-transform:uppercase}.classification{margin:0 0 3px;color:#5c4931;font-size:7pt;font-weight:700}h2{font:500 12.5pt/1.15 Georgia,serif;margin:0 0 3px}.brand{font-weight:700;font-size:7.5pt;margin:0 0 3px}.inspiration{font-size:7.5pt;color:#80613a;margin:3px 0}.description{font-size:7.5pt;color:#70665c;margin:4px 0}.details{display:grid;gap:2px;margin:5px 0 0;font-size:6.8pt;color:#655b51}.details div{display:flex;gap:4px;align-items:baseline}.details dt{font-weight:700;flex:0 0 auto}.details dd{margin:0;min-width:0}.price{font-size:11pt;font-weight:700;color:#76552e;margin:7px 0 0}' +
    '.footer{border-top:1px solid #e8dfd4;margin-top:18px;padding-top:9px;color:#72675d;font-size:7.5pt;display:grid;gap:6px}.footer strong{color:#76552e}.footer-contacts{display:flex;gap:8px 16px;flex-wrap:wrap}.footer a{color:#76552e;text-decoration:underline;overflow-wrap:anywhere}.footer-note{color:#72675d;font-size:7pt;margin:0}' +
    '@media screen{body{max-width:940px;margin:24px auto;padding:20px;background:var(--pdf-paper,#fff)}.page{background:transparent;padding:20px;box-shadow:0 8px 28px #00000012}}' +
    '@media print{body{background:#fff}.preview-toolbar{display:none!important}.pdf-cover{width:210mm;height:297mm;margin:0;break-after:page;page-break-after:always}.pdf-cover-image{width:100%;height:100%;object-fit:cover}.page{position:relative;z-index:1;max-width:none;margin:0;padding:0;background:transparent;box-shadow:none}.product-card{break-inside:avoid;page-break-inside:avoid}.section-title{break-after:avoid;page-break-after:avoid}.footer a{color:#251e18;text-decoration:none}.product-actions a{text-decoration:none!important}}' +
    'body.pdf-template-editorial .header{border-bottom:2px solid var(--pdf-accent);padding-bottom:10px}body.pdf-template-editorial h1,body.pdf-template-editorial .section-title{letter-spacing:.015em}' +
    'body.pdf-template-luxury .header{background:#171411;color:#fff8ee;padding:14px;border-bottom:3px solid var(--pdf-accent)}body.pdf-template-luxury .header h1{color:#fff8ee}body.pdf-template-luxury .eyebrow,body.pdf-template-luxury .section-title,body.pdf-template-luxury .price{color:var(--pdf-accent)}body.pdf-template-luxury .product-card{border-color:#c7ad87}' +
    'body.pdf-template-modern .header{border-bottom:4px solid var(--pdf-accent);padding-bottom:10px}body.pdf-template-modern .product-card{border:0;border-left:3px solid var(--pdf-accent);background:#fafafa}body.pdf-template-modern .section-title{color:var(--pdf-accent)}' +
    "/* Bloque 1 — fichas comerciales compactas, con fotografía y datos esenciales. */" +
    ".grid{grid-template-columns:minmax(0,1fr);gap:8px}" +
    ".product-card{grid-template-columns:minmax(108px,21%) minmax(0,1fr);gap:12px;padding:8px 10px;align-items:center}" +
    ".product-visual{min-height:112px;align-self:stretch}" +
    ".product-image,.product-placeholder{height:112px}" +
    ".product-copy{min-width:0;overflow-wrap:anywhere;word-break:normal}" +
    ".product-title-row{display:flex;align-items:flex-start;justify-content:space-between;gap:8px}" +
    ".product-copy h2{font-size:13pt;line-height:1.16;margin:0 0 4px;overflow-wrap:anywhere}" +
    ".availability{flex:0 0 auto;margin:0 0 3px;padding:2px 5px;font-size:6pt}" +
    ".inspiration,.brand{font-size:7.6pt;line-height:1.25;margin:3px 0;overflow-wrap:anywhere}" +
    ".inspiration strong,.brand strong{color:#79664f;font-weight:700}" +
    ".product-specs{display:flex;align-items:center;gap:4px;flex-wrap:wrap;margin:5px 0}" +
    ".product-spec{display:inline-flex;gap:3px;padding:3px 5px;border:1px solid #e9dfd1;border-radius:3px;background:#faf7f1;font-size:6.8pt;line-height:1.15}" +
    ".product-spec strong{color:#80643d;font-weight:700}" +
    ".product-notes{display:grid;gap:2px;margin:5px 0 0;font-size:7.2pt;line-height:1.25}" +
    ".product-notes div{display:grid;grid-template-columns:48px minmax(0,1fr);gap:5px;align-items:start}" +
    ".product-notes dt{color:#80643d;font-weight:700}" +
    ".product-notes dd{min-width:0;margin:0;overflow-wrap:anywhere}" +
    ".price{font-size:12pt;line-height:1.1;margin:6px 0 0;color:#76552e;font-weight:700}" +
    ".product-actions{gap:5px;margin-top:5px}" +
    ".product-action{padding:4px 8px;font-size:6.8pt}" +
    ".section-title,.collection-title{break-after:avoid;page-break-after:avoid}" +
    ".footer{break-inside:avoid;page-break-inside:avoid}" +
    "@media screen and (max-width:600px){body{box-sizing:border-box;width:100%;max-width:100%;margin:0 auto;padding:10px;overflow-x:hidden}.preview-toolbar{margin:0 0 14px;max-width:100%;flex-wrap:wrap}.preview-toolbar div{min-width:0}.pdf-cover{width:100%;height:auto;aspect-ratio:210/297}.page{width:100%;max-width:none;min-width:0;padding:12px}.grid{grid-template-columns:minmax(0,1fr);gap:8px}.product-card{grid-template-columns:minmax(100px,29%) minmax(0,1fr);gap:9px;padding:8px}.product-visual{min-height:108px}.product-image,.product-placeholder{height:108px}.product-copy h2{font-size:12pt}.product-notes{font-size:7pt}.product-notes div{grid-template-columns:44px minmax(0,1fr)}.product-action{padding:4px 7px}}" +
    "@media print{.grid{grid-template-columns:minmax(0,1fr);gap:7px}.product-card{grid-template-columns:minmax(108px,21%) minmax(0,1fr);gap:10px;padding:7px 9px;break-inside:avoid;page-break-inside:avoid}.product-visual,.product-image,.product-placeholder{min-height:106px;height:106px}.product-copy h2{font-size:12.5pt}.product-notes{font-size:7pt}.product-notes div{grid-template-columns:46px minmax(0,1fr)}.price{font-size:11pt}.product-actions{margin-top:4px}}" +
    '@page{size:A4;margin:7mm}@media print{.header{gap:8px;margin:0 0 6px}.logo,.logo-placeholder{width:46px;height:46px;flex-basis:46px}.eyebrow{margin-bottom:2px;font-size:7pt}h1{font-size:21pt;line-height:1.05}.date{font-size:7.5pt}.intro{margin:0 0 6px;font-size:8pt}.collection-title{font-size:17pt;padding-bottom:5px;margin:0 0 5px}.collection-intro{margin:0 0 6px;font-size:8pt}.section-title{font-size:14pt;padding-bottom:4px;margin:7px 0 5px}.grid{gap:6px}.product-card{grid-template-columns:minmax(102px,24%) minmax(0,1fr);gap:8px;padding:6px 7px}.product-visual,.product-image,.product-placeholder{min-height:96px;height:96px}.product-copy h2{font-size:13pt;margin:0 0 4px}.inspiration,.brand{font-size:8pt;line-height:1.2;margin:2px 0}.product-specs{gap:4px;margin:3px 0}.product-spec{font-size:7pt;padding:2px 4px;line-height:1.1}.product-notes{gap:1px;margin:3px 0 0;font-size:7.5pt;line-height:1.15}.product-notes div{grid-template-columns:42px minmax(0,1fr);gap:3px}.details{gap:1px;margin:3px 0 0;font-size:7pt}.price{font-size:12pt;margin:4px 0 0}.product-actions{gap:5px;margin-top:4px}.product-action{padding:4px 7px;font-size:7pt}.footer{margin-top:6px;padding-top:5px;font-size:7pt;gap:4px}}' +
    PDF_VARIANT_STYLES +
    "body.pdf-template-editorial .product-copy .inspiration{color:#674820}" +
    "/* Bloque 3 — fotografía proporcionada para vista previa e impresión A4. */" +
    ".product-card{grid-template-columns:minmax(50mm,34%) minmax(0,1fr);gap:10px;padding:6px 8px;align-items:center}" +
    ".product-visual{position:relative;display:block;min-width:0;width:100%;height:40mm;min-height:40mm;padding:0;border:0;overflow:hidden;background:#f4f0e9}" +
    ".product-image{position:absolute;inset:0;display:block;width:100%;height:100%;padding:0;border:0;object-fit:contain;object-position:center}" +
    ".product-image.is-subject-framed{padding:0!important;border:0!important}" +
    ".product-image:not(.is-subject-framed){object-position:center top;transform:scale(1.22);transform-origin:center 4%}" +
    ".product-placeholder{display:grid;width:100%;height:40mm;min-height:40mm;place-items:center;background:#f4f0e9}" +
    "@media screen and (max-width:600px){.product-card{grid-template-columns:minmax(108px,36%) minmax(0,1fr);gap:8px;padding:7px}.product-visual,.product-image,.product-placeholder{height:40mm;min-height:40mm}}" +
    "@media print{.product-card{grid-template-columns:minmax(50mm,34%) minmax(0,1fr);gap:9px;padding:6px 7px;break-inside:avoid;page-break-inside:avoid}.product-visual,.product-placeholder{height:40mm;min-height:40mm}.product-image{height:100%;min-height:0}.product-copy{min-width:0}.product-notes{font-size:7.3pt;line-height:1.16}}" +
    "/* Reutiliza el espacio restante antes de iniciar la colección de inspiración. */" +
    ".inspiration-collection.starts-new-page{break-before:auto;page-break-before:auto}" +
    "/* Keep the branded PDF footer compact so it does not spill onto a mostly blank A4 page. */" +
    "@media print{.footer{margin-top:2px;padding-top:3px;gap:2px;font-size:6pt;line-height:1.1}.footer-contacts{gap:2px 10px}.footer-note{font-size:6pt;line-height:1.1}}" +
    "/* Campaign art direction: stronger color, texture and emblem per season. */" +
    ".campaign-hero{min-height:47mm;padding:8mm 10mm;border:0;border-left:6px solid var(--campaign-accent);border-radius:3mm;background:linear-gradient(112deg,var(--campaign-paper) 0%,#fff 56%,var(--campaign-paper) 100%);box-shadow:inset 0 0 0 1px var(--campaign-accent),0 2px 8px #20170f12}" +
    ".campaign-hero__art{min-height:32mm}" +
    ".campaign-hero__art::before{width:34mm;height:34mm;border:2px solid var(--campaign-accent);background:radial-gradient(circle,var(--campaign-accent) 0 5%,transparent 6% 35%,var(--campaign-accent) 36% 38%,transparent 39% 57%,var(--campaign-accent) 58% 60%,transparent 61%);opacity:.42}" +
    ".campaign-hero__art::after{width:25mm;height:25mm;border:2px solid var(--campaign-accent);transform:translate(7mm,-5mm);opacity:.7}" +
    ".campaign-hero__art span{font-size:51pt;filter:drop-shadow(0 2px 2px #0002)}" +
    ".campaign-hero__badge{padding:4px 9px;border-width:1.5px;border-radius:999px;background:#ffffff70;font-size:6.3pt}" +
    "body.pdf-campaign-valentines .campaign-hero{background:radial-gradient(circle at 86% 25%,#fff 0 3%,transparent 3.5%),radial-gradient(circle at 78% 80%,#d77b96 0 7%,transparent 7.5%),linear-gradient(118deg,#fff0f4 0%,#f5cbd7 58%,#df9caf 100%);border-color:#b44765}" +
    "body.pdf-campaign-valentines .campaign-hero__art span::before{content:\"♥\";color:#b44765}" +
    "body.pdf-campaign-mothers-day .campaign-hero{background:radial-gradient(ellipse at 88% 20%,#e5b6c5 0 8%,transparent 8.5%),radial-gradient(ellipse at 78% 82%,#d69aaf 0 10%,transparent 10.5%),linear-gradient(120deg,#fff5f6,#f2dce4 65%,#e8c2d0);border-color:#aa788b}" +
    "body.pdf-campaign-mothers-day .campaign-hero__art span::before{content:\"✿\";color:#aa788b}" +
    "body.pdf-campaign-fathers-day .campaign-hero{background:linear-gradient(115deg,#eef4fa 0%,#d5e3f0 48%,#8eaac5 100%);border-color:#355d83;box-shadow:inset 0 0 0 1px #526f8b,0 2px 8px #203c5820}" +
    "body.pdf-campaign-fathers-day .campaign-hero__art::before{background:repeating-conic-gradient(from 0deg,#526f8b 0 8deg,#dbe7f2 8deg 16deg);border:4px solid #fff;opacity:.32}" +
    "body.pdf-campaign-fathers-day .campaign-hero__art span::before{content:\"✦\";color:#203c58}" +
    "body.pdf-campaign-agostinas .campaign-hero{background:repeating-conic-gradient(from 5deg at 86% 50%,#f4d39d 0 9deg,#fff0d8 9deg 18deg);border-color:#bd7137}" +
    "body.pdf-campaign-agostinas .campaign-hero__art span::before{content:\"☀\";color:#9a4e20}" +
    "body.pdf-campaign-independence .campaign-hero{background:linear-gradient(180deg,#28558a 0 18%,#fff 18% 82%,#28558a 82%);border-color:#28558a}" +
    "body.pdf-campaign-independence .campaign-hero__copy h2,body.pdf-campaign-independence .campaign-hero__copy>p:not(.campaign-hero__kicker){color:#203b5a}" +
    "body.pdf-campaign-independence .campaign-hero__art span::before{content:\"✦\";color:#28558a}" +
    "body.pdf-campaign-halloween .campaign-hero{background:radial-gradient(circle at 84% 45%,#87516f 0 3%,transparent 3.5%),linear-gradient(120deg,#28202e,#493049 65%,#6b3d36);border-color:#b46b32}" +
    "body.pdf-campaign-halloween .campaign-hero__copy h2,body.pdf-campaign-halloween .campaign-hero__copy>p:not(.campaign-hero__kicker){color:#fff0df}body.pdf-campaign-halloween .campaign-hero__kicker{color:#f0c18a}" +
    "body.pdf-campaign-halloween .campaign-hero__badge{color:#ffd39d;border-color:#b46b32;background:#38283b}body.pdf-campaign-halloween .campaign-hero__art span::before{content:\"☾\";color:#e2a45e}" +
    "body.pdf-campaign-black-november .campaign-hero{background:radial-gradient(circle at 84% 45%,#b28b56 0 2px,transparent 3px),linear-gradient(120deg,#211e1a,#423629 68%,#171411);border-color:#c5a15d}" +
    "body.pdf-campaign-black-november .campaign-hero__copy h2,body.pdf-campaign-black-november .campaign-hero__copy>p:not(.campaign-hero__kicker){color:#fff5e3}body.pdf-campaign-black-november .campaign-hero__kicker{color:#e4c57e}" +
    "body.pdf-campaign-black-november .campaign-hero__badge{color:#f2d69b;border-color:#c5a15d;background:#29231c}body.pdf-campaign-black-november .campaign-hero__art span::before{content:\"✦\";color:#d8b66e}" +
    "body.pdf-campaign-christmas .campaign-hero{background:radial-gradient(circle at 84% 25%,#c5a15d 0 3px,transparent 4px),radial-gradient(circle at 93% 74%,#a84d43 0 5px,transparent 6px),linear-gradient(115deg,#edf5ef,#c8dfd1 58%,#194637);border-color:#194637}" +
    "body.pdf-campaign-christmas .campaign-hero__art span::before{content:\"✧\";color:#c5a15d}" +
    "body.pdf-campaign-custom .campaign-hero{background:linear-gradient(120deg,#f8f2e8,#e8d6b8 58%,#c9aa7c);border-color:#9a7747}" +
    "body.pdf-campaign-custom .campaign-hero__art span::before{content:\"✧\";color:#9a7747}" +
    "@media print{.campaign-hero{min-height:43mm;padding:7mm 9mm}.campaign-hero__art{min-height:29mm}.campaign-hero__art span{font-size:46pt}}" +
    '</style></head><body class="pdf-template-' + pdfDesign.templateId + ' pdf-campaign-' + pdfDesign.campaignId + '" style="--pdf-accent:' + pdfDesign.accent + ';--pdf-paper:' + pdfDesign.paper + ';--campaign-accent:' + pdfDesign.campaignTheme.accent + ';--campaign-deep:' + pdfDesign.campaignTheme.deep + ';--campaign-paper:' + pdfDesign.campaignTheme.paper + ';--campaign-ink:' + pdfDesign.campaignTheme.ink + '">' + '<nav class="preview-toolbar"><strong>Vista previa · Catálogo Perfumería JB</strong><div><button id="print-catalog" type="button">Imprimir / Guardar PDF</button><button id="close-catalog" type="button">Cerrar</button></div></nav>' + coverMarkup +
    '<main class="page"><header class="header">' + safeLogo +
    '<div class="header-copy"><p class="eyebrow">' + escapeHtml(pdfDesign.campaignName || "SELECCIÓN JB") + '</p><h1>Catálogo de fragancias</h1></div>' +
    '<div class="date">' + escapeHtml(dateLabel) + "<br>" + products.length + (products.length === 1 ? " producto" : " productos") + '</div></header>' + campaignMarkup +
    '<p class="intro">Precios y disponibilidad sujetos a confirmación.</p>' +
    sections +
    '<footer class="footer"><strong>Perfumería JB · Esencia que te define</strong>' +
    (publicLink ? '<div>Catálogo público: ' + publicLink + "</div>" : "") +
    '<div class="footer-contacts">' + contactMarkup + "</div>" +
    '<p class="footer-note">Las fotografías y descripciones son referenciales. Consultá la disponibilidad y el precio antes de confirmar tu pedido.</p>' +
    "</footer></main></body></html>";
}
