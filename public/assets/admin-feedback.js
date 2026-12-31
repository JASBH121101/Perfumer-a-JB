const ADMIN_FEEDBACK_OPERATION_LABELS = Object.freeze({
  "product-form": "Guardando producto…",
  "credit-payment-form": "Registrando abono…",
  "purchase-payment-form": "Registrando abono…",
  "operating-expense-payment-form": "Registrando abono…",
  "purchase-form": "Guardando compra…",
  "supplier-form": "Guardando proveedor…",
  "customer-form": "Guardando cliente…",
  "sale-form": "Registrando venta…",
  "operating-expense-form": "Guardando gasto…",
  "category-form": "Guardando categoría…",
  "storefront-form": "Guardando configuración de la tienda…",
  "catalog-settings-form": "Guardando configuración…",
  "currency-settings-form": "Guardando monedas…",
});

export function classifyAdminFeedback(value, errorFlag = false) {
  const text = String(value || "").trim().toLocaleLowerCase("es");
  if (!text) return null;
  const errorTerms = [
    "error", "falló", "fallo", "no se pudo", "no pudo", "no se completó", "no se completo",
    "no se confirmó", "no confirmó", "no se confirmo", "no confirmo",
    "no encontramos", "inválid", "invalido", "invalida",
    "no disponible", "no autorizado", "expiró", "expiró", "rechazado", "rechazada",
  ];
  if (errorFlag || errorTerms.some(term => text.includes(term))) return "error";

  const cancellationTerms = [
    "cancelado", "cancelada", "cancelación", "no se modificó",
    "no se modifico", "no se registró", "no se registro", "sin cambios",
  ];
  if (cancellationTerms.some(term => text.includes(term))) return "info";

  if (/\b(guardad[oa]|registrad[oa]|actualizad[oa]|eliminad[oa]|cread[oa]|publicad[oa]|recibid[oa]|confirmad[oa]|liquidada|completad[oa]|restaurad[oa]|activad[oa]|desactivad[oa]|vinculad[oa])\b/u.test(text)) {
    return "success";
  }
  if (/\b(guardando|registrando|actualizando|eliminando|creando|publicando|aplicando|subiendo|preparando|confirmando|procesando|revisando|enviando|sincronizando)\b/u.test(text)) {
    return "loading";
  }
  return "info";
}
export function getAdminOperationLabel(formId, submitterText = "") {
  const id = String(formId || "").trim();
  if (ADMIN_FEEDBACK_OPERATION_LABELS[id]) return ADMIN_FEEDBACK_OPERATION_LABELS[id];
  const label = String(submitterText || "").trim().replace(/[.…]+$/u, "");
  if (!label) return "Guardando cambios…";
  if (/abono|pago/iu.test(label)) return "Registrando abono…";
  if (/producto|perfume/iu.test(label)) return "Guardando producto…";
  if (/compra|pedido/iu.test(label)) return "Guardando compra…";
  if (/venta/iu.test(label)) return "Registrando venta…";
  if (/cliente/iu.test(label)) return "Guardando cliente…";
  if (/proveedor/iu.test(label)) return "Guardando proveedor…";
  if (/configuraci[oó]n/iu.test(label)) return "Guardando configuración…";
  return label.endsWith("…") ? label : label + "…";
}

function isCancellationMessage(text) {
  const value = String(text || "").toLocaleLowerCase("es");
  return ["cancelado", "cancelada", "cancelación", "no se modificó", "no se modifico", "no se registró", "no se registro"]
    .some(term => value.includes(term));
}
function initializeAdminFeedback() {
  if (globalThis.__MAISON_JB_ADMIN_FEEDBACK_READY__) return globalThis.MaisonJBAdminFeedback || null;
  const dashboard = document.querySelector("#dashboard");
  if (!dashboard) return null;

  let root = document.querySelector("#admin-feedback-root");
  if (!root) {
    root = document.createElement("section");
    root.id = "admin-feedback-root";
    root.className = "admin-feedback-root";
    root.setAttribute("aria-label", "Estado de operaciones");
    root.setAttribute("aria-live", "polite");
    root.setAttribute("aria-relevant", "additions text");
    document.body.append(root);
  }

  const activeOperations = new Map();
  const lastSeenMessage = new WeakMap();
  const toastRecords = new Set();
  const labels = {
    loading: "En curso",
    success: "Completado",
    error: "No se completó",
    info: "Información",
  };
  const icons = { loading: "", success: "✓", error: "!", info: "i" };

  const removeToast = record => {
    if (!record || record.removed) return;
    record.removed = true;
    if (record.timer) clearTimeout(record.timer);
    record.element.remove();
    toastRecords.delete(record);
  };

  const scheduleToastExpiry = record => {
    if (record.timer) clearTimeout(record.timer);
    record.element.classList.remove("admin-feedback-toast--leaving");
    record.timer = setTimeout(() => {
      if (record.removed) return;
      record.element.classList.add("admin-feedback-toast--leaving");
      record.timer = setTimeout(() => removeToast(record), 240);
    }, 4500);
  };

  const makeToast = (type, title, detail = "", persistent = false) => {
    const element = document.createElement("article");
    element.className = "admin-feedback-toast";
    element.dataset.state = type;
    element.setAttribute("role", type === "error" ? "alert" : "status");
    element.setAttribute("aria-live", type === "error" ? "assertive" : "polite");

    const icon = document.createElement("span");
    icon.className = "admin-feedback-toast-icon";
    icon.setAttribute("aria-hidden", "true");
    icon.textContent = icons[type] || "";
    if (type === "loading") icon.classList.add("admin-feedback-spinner");

    const copy = document.createElement("span");
    copy.className = "admin-feedback-toast-copy";
    const heading = document.createElement("strong");
    heading.className = "admin-feedback-toast-title";
    heading.textContent = String(title || labels[type] || "Estado");
    const description = document.createElement("span");
    description.className = "admin-feedback-toast-description";
    description.textContent = String(detail || "");
    description.hidden = !description.textContent;
    copy.append(heading, description);

    const dismiss = document.createElement("button");
    dismiss.className = "admin-feedback-toast-dismiss";
    dismiss.type = "button";
    dismiss.setAttribute("aria-label", "Cerrar notificación");
    dismiss.textContent = "×";
    dismiss.addEventListener("click", () => removeToast(record));

    element.append(icon, copy);
    if (type !== "loading") element.append(dismiss);
    root.append(element);

    const record = { element, icon, heading, description, timer: null, removed: false };
    toastRecords.add(record);
    while (toastRecords.size > 4) {
      const oldest = [...toastRecords].find(item => item !== record && item.element.dataset.state !== "loading");
      if (!oldest) break;
      removeToast(oldest);
    }
    if (!persistent && type !== "loading") scheduleToastExpiry(record);
    return record;
  };

  const updateToast = (record, type, title, detail = "", persistent = false) => {
    if (!record || record.removed) return makeToast(type, title, detail, persistent);
    record.element.dataset.state = type;
    record.element.setAttribute("role", type === "error" ? "alert" : "status");
    record.element.setAttribute("aria-live", type === "error" ? "assertive" : "polite");
    record.icon.className = "admin-feedback-toast-icon";
    record.icon.textContent = icons[type] || "";
    if (type === "loading") record.icon.classList.add("admin-feedback-spinner");
    record.heading.textContent = String(title || labels[type] || "Estado");
    record.description.textContent = String(detail || "");
    record.description.hidden = !record.description.textContent;
    const dismiss = record.element.querySelector(".admin-feedback-toast-dismiss");
    record.element.classList.remove("admin-feedback-toast--leaving");
    if (type === "loading") {
      dismiss?.remove();
      if (record.timer) clearTimeout(record.timer);
      record.timer = null;
    } else if (!dismiss) {
      const button = document.createElement("button");
      button.className = "admin-feedback-toast-dismiss";
      button.type = "button";
      button.setAttribute("aria-label", "Cerrar notificación");
      button.textContent = "×";
      button.addEventListener("click", () => removeToast(record));
      record.element.append(button);
    }
    if (!persistent && type !== "loading") scheduleToastExpiry(record);
    return record;
  };

  const operationForNode = (node, value = "") => {
    if (node?.closest) {
      const form = node.closest("form");
      if (form && activeOperations.has(form)) return activeOperations.get(form);
    }
    const messageId = String(node?.id || "");
    const text = String(value || "").toLocaleLowerCase("es");
    const candidates = [...activeOperations.values()].filter(operation => {
      const formId = operation.form.id;
      if (messageId === "admin-message") return formId === "product-form" && /producto|perfume/u.test(text);
      if (messageId === "purchase-message") return formId === "purchase-form" || formId === "purchase-payment-form";
      if (messageId === "operating-expense-message") return formId === "operating-expense-form" || formId === "operating-expense-payment-form";
      return false;
    });
    if (candidates.length === 1) return candidates[0];
    if (candidates.length === 0 && activeOperations.size === 1) return activeOperations.values().next().value;
    return null;
  };

  const clearOperation = (form, operation) => {
    if (operation.timer) clearTimeout(operation.timer);
    operation.submitter?.classList.remove("admin-feedback-pending");
    operation.submitter?.removeAttribute("aria-busy");
    if (form) {
      delete form.dataset.adminFeedbackPending;
      activeOperations.delete(form);
    }
  };

  const report = (node, value, errorFlag = false) => {
    if (!node || typeof value !== "string") return;
    const text = value.trim();
    if (!text) return;
    lastSeenMessage.set(node, { text, at: Date.now() });
    const type = classifyAdminFeedback(text, errorFlag);
    if (!type) return;
    const operation = operationForNode(node, text);
    const isHoldMessage = /esper[aá] a que termine el guardado/u.test(text.toLocaleLowerCase("es"));

    if (operation) {
      const form = operation.form;
      const title = type === "loading"
        ? text
        : type === "success"
          ? text
          : type === "error"
            ? text
            : text;
      operation.toast = updateToast(operation.toast, type, title, "", type === "loading");
      if ((type === "success" || type === "error" || (type === "info" && isCancellationMessage(text))) && !isHoldMessage) {
        clearOperation(form, operation);
      }
      return;
    }

    // Do not turn routine list refreshes into floating alerts. Only actionable
    // completion, failure or cancellation messages are promoted to a toast.
    if (type === "success" || type === "error" || isCancellationMessage(text)) {
      makeToast(type, text, "", false);
    }
  };

  const beginOperation = (form, submitter) => {
    const existing = activeOperations.get(form);
    if (existing) return existing;
    const button = submitter instanceof HTMLElement
      ? submitter
      : form.querySelector('button[type="submit"],input[type="submit"]');
    const title = getAdminOperationLabel(form.id, button?.textContent || button?.value || "");
    const toast = makeToast("loading", title, "Estamos procesando la solicitud.", true);
    const operation = { form, submitter: button, toast, timer: null };
    activeOperations.set(form, operation);
    form.dataset.adminFeedbackPending = "true";
    button?.classList.add("admin-feedback-pending");
    button?.setAttribute("aria-busy", "true");
    operation.timer = setTimeout(() => {
      if (!activeOperations.has(form)) return;
      updateToast(toast, "error", "No recibimos confirmación del resultado.",
        "Verificá el registro antes de repetir la operación.", false);
      clearOperation(form, operation);
    }, 120000);
    return operation;
  };

  document.addEventListener("submit", event => {
    const form = event.target;
    if (!(form instanceof HTMLFormElement) || !dashboard.contains(form)) return;
    if (form.id === "login-form" || form.id === "setup-form" || form.dataset.adminFeedbackIgnore === "true") return;
    if (form.closest("[hidden]")) return;
    if (activeOperations.has(form)) {
      event.preventDefault();
      event.stopImmediatePropagation();
      return;
    }
    beginOperation(form, event.submitter);
  }, true);

  const inspectMessageNode = node => {
    if (!(node instanceof HTMLElement)) return;
    // Messages inside collapsed/hidden panels remain local; they must not interrupt the active screen.
    if (node.closest("[hidden]")) return;
    if (!node.matches(".form-message, #admin-message")) return;
    const text = (node.textContent || "").trim();
    if (!text) return;
    const previous = lastSeenMessage.get(node);
    if (previous?.text === text && Date.now() - previous.at < 1000) return;
    report(node, text, node.dataset.state === "error" || node.getAttribute("aria-invalid") === "true");
  };

  const observer = new MutationObserver(records => {
    for (const record of records) {
      const target = record.target instanceof HTMLElement ? record.target : record.target.parentElement;
      if (target) {
        inspectMessageNode(target.matches?.(".form-message, #admin-message")
          ? target
          : target.closest?.(".form-message, #admin-message"));
      }
      for (const added of record.addedNodes || []) {
        if (!(added instanceof HTMLElement)) continue;
        inspectMessageNode(added);
        added.querySelectorAll?.(".form-message, #admin-message").forEach(inspectMessageNode);
      }
    }
  });
  observer.observe(dashboard, { subtree: true, childList: true, characterData: true });

  const api = Object.freeze({
    report,
    classify: classifyAdminFeedback,
    get pendingCount() { return activeOperations.size; },
  });
  globalThis.MaisonJBAdminFeedback = api;
  globalThis.__MAISON_JB_ADMIN_FEEDBACK_READY__ = true;
  return api;
}

if (typeof document !== "undefined") {
  const boot = () => initializeAdminFeedback();
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot, { once: true });
  else boot();
}
