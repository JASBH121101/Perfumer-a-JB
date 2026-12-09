import { buildCatalogOrderWhatsAppUrl } from "./catalog-commercial.mjs?v=20261209-promotion-checkout-v1";

const CART_STORAGE_KEY = "jb-storefront-cart-v1";

function readSavedCart() {
  try {
    const parsed = JSON.parse(localStorage.getItem(CART_STORAGE_KEY) || "[]");
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(item =>
      item && typeof item.id === "string" && item.id && typeof item.slug === "string" &&
      typeof item.name === "string" && Number.isSafeInteger(item.quantity) &&
      item.quantity >= 1 && item.quantity <= 20
    ).slice(0, 20).map(item => ({
      id: item.id, slug: item.slug, name: item.name, price: String(item.price || "Consultar precio"),
      availability: item.availability || "available", quantity: item.quantity,
      maxQuantity: Number.isSafeInteger(item.maxQuantity) ? Math.max(1, Math.min(20, item.maxQuantity)) : 20,
      url: String(item.url || ""), currencyCode: String(item.currencyCode || "NIO").toUpperCase(),
    }));
  } catch {
    return [];
  }
}

export function initializeCatalogCommercialUI({
  $,
  escapeHtml,
  priceText,
  getAvailabilityPresentation,
  buildProductUrl,
  createOrder = null,
  onProductAdded = () => {},
} = {}) {
  let publicContacts = [];
  let orderCart = readSavedCart();
  let orderDialogScrollLock = null;
  let submitting = false;
  let pendingIdempotencyKey = null;

  function persistCart() {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(orderCart));
    } catch {
      // Cart remains usable for the current page session when storage is unavailable.
    }
  }

  function invalidatePendingSubmission() {
    pendingIdempotencyKey = null;
    const fallback = $("#order-whatsapp-fallback");
    if (fallback) fallback.hidden = true;
  }

  function idempotencyKey() {
    if (!pendingIdempotencyKey) {
      pendingIdempotencyKey = typeof globalThis.crypto?.randomUUID === "function"
        ? globalThis.crypto.randomUUID()
        : "jb-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);
    }
    return pendingIdempotencyKey;
  }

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
    for (const [property, value] of Object.entries(locked.bodyStyles)) body.style[property] = value;
    root.style.overflow = locked.rootOverflow;
    window.scrollTo(locked.scrollX, locked.scrollY);
  }

  const setStatus = message => {
    const status = $("#catalog-commercial-status");
    if (status) status.textContent = String(message || "");
    const submissionStatus = $("#order-submission-status");
    if (submissionStatus) submissionStatus.textContent = String(message || "");
  };

  function resolveMaxOrderQuantity(product) {
    const rawLimit = Number(product?.maxOrderQuantity);
    if (Number.isSafeInteger(rawLimit) && rawLimit >= 0) return Math.min(20, rawLimit);
    return getAvailabilityPresentation(product?.availability).key === "out-of-stock" ? 0 : 20;
  }

  function resolveCurrencyCode(product) {
    const code = product?.price?.currency || product?.currencyCode ||
      (Array.isArray(product?.prices) ? product.prices[0]?.currency : "");
    return String(code || "NIO").trim().toUpperCase();
  }

  function syncProductInventory(products) {
    const refreshed = new Map((Array.isArray(products) ? products : [])
      .filter(product => product && typeof product.slug === "string")
      .map(product => [product.slug, product]));
    if (!refreshed.size || !orderCart.length) return;
    const removedNames = [];
    let changed = false;
    orderCart = orderCart.flatMap(item => {
      const product = refreshed.get(item.slug);
      if (!product) return [item];
      const maxQuantity = resolveMaxOrderQuantity(product);
      if (maxQuantity < 1 || getAvailabilityPresentation(product.availability).key === "out-of-stock") {
        removedNames.push(item.name);
        changed = true;
        return [];
      }
      const next = {
        ...item,
        id: String(product.id || item.id),
        availability: product.availability,
        price: priceText(product),
        currencyCode: resolveCurrencyCode(product),
        maxQuantity,
        quantity: Math.min(item.quantity, maxQuantity),
      };
      if (next.quantity !== item.quantity || next.price !== item.price || next.availability !== item.availability) changed = true;
      return [next];
    });
    if (changed) {
      invalidatePendingSubmission();
      persistCart();
    }
    if (removedNames.length) setStatus("Actualizamos el inventario y retiramos del pedido los productos sin existencias: " + removedNames.join(", ") + ".");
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
      sendButton.hidden = !contact;
      sendButton.disabled = submitting || !contact;
      sendButton.dataset.contactChannel = contact
        ? (String(contact.label || "").toLowerCase().includes("claro") ? "claro" :
          String(contact.label || "").toLowerCase().includes("tigo") ? "tigo" : "otro")
        : "";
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

  async function submitOrder(event) {
    event.preventDefault();
    if (submitting || !orderCart.length) return;
    const form = $("#order-customer-form");
    if (!form?.reportValidity()) return;
    const contact = getPrimaryPublicWhatsAppContact();
    if (!contact) {
      setStatus("No hay un WhatsApp público configurado para recibir solicitudes.");
      return;
    }
    if (typeof createOrder !== "function") {
      setStatus("La API segura todavía no está conectada. Tu pedido sigue guardado en este dispositivo.");
      return;
    }
    const currencies = new Set(orderCart.map(item => item.currencyCode || "NIO"));
    if (currencies.size !== 1) {
      setStatus("No se pueden combinar productos con monedas distintas en una misma solicitud. Separá el pedido por moneda.");
      return;
    }
    const formData = new FormData(form);
    const customer = {
      name: String(formData.get("name") || "").trim(),
      phone: String(formData.get("phone") || "").trim(),
      email: String(formData.get("email") || "").trim(),
      address: String(formData.get("address") || "").trim(),
      note: String(formData.get("note") || "").trim(),
      promotionCode: String(formData.get("promotionCode") || "").trim().toUpperCase(),
    };
    const popup = window.open("about:blank", "_blank");
    submitting = true;
    renderOrderCart();
    setStatus("Registrando tu solicitud de pedido…");
    try {
      const response = await createOrder({
        idempotencyKey: idempotencyKey(),
        currencyCode: [...currencies][0],
        customer,
        ...(customer.promotionCode ? { promotionCode: customer.promotionCode } : {}),
        items: orderCart.map(item => ({ productId: item.id, quantity: item.quantity })),
      });
      const order = response?.order || response;
      if (!order?.reference) throw new Error("La solicitud se guardó, pero no recibimos su número de referencia. Contactanos para verificarla.");
      const verifiedItems = Array.isArray(order.items) ? order.items.map(saved => {
        const cartItem = orderCart.find(item => item.id === saved.productId) || {};
        const minorUnit = Number.isInteger(saved.minorUnit) ? saved.minorUnit : 2;
        return {
          ...cartItem,
          name: saved.productName,
          quantity: saved.quantity,
          price: priceText({ price: {
            amount: Number(saved.unitPriceMinor) / (10 ** minorUnit),
            currency: saved.currencyCode,
          } }),
        };
      }) : orderCart;
      const discountMinor = Number(order.discountMinor ?? 0);
      const minorUnit = Number.isInteger(order.minorUnit) ? order.minorUnit : 2;
      const savingsText = discountMinor > 0
        ? priceText({ price: { amount: discountMinor / (10 ** minorUnit), currency: order.currencyCode } })
        : "";
      const totalAfterDiscount = priceText({ price: { amount: Number(order.totalMinor ?? 0) / (10 ** minorUnit), currency: order.currencyCode } });
      const promotionSummary = discountMinor > 0
        ? "Cupón " + String(order.promotionCode || customer.promotionCode) + " aplicado. Ahorro confirmado: " + savingsText + ". Total del pedido: " + totalAfterDiscount + "."
        : "";
      const whatsappUrl = buildCatalogOrderWhatsAppUrl(contact.phone, verifiedItems, {
        catalogUrl: location.origin + location.pathname,
        orderReference: order.reference,
        customerName: customer.name,
        promotionSummary,
      });
      if (popup && !popup.closed) {
        popup.location.replace(whatsappUrl);
      } else {
        const fallback = $("#order-whatsapp-fallback");
        if (fallback) {
          fallback.href = whatsappUrl;
          fallback.hidden = false;
        }
      }
      orderCart = [];
      pendingIdempotencyKey = null;
      persistCart();
      form.reset();
      renderOrderCart();
      const discountText = discountMinor > 0 ? " " + promotionSummary : "";
      setStatus("Solicitud " + order.reference + " registrada." + discountText + " " +
        (popup ? "Continuá en WhatsApp y enviá el mensaje para completar el contacto." : "Tocá “Continuar a WhatsApp” para enviar el mensaje."));
    } catch (error) {
      if (popup && !popup.closed) popup.close();
      setStatus(error?.message || "No se pudo registrar la solicitud. Tu carrito sigue guardado; podés volver a intentarlo.");
    } finally {
      submitting = false;
      renderOrderCart();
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
      invalidatePendingSubmission();
      persistCart();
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
      existing.currencyCode = resolveCurrencyCode(product);
    } else {
      if (orderCart.length >= 20) {
        setStatus("El pedido admite hasta 20 productos diferentes.");
        return false;
      }
      orderCart.push({
        id: String(product.id || ""),
        slug,
        name,
        price: priceText(product),
        availability: product.availability,
        quantity: 1,
        maxQuantity,
        url: buildProductUrl(slug),
        currencyCode: resolveCurrencyCode(product),
      });
    }
    invalidatePendingSubmission();
    persistCart();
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
    $("#order-customer-form")?.addEventListener("submit", submitOrder);
    $("#clear-order-cart")?.addEventListener("click", () => {
      orderCart = [];
      invalidatePendingSubmission();
      persistCart();
      renderOrderCart();
      setStatus("Pedido vacío.");
    });
    $("#order-cart-items")?.addEventListener("click", event => {
      const button = event.target.closest("[data-remove-order-item]");
      if (!button) return;
      orderCart = orderCart.filter(item => item.slug !== button.dataset.removeOrderItem);
      invalidatePendingSubmission();
      persistCart();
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
      invalidatePendingSubmission();
      persistCart();
      renderOrderCart();
    });
  }

  function setContacts(contacts) {
    publicContacts = Array.isArray(contacts) ? contacts : [];
    renderOrderCart();
  }

  function setProducts(products) {
    syncProductInventory(products);
    renderOrderCart();
  }

  return { initialize, setContacts, setProducts, addProduct };
}
