let dependencies = null;
let initialized = false;
let advisorReturnScrollY = null;

const $ = selector => document.querySelector(selector);

export function initializeAdvisor(options) {
  if (initialized) return;
  dependencies = options;
  initialized = true;

  $("#advisor-form")?.addEventListener("submit", submitFragranceAdvisor);
  $("#close-advisor-dialog")?.addEventListener("click", closeAdvisorDialog);
}

function renderAdvisorResult(advice) {
  const { escapeHtml, priceText, publicImageUrl, onShowProduct } = dependencies;
  const container = $("#advisor-results");
  if (!container) return;
  const decision = advice.decision || "no_eligible_match";
  const heading = decision === "matched" ? "Tu mejor coincidencia"
    : decision === "tie" ? "Encontramos opciones muy parecidas"
    : decision === "needs_product_type_clarification" ? "Afinemos el formato"
    : decision === "needs_classification_clarification" ? "Aclaremos la clasificación"
    : decision === "no_catalog_candidates" ? "No encontramos productos con esos filtros"
    : decision === "needs_clarification" ? "Necesitamos un poco más de información"
    : "Alternativas revisadas";
  const intro = advice.explanation?.text || "No hay datos suficientes para una recomendación firme.";
  const cards = (advice.candidates || []).map(candidate => {
    const image = (candidate.images || []).map(publicImageUrl).find(Boolean);
    const imageMarkup = image
      ? '<img src="' + escapeHtml(image) + '" alt="' + escapeHtml(candidate.name) + '" loading="lazy">'
      : '<div class="advisor-product-placeholder" aria-hidden="true">JB</div>';
    const classification = [candidate.classification, candidate.commercialFamily].filter(Boolean).join(" · ");
    const inspirationReference = candidate.classification === "Inspiración" && candidate.inspiredBy
      ? '<p class="advisor-inspiration-reference">Inspirado en ' + escapeHtml(candidate.inspiredBy) +
        (candidate.inspiredBrand ? ' · ' + escapeHtml(candidate.inspiredBrand) : '') + '</p>' : "";
    const match = candidate.eligibility === "eligible" && Number.isFinite(candidate.score)
      ? '<span class="advisor-match">' + escapeHtml(candidate.score.toFixed(1)) + '% de compatibilidad</span>'
      : '<span class="advisor-format-note">Datos insuficientes para confirmar coincidencia.</span>';
    const reasons = (candidate.reasons || []).slice(0, 3).map(reason =>
      '<li>' + escapeHtml(reason) + '</li>').join("");
    return '<article class="advisor-product-card"><div class="advisor-product-image">' + imageMarkup + '</div><div class="advisor-product-copy">' +
      '<p class="advisor-product-meta">' + escapeHtml(candidate.categoryName || "Perfumería JB") + '</p>' +
      '<h3>' + escapeHtml(candidate.name) + '</h3>' +
      (classification ? '<p class="advisor-product-classification">' + escapeHtml(classification) + '</p>' : "") +
      inspirationReference +
      '<p class="advisor-product-price">' + escapeHtml(priceText(candidate)) + '</p>' + match +
      (reasons ? '<ul class="advisor-reasons">' + reasons + '</ul>' : "") +
      '<button class="text-link" type="button" data-advisor-product="' + escapeHtml(candidate.slug || "") + '">Ver ficha del producto ↗</button>' +
      '</div></article>';
  }).join("");
  container.innerHTML = '<div class="advisor-result-heading"><div><p class="eyebrow">RESULTADO DEL ASESOR</p><h3>' +
    escapeHtml(heading) + '</h3><p>' + escapeHtml(intro) + '</p></div></div>' +
    (advice.availableFormats?.length ? '<p class="advisor-format-note">Formatos encontrados: ' + escapeHtml(advice.availableFormats.join(", ")) + '.</p>' : "") +
    (cards ? '<div class="advisor-product-grid">' + cards + '</div>' : "") +
    '<p class="advisor-disclaimer">' + escapeHtml(advice.explanation?.disclaimer || "La compatibilidad depende de la información registrada; no es una garantía de rendimiento.") + '</p>';
  container.querySelectorAll("[data-advisor-product]").forEach(button => {
    if (button.dataset.advisorProduct) button.addEventListener("click", () => {
      closeAdvisorDialog({ restoreFocus: false });
      onShowProduct(button.dataset.advisorProduct);
    });
    else button.disabled = true;
  });
}

async function submitFragranceAdvisor(event) {
  event.preventDefault();
  const { postRequest } = dependencies;
  const input = $("#advisor-message");
  const button = $("#advisor-submit");
  const status = $("#advisor-status");
  const submitLabel = button.textContent;
  if (!input.value.trim()) return;
  button.disabled = true;
  button.textContent = "Analizando catálogo…";
  status.textContent = "Revisando fragancias publicadas y sus características.";
  $("#advisor-results").innerHTML = "";
  try {
    const advice = await postRequest("advisor/fragrance", { message: input.value.trim() });
    renderAdvisorResult(advice);
    status.textContent = "Análisis completado.";
  } catch (error) {
    status.textContent = error.message;
  } finally {
    button.disabled = false;
    button.textContent = submitLabel;
  }
}

function restoreAdvisorTriggerFocus(returnScrollY) {
  // Opening the inline advisor scrolls it into view. Closing returns the visitor
  // to the original catalog position before trying to focus the floating trigger.
  // The obstruction observer may hide that trigger while the advisor is in view,
  // so focus is restored after its next layout checks have settled.
  if (Number.isFinite(returnScrollY)) {
    const root = document.documentElement;
    const previousScrollBehavior = root.style.scrollBehavior;
    root.style.scrollBehavior = "auto";
    try {
      // An opening scrollIntoView may still be animating when the visitor closes
      // the view. An instant scroll cancels that pending animation before focus
      // restoration, preventing it from overriding the saved catalog position.
      window.scrollTo({
        left: window.scrollX,
        top: returnScrollY,
        behavior: "instant",
      });
    } catch {
      window.scrollTo(0, returnScrollY);
    } finally {
      root.style.scrollBehavior = previousScrollBehavior;
    }
  }

  const focusTrigger = (attempt = 0) => {
    window.requestAnimationFrame(() => {
      const trigger = $("#advisor-fab");
      const triggerAvailable = Boolean(trigger &&
        !trigger.disabled &&
        trigger.getAttribute("aria-hidden") !== "true" &&
        trigger.dataset.obstructed !== "true" &&
        getComputedStyle(trigger).display !== "none" &&
        getComputedStyle(trigger).visibility === "visible");

      if (triggerAvailable) {
        trigger.focus({ preventScroll: true });
        if (document.activeElement === trigger) return;
      }

      if (attempt < 3) {
        focusTrigger(attempt + 1);
        return;
      }

      // If the floating trigger remains intentionally obstructed, return focus
      // to the catalog heading rather than an aria-hidden control.
      const fallback = document.querySelector("[data-brand-catalog-title]");
      if (fallback) {
        if (!fallback.hasAttribute("tabindex")) fallback.setAttribute("tabindex", "-1");
        fallback.focus({ preventScroll: true });
      }
    });
  };
  focusTrigger();
}

export function openAdvisorDialog() {
  const view = $("#advisor-dialog");
  if (!view) return;
  if (view.hidden) advisorReturnScrollY = window.scrollY;
  view.hidden = false;
  view.setAttribute("aria-hidden", "false");
  $("#advisor-fab")?.setAttribute("aria-expanded", "true");
  view.scrollIntoView?.({
    block: "start",
    behavior: globalThis.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ? "instant" : "smooth",
  });
  $("#advisor-message")?.focus({ preventScroll: true });
}

function closeAdvisorDialog({ restoreFocus = true } = {}) {
  const view = $("#advisor-dialog");
  if (!view || view.hidden) return;
  view.hidden = true;
  view.setAttribute("aria-hidden", "true");
  $("#advisor-fab")?.setAttribute("aria-expanded", "false");
  const returnScrollY = advisorReturnScrollY;
  advisorReturnScrollY = null;
  if (restoreFocus) restoreAdvisorTriggerFocus(returnScrollY);
}

export function prefillAdvisorFromSharedLink(productName) {
  const input = $("#advisor-message");
  if (!productName || !input) return;
  input.value = "Me interesa " + productName +
    ". ¿Podés orientarme sobre esta fragancia y ayudarme a saber si combina con mis gustos?";
  openAdvisorDialog();
}
