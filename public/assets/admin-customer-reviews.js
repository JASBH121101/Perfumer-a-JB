import { readAdminSessionToken } from "./admin-session.js?v=20261122-remember-me-v2";

const panel = document.querySelector('[data-operation-view="customer-reviews"]');
if (panel) {
  const list = panel.querySelector("[data-review-list]");
  const message = panel.querySelector("[data-review-message]");
  const refresh = panel.querySelector("[data-review-refresh]");
  const apiBase = String(globalThis.PERFUMERIA_CONFIG?.apiBaseUrl ?? "").trim();
  const apiRoot = apiBase
    ? new URL(apiBase.endsWith("/") ? apiBase : apiBase + "/")
    : new URL("../api/", import.meta.url);

  function setMessage(value, isError = false) {
    message.textContent = String(value || "");
    message.dataset.tone = isError ? "error" : "";
  }

  async function api(path, options = {}) {
    const url = new URL(String(path).replace(/^\/api\//u, ""), apiRoot);
    const headers = new Headers(options.headers || {});
    headers.set("Authorization", "Bearer " + readAdminSessionToken());
    if (options.body !== undefined) headers.set("Content-Type", "application/json");
    const response = await fetch(url, {
      method: options.method || "GET",
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      credentials: "omit",
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload.message || "No se pudieron cargar las opiniones.");
    return payload;
  }

  function element(tag, className, value) {
    const node = document.createElement(tag);
    if (className) node.classList.add(...String(className).split(/\s+/u).filter(Boolean));
    if (value !== undefined) node.textContent = String(value);
    return node;
  }

  function render(reviews) {
    list.replaceChildren();
    if (!reviews.length) {
      list.append(element("p", "customer-review-moderation-empty", "No hay opiniones pendientes de revisión."));
      return;
    }
    for (const review of reviews) {
      const card = element("article", "customer-review-moderation-card");
      const header = element("div", "customer-review-moderation-header");
      header.append(
        element("strong", "", review.title || "Opinión de cliente"),
        element("span", "customer-review-moderation-rating", "★".repeat(Math.max(0, Math.min(5, Number(review.rating) || 0)))),
      );
      card.append(header);
      card.append(element("p", "customer-review-moderation-body", review.body || ""));
      card.append(element("small", "muted", "Cliente: " + (review.customerName || "Cliente") + " · Pedido verificado: " + (review.orderId || "—")));
      const actions = element("div", "customer-review-moderation-actions");
      for (const action of [{ status: "approved", label: "Aprobar" }, { status: "rejected", label: "Rechazar" }]) {
        const button = element("button", action.status === "approved" ? "button button-dark" : "button button-outline", action.label);
        button.type = "button";
        button.addEventListener("click", async () => {
          button.disabled = true;
          try {
            await api("/api/admin/reviews/" + encodeURIComponent(review.id), {
              method: "PATCH",
              body: { status: action.status },
            });
            card.remove();
            if (!list.querySelector(".customer-review-moderation-card")) render([]);
            setMessage(action.status === "approved" ? "Opinión aprobada y publicada." : "Opinión rechazada.");
          } catch (error) {
            setMessage(error.message, true);
            button.disabled = false;
          }
        });
        actions.append(button);
      }
      card.append(actions);
      list.append(card);
    }
  }

  async function load() {
    refresh.disabled = true;
    setMessage("Cargando opiniones pendientes…");
    try {
      const result = await api("/api/admin/reviews?status=pending");
      render(Array.isArray(result.reviews) ? result.reviews : []);
      setMessage("Opiniones pendientes: " + (Array.isArray(result.reviews) ? result.reviews.length : 0));
    } catch (error) {
      setMessage(error.message, true);
      list.replaceChildren();
    } finally {
      refresh.disabled = false;
    }
  }

  refresh.addEventListener("click", load);
  panel.addEventListener("focusin", () => {
    if (panel.dataset.loaded !== "true") {
      panel.dataset.loaded = "true";
      load();
    }
  }, { once: true });
  document.querySelector('[data-operation-open="customer-reviews"]')?.addEventListener("click", () => {
    panel.dataset.loaded = "true";
    load();
  });
}
