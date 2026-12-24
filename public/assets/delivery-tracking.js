const $ = selector => document.querySelector(selector);
const form = $("#delivery-tracking-form");
const referenceInput = $("#tracking-reference");
const message = $("#delivery-tracking-message");
const resultHost = $("#delivery-tracking-result");
const apiBase = String(globalThis.PERFUMERIA_CONFIG?.apiBaseUrl ?? "").trim();

const STATUS_LABELS = Object.freeze({
  quoted: "Cotización preparada",
  assigned: "Operador asignado",
  preparing: "Preparando tu entrega",
  dispatched: "En camino",
  attempt_failed: "Intento de entrega no completado",
  return_pending: "Retorno en proceso",
  delivered: "Entrega completada",
  returned: "Producto devuelto",
  cancelled: "Entrega cancelada",
});

function setMessage(text, tone = "") {
  message.textContent = String(text || "");
  message.dataset.tone = tone;
}
function formatDate(value) {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "Fecha no disponible";
  return new Intl.DateTimeFormat("es-NI", { dateStyle: "medium", timeStyle: "short" }).format(date);
}
function element(tag, className = "", text = "") {
  const item = document.createElement(tag);
  if (className) item.classList.add(...String(className).split(/\s+/u).filter(Boolean));
  if (text) item.textContent = String(text);
  return item;
}
function renderTracking(tracking) {
  resultHost.replaceChildren();
  resultHost.hidden = false;
  const status = element("div", "delivery-tracking-current-status");
  status.append(
    element("span", "eyebrow", "ESTADO ACTUAL"),
    element("h2", "", STATUS_LABELS[tracking.status] || tracking.status),
  );
  if (tracking.carrier) status.append(element("p", "muted", "Operador: " + tracking.carrier));
  if (tracking.estimatedMinDays !== null && tracking.estimatedMinDays !== undefined &&
      tracking.estimatedMaxDays !== null && tracking.estimatedMaxDays !== undefined) {
    status.append(element("p", "muted", "Plazo comunicado: " + tracking.estimatedMinDays + "–" + tracking.estimatedMaxDays + " día(s)"));
  }
  status.append(element("small", "muted", "Última actualización: " + formatDate(tracking.updatedAt)));
  resultHost.append(status);

  const heading = element("h3", "", "Actualizaciones");
  resultHost.append(heading);
  const list = element("ol", "delivery-tracking-timeline");
  for (const event of tracking.events || []) {
    const row = element("li", "delivery-tracking-event");
    row.append(
      element("strong", "", STATUS_LABELS[event.status] || event.status),
      element("p", "", event.message || "Se registró una actualización de la entrega."),
      element("small", "muted", formatDate(event.createdAt)),
    );
    list.append(row);
  }
  if (!(tracking.events || []).length) {
    list.append(element("li", "muted", "Todavía no hay actualizaciones públicas."));
  }
  resultHost.append(list);
}
async function lookup(reference) {
  const normalized = String(reference || "").trim().toUpperCase();
  if (!/^[A-F0-9]{32}$/u.test(normalized)) {
    throw new Error("Ingresá una referencia válida de 32 caracteres.");
  }
  if (!apiBase) throw new Error("El servicio de seguimiento no está configurado.");
  const base = new URL(apiBase.endsWith("/") ? apiBase : apiBase + "/");
  const endpoint = new URL("public/deliveries/track/" + encodeURIComponent(normalized), base);
  const response = await fetch(endpoint, {
    method: "GET",
    headers: { Accept: "application/json" },
    credentials: "omit",
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok || body.success !== true || !body.tracking) {
    throw new Error("No se encontró una entrega con esa referencia. Verificá el código e intentá nuevamente.");
  }
  return body.tracking;
}

form?.addEventListener("submit", async event => {
  event.preventDefault();
  const button = form.querySelector('button[type="submit"]');
  if (button) button.disabled = true;
  resultHost.hidden = true;
  resultHost.replaceChildren();
  setMessage("Consultando seguimiento…");
  try {
    const tracking = await lookup(referenceInput.value);
    renderTracking(tracking);
    setMessage("Seguimiento actualizado.", "success");
    const url = new URL(location.href);
    url.searchParams.set("ref", referenceInput.value.trim().toUpperCase());
    history.replaceState(null, "", url);
  } catch (error) {
    setMessage(error?.message || "No se pudo consultar el seguimiento.", "error");
  } finally {
    if (button) button.disabled = false;
  }
});

const initialReference = new URLSearchParams(location.search).get("ref");
if (initialReference) {
  referenceInput.value = initialReference.toUpperCase();
  form?.requestSubmit();
}
