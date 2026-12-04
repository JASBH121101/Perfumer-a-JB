export function initializeProductDetailPage(dependencies) {
  const {
    $,
    request,
    escapeHtml,
    priceText,
    publicImageUrl,
    getInspirationLabel,
    getAvailabilityPresentation,
    buildProductInquiryMessage,
    attributeLabels,
    safeWhatsAppContactUrl,
    getCatalogProducts,
    onAddToOrder,
    openAdvisorDialog,
    copyShareText,
    shareProduct,
    buildProductShareUrl,
    frameProductImages,
    onOpenProduct,
  } = dependencies;

  function relatedProductMarkup(product) {
    const sourceTags = new Set((Array.isArray(product.tags) ? product.tags : []).map(tag => String(tag).trim().toLowerCase()).filter(Boolean));
    const sourceFamily = String(product.attributes?.olfactoryFamily || "").trim().toLowerCase();
    const catalogProducts = getCatalogProducts();
    const candidates = catalogProducts
      .filter(item => item && item.slug && item.slug !== product.slug)
      .map(item => {
        const attrs = item.attributes || {};
        const itemTags = (Array.isArray(item.tags) ? item.tags : []).map(tag => String(tag).trim().toLowerCase()).filter(Boolean);
        const sameCategory = Boolean(
          (product.catalogCategoryId && item.catalogCategoryId && product.catalogCategoryId === item.catalogCategoryId) ||
          (product.categoryName && item.categoryName && product.categoryName === item.categoryName)
        );
        const sameFamily = Boolean(sourceFamily && String(attrs.olfactoryFamily || "").trim().toLowerCase() === sourceFamily);
        const sharedTags = itemTags.filter(tag => sourceTags.has(tag)).length;
        const score = (sameFamily ? 3 : 0) + (sameCategory ? 2 : 0) + sharedTags;
        return { item, score };
      })
      .filter(entry => entry.score > 0)
      .sort((a, b) => b.score - a.score || String(a.item.name).localeCompare(String(b.item.name)))
      .slice(0, 4);
    if (!candidates.length) return "";
    return '<section class="related-products" aria-labelledby="related-products-title">' +
      '<div class="related-products-heading"><p class="eyebrow">SELECCIÓN JB</p><h2 id="related-products-title">También puede interesarte</h2></div>' +
      '<div class="related-product-grid">' + candidates.map(({ item }) => {
        const cover = (item.images || []).map(publicImageUrl).find(Boolean);
        const image = cover
          ? '<img src="' + escapeHtml(cover) + '" alt="" width="480" height="480" loading="lazy">'
          : '<span class="related-product-placeholder" aria-hidden="true">JB</span>';
        return '<button class="related-product-card" type="button" data-related-product="' + escapeHtml(item.slug) + '">' +
          '<span class="related-product-image">' + image + '</span>' +
          '<span class="related-product-copy"><strong>' + escapeHtml(item.name) + '</strong><span>' + escapeHtml(priceText(item)) + '</span></span>' +
        '</button>';
      }).join("") + '</div></section>';
  }

  async function render(slug) {
    try {
      const data = await request("/api/catalog/" + encodeURIComponent(slug) + "?locale=es");
      const product = data.product;
      const productAttributes = product.attributes || {};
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
        value: typeof productAttributes[key] === "string" ? productAttributes[key].trim() : "",
      })).filter(item => item.value);
      const attributes = Object.entries(productAttributes).filter(([key, value]) =>
        value !== null && value !== "" && !Array.isArray(value) &&
        !["classification","commercialFamily","inspiredBy","inspiredBrand"].includes(key) &&
        !["topNotes","heartNotes","baseNotes"].includes(key));
      const contacts = (Array.isArray(product.contacts) ? product.contacts : [])
        .filter(contact => contact && contact.showPublic !== false && safeWhatsAppContactUrl(contact, inquiryMessage));
      const primaryContact = contacts.find(contact => contact.isPrimary) || contacts[0] || null;
      const secondaryContacts = contacts.filter(contact => contact !== primaryContact);
      const primaryWhatsAppUrl = primaryContact ? safeWhatsAppContactUrl(primaryContact, inquiryMessage) : "";
      const primaryPhone = primaryContact ? String(primaryContact.phone || "").replace(/\\D/gu, "") : "";
      const contactMarkup = (primaryWhatsAppUrl
        ? '<a class="button button-light product-primary-whatsapp" href="' + escapeHtml(primaryWhatsAppUrl) + '" target="_blank" rel="noopener noreferrer">Consultar por WhatsApp ↗</a>'
        : "") +
        (primaryPhone
          ? '<a class="product-call-link" href="tel:+' + escapeHtml(primaryPhone) + '">¿No usás WhatsApp? Llamar a ' + escapeHtml(primaryContact.label || "Perfumería JB") + '</a>'
          : "") +
        (secondaryContacts.length
          ? '<details class="product-alternate-contacts"><summary>Ver otro número de contacto</summary><div>' +
            secondaryContacts.map(contact => {
              const phone = String(contact.phone || "").replace(/\\D/gu, "");
              const url = safeWhatsAppContactUrl(contact, inquiryMessage);
              return '<a href="' + escapeHtml(url) + '" target="_blank" rel="noopener noreferrer">WhatsApp · ' + escapeHtml(contact.label || "Alternativo") + ' ↗</a>' +
                (phone ? '<a href="tel:+' + escapeHtml(phone) + '">Llamar · ' + escapeHtml(contact.label || "Alternativo") + '</a>' : "");
            }).join("") +
          '</div></details>'
          : "");
      const tags = Array.isArray(product.tags)
        ? product.tags.map(tag => String(tag ?? "").trim()).filter(Boolean).slice(0, 8)
        : [];
      const tagMarkup = tags.length
        ? '<div class="product-detail-tags" aria-label="Etiquetas del producto">' +
          tags.map(tag => '<span>' + escapeHtml(tag) + '</span>').join("") + '</div>'
        : "";
      const images = (product.images || []).map(publicImageUrl).filter(Boolean);
      const gallery = images.length
        ? '<div class="detail-gallery">' +
          '<figure class="detail-gallery-main detail-image-frame"><img id="product-main-image" data-product-image-frame src="' + escapeHtml(images[0]) + '" alt="' + escapeHtml(product.name + " · foto 1") + '" width="1200" height="1200" fetchpriority="high"></figure>' +
          (images.length > 1
            ? '<div class="detail-gallery-thumbnails" role="group" aria-label="Fotografías de ' + escapeHtml(product.name) + '">' +
              images.map((src, index) => '<button class="detail-gallery-thumb' + (index === 0 ? ' is-active' : '') + '" type="button" data-product-image-index="' + index + '" aria-label="Ver foto ' + (index + 1) + '" aria-pressed="' + (index === 0 ? 'true' : 'false') + '"><img src="' + escapeHtml(src) + '" alt="" width="180" height="180" loading="lazy"></button>').join("") +
            '</div>' : "") +
        '</div>'
        : '<div class="detail-gallery detail-gallery-empty" role="img" aria-label="Fotografía del perfume no disponible"><span>PERFUMERÍA JB</span></div>';
      const notesMarkup = noteGroups.length
        ? '<section class="product-olfactory-notes" aria-labelledby="product-notes-title"><h2 id="product-notes-title">Notas olfativas</h2><div class="product-olfactory-note-grid">' +
          noteGroups.map(item => '<div class="product-olfactory-note"><span>' + item.label + '</span><p>' + escapeHtml(item.value) + '</p></div>').join("") +
        '</div></section>'
        : "";
      const relatedMarkup = relatedProductMarkup(product);
      $("#product-detail").innerHTML =
        '<div class="product-detail-layout">' +
          '<div class="product-detail-media">' + gallery + '</div>' +
          '<section class="product-detail-summary" aria-label="Información del perfume">' +
            '<p class="eyebrow">' + escapeHtml(product.categoryName || "Fragancia") + '</p>' +
            '<h1 id="product-page-title" class="detail-title">' + escapeHtml(product.name) + '</h1>' +
            (product.attributes?.commercialFamily ? '<p class="product-inspiration detail-product-inspiration">' + escapeHtml(product.attributes.commercialFamily) + '</p>' : "") +
            (inspiration ? '<p class="product-inspiration detail-product-inspiration">' + escapeHtml(inspiration) + '</p>' : "") +
            '<p class="product-availability product-detail-availability" data-availability="' + availability.key + '">' + availability.label + '</p>' +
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
              '<button id="product-advisor-action" class="button button-outline" type="button">Solicitar asesoría</button>' +
              '<button id="copy-product-link" class="button button-outline" type="button">Copiar enlace</button>' +
              '<button id="share-product-link" class="button button-dark" type="button">Compartir producto</button>' +
              contactMarkup +
            '</div>' +
            '<p id="product-share-status" class="product-share-status" role="status" aria-live="polite"></p>' +
          '</section>' +
        '</div>' + relatedMarkup;

      $("#add-product-to-order")?.addEventListener("click", () => onAddToOrder(product));
      $("#product-advisor-action")?.addEventListener("click", openAdvisorDialog);
      $("#copy-product-link")?.addEventListener("click", async () => {
        const url = buildProductShareUrl(product.slug);
        const copied = await copyShareText(url);
        const status = $("#product-share-status");
        if (status) status.textContent = copied ? "Enlace del producto copiado." : "No se pudo copiar el enlace.";
      });
      $("#share-product-link")?.addEventListener("click", () => {
        void shareProduct(product.slug, product.name);
      });
      $("#product-detail").querySelectorAll("[data-product-image-index]").forEach(button => {
        button.addEventListener("click", () => {
          const index = Number(button.dataset.productImageIndex);
          const image = $("#product-main-image");
          if (!Number.isInteger(index) || !images[index] || !image) return;
          image.src = images[index];
          image.alt = product.name + " · foto " + (index + 1);
          $("#product-detail").querySelectorAll("[data-product-image-index]").forEach(thumb => {
            const active = thumb === button;
            thumb.classList.toggle("is-active", active);
            thumb.setAttribute("aria-pressed", active ? "true" : "false");
          });
          frameProductImages($("#product-detail"));
        });
      });
      $("#product-detail").querySelectorAll("[data-related-product]").forEach(button => {
        button.addEventListener("click", () => void onOpenProduct(button.dataset.relatedProduct));
      });
      frameProductImages($("#product-detail"));
    } catch (error) {
      const detail = $("#product-detail");
      if (detail) detail.innerHTML = '<p class="product-detail-error" role="alert">' + escapeHtml(error.message || "No se pudo cargar el producto.") + '</p>';
    }
  }

  return { render };
}
