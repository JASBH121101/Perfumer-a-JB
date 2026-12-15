import { buildCatalogOrderWhatsAppUrl } from "./catalog-commercial.mjs?v=20261211-public-payment-preference-v1";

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
      availableQuantity: Number.isSafeInteger(item.availableQuantity) ? Math.max(0, item.availableQuantity) : null,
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
} = {}) {
  let publicContacts = [];
  let orderCart = readSavedCart();
  let submitting = false;
  let pendingIdempotencyKey = null;
  let deliveryGpsCoordinates = null;
  let orderViewOpener = null;
  let orderViewReturnScrollY = null;
  let orderViewProductPage = null;
  let orderViewProductPageAriaHidden = null;
  let orderViewProductPageWasInert = false;
  let orderViewProductPageScrollTop = null;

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

  const setStatus = message => {
    const status = $("#catalog-commercial-status");
    if (status) status.textContent = String(message || "");
    const submissionStatus = $("#order-submission-status");
    if (submissionStatus) submissionStatus.textContent = String(message || "");
  };

  function updateDeliveryGpsStatus(message) {
    const status = $("#order-gps-status");
    const clearButton = $("#clear-order-gps");
    if (status) status.textContent = String(message || "");
    if (clearButton) clearButton.hidden = !deliveryGpsCoordinates;
  }

  function captureDeliveryGps() {
    const button = $("#use-order-gps");
    const geolocation = globalThis.navigator?.geolocation;
    const isLocalhost = ["localhost", "127.0.0.1"].includes(globalThis.location?.hostname || "");
    if (!globalThis.isSecureContext && !isLocalhost) {
      updateDeliveryGpsStatus("El GPS requiere una conexión segura. Podés escribir tu dirección manualmente.");
      return;
    }
    if (!geolocation || typeof geolocation.getCurrentPosition !== "function") {
      updateDeliveryGpsStatus("Este dispositivo o navegador no ofrece GPS. Podés escribir tu dirección manualmente.");
      return;
    }
    if (button) button.disabled = true;
    updateDeliveryGpsStatus("Solicitando permiso para acceder a tu ubicación…");
    geolocation.getCurrentPosition(position => {
      const latitude = Number(position?.coords?.latitude);
      const longitude = Number(position?.coords?.longitude);
      const accuracy = Number(position?.coords?.accuracy);
      if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90 ||
          !Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
        deliveryGpsCoordinates = null;
        updateDeliveryGpsStatus("No pudimos validar la ubicación. Podés escribir tu dirección manualmente.");
      } else {
        deliveryGpsCoordinates = {
          latitude,
          longitude,
          accuracy: Number.isFinite(accuracy) && accuracy >= 0 ? accuracy : null,
        };
        updateDeliveryGpsStatus("Ubicación GPS lista. Se enviará junto con tu solicitud.");
      }
      if (button) button.disabled = false;
    }, error => {
      deliveryGpsCoordinates = null;
      const message = error?.code === 1
        ? "No diste permiso para compartir tu ubicación. Podés escribir tu dirección manualmente."
        : error?.code === 3
          ? "La ubicación tardó demasiado en responder. Intentá otra vez o escribí tu dirección."
          : "No pudimos obtener tu ubicación. Podés escribir tu dirección manualmente.";
      updateDeliveryGpsStatus(message);
      if (button) button.disabled = false;
    }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 });
  }

  function clearDeliveryGps() {
    deliveryGpsCoordinates = null;
    updateDeliveryGpsStatus("Ubicación GPS quitada. Podés escribir tu dirección manualmente.");
  }

  function deliveryGpsAddress() {
    if (!deliveryGpsCoordinates) return "";
    const { latitude, longitude, accuracy } = deliveryGpsCoordinates;
    const precision = Number.isFinite(accuracy) ? " (±" + Math.round(accuracy) + " m)" : "";
    return "GPS: " + latitude.toFixed(6) + ", " + longitude.toFixed(6) + precision;
  }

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
        availableQuantity: Number.isSafeInteger(product.availableQuantity) ? product.availableQuantity : null,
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
        '<span>' + escapeHtml(item.price) + ' · ' + escapeHtml(availability.label) + '</span>' +
        (Number.isSafeInteger(item.availableQuantity) ? '<span class="order-cart-stock">Disponibles: ' + item.availableQuantity + ' ' + (item.availableQuantity === 1 ? 'unidad' : 'unidades') + '</span>' : '') +
        (availability.key === "on-order" ? '<span class="order-cart-stock-note">Bajo pedido: existencias inmediatas no aplican; confirmaremos disponibilidad.</span>' : '') + '</div>' +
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
    const view = $("#order-dialog");
    if (!view || !view.hidden) return;
    orderViewOpener = globalThis.document?.activeElement || $("#open-order-dialog");
    orderViewReturnScrollY = Number.isFinite(globalThis.window?.scrollY)
      ? globalThis.window.scrollY
      : null;
    const productPage = $("#product-page");
    if (productPage && !productPage.hidden) {
      orderViewProductPage = productPage;
      orderViewProductPageAriaHidden = productPage.getAttribute("aria-hidden");
      orderViewProductPageWasInert = productPage.inert === true;
      orderViewProductPageScrollTop = productPage.scrollTop;
      productPage.inert = true;
      productPage.setAttribute("aria-hidden", "true");
      view.classList.add("is-product-detail-order-view");
    }
    view.hidden = false;
    view.setAttribute("aria-hidden", "false");
    $("#open-order-dialog")?.setAttribute("aria-expanded", "true");
    if (orderViewProductPage) {
      view.scrollTop = 0;
    } else {
      view.scrollIntoView?.({
        block: "start",
        behavior: globalThis.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ? "auto" : "smooth",
      });
    }
    $("#order-dialog-title")?.focus({ preventScroll: true });
  }

  function closeOrderDialog() {
    const view = $("#order-dialog");
    if (!view || view.hidden) return;
    view.hidden = true;
    view.setAttribute("aria-hidden", "true");
    $("#open-order-dialog")?.setAttribute("aria-expanded", "false");
    const returnTarget = orderViewOpener?.isConnected ? orderViewOpener : $("#open-order-dialog");
    const returnScrollY = orderViewReturnScrollY;
    orderViewOpener = null;
    orderViewReturnScrollY = null;

    // When opened from the fixed product-detail route, the order panel becomes
    // a full-screen sibling layer. Restore the underlying page's accessibility
    // and scroll state before returning focus to its original action.
    if (orderViewProductPage) {
      const productPage = orderViewProductPage;
      productPage.inert = orderViewProductPageWasInert;
      if (orderViewProductPageAriaHidden === null) {
        productPage.removeAttribute("aria-hidden");
      } else {
        productPage.setAttribute("aria-hidden", orderViewProductPageAriaHidden);
      }
      if (Number.isFinite(orderViewProductPageScrollTop)) {
        productPage.scrollTop = orderViewProductPageScrollTop;
      }
      view.classList.remove("is-product-detail-order-view");
      orderViewProductPage = null;
      orderViewProductPageAriaHidden = null;
      orderViewProductPageWasInert = false;
      orderViewProductPageScrollTop = null;
    }

    // The inline order view scrolls itself into view when opened. Restore the
    // exact page position after hiding it, before returning keyboard focus.
    if (Number.isFinite(returnScrollY) && globalThis.window?.scrollTo) {
      const root = globalThis.document?.documentElement;
      const previousScrollBehavior = root?.style.scrollBehavior || "";
      if (root) root.style.scrollBehavior = "auto";
      try {
        globalThis.window.scrollTo({
          left: globalThis.window.scrollX,
          top: returnScrollY,
          behavior: "instant",
        });
      } catch {
        globalThis.window.scrollTo(0, returnScrollY);
      } finally {
        if (root) root.style.scrollBehavior = previousScrollBehavior;
      }
    }

    returnTarget?.focus?.({ preventScroll: true });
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
    const manualAddress = String(formData.get("address") || "").trim();
    if (!manualAddress && !deliveryGpsCoordinates) {
      setStatus("Ingresá una dirección o compartí tu ubicación GPS para coordinar la entrega.");
      $("#order-customer-form [name=\"address\"]")?.focus();
      return;
    }
    const address = [manualAddress, deliveryGpsAddress()].filter(Boolean).join(" | ");
    if (address.length > 250) {
      setStatus("La dirección y la ubicación GPS superan el límite permitido. Acortá las referencias e intentá nuevamente.");
      return;
    }
    const paymentMethod = String(formData.get("paymentMethod") || "").trim().toLowerCase();
    if (!["transfer", "cash_on_delivery"].includes(paymentMethod)) {
      setStatus("Seleccioná transferencia o contraentrega como forma de pago preferida.");
      $("#order-customer-form [name=\"paymentMethod\"]")?.focus();
      return;
    }
    const customer = {
      name: String(formData.get("name") || "").trim(),
      phone: String(formData.get("phone") || "").trim(),
      email: String(formData.get("email") || "").trim(),
      address,
      note: String(formData.get("note") || "").trim(),
    };
    const popup = window.open("about:blank", "_blank");
    submitting = true;
    renderOrderCart();
    setStatus("Registrando tu solicitud de pedido…");
    try {
      const response = await createOrder({
        idempotencyKey: idempotencyKey(),
        currencyCode: [...currencies][0],
        paymentMethod,
        customer,
        items: orderCart.map(item => ({ productId: item.id, quantity: item.quantity })),
      });
      const order = response?.order || response;
      if (!order?.reference) throw new Error("La solicitud se guardó, pero no recibimos su número de referencia. Contactanos para verificarla.");
      const persistedPaymentMethod = ["transfer", "cash_on_delivery"].includes(String(order.paymentMethod || ""))
        ? String(order.paymentMethod)
        : paymentMethod;
      const paymentPreferenceChanged = persistedPaymentMethod !== paymentMethod;
      if (paymentPreferenceChanged) {
        const paymentSelect = form.querySelector("[name=paymentMethod]");
        if (paymentSelect) paymentSelect.value = persistedPaymentMethod;
      }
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
      const whatsappUrl = buildCatalogOrderWhatsAppUrl(contact.phone, verifiedItems, {
        catalogUrl: location.origin + location.pathname,
        orderReference: order.reference,
        customerName: customer.name,
        paymentMethod: persistedPaymentMethod,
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
      deliveryGpsCoordinates = null;
      updateDeliveryGpsStatus("Podés ingresar la dirección manualmente o usar GPS.");
      renderOrderCart();
      setStatus("Solicitud " + order.reference + " registrada. " +
        (paymentPreferenceChanged
          ? "Conservamos la forma de pago que ya estaba guardada: " + (persistedPaymentMethod === "transfer" ? "transferencia" : "contraentrega") + ". "
          : "") +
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
        setStatus((Number.isSafeInteger(product.availableQuantity) ? "Disponibles: " + product.availableQuantity + " unidades. " : "") + "Solo podés pedir hasta " + maxQuantity + " unidad(es) disponibles para " + name + ".");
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
        availableQuantity: Number.isSafeInteger(product.availableQuantity) ? product.availableQuantity : null,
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
    // Keep the current product detail mounted behind the integrated order view.
    // Closing the view returns the customer to the same product context.
    openOrderDialog();
    setStatus(name + " se agregó a tu pedido.");
    return true;
  }

  function initialize() {
    $("#open-order-dialog")?.addEventListener("click", openOrderDialog);
    $("#close-order-dialog")?.addEventListener("click", closeOrderDialog);
    $("#order-customer-form")?.addEventListener("submit", submitOrder);
    $("#use-order-gps")?.addEventListener("click", captureDeliveryGps);
    $("#clear-order-gps")?.addEventListener("click", clearDeliveryGps);
    updateDeliveryGpsStatus("Podés ingresar la dirección manualmente o usar GPS.");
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
