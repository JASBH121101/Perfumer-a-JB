import { buildCatalogOrderWhatsAppUrl } from "./catalog-commercial.mjs?v=20261203-commercial-order-block5-v1";

export function initializeCatalogCommercialUI({
  $,
  request,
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
        '<label class="order-cart-quantity">Cantidad<input type="number" min="1" max="20" step="1" inputmode="numeric" value="' + item.quantity + '" data-order-quantity="' + escapeHtml(item.slug) + '"></label>' +
        '<button class="order-cart-remove" type="button" data-remove-order-item="' + escapeHtml(item.slug) + '">Quitar</button>' +
        '</article>';
    }).join("");

    const contact = getPrimaryPublicWhatsAppContact();
    if (sendButton) {
      if (contact) {
        sendButton.href = buildCatalogOrderWhatsAppUrl(contact.phone, orderCart, {
          catalogUrl: location.origin + location.pathname,
        });
        sendButton.hidden = false;
      } else {
        sendButton.hidden = true;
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
    if (availability.key === "out-of-stock") {
      setStatus("Este producto aparece agotado y no se puede agregar al pedido.");
      return false;
    }
    const slug = String(product?.slug ?? "").trim();
    const name = String(product?.name ?? "").trim();
    if (!slug || !name) return false;
    const existing = orderCart.find(item => item.slug === slug);
    if (existing) {
      if (existing.quantity >= 20) {
        setStatus("El máximo por producto es 20 unidades.");
        return false;
      }
      existing.quantity += 1;
    } else {
      if (orderCart.length >= 20) {
        setStatus("El pedido admite hasta 20 productos diferentes.");
        return false;
      }
      orderCart.push({
        slug,
        name,
        price: priceText(product),
        availability: product.availability,
        quantity: 1,
        url: buildProductUrl(slug),
      });
    }
    renderOrderCart();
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
      if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > 20) {
        input.value = String(item.quantity);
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

  return { initialize, setContacts, addProduct };
}
