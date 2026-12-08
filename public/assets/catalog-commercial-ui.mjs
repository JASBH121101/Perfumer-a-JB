import { buildCatalogOrderWhatsAppUrl } from "./catalog-commercial.mjs?v=20261203-commercial-order-block5-v1";

export function initializeCatalogCommercialUI({
  $,
  getBrandName = () => "JB",
  escapeHtml,
  priceText,
  getAvailabilityPresentation,
  buildProductUrl,
  onProductAdded = () => {},
} = {}) {
  let publicContacts = [];
  let orderCart = [];
  let orderDialogScrollLock = null;

  function lockOrderDialogBackground() {
    if (orderDialogScrollLock || typeof document === "undefined") return;
    const body = document.body;
    const root = document.documentElement;
    if (!body || !root) return;
    const properties = ["position", "top", "left", "right", "width", "overflow", "paddingRight"];
    const bodyStyles = Object.fromEntries(properties.map(property => [property, body.style[property]]));
    const rootOverflow = root.style.overflow;
    const scrollX = window.scrollX || window.pageXOffset || 0;
    const scrollY = window.scrollY || window.pageYOffset || 0;
    orderDialogScrollLock = { bodyStyles, rootOverflow, scrollX, scrollY };
    const scrollbarWidth = Math.max(0, window.innerWidth - root.clientWidth);
    body.style.position = "fixed";
    body.style.top = "-" + scrollY + "px";
    body.style.left = "-" + scrollX + "px";
    body.style.right = "0";
    body.style.width = "100%";
    body.style.overflow = "hidden";
    if (scrollbarWidth > 0) {
      const currentPadding = Number.parseFloat(window.getComputedStyle(body).paddingRight) || 0;
      body.style.paddingRight = (currentPadding + scrollbarWidth) + "px";
    }
    root.style.overflow = "hidden";
  }

  function unlockOrderDialogBackground() {
    if (!orderDialogScrollLock || typeof document === "undefined") return;
    const body = document.body;
    const root = document.documentElement;
    const locked = orderDialogScrollLock;
    orderDialogScrollLock = null;
    if (!body || !root) return;
    for (const [property, value] of Object.entries(locked.bodyStyles)) {
      body.style[property] = value;
    }
    root.style.overflow = locked.rootOverflow;
    window.scrollTo(locked.scrollX, locked.scrollY);
  }

  const setStatus = message => {
    const status = $("#catalog-commercial-status");
    if (status) status.textContent = String(message || "");
  };

  function resolveMaxOrderQuantity(product) {
    const rawLimit = Number(product?.maxOrderQuantity);
    if (Number.isSafeInteger(rawLimit) && rawLimit >= 0) return Math.min(20, rawLimit);
    return getAvailabilityPresentation(product?.availability).key === "out-of-stock" ? 0 : 20;
  }

  function syncProductInventory(products) {
    const refreshed = new Map((Array.isArray(products) ? products : [])
      .filter(product => product && typeof product.slug === "string")
      .map(product => [product.slug, product]));
    if (!refreshed.size || !orderCart.length) return;
    const removedNames = [];
    orderCart = orderCart.flatMap(item => {
      const product = refreshed.get(item.slug);
      if (!product) return [item];
      const maxQuantity = resolveMaxOrderQuantity(product);
      if (maxQuantity < 1 || getAvailabilityPresentation(product.availability).key === "out-of-stock") {
        removedNames.push(item.name);
        return [];
      }
      return [{
        ...item,
        availability: product.availability,
        price: priceText(product),
        maxQuantity,
        quantity: Math.min(item.quantity, maxQuantity),
      }];
    });
    if (removedNames.length) {
      setStatus("Actualizamos el inventario y retiramos del pedido los productos sin existencias: " + removedNames.join(", ") + ".");
    }
    renderOrderCart();
  }

  function getPrimaryPublicWhatsAppContact() {
    const candidates = (Array.isArray(publicContacts) ? publicContacts : [])
      .filter(contact => contact && (contact.showPublic ?? contact.show_public) !== false)
      .map(contact => ({
        ...contact,
        digits: String(contact.phone || "").replace(/\D/gu, ""),
        primary: Boolean(contact.isPrimary ?? contact.is_primary),
      }))
      .filter(contact => contact.digits.length >= 8 && contact.digits.length <= 15)
      .sort((a, b) => Number(b.primary) - Number(a.primary));
    return candidates[0] || null;
  }

  function renderOrderCart() {
    const host = $("#order-cart-items");
    const count = orderCart.reduce((sum, item) => sum + item.quantity, 0);
    const openButton = $("#open-order-dialog");
    const sendButton = $("#send-order-whatsapp");
    const clearButton = $("#clear-order-cart");
    if (openButton) openButton.textContent = "Mi pedido (" + count + ")";
    if (clearButton) clearButton.hidden = orderCart.length === 0;
    if (!host) return;
    if (!orderCart.length) {
      host.innerHTML = '<p class="order-cart-empty">Todavía no agregaste fragancias. Abrí un producto y seleccioná “Añadir al pedido”.</p>';
      if (sendButton) sendButton.hidden = true;
      return;
    }
    host.innerHTML = orderCart.map(item => {
      const availability = getAvailabilityPresentation(item.availability);
      return '<article class="order-cart-row">' +
        '<div class="order-cart-copy"><strong>' + escapeHtml(item.name) + '</strong>' +
        '<span>' + escapeHtml(item.price) + ' · ' + escapeHtml(availability.label) + '</span></div>' +
        '<label class="order-cart-quantity">Cantidad<input type="number" min="1" max="' + (item.maxQuantity ?? 20) + '" step="1" inputmode="numeric" value="' + item.quantity + '" data-order-quantity="' + escapeHtml(item.slug) + '"></label>' +
        '<button class="order-cart-remove" type="button" data-remove-order-item="' + escapeHtml(item.slug) + '">Quitar</button>' +
        '</article>';
    }).join("");

    const contact = getPrimaryPublicWhatsAppContact();
    if (sendButton) {
      if (contact) {
        sendButton.dataset.contactChannel = String(contact.label || "").toLowerCase().includes("claro") ? "claro" :
          String(contact.label || "").toLowerCase().includes("tigo") ? "tigo" : "otro";
        if (orderCart.length === 1) sendButton.dataset.productId = String(orderCart[0].id || "") || "";
        else delete sendButton.dataset.productId;
        sendButton.href = buildCatalogOrderWhatsAppUrl(contact.phone, orderCart, {
          catalogUrl: location.origin + location.pathname,
          brandName: getBrandName(),
        });
        sendButton.hidden = false;
      } else {
        sendButton.hidden = true;
        delete sendButton.dataset.contactChannel;
      delete sendButton.dataset.productId;
      }
    }
  }

  function openOrderDialog() {
    renderOrderCart();
    const dialog = $("#order-dialog");
    if (dialog && !dialog.open) {
      dialog.showModal();
      lockOrderDialogBackground();
    }
  }

  function addProduct(product) {
    const availability = getAvailabilityPresentation(product?.availability);
    const slug = String(product?.slug ?? "").trim();
    const name = String(product?.name ?? "").trim();
    if (!slug || !name) return false;
    const maxQuantity = resolveMaxOrderQuantity(product);
    if (availability.key === "out-of-stock" || maxQuantity < 1) {
      orderCart = orderCart.filter(item => item.slug !== slug);
      renderOrderCart();
      setStatus("Este producto no tiene existencias disponibles y no se puede agregar al pedido.");
      return false;
    }
    const existing = orderCart.find(item => item.slug === slug);
    if (existing) {
      existing.maxQuantity = maxQuantity;
      existing.availability = product.availability;
      existing.quantity = Math.min(existing.quantity, maxQuantity);
      if (existing.quantity >= maxQuantity) {
        renderOrderCart();
        setStatus("Solo podés pedir hasta " + maxQuantity + " unidad(es) disponibles para " + name + ".");
        return false;
      }
      existing.quantity += 1;
      existing.id = product.id || existing.id || null;
      existing.price = priceText(product);
    } else {
      if (orderCart.length >= 20) {
        setStatus("El pedido admite hasta 20 productos diferentes.");
        return false;
      }
      orderCart.push({
        id: product.id || null,
        slug,
        name,
        price: priceText(product),
        availability: product.availability,
        quantity: 1,
        maxQuantity,
        url: buildProductUrl(slug),
      });
    }
    renderOrderCart();
    window.dispatchEvent(new CustomEvent("jb:analytics-track", {
      detail: { type: "cart_add", productId: product.id || null },
    }));
    const productPage = $("#product-page");
    if (productPage && !productPage.hidden) onProductAdded();
    openOrderDialog();
    setStatus(name + " se agregó a tu pedido.");
    return true;
  }


  function initialize() {
    $("#open-order-dialog")?.addEventListener("click", openOrderDialog);
    $("#close-order-dialog")?.addEventListener("click", () => $("#order-dialog")?.close());
    $("#order-dialog")?.addEventListener("close", unlockOrderDialogBackground);
    $("#order-dialog")?.addEventListener("click", event => {
      if (event.target === $("#order-dialog")) $("#order-dialog").close();
    });
    $("#clear-order-cart")?.addEventListener("click", () => {
      orderCart = [];
      renderOrderCart();
      setStatus("Pedido vacío.");
    });
    $("#order-cart-items")?.addEventListener("click", event => {
      const button = event.target.closest("[data-remove-order-item]");
      if (!button) return;
      orderCart = orderCart.filter(item => item.slug !== button.dataset.removeOrderItem);
      renderOrderCart();
    });
    $("#order-cart-items")?.addEventListener("change", event => {
      const input = event.target.closest("[data-order-quantity]");
      if (!input) return;
      const item = orderCart.find(entry => entry.slug === input.dataset.orderQuantity);
      const quantity = Number(input.value);
      if (!item) return;
      if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > item.maxQuantity) {
        input.value = String(item.quantity);
        setStatus("Solo podés pedir hasta " + item.maxQuantity + " unidad(es) disponibles para " + item.name + ".");
        return;
      }
      item.quantity = quantity;
      renderOrderCart();
    });
  }

  function setContacts(contacts) {
    publicContacts = Array.isArray(contacts) ? contacts : [];
    renderOrderCart();
  }

  function setProducts(products) {
    syncProductInventory(products);
  }

  return { initialize, setContacts, setProducts, addProduct };
}
