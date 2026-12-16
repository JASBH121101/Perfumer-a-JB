import { showStorefrontModal } from "./storefront-modal-scroll-lock.mjs?v=20261211-keyboard-viewport-v1";

const SESSION_KEY = "jb-customer-session-v1";
const REMEMBERED_USERNAME_KEY = "jb-customer-remembered-username-v1";

export function eligibleReviewOrders(orders) {
  return (Array.isArray(orders) ? orders : []).filter(order =>
    order && ["delivered", "completed"].includes(String(order.status ?? "").toLowerCase())
  );
}

export function customerOrderStatusLabel(status) {
  const labels = {
    received: "Solicitud recibida", reviewing: "En revisión",
    awaiting_customer_acceptance: "Pendiente de tu confirmación",
    accepted: "Pedido confirmado", preparing: "En preparación",
    in_transit: "En camino", delivered: "Entregado",
    completed: "Completado", cancelled: "Cancelado", rejected: "No aceptado",
  };
  return labels[String(status ?? "").toLowerCase()] || "Estado por confirmar";
}

export function customerPaymentStatusLabel(status) {
  const labels = {
    paid: "Pago confirmado",
    partial: "Abono recibido · saldo pendiente",
    pending: "Pendiente de pago o verificación",
    awaiting_delivery: "Pago pendiente contraentrega",
  };
  return labels[String(status ?? "").toLowerCase()] || "Estado de pago por confirmar";
}

export function customerOrderDateLabel(value) {
  const parsed = new Date(value);
  if (!Number.isFinite(parsed.getTime())) return "Fecha no disponible";
  return new Intl.DateTimeFormat("es-NI", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Managua" }).format(parsed);
}

export function customerDeliveryStatusLabel(status) {
  const labels = {
    quoted: "Cotización preparada", assigned: "Operador asignado",
    preparing: "Preparando tu entrega", dispatched: "En camino",
    attempt_failed: "Intento de entrega no completado",
    return_pending: "Retorno en proceso", delivered: "Entrega completada",
    returned: "Producto devuelto", cancelled: "Entrega cancelada",
  };
  return labels[String(status ?? "").toLowerCase()] || "Entrega por coordinar";
}

export function customerPaymentMethodLabel(method) {
  const labels = {
    transfer: "Transferencia",
    cash_on_delivery: "Contraentrega",
    cash: "Efectivo (registro histórico)",
  };
  const key = String(method ?? "").trim().toLowerCase();
  return key ? (labels[key] || "Otro método") : "No indicada";
}

function makeElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = String(text);
  return element;
}

export function initializeCustomerAccountUI({ apiRoot, apiConfigured = true } = {}) {
  if (typeof document === "undefined") throw new Error("Customer account UI requires a browser document");
  const baseUrl = apiRoot instanceof URL ? apiRoot : new URL(String(apiRoot ?? "../api/"), import.meta.url);
  let token = "";
  let customer = null;
  let orders = [];
  let favorites = [];
  let addresses = [];
  let activeProduct = null;
  let activeProductRoot = null;

  try {
    token = sessionStorage.getItem(SESSION_KEY) || "";
  } catch {
    token = "";
  }

  const desktopAccountSlot = document.querySelector(".site-header-account-slot");
  const mobileAccountSlot = document.querySelector(".maison-mobile-account-slot");
  const fallbackAccountSlot = document.querySelector(".catalog-section-heading");
  const accountViewport = typeof window.matchMedia === "function" ? window.matchMedia("(max-width: 520px)") : null;
  const openButton = makeElement("button", "button button-outline customer-account-open", "Mi cuenta");
  openButton.type = "button";
  openButton.setAttribute("aria-haspopup", "dialog");
  const getAccountSlot = () => accountViewport?.matches && mobileAccountSlot
    ? mobileAccountSlot
    : desktopAccountSlot || fallbackAccountSlot;
  const moveAccountButton = () => {
    const target = getAccountSlot();
    if (target && openButton.parentElement !== target) target.append(openButton);
  };
  moveAccountButton();
  accountViewport?.addEventListener?.("change", moveAccountButton);

  const dialog = makeElement("dialog", "customer-account-dialog");
  dialog.id = "customer-account-dialog";
  dialog.setAttribute("aria-labelledby", "customer-account-title");
  dialog.innerHTML = `
    <div class="customer-account-shell">
      <header class="customer-account-header">
        <div><p class="eyebrow">JB · CLIENTES</p><h2 id="customer-account-title">Tu cuenta</h2></div>
        <button class="dialog-close" type="button" data-account-close aria-label="Cerrar cuenta">×</button>
      </header>
      <p class="customer-account-status" data-account-status role="status" aria-live="polite"></p>
      <section data-account-auth>
        <div class="customer-account-tabs" role="group" aria-label="Acceso de clientes">
          <button type="button" class="button button-outline is-active" data-account-tab="login" aria-pressed="true">Iniciar sesión</button>
          <button type="button" class="button button-outline" data-account-tab="register" aria-pressed="false">Crear cuenta</button>
        </div>
        <form class="customer-account-form" data-account-form="login">
          <label>Usuario<input name="username" type="text" autocomplete="username" autocapitalize="none" spellcheck="false" minlength="3" maxlength="32" pattern="[A-Za-z0-9._-]{3,32}" required></label>
          <div class="customer-account-field"><label for="customer-login-password">Contraseña</label><span class="customer-password-field"><input id="customer-login-password" name="password" type="password" autocomplete="current-password" minlength="10" maxlength="128" required><button class="customer-password-toggle" type="button" data-password-visibility="customer-login-password" aria-controls="customer-login-password" aria-pressed="false">Mostrar</button></span></div>
          <label class="customer-account-remember"><input name="rememberUsername" type="checkbox"> Recordar mi usuario en este dispositivo</label>
          <button class="button button-dark" type="submit">Iniciar sesión</button>
        </form>
        <form class="customer-account-form" data-account-form="register" hidden>
          <label>Nombre completo<input name="fullName" type="text" autocomplete="name" minlength="2" maxlength="120" required></label>
          <label>WhatsApp (opcional)<input name="phone" type="tel" inputmode="tel" autocomplete="tel" maxlength="32"></label>
          <label>Nombre de usuario<input name="username" type="text" autocomplete="username" minlength="3" maxlength="32" pattern="[A-Za-z0-9._-]{3,32}" required></label>
          <small class="customer-account-hint">De 3 a 32 caracteres: letras, números, punto, guion o guion bajo. Este será tu acceso a MAISON JB.</small>
          <label>Correo electrónico<input name="email" type="email" autocomplete="email" maxlength="160" required></label>
          <div class="customer-account-field"><label for="customer-register-password">Crear contraseña</label><span class="customer-password-field"><input id="customer-register-password" name="password" type="password" autocomplete="new-password" minlength="10" maxlength="128" required><button class="customer-password-toggle" type="button" data-password-visibility="customer-register-password" aria-controls="customer-register-password" aria-pressed="false">Mostrar</button></span></div>
          <button class="button button-dark" type="submit">Crear mi cuenta</button>
        </form>
        <p class="customer-account-guest-note">También podés comprar como invitado. Crear una cuenta es opcional.</p>
      </section>
      <section data-account-dashboard hidden>
        <div class="customer-account-profile">
          <div><span class="customer-account-label">Sesión iniciada</span><strong data-account-name></strong><span data-account-username></span><span data-account-email></span></div>
          <button type="button" class="button button-outline" data-account-logout>Cerrar sesión</button>
        </div>
        <section class="customer-account-section" data-account-address-section>
          <h3>Mis direcciones</h3>
          <p class="customer-account-muted">Guardá direcciones para coordinar futuras entregas. También podés continuar comprando sin guardar una dirección.</p>
          <ul class="customer-account-list" data-account-addresses></ul>
          <form class="customer-account-form customer-address-form" data-account-address-form>
            <label>Etiqueta <span class="customer-account-required" aria-hidden="true">*</span><input name="label" type="text" maxlength="60" required></label>
            <label>Departamento <span class="customer-account-required" aria-hidden="true">*</span><input name="department" type="text" maxlength="80" required></label>
            <label>Municipio <span class="customer-account-required" aria-hidden="true">*</span><input name="municipality" type="text" maxlength="80" required></label>
            <label>Barrio<input name="neighborhood" type="text" maxlength="100"></label>
            <label>Residencial<input name="residential" type="text" maxlength="100"></label>
            <label>Dirección <span class="customer-account-required" aria-hidden="true">*</span><input name="addressLine" type="text" maxlength="300" required></label>
            <label>Referencias<input name="references" type="text" maxlength="300"></label>
            <label class="customer-address-default"><input name="isDefault" type="checkbox"> Usar como dirección principal</label>
            <button class="button button-dark" type="submit">Guardar dirección</button>
            <p class="customer-account-muted" data-address-message role="status"></p>
          </form>
        </section>
        <section class="customer-account-section">
          <h3>Mis pedidos</h3><p class="customer-account-muted">Pedidos realizados con tu sesión iniciada. Las compras como invitado no se vinculan automáticamente.</p>
          <ul class="customer-account-list" data-account-orders></ul>
        </section>
        <section class="customer-account-section">
          <h3>Mis favoritos</h3><ul class="customer-account-list" data-account-favorites></ul>
        </section>
      </section>
    </div>`;
  document.body.append(dialog);

  const $ = selector => dialog.querySelector(selector);
  const authPanel = $("[data-account-auth]");
  const dashboard = $("[data-account-dashboard]");
  const status = $("[data-account-status]");

  // Preserve the exact storefront position while the customer account dialog is open.
  let accountScrollLock = null;
  function lockStorefrontScroll() {
    if (accountScrollLock) return;
    const body = document.body;
    const root = document.documentElement;
    const scrollX = window.scrollX || window.pageXOffset || 0;
    const scrollY = window.scrollY || window.pageYOffset || 0;
    accountScrollLock = { bodyStyle: body.style.cssText, rootOverflow: root.style.overflow, scrollX, scrollY };
    body.classList.add("customer-account-modal-open");
    root.style.overflow = "hidden";
    body.style.position = "fixed";
    body.style.top = "-" + scrollY + "px";
    body.style.left = "-" + scrollX + "px";
    body.style.right = "0";
    body.style.width = "100%";
    body.style.overflow = "hidden";
  }
  function unlockStorefrontScroll() {
    if (!accountScrollLock) return;
    const locked = accountScrollLock;
    accountScrollLock = null;
    document.body.classList.remove("customer-account-modal-open");
    document.body.style.cssText = locked.bodyStyle;
    document.documentElement.style.overflow = locked.rootOverflow;
    window.scrollTo(locked.scrollX, locked.scrollY);
  }
  dialog.addEventListener("close", unlockStorefrontScroll);
  const loginForm = $("[data-account-form='login']");
  const loginUsername = loginForm.elements.namedItem("username");
  const rememberUsername = loginForm.elements.namedItem("rememberUsername");
  let rememberedUsername = "";
  try { rememberedUsername = localStorage.getItem(REMEMBERED_USERNAME_KEY) || ""; } catch { rememberedUsername = ""; }
  if (rememberedUsername && /^[A-Za-z0-9._-]{3,32}$/u.test(rememberedUsername)) {
    loginUsername.value = rememberedUsername;
    rememberUsername.checked = true;
  } else { rememberedUsername = ""; }
  const persistRememberedUsername = () => {
    try {
      if (rememberUsername.checked && loginUsername.value.trim()) {
        rememberedUsername = loginUsername.value.trim();
        localStorage.setItem(REMEMBERED_USERNAME_KEY, rememberedUsername);
      } else {
        rememberedUsername = "";
        localStorage.removeItem(REMEMBERED_USERNAME_KEY);
      }
    } catch { /* Optional when browser storage is unavailable. */ }
  };
  rememberUsername.addEventListener("change", persistRememberedUsername);
  loginUsername.addEventListener("change", persistRememberedUsername);
  for (const toggle of dialog.querySelectorAll("[data-password-visibility]")) {
    toggle.addEventListener("click", () => {
      const input = dialog.querySelector("#" + toggle.dataset.passwordVisibility);
      if (!input) return;
      const reveal = input.type === "password";
      input.type = reveal ? "text" : "password";
      toggle.textContent = reveal ? "Ocultar" : "Mostrar";
      toggle.setAttribute("aria-pressed", String(reveal));
    });
  }
  const setStatus = (message, error = false) => {
    status.textContent = String(message ?? "");
    status.dataset.state = error ? "error" : "info";
  };

  function persistToken(value) {
    token = typeof value === "string" ? value : "";
    try {
      if (token) sessionStorage.setItem(SESSION_KEY, token);
      else sessionStorage.removeItem(SESSION_KEY);
    } catch {
      // The token remains in memory for the current page if browser storage is unavailable.
    }
  }

  async function apiRequest(path, { method = "GET", body = null, authenticated = true } = {}) {
    if (!apiConfigured) throw new Error("El catálogo todavía no está enlazado con el servicio de cuentas.");
    const route = String(path).replace(/^\/api\//u, "").replace(/^\/+/, "");
    const endpoint = new URL(route, baseUrl);
    const headers = { Accept: "application/json" };
    if (body !== null) headers["Content-Type"] = "application/json";
    if (authenticated && token) headers.Authorization = "Bearer " + token;
    const response = await fetch(endpoint, {
      method,
      headers,
      credentials: "omit",
      cache: "no-store",
      ...(body !== null ? { body: JSON.stringify(body) } : {}),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || data.success === false) {
      if (response.status === 401 && authenticated) {
        persistToken("");
        customer = null;
      }
      throw new Error(data.message || "No se pudo completar la solicitud.");
    }
    return data;
  }

  function switchTab(tab) {
    for (const button of dialog.querySelectorAll("[data-account-tab]")) {
      const active = button.dataset.accountTab === tab;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));
    }
    for (const form of dialog.querySelectorAll("[data-account-form]")) {
      form.hidden = form.dataset.accountForm !== tab;
    }
    setStatus("");
  }

  function renderOrders() {
    const list = $("[data-account-orders]");
    list.replaceChildren();
    if (!orders.length) {
      list.append(makeElement("li", "customer-account-empty", "Todavía no hay pedidos vinculados a tu cuenta."));
      return;
    }
    for (const order of orders) {
      const item = makeElement("li", "customer-account-list-item customer-account-order-item");
      const copy = makeElement("div", "customer-account-list-copy");
      const amount = (Number(order.totalMinor || 0) / 100).toLocaleString("es-NI", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      copy.append(
        makeElement("strong", "", "Pedido " + order.id),
        makeElement("span", "customer-account-order-state", customerOrderStatusLabel(order.status)),
        makeElement("small", "customer-account-muted", "Creado: " + customerOrderDateLabel(order.createdAt)),
        makeElement("small", "", "Total: " + String(order.currencyCode || "") + " " + amount),
      );
      if (Array.isArray(order.items) && order.items.length) {
        copy.append(makeElement("small", "", order.items.map(entry => Number(entry.quantity) + " × " + String(entry.name || "Producto")).join(" · ")));
      }
      if (order.delivery) {
        copy.append(makeElement("small", "customer-account-delivery-state", "Entrega: " + customerDeliveryStatusLabel(order.delivery.status)));
        if (order.delivery.carrier) copy.append(makeElement("small", "", "Operador: " + String(order.delivery.carrier)));
        if (order.delivery.trackingReference) copy.append(makeElement("small", "customer-account-tracking", "Código de seguimiento: " + String(order.delivery.trackingReference)));
        for (const event of Array.isArray(order.delivery.events) ? order.delivery.events : []) {
          const detail = makeElement("small", "customer-account-delivery-event",
            customerDeliveryStatusLabel(event.status) + (event.message ? " · " + String(event.message) : "") + " · " + customerOrderDateLabel(event.createdAt));
          copy.append(detail);
        }
      }
      copy.append(makeElement("small", "customer-account-muted", "Forma de pago: " + customerPaymentMethodLabel(order.paymentMethod)));
      copy.append(makeElement("small", "customer-account-payment-status", "Estado del pago: " + customerPaymentStatusLabel(order.paymentStatus)));
      copy.append(makeElement("small", "", "Recibido: " + String(order.currencyCode || "") + " " +
        (Number(order.paidMinor || 0) / 100).toLocaleString("es-NI", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) +
        " · Saldo pendiente: " + String(order.currencyCode || "") + " " +
        (Number(order.balanceMinor || 0) / 100).toLocaleString("es-NI", { minimumFractionDigits: 2, maximumFractionDigits: 2 })));
      for (const receipt of Array.isArray(order.receipts) ? order.receipts : []) {
        const receiptLabel = receipt.status === "received" ? "Pago registrado " : "Pago anulado ";
        copy.append(makeElement("small", "customer-account-receipt", receiptLabel + String(receipt.receiptReference || "") +
          " · " + customerPaymentMethodLabel(receipt.paymentMethod) + " · " + String(receipt.currencyCode || "") + " " +
          (Number(receipt.amountMinor || 0) / 100).toLocaleString("es-NI", { minimumFractionDigits: 2, maximumFractionDigits: 2 })));
      }
      const timeline = makeElement("ol", "customer-account-order-timeline");
      const events = Array.isArray(order.statusEvents) && order.statusEvents.length
        ? order.statusEvents
        : [{ toStatus: order.status, createdAt: order.createdAt, reason: "" }];
      for (const event of events) {
        const entry = makeElement("li", "customer-account-order-event");
        entry.append(makeElement("strong", "", customerOrderStatusLabel(event.toStatus)));
        const time = makeElement("time", "", customerOrderDateLabel(event.createdAt));
        if (event.createdAt) time.dateTime = String(event.createdAt);
        entry.append(time);
        timeline.append(entry);
      }
      copy.append(makeElement("strong", "customer-account-timeline-heading", "Seguimiento del pedido"), timeline);
      item.append(copy);
      list.append(item);
    }
  }
  function renderAddresses() {
    const list = $("[data-account-addresses]");
    list.replaceChildren();
    if (!addresses.length) {
      list.append(makeElement("li", "customer-account-empty", "Todavía no guardaste direcciones."));
      return;
    }
    for (const address of addresses) {
      const item = makeElement("li", "customer-account-list-item");
      const copy = makeElement("div", "customer-account-list-copy");
      const parts = [address.department, address.municipality, address.neighborhood, address.residential, address.addressLine, address.references].filter(Boolean);
      copy.append(makeElement("strong", "", String(address.label || "Dirección")));
      copy.append(makeElement("span", "", parts.join(" · ")));
      if (address.isDefault) copy.append(makeElement("small", "customer-account-muted", "Dirección principal"));
      const remove = makeElement("button", "button button-outline customer-account-remove", "Eliminar");
      remove.type = "button";
      remove.addEventListener("click", async () => {
        remove.disabled = true;
        try {
          await apiRequest("/api/customer/addresses/" + encodeURIComponent(address.id), { method: "DELETE" });
          addresses = addresses.filter(entry => entry.id !== address.id);
          renderAddresses();
          setStatus("Dirección eliminada.");
        } catch (error) {
          setStatus(error.message, true);
          remove.disabled = false;
        }
      });
      item.append(copy, remove);
      list.append(item);
    }
  }

  function renderFavorites() {
    const list = $("[data-account-favorites]");
    list.replaceChildren();
    if (!favorites.length) {
      list.append(makeElement("li", "customer-account-empty", "Todavía no guardaste productos."));
      return;
    }
    for (const favorite of favorites) {
      const item = makeElement("li", "customer-account-list-item");
      const link = makeElement("a", "customer-account-favorite-link", favorite.name || "Producto");
      link.href = "./?producto=" + encodeURIComponent(favorite.slug || "");
      const remove = makeElement("button", "button button-outline customer-account-remove", "Quitar");
      remove.type = "button";
      remove.addEventListener("click", async () => {
        try {
          await apiRequest("/api/customer/favorites/" + encodeURIComponent(favorite.productId), { method: "DELETE" });
          favorites = favorites.filter(entry => entry.productId !== favorite.productId);
          renderFavorites();
          setStatus("Producto quitado de favoritos.");
          window.dispatchEvent(new CustomEvent("jb:customer-session-changed"));
        } catch (error) {
          setStatus(error.message, true);
        }
      });
      item.append(link, remove);
      list.append(item);
    }
  }

  async function loadDashboard() {
    const [profile, orderData, favoriteData, addressData] = await Promise.all([
      apiRequest("/api/customer/auth/me"),
      apiRequest("/api/customer/orders"),
      apiRequest("/api/customer/favorites"),
      apiRequest("/api/customer/addresses").catch(() => ({ addresses: [] })),
    ]);
    customer = profile.customer;
    orders = Array.isArray(orderData.orders) ? orderData.orders : [];
    favorites = Array.isArray(favoriteData.favorites) ? favoriteData.favorites : [];
    addresses = Array.isArray(addressData.addresses) ? addressData.addresses : [];
    $("[data-account-name]").textContent = customer.fullName || "Cliente JB";
    $("[data-account-username]").textContent = customer.username ? "Usuario: " + customer.username : "Usuario pendiente de migración";
    $("[data-account-email]").textContent = customer.email || "";
    renderOrders();
    renderFavorites();
    renderAddresses();
    authPanel.hidden = true;
    dashboard.hidden = false;
    openButton.textContent = "Mi cuenta";
    window.dispatchEvent(new CustomEvent("jb:customer-session-changed"));
  }

  async function completeAuthentication(endpoint, body) {
    const data = await apiRequest(endpoint, { method: "POST", body, authenticated: false });
    if (typeof data.sessionToken !== "string" || data.sessionToken.length < 32) {
      throw new Error("El servicio no devolvió una sesión válida.");
    }
    persistToken(data.sessionToken);
    await loadDashboard();
    setStatus("Tu cuenta está lista.");
  }

  for (const button of dialog.querySelectorAll("[data-account-tab]")) {
    button.addEventListener("click", () => switchTab(button.dataset.accountTab));
  }
  $("[data-account-close]").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", event => {
    if (event.target === dialog) dialog.close();
  });
  openButton.addEventListener("click", async () => {
    if (!dialog.open) {
      lockStorefrontScroll();
      showStorefrontModal(dialog);
    }
    if (token) {
      try {
        await loadDashboard();
        setStatus("Sesión activa.");
      } catch (error) {
        authPanel.hidden = false;
        dashboard.hidden = true;
        setStatus(error.message, true);
      }
    } else {
      authPanel.hidden = false;
      dashboard.hidden = true;
      switchTab("login");
    }
  });

  $("[data-account-form='login']").addEventListener("submit", async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    persistRememberedUsername();
    const submit = form.querySelector("button[type=submit]");
    submit.disabled = true;
    setStatus("Validando tus datos…");
    try {
      await completeAuthentication("/api/customer/auth/login", {
        username: data.get("username"),
        password: data.get("password"),
      });
      form.reset();
      rememberUsername.checked = Boolean(rememberedUsername);
      if (rememberUsername.checked) loginUsername.value = rememberedUsername || String(data.get("username") || "");
    } catch (error) {
      setStatus(error.message, true);
    } finally {
      submit.disabled = false;
    }
  });

  $("[data-account-form='register']").addEventListener("submit", async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const submit = form.querySelector("button[type=submit]");
    submit.disabled = true;
    setStatus("Creando tu cuenta…");
    try {
      await completeAuthentication("/api/customer/auth/register", {
        fullName: data.get("fullName"),
        username: data.get("username"),
        phone: data.get("phone"),
        email: data.get("email"),
        password: data.get("password"),
      });
      form.reset();
    } catch (error) {
      setStatus(error.message, true);
    } finally {
      submit.disabled = false;
    }
  });

  $("[data-account-address-form]").addEventListener("submit", async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const submit = form.querySelector("button[type=submit]");
    submit.disabled = true;
    const message = $("[data-address-message]");
    message.textContent = "";
    try {
      const result = await apiRequest("/api/customer/addresses", {
        method: "POST",
        body: {
          label: data.get("label"),
          department: data.get("department"),
          municipality: data.get("municipality"),
          neighborhood: data.get("neighborhood"),
          residential: data.get("residential"),
          addressLine: data.get("addressLine"),
          references: data.get("references"),
          isDefault: data.get("isDefault") === "on",
        },
      });
      if (result.address) addresses = [result.address, ...addresses.filter(address => address.id !== result.address.id)];
      form.reset();
      renderAddresses();
      message.textContent = "Dirección guardada.";
    } catch (error) {
      message.textContent = error.message;
    } finally {
      submit.disabled = false;
    }
  });

  $("[data-account-logout]").addEventListener("click", async () => {
    try {
      await apiRequest("/api/customer/auth/logout", { method: "POST", body: {} });
    } catch {
      // Local token revocation keeps this device signed out even when the network is unavailable.
    }
    persistToken("");
    customer = null;
    orders = [];
    favorites = [];
    addresses = [];
    authPanel.hidden = false;
    dashboard.hidden = true;
    switchTab("login");
    setStatus("Cerraste sesión en este dispositivo.");
    window.dispatchEvent(new CustomEvent("jb:customer-session-changed"));
  });

  function appendAccountAccessPrompt(section) {
    const prompt = makeElement("p", "customer-account-muted", "Iniciá sesión para guardar favoritos y enviar una reseña verificada.");
    const signIn = makeElement("button", "button button-outline", "Iniciar sesión");
    signIn.type = "button";
    signIn.addEventListener("click", () => openButton.click());
    section.append(prompt, signIn);
  }

  async function mountProduct(product, root) {
    if (!product?.id || !product?.slug || !root) return;
    activeProduct = product;
    activeProductRoot = root;
    root.querySelector("[data-customer-engagement]")?.remove();
    const section = makeElement("section", "customer-product-engagement");
    section.dataset.customerEngagement = "true";
    const actions = makeElement("div", "customer-product-actions");
    const favoriteButton = makeElement("button", "button button-outline", "♡ Guardar en favoritos");
    favoriteButton.type = "button";
    favoriteButton.addEventListener("click", async () => {
      if (!token) {
        openButton.click();
        setStatus("Iniciá sesión para guardar este producto.");
        return;
      }
      try {
        await apiRequest("/api/customer/favorites", { method: "POST", body: { productId: product.id } });
        favoriteButton.textContent = "♥ Guardado en favoritos";
        favoriteButton.disabled = true;
      } catch (error) {
        if (/sesión|iniciá sesión/i.test(error.message)) openButton.click();
        setStatus(error.message, true);
      }
    });
    actions.append(favoriteButton);
    section.append(actions);

    const reviewsSection = makeElement("div", "customer-product-reviews");
    reviewsSection.append(makeElement("h2", "", "Opiniones de clientes"));
    const reviewList = makeElement("div", "customer-review-list");
    reviewList.setAttribute("aria-live", "polite");
    reviewsSection.append(reviewList);
    section.append(reviewsSection);
    root.append(section);

    async function loadReviews() {
      reviewList.replaceChildren();
      try {
        const data = await apiRequest("/api/catalog/" + encodeURIComponent(product.slug) + "/reviews", { authenticated: false });
        const reviews = Array.isArray(data.reviews) ? data.reviews : [];
        if (!reviews.length) {
          reviewList.append(makeElement("p", "customer-account-empty", "Todavía no hay opiniones publicadas."));
        } else {
          for (const review of reviews) {
            const card = makeElement("article", "customer-review-card");
            const rating = Math.max(0, Math.min(5, Number(review.rating) || 0));
            card.append(
              makeElement("div", "customer-review-rating", "★".repeat(rating)),
              makeElement("strong", "", review.title || "Opinión de cliente"),
              makeElement("p", "", review.body || ""),
              makeElement("span", "customer-account-muted", review.customerName || "Cliente"),
            );
            reviewList.append(card);
          }
        }
      } catch (error) {
        reviewList.append(makeElement("p", "customer-account-muted", error.message));
      }
    }

    async function renderReviewForm() {
      section.querySelector("[data-customer-review-form]")?.remove();
      section.querySelector("[data-customer-review-prompt]")?.remove();
      if (!token) {
        const prompt = makeElement("div", "customer-review-prompt");
        prompt.dataset.customerReviewPrompt = "true";
        appendAccountAccessPrompt(prompt);
        section.append(prompt);
        return;
      }
      const deliveredOrders = eligibleReviewOrders(orders);
      const form = makeElement("form", "customer-review-form");
      form.dataset.customerReviewForm = "true";
      form.append(makeElement("h3", "", "Dejá tu opinión"));
      if (!deliveredOrders.length) {
        form.append(makeElement("p", "customer-account-muted", "Podés opinar cuando uno de tus pedidos figure como entregado."));
        section.append(form);
        return;
      }
      const orderLabel = makeElement("label", "", "Pedido entregado");
      const orderSelect = makeElement("select");
      orderSelect.name = "orderId";
      orderSelect.required = true;
      for (const order of deliveredOrders) {
        const option = makeElement("option", "", "Pedido " + order.id);
        option.value = order.id;
        orderSelect.append(option);
      }
      orderLabel.append(orderSelect);
      const ratingLabel = makeElement("label", "", "Calificación");
      const ratingSelect = makeElement("select");
      ratingSelect.name = "rating";
      ratingSelect.required = true;
      for (let value = 5; value >= 1; value--) {
        const option = makeElement("option", "", value + " de 5 estrellas");
        option.value = String(value);
        ratingSelect.append(option);
      }
      ratingLabel.append(ratingSelect);
      const titleLabel = makeElement("label", "", "Título (opcional)");
      const titleInput = makeElement("input");
      titleInput.name = "title";
      titleInput.maxLength = 120;
      titleLabel.append(titleInput);
      const bodyLabel = makeElement("label", "", "Tu opinión");
      const bodyInput = makeElement("textarea");
      bodyInput.name = "body";
      bodyInput.minLength = 10;
      bodyInput.maxLength = 1500;
      bodyInput.required = true;
      bodyLabel.append(bodyInput);
      const submit = makeElement("button", "button button-dark", "Enviar opinión");
      submit.type = "submit";
      const message = makeElement("p", "customer-account-status");
      message.setAttribute("role", "status");
      form.append(orderLabel, ratingLabel, titleLabel, bodyLabel, submit, message);
      form.addEventListener("submit", async event => {
        event.preventDefault();
        submit.disabled = true;
        const data = new FormData(form);
        try {
          await apiRequest("/api/customer/reviews", {
            method: "POST",
            body: {
              productId: product.id,
              orderId: data.get("orderId"),
              rating: Number(data.get("rating")),
              title: data.get("title"),
              body: data.get("body"),
            },
          });
          form.reset();
          message.textContent = "Gracias. Tu opinión quedó pendiente de moderación antes de publicarse.";
        } catch (error) {
          message.textContent = error.message;
        } finally {
          submit.disabled = false;
        }
      });
      section.append(form);
    }

    await Promise.all([loadReviews(), renderReviewForm()]);
  }

  window.addEventListener("jb:customer-session-changed", () => {
    if (activeProduct && activeProductRoot?.isConnected) void mountProduct(activeProduct, activeProductRoot);
  });

  return { apiRequest, mountProduct, open: () => openButton.click(), get customer() { return customer; } };
}
