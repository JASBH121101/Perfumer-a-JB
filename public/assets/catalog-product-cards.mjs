export function renderCatalogProductCards({
  grid,
  products = [],
  getAvailabilityPresentation,
  getInspirationLabel,
  publicImageUrl,
  priceText,
  contacts = [],
  buildProductInquiryMessage,
  safeWhatsAppContactUrl,
  onOpenProduct,
  frameProductImages,
  onRendered,
} = {}) {
  if (!grid) return;
  const primaryContact = contacts
    .filter(contact => contact && (contact.showPublic ?? contact.show_public) !== false)
    .map(contact => ({
      ...contact,
      digits: String(contact.phone || "").replace(/\D/gu, ""),
      primary: Boolean(contact.isPrimary ?? contact.is_primary),
    }))
    .filter(contact => contact.digits.length >= 8 && contact.digits.length <= 15)
    .sort((a, b) => Number(b.primary) - Number(a.primary))[0] || null;
  const fragment = document.createDocumentFragment();
  if (!products.length) {
    const empty = document.createElement("div");
    empty.className = "empty-state";
    empty.textContent = "No encontramos productos con esos filtros.";
    fragment.append(empty);
    grid.replaceChildren(fragment);
    onRendered?.();
    return;
  }

  for (const product of products) {
    const inspiration = getInspirationLabel(product.attributes || {});
    const availability = getAvailabilityPresentation(product.availability);
    const cover = (product.images || []).map(publicImageUrl).find(Boolean);
    const article = document.createElement("article");
    article.className = "product-card";

    const openButton = document.createElement("button");
    openButton.className = "product-open";
    openButton.type = "button";
    openButton.dataset.product = String(product.slug || "");
    openButton.addEventListener("click", () => onOpenProduct?.(openButton.dataset.product));

    const visual = document.createElement("div");
    visual.className = cover ? "product-visual has-image" : "product-visual";
    if (cover) {
      visual.dataset.productImageFrame = "";
      const image = document.createElement("img");
      image.dataset.productImageFrame = "";
      image.src = cover;
      image.alt = String(product.name || "Fotografía del perfume");
      image.width = 1000;
      image.height = 1000;
      image.loading = "lazy";
      visual.append(image);
    } else {
      visual.setAttribute("aria-hidden", "true");
    }

    const info = document.createElement("div");
    info.className = "product-info";

    const kind = document.createElement("div");
    kind.className = "product-kind";
    kind.textContent = String(product.categoryName || "Perfume / Fragancia");

    const category = document.createElement("div");
    category.className = "product-category";
    category.textContent = String(product.attributes?.brand || product.productType || "Fragancia");

    const title = document.createElement("h3");
    title.textContent = String(product.name || "");

    info.append(kind, category, title);
    if (inspiration) {
      const inspirationLabel = document.createElement("p");
      inspirationLabel.className = "product-inspiration";
      inspirationLabel.textContent = inspiration;
      info.append(inspirationLabel);
    }

    const availabilityLabel = document.createElement("span");
    availabilityLabel.className = "product-availability";
    availabilityLabel.dataset.availability = availability.key;
    availabilityLabel.textContent = availability.label;
    info.append(availabilityLabel);

    const bottom = document.createElement("div");
    bottom.className = "product-bottom";
    const price = document.createElement("span");
    price.className = "product-price";
    price.textContent = priceText(product);
    const detailsLabel = document.createElement("span");
    detailsLabel.className = "text-link";
    detailsLabel.textContent = "Ver detalles ↗";
    bottom.append(price, detailsLabel);
    info.append(bottom);

    openButton.append(visual, info);
    article.append(openButton);

    const inquiryMessage = buildProductInquiryMessage({
      name: product.name,
      price: priceText(product),
      availability: product.availability,
    });
    const whatsappUrl = primaryContact
      ? safeWhatsAppContactUrl(primaryContact, inquiryMessage)
      : null;
    if (whatsappUrl) {
      const whatsappLink = document.createElement("a");
      whatsappLink.className = "product-whatsapp-cta";
      whatsappLink.href = whatsappUrl;
      whatsappLink.target = "_blank";
      whatsappLink.rel = "noopener noreferrer";
      whatsappLink.setAttribute("aria-label", "Consultar " + String(product.name || "este perfume") + " por WhatsApp");
      const actionLabel = document.createElement("span");
      actionLabel.textContent = "Consultar por WhatsApp";
      const arrow = document.createElement("span");
      arrow.setAttribute("aria-hidden", "true");
      arrow.textContent = "↗";
      whatsappLink.append(actionLabel, arrow);
      article.append(whatsappLink);
    }
    fragment.append(article);
  }

  grid.replaceChildren(fragment);
  frameProductImages?.(grid);
  onRendered?.();
}
