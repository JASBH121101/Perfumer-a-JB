import { readAdminSessionToken } from "./admin-session.js?v=20261209-remember-me-v2";

const $ = selector => document.querySelector(selector);
const panel = $("#admin-panel-orders");
const apiBase = String(globalThis.PERFUMERIA_CONFIG?.apiBaseUrl ?? "").trim();
const apiRoot = apiBase
  ? new URL(apiBase.endsWith("/") ? apiBase : apiBase + "/")
  : new URL("../api/", import.meta.url);
const labels = {
  requested: "Recibida",
  under_review: "En revisión",
  approved: "Aprobada",
  rejected: "Rechazada",
  received: "Producto recibido",
  resolved: "Resuelta",
  closed: "Cerrada",
  return: "Devolución",
  exchange: "Cambio",
  refund: "Reembolso",
};
const transitions = {
  requested: ["under_review", "rejected"],
  under_review: ["approved", "rejected"],
  approved: ["received", "closed"],
  received: ["resolved"],
  rejected: ["closed"],
  resolved: [],
  closed: [],
};
let products = [];
let bundles = [];
let cases = [];

function el(tag, className = "", text = "") {
  const item = document.createElement(tag);
  if (className) item.className = className;
  if (text !== undefined && text !== null) item.textContent = String(text);
  return item;
}
function option(select, value, text) {
  const item = el("option", "", text);
  item.value = value;
  select.append(item);
}
function statusMessage(host, message, tone = "") {
  host.textContent = String(message || "");
  host.dataset.tone = tone;
}
async function api(path, options = {}) {
  const endpoint = new URL(String(path).replace(/^\/api\//u, ""), apiRoot);
  const token = readAdminSessionToken();
  if (!token) throw new Error("Iniciá sesión para administrar combos y casos posventa.");
  const response = await fetch(endpoint, {
    ...options,
    credentials: "include",
    cache: "no-store",
    headers: {
      Accept: "application/json",
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: "Bearer " + token } : {}),
      ...(options.headers || {}),
    },
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(payload.message || "La operación no pudo completarse.");
    error.status = response.status;
    throw error;
  }
  return payload;
}
function field(labelText, control) {
  const label = el("label", "", labelText);
  label.append(control);
  return label;
}
function selectControl(name, values) {
  const select = el("select");
  select.name = name;
  for (const [value, text] of values) option(select, value, text);
  return select;
}
function button(text, variant = "button-outline") {
  const item = el("button", "button " + variant, text);
  item.type = "button";
  return item;
}

function buildSection() {
  if (!panel || $("#commerce-operations-panel")) return;
  const section = el("section", "admin-card commerce-operations-panel");
  section.id = "commerce-operations-panel";
  section.setAttribute("aria-labelledby", "commerce-operations-title");
  const heading = el("div", "card-heading");
  heading.append(el("div", "", ""));
  heading.lastChild.append(el("p", "eyebrow", "OPERACIONES COMERCIALES"), el("h2", "", "Combos y posventa"));
  heading.append(el("p", "muted", "Control de componentes, devoluciones, cambios y liquidaciones sin alterar el historial original de ventas."));
  section.append(heading);

  const grid = el("div", "commerce-operations-grid");
  const bundleCard = el("section", "commerce-operations-subcard");
  bundleCard.append(el("h3", "", "Combos de inventario"));
  bundleCard.append(el("p", "muted", "Vinculá un producto de presentación con sus componentes reales. La disponibilidad se calcula con el componente más limitado."));
  const bundleForm = el("form", "stack-form");
  bundleForm.id = "commerce-bundle-form";
  const parentSelect = el("select");
  parentSelect.name = "bundleProductId";
  parentSelect.required = true;
  bundleForm.append(field("Producto que representa el combo", parentSelect));
  parentSelect.addEventListener("change", () => {
    for (const select of bundleForm.querySelectorAll('[name="componentProductId"]')) {
      const selected = select.value === parentSelect.value ? "" : select.value;
      fillProductSelect(select, parentSelect.value || null);
      select.value = selected;
    }
  });
  const components = el("div", "commerce-bundle-components");
  components.id = "commerce-bundle-components";
  bundleForm.append(el("h4", "", "Componentes y cantidades"), components);
  const addComponent = button("＋ Agregar componente");
  addComponent.id = "commerce-bundle-add-component";
  bundleForm.append(addComponent);
  const activeLabel = el("label", "checkbox-row", "Combo disponible para venta");
  const active = el("input");
  active.type = "checkbox";
  active.name = "isActive";
  active.checked = true;
  activeLabel.prepend(active);
  bundleForm.append(activeLabel);
  const saveBundle = el("button", "button button-dark", "Guardar combo");
  saveBundle.type = "submit";
  bundleForm.append(saveBundle);
  const bundleMessage = el("p", "form-message");
  bundleMessage.id = "commerce-bundle-message";
  bundleMessage.setAttribute("role", "status");
  bundleCard.append(bundleForm, bundleMessage);
  const bundleList = el("div", "commerce-operations-list");
  bundleList.id = "commerce-bundle-list";
  bundleCard.append(el("h4", "", "Combos configurados"), bundleList);

  const casesCard = el("section", "commerce-operations-subcard");
  casesCard.append(el("h3", "", "Casos de devolución, cambio y reembolso"));
  casesCard.append(el("p", "muted", "Solo se aceptan solicitudes vinculadas a una venta real. Los reembolsos quedan limitados a los importes efectivamente recibidos y a la moneda original."));
  const caseForm = el("form", "stack-form");
  caseForm.id = "commerce-after-sales-form";
  caseForm.append(field("Origen del pedido", selectControl("orderType", [["public","Pedido del catálogo"],["sales","Venta registrada"]])));
  const orderId = el("input");
  orderId.name = "orderId";
  orderId.required = true;
  orderId.maxLength = 128;
  orderId.placeholder = "Identificador del pedido";
  caseForm.append(field("ID del pedido", orderId));
  caseForm.append(field("Tipo de solicitud", selectControl("caseType", [["return","Devolución"],["exchange","Cambio"],["refund","Reembolso"]])));
  const reason = el("textarea");
  reason.name = "reason";
  reason.required = true;
  reason.minLength = 3;
  reason.maxLength = 1000;
  reason.rows = 3;
  reason.placeholder = "Describí el motivo de la solicitud";
  caseForm.append(field("Motivo", reason));
  const createCase = el("button", "button button-dark", "Registrar caso");
  createCase.type = "submit";
  caseForm.append(createCase);
  const caseMessage = el("p", "form-message");
  caseMessage.id = "commerce-after-sales-message";
  caseMessage.setAttribute("role", "status");
  casesCard.append(caseForm, caseMessage);
  const caseList = el("div", "commerce-operations-list");
  caseList.id = "commerce-after-sales-list";
  casesCard.append(el("h4", "", "Seguimiento y liquidaciones"), caseList);

  grid.append(bundleCard, casesCard);
  section.append(grid);
  panel.insertBefore(section, panel.children[1] || null);

  addComponent.addEventListener("click", () => addComponentRow(components));
  bundleForm.addEventListener("submit", async event => {
    event.preventDefault();
    const message = $("#commerce-bundle-message");
    const submit = bundleForm.querySelector('button[type="submit"]');
    if (submit) submit.disabled = true;
    try {
      const rows = [...components.querySelectorAll("[data-bundle-row]")].map(row => ({
        productId: row.querySelector('[name="componentProductId"]').value,
        quantity: Number(row.querySelector('[name="componentQuantity"]').value),
      }));
      const result = await api("/api/admin/commerce-operations/bundles", {
        method: "POST",
        body: JSON.stringify({
          bundleProductId: parentSelect.value,
          components: rows,
          isActive: active.checked,
        }),
      });
      statusMessage(message, "Combo guardado y disponibilidad recalculada.", "success");
      renderBundles(result.bundle ? [result.bundle, ...bundles.filter(item => item.id !== result.bundle.id)] : bundles);
      await loadBundles();
    } catch (error) {
      statusMessage(message, error?.message || "No se pudo guardar el combo.", "error");
    } finally {
      if (submit) submit.disabled = false;
    }
  });
  caseForm.addEventListener("submit", async event => {
    event.preventDefault();
    const message = $("#commerce-after-sales-message");
    const submit = caseForm.querySelector('button[type="submit"]');
    if (submit) submit.disabled = true;
    try {
      const form = new FormData(caseForm);
      const type = String(form.get("orderType"));
      const result = await api("/api/admin/after-sales-cases", {
        method: "POST",
        body: JSON.stringify({
          [type === "public" ? "publicOrderId" : "salesOrderId"]: String(form.get("orderId")).trim(),
          caseType: form.get("caseType"),
          reason: form.get("reason"),
        }),
      });
      caseForm.reset();
      statusMessage(message, "Caso registrado: " + result.case.caseNumber, "success");
      await loadCases();
    } catch (error) {
      statusMessage(message, error?.message || "No se pudo registrar el caso.", "error");
    } finally {
      if (submit) submit.disabled = false;
    }
  });
  loadProducts().then(() => {
    fillProductSelect(parentSelect, null);
    addComponentRow(components);
  }).catch(error => statusMessage(bundleMessage, error.message, "error"));
  loadBundles();
  loadCases();
}

function fillProductSelect(select, excluded) {
  select.replaceChildren();
  option(select, "", "Seleccionar producto");
  for (const item of products) {
    if (item.id === excluded || item.status !== "published") continue;
    option(select, item.id, item.name);
  }
}
function addComponentRow(host) {
  if (host.children.length >= 20) return;
  const row = el("div", "commerce-bundle-component-row");
  row.dataset.bundleRow = "true";
  const product = el("select");
  product.name = "componentProductId";
  product.required = true;
  fillProductSelect(product, $("#commerce-bundle-form [name='bundleProductId']")?.value || null);
  product.addEventListener("change", () => {
    const parentId = $("#commerce-bundle-form [name='bundleProductId']")?.value || null;
    for (const sibling of host.querySelectorAll('[name="componentProductId"]')) {
      const selected = sibling.value;
      fillProductSelect(sibling, parentId);
      sibling.value = selected;
    }
  });
  const quantity = el("input");
  quantity.type = "number";
  quantity.name = "componentQuantity";
  quantity.min = "1";
  quantity.max = "100";
  quantity.step = "1";
  quantity.value = "1";
  quantity.required = true;
  const remove = button("Quitar");
  remove.addEventListener("click", () => row.remove());
  row.append(field("Producto componente", product), field("Cantidad", quantity), remove);
  host.append(row);
}
async function loadProducts() {
  const data = await api("/api/admin/bootstrap-data");
  products = Array.isArray(data.products) ? data.products : [];
  const parent = $("#commerce-bundle-form [name='bundleProductId']");
  const components = $("#commerce-bundle-components");
  fillProductSelect(parent, null);
  if (components) {
    for (const select of components.querySelectorAll('[name="componentProductId"]')) {
      const selected = select.value;
      fillProductSelect(select, parent.value || null);
      select.value = selected;
    }
  }
}
function renderBundles(items) {
  const host = $("#commerce-bundle-list");
  if (!host) return;
  bundles = Array.isArray(items) ? items : [];
  host.replaceChildren();
  if (!bundles.length) {
    host.append(el("p", "muted", "Todavía no hay combos configurados."));
    return;
  }
  for (const item of bundles) {
    const card = el("article", "commerce-operation-item");
    card.append(el("strong", "", item.name + (item.isActive ? " · Activo" : " · Inactivo")));
    card.append(el("p", "muted", item.components.map(component => component.quantity + " × " + component.name).join(" · ")));
    card.append(el("p", "", "Disponibles según componentes: " + item.availableBundles));
    const toggle = button(item.isActive ? "Desactivar" : "Activar");
    toggle.addEventListener("click", async () => {
      toggle.disabled = true;
      try {
        await api("/api/admin/commerce-operations/bundles/" + encodeURIComponent(item.id) + "/status", {
          method: "PATCH",
          body: JSON.stringify({ isActive: !item.isActive }),
        });
        await loadBundles();
      } catch (error) {
        statusMessage(host, error.message, "error");
      } finally {
        toggle.disabled = false;
      }
    });
    card.append(toggle);
    host.append(card);
  }
}
async function loadBundles() {
  try {
    const data = await api("/api/admin/commerce-operations/bundles");
    renderBundles(data.bundles);
  } catch (error) {
    statusMessage($("#commerce-bundle-message"), error?.message || "No se pudieron cargar los combos.", "error");
  }
}
function renderCases(items) {
  const host = $("#commerce-after-sales-list");
  if (!host) return;
  cases = Array.isArray(items) ? items : [];
  host.replaceChildren();
  if (!cases.length) {
    host.append(el("p", "muted", "No hay casos posventa registrados."));
    return;
  }
  for (const item of cases) {
    const card = el("article", "commerce-operation-item");
    card.append(el("strong", "", item.caseNumber + " · " + (labels[item.caseType] || item.caseType)));
    card.append(el("p", "", (labels[item.status] || item.status) + " · " + (item.customerName || "Cliente no vinculado") + " · " + item.currencyCode));
    card.append(el("p", "muted", item.reason));
    for (const line of item.items || []) card.append(el("p", "muted", line.quantity + " × " + line.productName + (line.conditionNote ? " · " + line.conditionNote : "")));
    const next = transitions[item.status] || [];
    if (next.length) {
      const form = el("form", "commerce-case-transition-form");
      const status = selectControl("status", next.map(value => [value, labels[value] || value]));
      const note = el("input");
      note.name = "adminNote";
      note.maxLength = 1000;
      note.placeholder = "Nota interna";
      form.append(field("Siguiente estado", status), field("Nota", note));
      const settlementType = selectControl("settlementType", [
        ["cash_refund","Reembolso en efectivo"],
        ["transfer_refund","Reembolso por transferencia"],
        ["store_credit","Crédito a favor"],
        ["exchange","Cambio"],
      ]);
      const amount = el("input");
      amount.type = "number";
      amount.name = "amountMinor";
      amount.min = "0";
      amount.step = "1";
      amount.placeholder = "Importe en unidad menor (opcional)";
      const reference = el("input");
      reference.name = "reference";
      reference.maxLength = 160;
      reference.placeholder = "Referencia de liquidación";
      form.append(field("Liquidación (solo al resolver/cerrar)", settlementType), field("Importe menor", amount), field("Referencia", reference));
      const submit = el("button", "button button-dark", "Actualizar caso");
      submit.type = "submit";
      form.append(submit);
      form.addEventListener("submit", async event => {
        event.preventDefault();
        submit.disabled = true;
        try {
          const formData = new FormData(form);
          const payload = {
            status: formData.get("status"),
            adminNote: formData.get("adminNote"),
          };
          const rawAmount = String(formData.get("amountMinor") ?? "").trim();
          if (rawAmount) {
            if (!Number.isSafeInteger(Number(rawAmount)) || Number(rawAmount) < 0) throw new Error("El importe debe ser un entero no negativo.");
            payload.settlement = {
              settlementType: formData.get("settlementType"),
              amountMinor: Number(rawAmount),
              currencyCode: item.currencyCode,
              reference: formData.get("reference"),
            };
          }
          await api("/api/admin/after-sales-cases/" + encodeURIComponent(item.id), {
            method: "PATCH",
            body: JSON.stringify(payload),
          });
          await loadCases();
        } catch (error) {
          statusMessage($("#commerce-after-sales-message"), error?.message || "No se pudo actualizar el caso.", "error");
        } finally {
          submit.disabled = false;
        }
      });
      card.append(form);
    }
    for (const event of item.events || []) {
      const from = event.fromStatus ? (labels[event.fromStatus] || event.fromStatus) : "Creación";
      const to = labels[event.toStatus] || event.toStatus;
      card.append(el("p", "muted", "Historial: " + from + " → " + to + (event.note ? " · " + event.note : "") + " · " + new Date(event.createdAt).toLocaleString("es-NI")));
    }
    for (const settlement of item.settlements || []) {
      card.append(el("p", "muted", "Liquidación: " + (labels[settlement.settlementType] || settlement.settlementType) + " · " + settlement.amountMinor + " " + settlement.currencyCode + (settlement.reference ? " · " + settlement.reference : "")));
    }
    host.append(card);
  }
}
async function loadCases() {
  try {
    const data = await api("/api/admin/after-sales-cases?limit=100");
    renderCases(data.cases);
  } catch (error) {
    statusMessage($("#commerce-after-sales-message"), error?.message || "No se pudieron cargar los casos posventa.", "error");
  }
}
buildSection();
