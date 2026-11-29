import { resolvePdfDesign } from "./campaign-templates.js";

const PUBLIC_STATUSES = new Set(["active", "published"]);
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
  body_spray: "Body spray",
  perfume_set: "Set de perfumes",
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
const clean = value => String(value ?? "").trim();
const availabilityOf = product => ["on_order", "bajo pedido"].includes(String(product?.attributes?.availability ?? "").toLocaleLowerCase("es")) ? "on_order" : "available";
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
      if (!product || !PUBLIC_STATUSES.has(product.status)) return false;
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
    new Intl.NumberFormat("es-NI", { style: "currency", currency }).format(Number(amount)),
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
    { label: "Salida", value: clean(attributes.topNotes) },
    { label: "Corazón", value: clean(attributes.heartNotes) },
    { label: "Fondo", value: clean(attributes.baseNotes) },
  ].filter(item => item.value);
  if (notes.length) return notes;
  const olfactoryNotes = clean(attributes.olfactoryNotes);
  return olfactoryNotes ? [{ label: "Notas", value: olfactoryNotes }] : [];
}

function imageSource(item, resolver) {
  if (typeof resolver === "function") return clean(resolver(item));
  if (typeof item === "string") return item;
  return clean(item?.path || item?.image?.path);
}

function renderProduct(product, {
  allProducts, categories, imageUrl, primaryContact, publicUrl,
}) {
  const attributes = product.attributes || {};
  const image = (Array.isArray(product.images) ? product.images : [])
    .map(item => imageSource(item, imageUrl)).find(Boolean);
  const isInspiration = clean(attributes.classification) === "Inspiración";
  const inspirationName = isInspiration ? clean(attributes.inspiredBy) : "";
  const inspirationBrand = isInspiration ? clean(attributes.inspiredBrand) : "";
  const commercialBrand = !isInspiration ? clean(attributes.brand) : "";
  const availability = availabilityOf(product);
  const status = availability === "on_order" ? "Bajo pedido" : "Disponible";
  const statusClass = availability === "on_order" ? "on-order" : "available";
  const details = productDetails(product, allProducts);
  const notes = productNotes(product);
  const visual = image
    ? '<img class="product-image" src="' + escapeHtml(image) + '" alt="' + escapeHtml(product.name) + '">'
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
    renderProductActions(product, primaryContact, publicUrl) + "</div></article>";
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

function renderProductActions(product, primaryContact, publicUrl) {
  const actions = [];
  if (primaryContact) {
    const digits = primaryContact.phone.replace(/\D/gu, "");
    const message = "Hola, Perfumería JB. Estoy interesado en " + clean(product?.name) +
      ". ¿Podrían brindarme más información?";
    const whatsappUrl = "https://wa.me/" + digits + "?text=" + encodeURIComponent(message);
    actions.push('<a class="product-action whatsapp-action" href="' + escapeHtml(whatsappUrl) +
      '" target="_blank" rel="noopener noreferrer">WhatsApp</a>');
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
  const label = clean(contact.label) || "WhatsApp";
  return {
    label,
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
  watermarkUrl = "",
  coverImageUrl = "",
  dateLabel = new Date().toLocaleDateString("es-NI", { year: "numeric", month: "long", day: "numeric" }),
  filterDescription = "",
  design = {},
} = {}) {
  const isInspirationProduct = product => clean(product?.attributes?.classification) === "Inspiración";
  const inspirationProducts = products.filter(isInspirationProduct);
  const standardProducts = products.filter(product => !isInspirationProduct(product));
  const renderGroups = items => [
    { key: "available", title: "Disponibles", products: items.filter(product => availabilityOf(product) === "available") },
    { key: "on_order", title: "Bajo pedido", products: items.filter(product => availabilityOf(product) === "on_order") },
  ].filter(group => group.products.length).map(group =>
    '<section class="catalog-section"><h2 class="section-title">' + group.title + '</h2>' +
    '<div class="grid">' + group.products.map(product => renderProduct(product, {
      allProducts, categories, imageUrl, primaryContact, publicUrl,
    })).join("") + "</div></section>",
  ).join("");
  const contactList = (Array.isArray(contacts) ? contacts : [])
    .filter(contact => contact && (contact.showPublic ?? contact.show_public) !== false)
    .map(formatContact).filter(Boolean)
    .sort((a, b) => Number(b.primary) - Number(a.primary));
  const primaryContact = contactList.find(contact => contact.primary) || contactList[0] || null;
  const contactMarkup = primaryContact
    ? '<a href="' + escapeHtml(primaryContact.url) + '">' +
      escapeHtml(primaryContact.label) + " · " + escapeHtml(primaryContact.phone) + "</a>"
    : '<span>WhatsApp principal pendiente de configurar en Admin.</span>';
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
  const hasWatermarkVisual = pdfDesign.watermark.enabled && pdfDesign.watermark.includeLogo && clean(watermarkUrl);
  const watermarkLogoCount = pdfDesign.watermark.position === "tile" ? 6 : 1;
  const watermarkMarkup = hasWatermarkVisual
    ? '<div class="watermark watermark--' + pdfDesign.watermark.position + '" style="--watermark-opacity:' + pdfDesign.watermark.opacity + ';--watermark-size:' + pdfDesign.watermark.size + '%" aria-hidden="true">' +
      Array.from({ length: watermarkLogoCount }, () => '<img data-watermark="true" src="' + escapeHtml(watermarkUrl) + '" alt="">').join("") +
      '</div>'
    : "";

  return '<!doctype html><html lang="es"><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width,initial-scale=1"><title>Catálogo Perfumería JB</title><style>' +
    '@page{size:A4;margin:13mm}' + (coverMarkup ? '@page :first{margin:0}' : '') + '*{box-sizing:border-box}body{margin:0;color:#251e18;background:#fff;font:9pt/1.42 Arial,sans-serif}' +
    '.preview-toolbar{display:flex;align-items:center;justify-content:space-between;gap:12px;background:#251e18;color:#fff;padding:12px 16px;margin:-20px -20px 22px}' +
    '.preview-toolbar strong{font:500 13pt Georgia,serif}.preview-toolbar div{display:flex;gap:8px;flex-wrap:wrap}.preview-toolbar button{border:1px solid #d6c5ad;background:#fff;color:#251e18;padding:8px 12px;font:600 9pt Arial,sans-serif;cursor:pointer}' +
    '.pdf-cover{position:relative;z-index:1;width:210mm;height:297mm;margin:0 auto;overflow:hidden;background:#171411;break-after:page;page-break-after:always}.pdf-cover-image{display:block;width:100%;height:100%;object-fit:cover}.page{position:relative;z-index:1;max-width:900px;margin:0 auto}.watermark{position:fixed;inset:0;z-index:0;display:flex;align-items:center;justify-content:center;gap:18px;pointer-events:none;opacity:var(--watermark-opacity,.1);overflow:hidden}.watermark img{display:block;width:min(var(--watermark-size,60%),560px);height:auto;max-height:82vh;object-fit:contain}.watermark--diagonal{transform:rotate(-28deg)}.watermark--tile{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));align-content:center;justify-items:center;gap:28px;transform:rotate(-25deg)}.watermark--tile img{width:min(25%,260px);max-height:42vh}.product-actions{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}.product-action{display:inline-block;padding:5px 9px;border:1px solid #b28b56;border-radius:3px;font-size:7pt;font-weight:700;text-decoration:none}.whatsapp-action{background:#176b43;border-color:#176b43;color:#fff!important}.advisor-action{background:#f6f1e8;color:#76552e!important}.logo,.logo-placeholder{width:52px;height:52px;object-fit:contain;flex:0 0 52px}.logo-placeholder{display:grid;place-items:center;background:#f6f2ec;color:#9a7747;font:22pt Georgia,serif}.header-copy{flex:1;min-width:0}.eyebrow{margin:0 0 4px;color:#9a7747;font-size:7pt;letter-spacing:.2em;font-weight:700}h1{margin:0;font:500 24pt/1.1 Georgia,serif}.date{color:#776d62;font-size:8pt;text-align:right;white-space:nowrap}' +
    '.intro{margin:0 0 14px;color:#70665c;font-size:8pt}.section-title{font:500 17pt Georgia,serif;color:#76552e;border-bottom:1px solid #b28b56;padding:0 0 6px;margin:17px 0 10px;break-after:avoid;page-break-after:avoid}.inspiration-collection.starts-new-page{break-before:page;page-break-before:always}.collection-title{font:500 20pt Georgia,serif;color:#76552e;border-bottom:2px solid #b28b56;padding:0 0 8px;margin:0 0 8px}.collection-intro{margin:0 0 12px;color:#70665c;font-size:8pt}.availability{display:inline-block;margin:2px 0 4px;padding:2px 6px;border-radius:3px;background:#f3eee6;color:#735a38;font-size:6.5pt;font-weight:700}.availability.on-order{background:#f3ece5;color:#8c6138}.grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}' +
    '.product-card{display:grid;grid-template-columns:32% minmax(0,1fr);gap:9px;border:1px solid #e8dfd4;padding:8px;break-inside:avoid;page-break-inside:avoid;min-width:0}.product-visual{min-width:0;min-height:116px;background:#f6f2ec;display:grid;place-items:center}.product-image,.product-placeholder{display:grid;width:100%;height:116px;object-fit:contain;place-items:center}.product-placeholder{font:23pt Georgia,serif;color:#9a7747}' +
    '.product-copy{min-width:0;overflow-wrap:anywhere}.category{margin:0 0 3px;color:#9a7747;font-size:6.5pt;letter-spacing:.1em;text-transform:uppercase}.classification{margin:0 0 3px;color:#5c4931;font-size:7pt;font-weight:700}h2{font:500 12.5pt/1.15 Georgia,serif;margin:0 0 3px}.brand{font-weight:700;font-size:7.5pt;margin:0 0 3px}.inspiration{font-size:7.5pt;color:#80613a;margin:3px 0}.description{font-size:7.5pt;color:#70665c;margin:4px 0}.details{display:grid;gap:2px;margin:5px 0 0;font-size:6.8pt;color:#655b51}.details div{display:flex;gap:4px;align-items:baseline}.details dt{font-weight:700;flex:0 0 auto}.details dd{margin:0;min-width:0}.price{font-size:11pt;font-weight:700;color:#76552e;margin:7px 0 0}' +
    '.footer{border-top:1px solid #e8dfd4;margin-top:18px;padding-top:9px;color:#81766b;font-size:7.5pt;display:grid;gap:6px}.footer strong{color:#76552e}.footer-contacts{display:flex;gap:8px 16px;flex-wrap:wrap}.footer a{color:#76552e;text-decoration:underline;overflow-wrap:anywhere}.footer-note{color:#81766b;font-size:7pt;margin:0}' +
    '@media screen{body{max-width:940px;margin:24px auto;padding:20px;background:#f5f1eb}.page{background:#fff;padding:20px;box-shadow:0 8px 28px #00000012}}' +
    '@media print{body{background:#fff}.preview-toolbar{display:none!important}.pdf-cover{width:210mm;height:297mm;margin:0;break-after:page;page-break-after:always}.pdf-cover-image{width:100%;height:100%;object-fit:cover}.watermark{position:fixed;inset:0;z-index:0}.watermark--diagonal{transform:rotate(-28deg)}.watermark--tile{transform:rotate(-25deg)}.page{position:relative;z-index:1;max-width:none;margin:0;padding:0;background:transparent;box-shadow:none}.product-card{break-inside:avoid;page-break-inside:avoid}.section-title{break-after:avoid;page-break-after:avoid}.footer a{color:#251e18;text-decoration:none}.product-actions a{text-decoration:none!important}}' +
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
    '@page{size:A4;margin:10mm}@media print{.header{gap:8px;margin:0 0 8px}.logo,.logo-placeholder{width:42px;height:42px;flex-basis:42px}.eyebrow{margin-bottom:2px;font-size:6pt}h1{font-size:20pt;line-height:1.05}.date{font-size:7pt}.intro{margin:0 0 7px;font-size:7pt}.collection-title{font-size:16pt;padding-bottom:5px;margin:0 0 5px}.collection-intro{margin:0 0 6px;font-size:7pt}.section-title{font-size:13pt;padding-bottom:3px;margin:8px 0 5px}.grid{gap:5px}.product-card{grid-template-columns:minmax(90px,17%) minmax(0,1fr);gap:8px;padding:5px 7px}.product-visual,.product-image,.product-placeholder{min-height:82px;height:82px}.product-copy h2{font-size:12pt;margin:0 0 3px}.inspiration,.brand{font-size:7pt;line-height:1.15;margin:2px 0}.product-specs{gap:3px;margin:3px 0}.product-spec{font-size:6.2pt;padding:2px 4px;line-height:1.1}.product-notes{gap:1px;margin:3px 0 0;font-size:6.8pt;line-height:1.15}.product-notes div{grid-template-columns:42px minmax(0,1fr);gap:3px}.price{font-size:10.5pt;margin:4px 0 0}.product-actions{gap:4px;margin-top:3px}.product-action{padding:3px 6px;font-size:6.2pt}.footer{margin-top:8px;padding-top:5px;font-size:6.5pt;gap:4px}}' +
    '</style></head><body class="pdf-template-' + pdfDesign.templateId + '" style="--pdf-accent:' + pdfDesign.accent + ';--pdf-paper:' + pdfDesign.paper + '">' + watermarkMarkup + '<nav class="preview-toolbar"><strong>Vista previa · Catálogo Perfumería JB</strong><div><button id="print-catalog" type="button">Imprimir / Guardar PDF</button><button id="close-catalog" type="button">Cerrar</button></div></nav>' + coverMarkup +
    '<main class="page"><header class="header">' + safeLogo +
    '<div class="header-copy"><p class="eyebrow">' + escapeHtml(pdfDesign.campaignName || "SELECCIÓN JB") + '</p><h1>Catálogo de fragancias</h1></div>' +
    '<div class="date">' + escapeHtml(dateLabel) + "<br>" + products.length + (products.length === 1 ? " producto" : " productos") + '</div></header>' +
    '<p class="intro">Precios y disponibilidad sujetos a confirmación.</p>' +
    sections +
    '<footer class="footer"><strong>Perfumería JB · Esencia que te define</strong>' +
    (publicLink ? '<div>Catálogo público: ' + publicLink + "</div>" : "") +
    '<div class="footer-contacts">' + contactMarkup + "</div>" +
    '<p class="footer-note">Las fotografías y descripciones son referenciales. Consultá la disponibilidad y el precio antes de confirmar tu pedido.</p>' +
    "</footer></main></body></html>";
}
