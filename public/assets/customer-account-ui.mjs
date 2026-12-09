const SESSION_KEY = "jb-customer-session-v1";

export function eligibleReviewOrders(orders) {
  return (Array.isArray(orders) ? orders : []).filter(order =>
    order && ["delivered", "completed"].includes(String(order.status ?? "").toLowerCase())
  );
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
  let activeProduct = null;
  let activeProductRoot = null;

  try {
    token = sessionStorage.getItem(SESSION_KEY) || "";
  } catch {
    token = "";
  }

  const heading = document.querySelector(".catalog-section-heading");
  const openButton = makeElement("button", "button button-outline customer-account-open", "Mi cuenta");
  openButton.type = "button";
  openButton.setAttribute("aria-haspopup", "dialog");
  if (heading) heading.append(openButton);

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
          <label>Correo electrónico<input name="email" type="email" autocomplete="email" maxlength="160" required></label>
          <label>Contraseña<input name="password" type="password" autocomplete="current-password" minlength="10" maxlength="128" required></label>
          <button class="button button-dark" type="submit">Iniciar sesión</button>
        </form>
        <form class="customer-account-form" data-account-form="register" hidden>
          <label>Nombre completo<input name="fullName" type="text" autocomplete="name" minlength="2" maxlength="120" required></label>
          <label>WhatsApp (opcional)<input name="phone" type="tel" inputmode="tel" autocomplete="tel" maxlength="32"></label>
          <label>Correo electrónico<input name="email" type="email" autocomplete="email" maxlength="160" required></label>
          <label>Crear contraseña<input name="password" type="password" autocomplete="new-password" minlength="10" maxlength="128" required></label>
          <button class="button button-dark" type="submit">Crear mi cuenta</button>
        </form>
        <p class="customer-account-guest-note">También podés comprar como invitado. Crear una cuenta es opcional.</p>
      </section>
      <section data-account-dashboard hidden>
        <div class="customer-account-profile">
          <div><span class="customer-account-label">Sesión iniciada</span><strong data-account-name></strong><span data-account-email></span></div>
          <button type="button" class="button button-outline" data-account-logout>Cerrar sesión</button>
        </div>
        <section class="customer-account-section">
          <h3>Mis pedidos</h3><p class="customer-account-muted">Historial de solicitudes registradas con tu correo o WhatsApp.</p>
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
      const item = makeElement("li", "customer-account-list-item");
      const copy = makeElement("div", "customer-account-list-copy");
      copy.append(
        makeElement("strong", "", "Pedido " + order.id),
        makeElement("span", "", String(order.status || "Registrado") + " · " + String(order.currencyCode || "") + " " +
          (Number(order.totalMinor || 0) / 100).toLocaleString("es-NI", { minimumFractionDigits: 2, maximumFractionDigits: 2 })),
      );
      item.append(copy);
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
    const [profile, orderData, favoriteData] = await Promise.all([
      apiRequest("/api/customer/auth/me"),
      apiRequest("/api/customer/orders"),
      apiRequest("/api/customer/favorites"),
    ]);
    customer = profile.customer;
    orders = Array.isArray(orderData.orders) ? orderData.orders : [];
    favorites = Array.isArray(favoriteData.favorites) ? favoriteData.favorites : [];
    $("[data-account-name]").textContent = customer.fullName || "Cliente JB";
    $("[data-account-email]").textContent = customer.email || "";
    renderOrders();
    renderFavorites();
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
  openButton.addEventListener("click", async () => {
    if (!dialog.open) dialog.showModal();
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
    const submit = form.querySelector("button[type=submit]");
    submit.disabled = true;
    setStatus("Validando tus datos…");
    try {
      await completeAuthentication("/api/customer/auth/login", {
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
