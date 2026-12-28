import { getPrimaryAromaticScene } from "./aromatic-visual-themes.mjs?v=20261214-aromatic-scenes-v1";
import { formatOlfactoryNotes } from "./olfactory-notes.js?v=20261205-olfactory-notes-v1";

const PUBLIC_COMMERCIAL_LINE_IDS = new Set([
  "essences-privees",
  "maison-jb-signature",
  "fragancias",
]);

function dispatchAnalyticsEvent(detail) {
  if (typeof window === "undefined" || typeof window.dispatchEvent !== "function" ||
      typeof CustomEvent !== "function") return;
  window.dispatchEvent(new CustomEvent("jb:analytics-track", { detail }));
}

export function normalizeProductAudience(value) {
  const normalized = String(value ?? "").normalize("NFD")
    .replace(/[\u0300-\u036f]/gu, "").toLocaleLowerCase("es").trim();
  if (["dama", "mujer", "femenino", "femenina", "women", "woman"].includes(normalized)) return "Mujer";
  if (["caballero", "hombre", "masculino", "masculina", "men", "man"].includes(normalized)) return "Hombre";
  if (["unisex", "neutro", "neutral"].includes(normalized)) return "Unisex";
  return "";
}

export function formatProductAudienceLabel(value) {
  const audience = normalizeProductAudience(value);
  if (audience === "Mujer") return "Dama";
  if (audience === "Hombre") return "Caballero";
  return audience;
}

export function initializeProductDetailPage(dependencies) {
  const {
    $,
    request,
    escapeHtml,
    priceText,
    publicImageUrl,
    getInspirationLabel,
    getCatalogCategoryLabel,
    getAvailabilityPresentation,
    buildProductInquiryMessage,
    attributeLabels,
    safeWhatsAppContactUrl,
    getCatalogProducts,
    onAddToOrder,
    shareProduct,
    frameProductImages,
    onOpenProduct,
    onBackToCatalog = () => {},
    customerAccountUi = null,
  } = dependencies;

  function whatsappCarrier(contact) {
    const label = String(contact?.label ?? "").normalize("NFD")
      .replace(/[\u0300-\u036f]/gu, "").toLocaleLowerCase("es");
    if (/\bclaro\b/u.test(label)) return { key: "claro", label: "WhatsApp Claro" };
    if (/\btigo\b/u.test(label)) return { key: "tigo", label: "WhatsApp Tigo" };
    const fallback = String(contact?.label ?? "").trim();
    return { key: "other", label: "WhatsApp" + (fallback ? " " + fallback : "") };
  }

  function relatedProductMarkup(product) {
    const normalize = value => String(value ?? "").normalize("NFD")
      .replace(/[\\u0300-\\u036f]/gu, "").toLocaleLowerCase("es").trim();
    const sourceTags = new Set((Array.isArray(product.tags) ? product.tags : [])
      .map(tag => normalize(tag)).filter(Boolean));
    const sourceCategory = normalize(product.categoryName);
    const sourceType = normalize(product.productType);
    const sourceBrand = normalize(product.attributes?.brand);
    const sourceAudience = normalizeProductAudience(product.attributes?.audience);
    const catalogProducts = getCatalogProducts();
    const candidates = catalogProducts
      .filter(item => item && item.slug && item.slug !== product.slug)
      .map(item => {
        const attrs = item.attributes || {};
        const itemTags = (Array.isArray(item.tags) ? item.tags : []).map(tag => normalize(tag)).filter(Boolean);
        const sameCategory = Boolean(sourceCategory && normalize(item.categoryName) === sourceCategory);
        const sameType = Boolean(sourceType && normalize(item.productType) === sourceType);
        const sameBrand = Boolean(sourceBrand && normalize(attrs.brand) === sourceBrand);
        const itemAudience = normalizeProductAudience(attrs.audience);
        const sameAudience = Boolean(sourceAudience && itemAudience && sourceAudience === itemAudience);
        const sharedTags = itemTags.filter(tag => sourceTags.has(tag)).length;
        const score = (sameCategory ? 4 : 0) + (sameType ? 2 : 0) +
          (sameBrand ? 1 : 0) + (sameAudience ? 1 : 0) + sharedTags * 2;
        return { item, score };
      })
      .filter(entry => entry.score > 0)
      .sort((a, b) => b.score - a.score || String(a.item.name).localeCompare(String(b.item.name), "es"))
      .slice(0, 4);
    if (!candidates.length) return "";
    return '<section class="related-products" aria-labelledby="related-products-title">' +
      '<div class="related-products-heading"><p class="eyebrow">DESCUBRÍ MÁS</p><h2 id="related-products-title">Productos relacionados</h2></div>' +
      '<div class="related-product-grid">' + candidates.map(({ item }) => {
        const cover = (item.images || []).map(image => publicImageUrl(image, "card")).find(Boolean);
        const image = cover
          ? '<img class="related-product-backdrop" src="' + escapeHtml(cover) + '" alt="" aria-hidden="true" width="480" height="480" loading="lazy" decoding="async">' +
            '<img class="related-product-product" src="' + escapeHtml(cover) + '" alt="" width="480" height="480" loading="lazy" decoding="async">'
          : '<span class="related-product-placeholder" aria-hidden="true">Imagen no disponible</span>';
        const audience = normalizeProductAudience(item.attributes?.audience);
        const audienceLabel = formatProductAudienceLabel(audience);
        const audienceMarkup = audience
          ? '<span class="related-product-audience" data-audience="' + audience.toLocaleLowerCase("es") + '">' + escapeHtml(audienceLabel) + '</span>'
          : "";
        const category = getCatalogCategoryLabel(item.categoryName ?? "") || String(item.categoryName ?? "").trim();
        const categoryMarkup = category
          ? '<span class="related-product-category">' + escapeHtml(category) + '</span>'
          : "";
        return '<button class="related-product-card" type="button" data-related-product="' + escapeHtml(item.slug) + '">' +
          '<span class="related-product-image">' + image + '</span>' +
          '<span class="related-product-copy"><strong>' + escapeHtml(item.name) + '</strong>' + audienceMarkup + categoryMarkup + '<span>' + escapeHtml(priceText(item)) + '</span></span>' +
        '</button>';
      }).join("") + '</div></section>';
  }

  let renderSequence = 0;

  async function render(slug, { signal } = {}) {
    const requestId = ++renderSequence;
    const isCurrent = () => requestId === renderSequence && !signal?.aborted;
    const detail = $("#product-detail");
    if (!detail) return false;

    detail.setAttribute?.("aria-busy", "true");
    detail.innerHTML =
      '<div class="product-detail-skeleton" aria-hidden="true">' +
        '<div class="product-detail-skeleton__media"><div class="product-detail-skeleton__image"></div>' +
          '<div class="product-detail-skeleton__thumbs"><i></i><i></i><i></i></div></div>' +
        '<div class="product-detail-skeleton__summary"><div class="product-detail-skeleton__line product-detail-detail-wide"></div>' +
          '<div class="product-detail-skeleton__line product-detail-detail-short"></div>' +
          '<div class="product-detail-skeleton__line product-detail-detail-price"></div>' +
          '<div class="product-detail-skeleton__line"></div><div class="product-detail-skeleton__line"></div>' +
          '<div class="product-detail-skeleton__line product-detail-detail-medium"></div></div>' +
      '</div><p class="sr-only" role="status" aria-live="polite">Cargando información del producto…</p>';

    try {
      const data = await request("/api/catalog/" + encodeURIComponent(slug) + "?locale=es", { signal });
      if (!isCurrent()) return false;
      const product = data.product;
      dispatchAnalyticsEvent({ type: "product_view", productId: product.id });
      const productAttributes = product.attributes || {};
      const commercialLine = PUBLIC_COMMERCIAL_LINE_IDS.has(product.commercialLine?.id)
        ? product.commercialLine
        : null;
      const inspiration = getInspirationLabel(productAttributes);
      const availability = getAvailabilityPresentation(product.availability);
      const inquiryMessage = buildProductInquiryMessage({
        name: product.name,
        price: priceText(product),
        availability: product.availability,
      });
      const noteGroups = [
        ["topNotes", "Salida"],
        ["heartNotes", "Corazón"],
        ["baseNotes", "Fondo"],
      ].map(([key, label]) => ({
        label,
        value: formatOlfactoryNotes(productAttributes[key]),
      })).filter(item => item.value);
      if (!noteGroups.length) {
        const legacyNotes = formatOlfactoryNotes(productAttributes.olfactoryNotes);
        if (legacyNotes) noteGroups.push({ label: "Notas", value: legacyNotes });
      }
      const attributes = Object.entries(productAttributes).filter(([key, value]) =>
        value !== null && value !== "" && !(Array.isArray(value) && value.length === 0) &&
        !["classification","commercialFamily","inspiredBy","inspiredBrand"].includes(key) &&
        !["topNotes","heartNotes","baseNotes","olfactoryNotes"].includes(key))
        .map(([key, value]) => {
          if (key === "audience") return [key, formatProductAudienceLabel(value)];
          if (Array.isArray(value)) return [key, value.join(", ")];
          if (typeof value === "boolean") return [key, value ? "Sí" : "No"];
          const text = String(value).trim();
          const isVolumeAttribute = key === "volumeMl" || key === "contentMl";
          return [key, isVolumeAttribute && /^\d+(?:[.,]\d+)?$/u.test(text) ? text + " ml" : text];
        });
      const publicContacts = (Array.isArray(product.contacts) ? product.contacts : [])
        .filter(contact => contact && (contact.showPublic ?? contact.show_public) !== false)
        .map(contact => ({
          contact,
          url: safeWhatsAppContactUrl(contact, inquiryMessage),
          primary: Boolean(contact.isPrimary ?? contact.is_primary),
        }))
        .filter(item => item.url)
        .sort((a, b) => Number(b.primary) - Number(a.primary));
      const contactMarkup = publicContacts.map(({ contact, url }) => {
        const carrier = whatsappCarrier(contact);
        const label = publicContacts.length === 1 ? "Consultar por WhatsApp" : carrier.label;
        return '<a class="product-whatsapp-button whatsapp-' + carrier.key + '" data-contact-channel="' + carrier.key + '" data-product-id="' + escapeHtml(product.id) + '" href="' +
          escapeHtml(url) + '" target="_blank" rel="noopener noreferrer">' +
          escapeHtml(label) + ' ↗</a>';
      }).join("");
      const tags = Array.isArray(product.tags)
        ? product.tags.map(tag => String(tag ?? "").trim()).filter(Boolean).slice(0, 8)
        : [];
      const tagMarkup = tags.length
        ? '<div class="product-detail-tags" aria-label="Etiquetas del producto">' +
          tags.map(tag => '<span>' + escapeHtml(tag) + '</span>').join("") + '</div>'
        : "";
      const imageRoleLabel=role=>role==="primary"?"Fotografía principal":role==="ambient"?"Fotografía ambiental":"Fotografía adicional";
      const roleOrder={primary:0,ambient:1,gallery:2};
      const imageEntries=(product.images||[]).map((image,index)=>({
        src:publicImageUrl(image),
        thumbnail:publicImageUrl(image,"thumb"),
        role:["primary","ambient","gallery"].includes(image?.role)?image.role:(index===0?"primary":index===1?"ambient":"gallery")
      })).filter(entry=>entry.src).sort((a,b)=>(roleOrder[a.role]??2)-(roleOrder[b.role]??2));
      const images=imageEntries.map(entry=>entry.src);
      const firstImageAlt=product.name+" · foto 1";
      const aromaticScene=getPrimaryAromaticScene(productAttributes);
      const gallery = images.length
        ? '<div class="detail-gallery' + (images.length === 1 ? ' detail-gallery-single' : '') + '">' +
          '<button id="product-main-image-open" class="detail-gallery-main detail-image-frame" type="button" data-image-preview="' + escapeHtml(images[0]) + '" data-aromatic-scene="' + aromaticScene + '" data-image-alt="' + escapeHtml(firstImageAlt) + '" aria-label="Ampliar fotografía de ' + escapeHtml(firstImageAlt) + '">' +
            '<img id="product-main-image" data-product-image-frame src="' + escapeHtml(images[0]) + '" alt="' + escapeHtml(firstImageAlt) + '" width="900" height="1200" fetchpriority="high">' +
          '</button>' +
          (images.length > 1
            ? '<div class="detail-gallery-thumbnails" role="group" aria-label="Fotografías de ' + escapeHtml(product.name) + '">' +
              images.map((src,index)=>'<button class="detail-gallery-thumb'+(index===0?' is-active':'')+'" type="button" data-product-image-index="'+index+'" aria-label="Ver '+escapeHtml(imageRoleLabel(imageEntries[index]?.role||"gallery"))+'" aria-pressed="'+(index===0?'true':'false')+'"><img src="'+escapeHtml(imageEntries[index]?.thumbnail || src)+'" alt="" width="180" height="180" loading="lazy" decoding="async"><span>'+escapeHtml(imageRoleLabel(imageEntries[index]?.role||"gallery"))+'</span></button>').join("") +
            '</div>' : "") +
        '</div>'
        : '<div class="detail-gallery detail-gallery-empty" role="img" aria-label="Fotografía del producto no disponible"><span>Imagen no disponible</span></div>';
      const notesMarkup = noteGroups.length
        ? '<section class="product-olfactory-notes" aria-labelledby="product-notes-title"><h2 id="product-notes-title">Notas olfativas</h2><div class="product-olfactory-note-grid">' +
          noteGroups.map(item => '<div class="product-olfactory-note"><span>' + item.label + '</span><p>' + escapeHtml(item.value) + '</p></div>').join("") +
        '</div></section>'
        : "";
      const relatedMarkup = relatedProductMarkup(product);
      $("#product-detail").innerHTML =
        '<div class="product-detail-layout">' +
          '<div class="product-detail-media">' + gallery + '</div>' +
          '<section class="product-detail-summary" aria-label="Información del producto">' +
            '<p class="eyebrow">' + escapeHtml(getCatalogCategoryLabel(product.categoryName) || "Producto") + '</p>' +
            '<h1 id="product-page-title" class="detail-title">' + escapeHtml(product.name) + '</h1>' +
            '<div class="product-detail-badges" role="group" aria-label="Clasificación y disponibilidad">' +
              (commercialLine
                ? '<p class="product-inspiration detail-product-inspiration product-detail-commercial-line" data-commercial-line="' +
                  escapeHtml(commercialLine.id) + '">' + escapeHtml(commercialLine.name || "") + '</p>'
                : "") +
              (product.attributes?.commercialFamily ? '<p class="product-inspiration detail-product-inspiration">' + escapeHtml(product.attributes.commercialFamily) + '</p>' : "") +
              (inspiration ? '<p class="product-inspiration detail-product-inspiration">' + escapeHtml(inspiration) + '</p>' : "") +
              '<p class="product-availability product-detail-availability" data-availability="' + availability.key + '">' + availability.label + '</p>' +
            '</div>' +
            (Number.isSafeInteger(product.availableQuantity)
              ? '<p class="product-stock-quantity" role="status">Disponibles: <strong>' + product.availableQuantity + '</strong> ' + (product.availableQuantity === 1 ? 'unidad' : 'unidades') + '</p>'
              : availability.key === "on-order"
                ? '<p class="product-stock-quantity product-stock-note">Bajo pedido: las existencias inmediatas no aplican. Confirmaremos disponibilidad al gestionar tu solicitud.</p>'
                : "") +
            '<p class="product-detail-price">' + escapeHtml(priceText(product)) + '</p>' +
            (product.description ? '<p class="product-detail-description">' + escapeHtml(product.description) + '</p>' : "") +
            tagMarkup + notesMarkup +
            (attributes.length
              ? '<dl class="detail-attributes">' + attributes.map(([key, value]) =>
                '<div><dt>' + escapeHtml(attributeLabels[key] || key.replace(/[A-Z]/gu, c => " " + c).replace(/^./u, c => c.toUpperCase())) + '</dt><dd>' + escapeHtml(value) + '</dd></div>'
              ).join("") + '</dl>'
              : "") +
            '<div class="product-detail-actions">' +
              '<button id="add-product-to-order" class="button button-dark" type="button" ' + (availability.key === "out-of-stock" ? "disabled" : "") + '>' + (availability.key === "out-of-stock" ? "Agotado" : "Añadir al pedido") + '</button>' +
              '<button id="share-product-link" class="button button-dark" type="button">Compartir producto</button>' +
              (contactMarkup ? '<div class="product-whatsapp-actions" role="group" aria-label="Contactar por WhatsApp">' + contactMarkup + '</div>' : "") +
            '</div>' +
            '<p id="product-share-status" class="product-share-status" role="status" aria-live="polite"></p>' +
          '</section>' +
        '</div>' + relatedMarkup;

      void customerAccountUi?.mountProduct(product, $("#product-detail"));
      $("#add-product-to-order")?.addEventListener("click", () => onAddToOrder(product));
      $("#share-product-link")?.addEventListener("click", () => {
        void shareProduct(product.slug, product.name);
      });
      $("#product-detail").querySelectorAll("[data-product-image-index]").forEach(button => {
        button.addEventListener("click", () => {
          const index = Number(button.dataset.productImageIndex);
          const image = $("#product-main-image");
          if (!Number.isInteger(index) || !images[index] || !image) return;
          image.src = images[index];
          image.alt=product.name+" · foto "+(index+1);
          const previewButton = $("#product-main-image-open");
          if (previewButton) {
            previewButton.setAttribute("data-image-preview", images[index]);
            previewButton.setAttribute("data-image-alt", image.alt);
            previewButton.setAttribute("aria-label", "Ampliar fotografía de " + image.alt);
          }
          $("#product-detail").querySelectorAll("[data-product-image-index]").forEach(thumb => {
            const active = thumb === button;
            thumb.classList.toggle("is-active", active);
            thumb.setAttribute("aria-pressed", active ? "true" : "false");
          });
          frameProductImages($("#product-detail"));
        });
      });
      $("#product-detail").querySelectorAll("[data-related-product]").forEach(button => {
        button.addEventListener("click", () => {
          const slug = button.dataset.relatedProduct;
          const related = getCatalogProducts().find(item => item?.slug === slug);
          if (related?.id) {
            dispatchAnalyticsEvent({ type: "product_click", productId: related.id });
          }
          void onOpenProduct(slug);
        });
      });
      frameProductImages(detail);
      if (!isCurrent()) return false;
      detail.removeAttribute?.("aria-busy");
      return true;
    } catch (error) {
      if (!isCurrent() || error?.name === "AbortError") return false;
      detail.removeAttribute?.("aria-busy");
      detail.innerHTML =
        '<section class="product-detail-state product-detail-error" role="alert">' +
          '<p>' + escapeHtml(error?.message || "No se pudo cargar el producto.") + '</p>' +
          '<button class="button button-outline" type="button" data-product-detail-back>Volver al catálogo</button>' +
        '</section>';
      detail.querySelector?.("[data-product-detail-back]")?.addEventListener("click", () => onBackToCatalog());
      return false;
    }
  }

  return { render };
}
