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
  if (!host || !policy) return;
  const sections = [
    ["Devoluciones", policy.returnWindowDays, policy.returnTerms],
    ["Cambios", policy.exchangeWindowDays, policy.exchangeTerms],
    ["Garantía", policy.warrantyWindowDays, policy.warrantyTerms],
  ];
  const fragment = document.createDocumentFragment();
  for (const [title, days, terms] of sections) {
    const section = element("section", "after-sales-policy-card");
    section.append(element("h2", "", title));
    if (days != null) {
      section.append(element("p", "after-sales-policy-window", "Plazo informado: " + days + " días"));
    }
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
    // Keep the complete, reviewed public policy in the page when no admin policy is published.
    // A published admin policy may still replace this fallback through the existing editor.
    renderPolicy(result.policy || null);
  } catch {
    // The page already contains the approved public policy, so a temporary API failure
    // must never replace it with an empty or generic error message.
  }
}
void loadPolicy();
