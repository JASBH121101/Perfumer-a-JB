const $ = selector => document.querySelector(selector);

function localDateValue(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return year + "-" + month + "-" + day;
}

function localMonthValue(date = new Date()) {
  return localDateValue(date).slice(0, 7);
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/gu, character => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[character]);
}

function formatMoney(value, currencyCode) {
  const amount = Number(value) || 0;
  try {
    return new Intl.NumberFormat("es-NI", {
      style: "currency",
      currency: currencyCode,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return amount.toFixed(2) + " " + currencyCode;
  }
}

export function setupFinanceAdminPanel({ api, getCatalogData }) {
  const form = $("#sale-form");
  if (!form || typeof api !== "function" || typeof getCatalogData !== "function") {
    return { refresh: async () => {} };
  }

  const periodSelect = $("#finance-period");
  const monthInput = $("#finance-month");
  const productSelect = $("#sale-product");
  const currencySelect = $("#sale-currency");
  const salePriceInput = $("#sale-price");
  const saleDateInput = $("#sale-date");
  const unavailable = $("#finance-unavailable");
  const content = $("#finance-content");
  let busy = false;

  if (!monthInput.value) monthInput.value = localMonthValue();
  if (!saleDateInput.value) saleDateInput.value = localDateValue();

  function setMessage(text, error = false) {
    const node = $("#sale-message");
    if (!node) return;
    node.textContent = text;
    node.style.color = error ? "#a34436" : "";
  }

  function currentRange() {
    if (periodSelect.value === "all") return {};
    const value = monthInput.value || localMonthValue();
    const parts = value.split("-");
    if (parts.length !== 2 || parts[0].length !== 4 || parts[1].length !== 2) {
      throw new TypeError("Seleccioná un mes válido.");
    }
    const year = Number(parts[0]);
    const month = Number(parts[1]);
    if (month < 1 || month > 12) throw new TypeError("Seleccioná un mes válido.");
    const nextMonth = new Date(year, month, 1);
    return {
      from: year + "-" + String(month).padStart(2, "0") + "-01",
      to: localDateValue(nextMonth),
    };
  }

  function populateOptions() {
    const data = getCatalogData() || {};
    const currencies = Array.isArray(data.currencies) ? data.currencies : [];
    const products = Array.isArray(data.products) ? data.products : [];
    const previousProduct = productSelect.value;
    const previousCurrency = currencySelect.value;
    productSelect.innerHTML = '<option value="">Seleccionar producto</option>' +
      products.map(product => '<option value="' + escapeHtml(product.id) + '">' +
        escapeHtml(product.name) + '</option>').join("");
    if (products.some(product => String(product.id) === previousProduct)) {
      productSelect.value = previousProduct;
    }

    currencySelect.innerHTML = currencies.map(currency =>
      '<option value="' + escapeHtml(currency.code) + '">' +
      escapeHtml(currency.code) + " — " + escapeHtml(currency.name) + "</option>"
    ).join("");
    const preferred = previousCurrency || data.settings?.primaryCurrency || currencies[0]?.code || "";
    if (currencies.some(currency => currency.code === preferred)) currencySelect.value = preferred;
    if (!saleDateInput.value) saleDateInput.value = localDateValue();
    if (!$("#sale-quantity").value) $("#sale-quantity").value = "1";
    if (!$("#sale-expense").value) $("#sale-expense").value = "0";
    syncCatalogSalePrice();
  }

  function syncCatalogSalePrice() {
    const data = getCatalogData() || {};
    const product = (data.products || []).find(item => String(item.id) === productSelect.value);
    const amount = product?.prices?.[currencySelect.value];
    salePriceInput.value = amount === undefined || amount === null ? "" : String(amount);
  }

  function renderSummary(summary) {
    const target = $("#finance-summary");
    if (!Array.isArray(summary) || summary.length === 0) {
      target.innerHTML = '<p class="muted finance-empty">Todavía no hay ventas registradas en este período.</p>';
      return;
    }
    target.innerHTML = summary.map(item => {
      const currency = escapeHtml(item.currencyCode);
      const metrics = [
        ["Ventas", formatMoney(item.revenue, item.currencyCode)],
        ["Costo de productos", formatMoney(item.cost, item.currencyCode)],
        ["Ganancia bruta", formatMoney(item.grossProfit, item.currencyCode)],
        ["Gastos adicionales", formatMoney(item.extraExpenses, item.currencyCode)],
        ["Ganancia neta registrada", formatMoney(item.netProfit, item.currencyCode)],
      ];
      return '<article class="finance-currency-card">' +
        '<div class="finance-currency-heading"><h3>' + currency + '</h3><span>' +
        Number(item.count || 0) + ' registros</span></div>' +
        '<div class="finance-metrics">' + metrics.map(([label, value], index) =>
          '<div class="finance-metric' + (index === 4 ? ' is-net' : '') + '">' +
          '<span>' + label + '</span><strong>' + escapeHtml(value) + '</strong></div>'
        ).join("") + '</div></article>';
    }).join("");
  }

  function renderSales(sales) {
    const target = $("#sales-table");
    if (!Array.isArray(sales) || sales.length === 0) {
      target.innerHTML = '<tr><td colspan="6" class="muted">Todavía no hay movimientos en este período.</td></tr>';
      return;
    }
    target.innerHTML = sales.map(sale => {
      const currency = sale.currencyCode;
      const date = escapeHtml(sale.soldOn);
      return '<tr>' +
        '<td>' + date + '</td>' +
        '<td><strong>' + escapeHtml(sale.productName) + '</strong></td>' +
        '<td>' + Number(sale.quantity) + '</td>' +
        '<td>' + escapeHtml(formatMoney(sale.revenue, currency)) + '</td>' +
        '<td><strong>' + escapeHtml(formatMoney(sale.netProfit, currency)) + '</strong></td>' +
        '<td><button type="button" class="finance-delete-button" data-delete-sale="' +
        escapeHtml(sale.id) + '">Eliminar</button></td>' +
        '</tr>';
    }).join("");
    target.querySelectorAll("[data-delete-sale]").forEach(button => {
      button.addEventListener("click", () => { void deleteSale(button.dataset.deleteSale); });
    });
  }

  async function refresh() {
    populateOptions();
    monthInput.disabled = periodSelect.value === "all";
    try {
      const range = currentRange();
      const params = new URLSearchParams(range);
      const suffix = params.toString() ? "?" + params.toString() : "";
      const result = await api("/api/admin/finance" + suffix);
      renderSummary(result.summary);
      renderSales(result.sales);
      unavailable.hidden = true;
      content.hidden = false;
    } catch (error) {
      content.hidden = true;
      unavailable.textContent = error instanceof Error
        ? error.message
        : "El registro de ventas todavía no está disponible.";
      unavailable.hidden = false;
    }
  }

  async function deleteSale(id) {
    if (!id || !confirm("¿Eliminar este registro de venta? Esta acción no se puede deshacer.")) return;
    try {
      await api("/api/admin/finance/sales/" + encodeURIComponent(id), { method: "DELETE" });
      await refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "No se pudo eliminar la venta.", true);
    }
  }

  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (busy) return;
    busy = true;
    const values = new FormData(form);
    const payload = {
      soldOn: String(values.get("soldOn") || ""),
      productId: String(values.get("productId") || ""),
      quantity: Number(values.get("quantity")),
      currencyCode: String(values.get("currencyCode") || ""),
      salePrice: Number(values.get("salePrice")),
      unitCost: Number(values.get("unitCost")),
      extraExpense: Number(values.get("extraExpense") || 0),
    };
    setMessage("Guardando venta…");
    try {
      await api("/api/admin/finance/sales", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      form.reset();
      saleDateInput.value = localDateValue();
      $("#sale-quantity").value = "1";
      $("#sale-expense").value = "0";
      populateOptions();
      await refresh();
      setMessage("Venta registrada correctamente.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "No se pudo registrar la venta.", true);
    } finally {
      busy = false;
    }
  });

  productSelect.addEventListener("change", syncCatalogSalePrice);
  currencySelect.addEventListener("change", syncCatalogSalePrice);
  periodSelect.addEventListener("change", () => { void refresh(); });
  monthInput.addEventListener("change", () => { void refresh(); });

  return { refresh };
}
