const normalize = value => String(value ?? "")
  .normalize("NFD")
  .replace(/[\u0300-\u036f]/gu, "")
  .toLocaleLowerCase("es-NI")
  .replace(/\+/gu, " plus ")
  .replace(/[^a-z0-9]+/gu, " ")
  .trim()
  .replace(/\s+/gu, " ");

export function normalizeDuplicateText(value) {
  return normalize(value);
}

function tokenSimilarity(left, right) {
  const a = new Set(normalize(left).split(" ").filter(token => token.length > 1));
  const b = new Set(normalize(right).split(" ").filter(token => token.length > 1));
  if (!a.size || !b.size) return 0;
  let overlap = 0;
  for (const token of a) if (b.has(token)) overlap += 1;
  return overlap / (a.size + b.size - overlap);
}

function bigramSimilarity(left, right) {
  const pairs = value => {
    const normalized = " " + normalize(value) + " ";
    const result = new Set();
    for (let index = 0; index < normalized.length - 1; index += 1) {
      result.add(normalized.slice(index, index + 2));
    }
    return result;
  };
  const a = pairs(left);
  const b = pairs(right);
  if (!a.size || !b.size) return 0;
  let overlap = 0;
  for (const pair of a) if (b.has(pair)) overlap += 1;
  return (2 * overlap) / (a.size + b.size);
}

function textSimilarity(left, right) {
  const a = normalize(left);
  const b = normalize(right);
  if (!a || !b) return 0;
  if (a === b) return 1;
  const shorter = a.length <= b.length ? a : b;
  const longer = a.length <= b.length ? b : a;
  const containment = longer.includes(shorter) ? shorter.length / longer.length : 0;
  const blended = tokenSimilarity(a, b) * 0.58 + bigramSimilarity(a, b) * 0.42;
  return Math.max(blended, containment >= 0.48 ? 0.68 + containment * 0.24 : 0);
}

function asText(value) {
  if (Array.isArray(value)) return value.map(asText).filter(Boolean).join(" ");
  if (value === null || value === undefined) return "";
  if (typeof value === "object") return "";
  return String(value).trim();
}

function productAttributes(product) {
  return product?.attributes && typeof product.attributes === "object" ? product.attributes : {};
}

function scoreCandidate(draft, candidate) {
  const current = productAttributes(draft);
  const saved = productAttributes(candidate);
  const nameScore = textSimilarity(draft.name, candidate.name);
  const referenceScore = Math.max(
    textSimilarity(current.inspiredBy, saved.inspiredBy),
    textSimilarity(current.inspiredBy, candidate.name),
    textSimilarity(draft.name, saved.inspiredBy)
  );
  const brand = normalize(current.brand);
  const savedBrand = normalize(saved.brand);
  const originalBrand = normalize(current.inspiredBrand);
  const savedOriginalBrand = normalize(saved.inspiredBrand);
  const sameBrand = Boolean(brand && savedBrand && brand === savedBrand);
  const sameOriginalBrand = Boolean(originalBrand && savedOriginalBrand && originalBrand === savedOriginalBrand);
  const sameConcentration = Boolean(
    normalize(current.concentration) &&
    normalize(current.concentration) === normalize(saved.concentration)
  );
  const sameVolume = Boolean(
    asText(current.volumeMl) &&
    asText(saved.volumeMl) &&
    Number(current.volumeMl) === Number(saved.volumeMl)
  );
  const sameFamily = Boolean(
    normalize(current.olfactoryFamily) &&
    normalize(current.olfactoryFamily) === normalize(saved.olfactoryFamily)
  );
  const sameClassification = Boolean(
    normalize(current.classification) &&
    normalize(current.classification) === normalize(saved.classification)
  );
  const score = Math.min(1,
    nameScore * 0.55 +
    referenceScore * 0.25 +
    (sameBrand ? 0.07 : 0) +
    (sameOriginalBrand ? 0.04 : 0) +
    (sameConcentration ? 0.035 : 0) +
    (sameVolume ? 0.025 : 0) +
    (sameFamily ? 0.02 : 0) +
    (sameClassification ? 0.01 : 0)
  );

  const reasons = [];
  if (nameScore >= 0.65) reasons.push("Nombre muy parecido");
  else if (nameScore >= 0.4) reasons.push("Nombre relacionado");
  if (referenceScore >= 0.55) reasons.push("Misma inspiración o referencia");
  if (sameBrand) reasons.push("Misma marca comercial");
  if (sameOriginalBrand) reasons.push("Misma marca original");
  if (sameConcentration) reasons.push(asText(current.concentration));
  if (sameVolume) reasons.push(asText(current.volumeMl) + " ml");
  if (sameFamily) reasons.push(asText(current.olfactoryFamily));

  return { score, reasons };
}

export function findPossibleProductDuplicates({
  products = [],
  draft = {},
  editingId = null,
  limit = 4,
  threshold = 0.38
} = {}) {
  const name = String(draft.name ?? "").trim();
  const categoryId = String(draft.categoryId ?? "").trim();
  if (name.length < 3 || !categoryId || !Array.isArray(products)) return [];

  return products
    .filter(product => {
      if (!product || String(product.id) === String(editingId ?? "")) return false;
      if (String(product.categoryId ?? "") !== categoryId) return false;
      const draftType = normalize(draft.productType);
      const savedType = normalize(product.productType);
      if (draftType && savedType && draftType !== savedType) return false;
      return String(product.name ?? "").trim().length >= 3;
    })
    .map(product => {
      const result = scoreCandidate(draft, product);
      return { product, score: result.score, reasons: result.reasons };
    })
    .filter(match => match.score >= threshold)
    .sort((left, right) => right.score - left.score)
    .slice(0, Math.max(1, Number(limit) || 4));
}

function createElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.classList.add(...String(className).split(/\s+/u).filter(Boolean));
  if (text !== undefined) element.textContent = text;
  return element;
}

function candidateDetails(product) {
  const attributes = productAttributes(product);
  return [
    asText(attributes.brand),
    asText(attributes.inspiredBy) ? "Inspirado en " + asText(attributes.inspiredBy) : "",
    asText(attributes.concentration),
    asText(attributes.volumeMl) ? asText(attributes.volumeMl) + " ml" : "",
    asText(attributes.olfactoryFamily)
  ].filter(Boolean);
}

export function initializeAdminProductDuplicateAdvisor({
  form,
  panel,
  getProducts,
  getDraft,
  getEditingId,
  openProduct
} = {}) {
  if (!form || !panel) return { refresh() {}, destroy() {} };

  const summary = panel.querySelector("[data-duplicate-summary]");
  const count = panel.querySelector("[data-duplicate-count]");
  const results = panel.querySelector("[data-duplicate-results]");
  let timer = 0;

  function render() {
    const draft = typeof getDraft === "function" ? getDraft() : {};
    const matches = findPossibleProductDuplicates({
      products: typeof getProducts === "function" ? getProducts() : [],
      draft,
      editingId: typeof getEditingId === "function" ? getEditingId() : null
    });

    if (!matches.length) {
      panel.hidden = true;
      if (results) results.replaceChildren();
      if (count) count.textContent = "";
      return;
    }

    panel.hidden = false;
    if (summary) {
      summary.textContent = "Encontramos productos que podrían corresponder a esta fragancia. Revisá los datos antes de continuar.";
    }
    if (count) {
      count.hidden = false;
      count.textContent = matches.length + (matches.length === 1 ? " coincidencia" : " coincidencias");
    }
    if (!results) return;

    const cards = matches.map(match => {
      const product = match.product;
      const card = createElement("article", "admin-product-duplicate-result");
      const copy = createElement("div", "admin-product-duplicate-copy");
      copy.append(createElement("strong", "admin-product-duplicate-name", product.name || "Producto sin nombre"));
      const details = candidateDetails(product);
      if (details.length) copy.append(createElement("p", "admin-product-duplicate-meta", details.join(" · ")));
      if (match.reasons.length) {
        const tags = createElement("div", "admin-product-duplicate-tags");
        match.reasons.slice(0, 4).forEach(reason => tags.append(createElement("span", "admin-product-duplicate-tag", reason)));
        copy.append(tags);
      }
      const action = createElement("button", "admin-product-duplicate-open", "Revisar producto");
      action.type = "button";
      action.addEventListener("click", () => {
        const currentDraft = typeof getDraft === "function" ? getDraft() : {};
        const hasUnsavedData = Boolean(
          String(currentDraft.name || "").trim() ||
          Object.values(currentDraft.attributes || {}).some(value => asText(value))
        );
        if (hasUnsavedData && String(getEditingId?.() ?? "") !== String(product.id) &&
            !window.confirm("Vas a abrir " + (product.name || "este producto") + ". Los datos que estás editando no se guardarán. ¿Querés continuar?")) return;
        if (typeof openProduct === "function") openProduct(product);
      });
      card.append(copy, action);
      return card;
    });

    results.replaceChildren(...cards);
  }

  function schedule() {
    window.clearTimeout(timer);
    timer = window.setTimeout(render, 180);
  }

  const onInput = event => {
    const target = event.target;
    if (target?.matches?.('[name="name"], [name^="attribute:"]')) schedule();
  };
  form.addEventListener("input", onInput);
  form.addEventListener("change", onInput);

  return {
    refresh: render,
    destroy() {
      window.clearTimeout(timer);
      form.removeEventListener("input", onInput);
      form.removeEventListener("change", onInput);
    }
  };
}
