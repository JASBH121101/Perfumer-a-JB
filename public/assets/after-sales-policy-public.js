const host = document.querySelector("#after-sales-public-content");
const API_BASE_URL = String(globalThis.PERFUMERIA_CONFIG?.apiBaseUrl ?? "").trim();
const API_ROOT = API_BASE_URL
  ? new URL(API_BASE_URL.endsWith("/") ? API_BASE_URL : API_BASE_URL + "/")
  : new URL("../api/", import.meta.url);

function element(tag, className = "", text = "") {
  const item = document.createElement(tag);
  if (className) item.classList.add(...String(className).split(/\s+/u).filter(Boolean));
  if (text) item.textContent = String(text);
  return item;
}
function renderPolicy(policy) {
  if (!host) return;
  if (!policy) {
    host.replaceChildren(element("p", "muted", "Las políticas posventa todavía no están publicadas. Si necesitás ayuda con un pedido, contactanos por WhatsApp desde el catálogo."));
    return;
  }
  const sections = [
    ["Devoluciones", policy.returnWindowDays, policy.returnTerms],
    ["Cambios", policy.exchangeWindowDays, policy.exchangeTerms],
    ["Garantía", policy.warrantyWindowDays, policy.warrantyTerms],
  ];
  const fragment = document.createDocumentFragment();
  for (const [title, days, terms] of sections) {
    const section = element("section", "after-sales-policy-card");
    section.append(element("h2", "", title));
    section.append(element("p", "after-sales-policy-window",
      days == null ? "Plazo: consultar condiciones" : "Plazo: " + days + " días"));
    section.append(element("p", "", terms));
    fragment.append(section);
  }
  if (policy.contactInstructions) {
    const contact = element("section", "after-sales-policy-contact");
    contact.append(element("h2", "", "Cómo solicitar atención"));
    contact.append(element("p", "", policy.contactInstructions));
    fragment.append(contact);
  }
  fragment.append(element("p", "muted after-sales-policy-updated",
    policy.updatedAt ? "Política actualizada: " + new Intl.DateTimeFormat("es-NI", { dateStyle: "long" }).format(new Date(policy.updatedAt)) : ""));
  host.replaceChildren(fragment);
}
async function loadPolicy() {
  if (!host) return;
  try {
    const response = await fetch(new URL("public/after-sales-policy", API_ROOT), {
      method: "GET", credentials: "omit", cache: "no-store", headers: { Accept: "application/json" },
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.message || "No se pudieron cargar las políticas.");
    renderPolicy(result.policy || null);
  } catch {
    host.replaceChildren(element("p", "muted", "No fue posible cargar las políticas en este momento. Contactanos por WhatsApp desde el catálogo."));
  }
}
void loadPolicy();
