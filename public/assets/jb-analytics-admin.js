import { readAdminSessionToken } from "./admin-session.js?v=20261122-remember-me-v2";

const root = document.querySelector("[data-jb-analytics-root]");
if (root) {
  const apiBaseUrl = String(globalThis.PERFUMERIA_CONFIG?.apiBaseUrl ?? "").trim();
  const apiRoot = apiBaseUrl
    ? new URL(apiBaseUrl.endsWith("/") ? apiBaseUrl : apiBaseUrl + "/")
    : null;
  const $ = selector => root.querySelector(selector);
  const number = value => new Intl.NumberFormat("es-NI", { maximumFractionDigits: 0 }).format(Number(value) || 0);
  const escapeHtml = value => String(value ?? "").replace(/[&<>"']/gu, char => ({
    "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;",
  })[char]);
  const labels = {
    direct:"Directo",
    internal:"Interno",
    search:"Buscadores",
    social:"Redes sociales",
    whatsapp:"WhatsApp",
    campaign:"Campaña",
    referral:"Referido",
    mobile:"Móvil",
    tablet:"Tableta",
    desktop:"Escritorio",
    unknown:"No identificado",
    Claro:"Claro",
    Tigo:"Tigo",
    Otro:"Otro",
  };
  let loading = false;

  function businessCalendarDate(date) {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: "America/Managua",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(date);
    const fields = Object.fromEntries(parts.map(part => [part.type, part.value]));
    return fields.year + "-" + fields.month + "-" + fields.day;
  }

  function addCalendarDays(value, days) {
    const [year, month, day] = value.split("-").map(Number);
    return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
  }

  function rangeFor(days) {
    const to = businessCalendarDate(new Date());
    return { from: addCalendarDays(to, -(Number(days) - 1)), to };
  }

  function setStatus(message, error = false) {
    const node = $("[data-jb-analytics-status]");
    if (!node) return;
    node.textContent = message;
    node.style.color = error ? "#a34436" : "";
  }

  function renderMetricCards(summary = {}) {
    const metrics = [
      ["Visitas", summary.visits],
      ["Sesiones", summary.sessions],
      ["Productos vistos", summary.productViews],
      ["Clics en productos", summary.productClicks],
      ["Agregados al pedido", summary.cartAdds],
      ["Clics a WhatsApp", summary.whatsappClicks],
      ["Pedidos registrados", summary.registeredSales],
      ["Ventas cobradas", summary.paidSales],
      ["Crédito / por cobrar", summary.receivableSales],
      ["Unidades registradas", summary.registeredUnits],
    ];
    $("[data-jb-analytics-kpis]").innerHTML = metrics.map(([label, value]) =>
      '<article class="stat-card"><span>' + escapeHtml(label) + '</span><strong>' + number(value) + '</strong></article>'
    ).join("");
  }

  function renderBars(selector, rows, { labelKey, valueKey, labelMap = {} } = {}) {
    const host = $(selector);
    if (!host) return;
    if (!Array.isArray(rows) || !rows.length) {
      host.innerHTML = '<p class="muted">Todavía no hay actividad en este período.</p>';
      return;
    }
    const max = Math.max(1, ...rows.map(row => Number(row[valueKey]) || 0));
    host.innerHTML = rows.map(row => {
      const value = Number(row[valueKey]) || 0;
      const label = labelMap[row[labelKey]] || row[labelKey] || "No identificado";
      const percent = Math.max(0, Math.min(100, value / max * 100));
      return '<div class="jb-analytics-bar-row">' +
        '<div class="jb-analytics-bar-label"><span>' + escapeHtml(label) + '</span><strong>' + number(value) + '</strong></div>' +
        '<div class="jb-analytics-track" aria-hidden="true"><span style="width:' + percent.toFixed(1) + '%"></span></div>' +
        '</div>';
    }).join("");
  }

  function renderProducts(rows) {
    const host = $("[data-jb-analytics-products]");
    if (!Array.isArray(rows) || !rows.length) {
      host.innerHTML = '<p class="muted">Aún no hay productos con actividad registrada.</p>';
      return;
    }
    host.innerHTML = '<div class="jb-analytics-product-list">' + rows.map((item, index) =>
      '<article><strong>' + (index + 1) + '. ' + escapeHtml(item.name) + '</strong>' +
      '<span>' + number(item.views) + ' vistos · ' + number(item.clicks) + ' clics · ' +
      number(item.cartAdds) + ' agregados · ' + number(item.whatsappClicks) + ' clics WhatsApp</span></article>'
    ).join("") + '</div>';
  }

  function renderGeography(rows) {
    const host = $("[data-jb-analytics-geography]");
    if (!Array.isArray(rows) || !rows.length) {
      host.innerHTML = '<p class="muted">La ubicación aproximada aparecerá cuando Cloudflare la proporcione.</p>';
      return;
    }
    host.innerHTML = '<div class="jb-analytics-product-list">' + rows.map(item => {
      const place = [item.city, item.region, item.country].filter(Boolean).join(", ") || "Ubicación no identificada";
      return '<article><strong>' + escapeHtml(place) + '</strong><span>' + number(item.sessions) + ' sesiones</span></article>';
    }).join("") + '</div>';
  }

  function renderFunnel(rows) {
    const host = $("[data-jb-analytics-funnel]");
    if (!Array.isArray(rows) || !rows.length) {
      host.innerHTML = '<p class="muted">Aún no hay actividad para calcular el embudo.</p>';
      return;
    }
    const max = Math.max(1, ...rows.map(row => Number(row.value) || 0));
    host.innerHTML = rows.map(row => {
      const value = Number(row.value) || 0;
      const percent = Math.max(0, Math.min(100, value / max * 100));
      return '<div class="jb-analytics-funnel-row"><div><span>' + escapeHtml(row.label) +
        '</span><strong>' + number(value) + '</strong></div><div class="jb-analytics-track"><span style="width:' +
        percent.toFixed(1) + '%"></span></div></div>';
    }).join("");
  }

  function formatMoney(value, currency) {
    const code = String(currency || "").toUpperCase();
    try {
      return new Intl.NumberFormat("es-NI", {
        style: "currency", currency: code, maximumFractionDigits: 2,
      }).format(Number(value) || 0);
    } catch {
      return (Number(value) || 0).toLocaleString("es-NI", { maximumFractionDigits: 2 }) + " " + code;
    }
  }

  function renderProcurement(data = {}) {
    const summary = data.summary || {};
    const metrics = [
      ["Compras registradas", summary.registeredOrders],
      ["Compras recibidas", summary.receivedOrders],
      ["Reservas pendientes", summary.reservedOrders],
      ["Unidades recibidas", summary.receivedUnits],
      ["Unidades reservadas", summary.reservedUnits],
    ];
    $("[data-jb-analytics-purchase-kpis]").innerHTML = metrics.map(([label, value]) =>
      '<article class="stat-card"><span>' + escapeHtml(label) + '</span><strong>' + number(value) + '</strong></article>'
    ).join("");

    const renderCurrencies = (selector, rows, emptyMessage, amountLabel) => {
      const host = $(selector);
      if (!host) return;
      if (!Array.isArray(rows) || !rows.length) {
        host.innerHTML = '<p class="muted">' + escapeHtml(emptyMessage) + '</p>';
        return;
      }
      host.innerHTML = '<div class="jb-analytics-product-list">' + rows.map(row =>
        '<article><strong>' + escapeHtml(formatMoney(row.amount, row.currency)) + '</strong>' +
        '<span>' + number(row.orderCount) + ' ' + escapeHtml(amountLabel) + ' · ' + escapeHtml(row.currency) + '</span></article>'
      ).join("") + '</div>';
    };
    renderCurrencies("[data-jb-analytics-purchase-investment]", data.investmentByCurrency,
      "No hay mercancía recibida en este período.", "compras recibidas");
    renderCurrencies("[data-jb-analytics-purchase-payables]", data.outstandingByCurrency,
      "No hay saldos pendientes con proveedores.", "compras con saldo pendiente");

    const renderRows = (selector, rows, emptyMessage, formatter) => {
      const host = $(selector);
      if (!host) return;
      if (!Array.isArray(rows) || !rows.length) {
        host.innerHTML = '<p class="muted">' + escapeHtml(emptyMessage) + '</p>';
        return;
      }
      host.innerHTML = '<div class="jb-analytics-product-list">' + rows.map(formatter).join("") + '</div>';
    };
    renderRows("[data-jb-analytics-purchase-suppliers]", data.suppliers,
      "Sin compras recibidas de proveedores en este período.", row =>
        '<article><strong>' + escapeHtml(row.name) + '</strong><span>' + number(row.receivedUnits) +
        ' unidades · ' + number(row.orderCount) + ' compras · ' + escapeHtml(formatMoney(row.investment, row.currency)) + '</span></article>');
    renderRows("[data-jb-analytics-purchase-products]", data.topProducts,
      "Todavía no hay productos recibidos en este período.", row =>
        '<article><strong>' + escapeHtml(row.name) + '</strong><span>' + number(row.units) +
        ' unidades · ' + number(row.orderCount) + ' compras</span></article>');
    renderRows("[data-jb-analytics-purchase-categories]", data.categories,
      "No hay categorías con mercancía recibida en este período.", row =>
        '<article><strong>' + escapeHtml(row.name) + '</strong><span>' + number(row.units) +
        ' unidades · ' + number(row.orderCount) + ' compras</span></article>');
  }

  function formatResponseDuration(seconds) {
    const value = Number(seconds);
    if (!Number.isFinite(value) || value <= 0) return "Sin respuestas registradas";
    const totalMinutes = Math.round(value / 60);
    if (totalMinutes < 1) return "Menos de 1 min";
    if (totalMinutes < 60) return totalMinutes + " min";
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    return hours + " h" + (minutes ? " " + minutes + " min" : "");
  }

  function renderOnlineOrderOperations(data = {}) {
    const funnelHost = $("[data-jb-analytics-online-funnel]");
    const serviceHost = $("[data-jb-analytics-service-metrics]");
    const rows = Array.isArray(data.funnel) ? data.funnel : [];
    if (funnelHost) {
      if (!rows.length || !Number(data.requests)) {
        funnelHost.innerHTML = '<p class="muted">Todavía no hay solicitudes de pedidos en este período.</p>';
      } else {
        const max = Math.max(1, Number(data.requests) || 0);
        const rate = value => (Math.max(0, Math.min(1, Number(value) || 0)) * 100).toLocaleString("es-NI", { maximumFractionDigits: 1 }) + " %";
        funnelHost.innerHTML = rows.map(row => {
          const value = Math.max(0, Number(row.value) || 0);
          const percent = Math.max(0, Math.min(100, value / max * 100));
          return '<div class="jb-analytics-funnel-row"><div><span>' + escapeHtml(row.label) +
            '</span><strong>' + number(value) + '</strong></div><div class="jb-analytics-track"><span style="width:' +
            percent.toFixed(1) + '%"></span></div></div>';
        }).join("") +
        '<p class="muted">Aceptación: ' + rate(data.acceptanceRate) +
        ' · Finalización: ' + rate(data.completionRate) + '</p>';
      }
    }
    if (serviceHost) {
      const metrics = [
        ["Pendientes de primera respuesta", data.awaitingFirstResponse],
        ["Primera respuesta promedio", formatResponseDuration(data.averageFirstResponseSeconds)],
        ["Primera respuesta mediana", formatResponseDuration(data.medianFirstResponseSeconds)],
        ["Cancelados o rechazados", data.closedLost],
      ];
      serviceHost.innerHTML = '<div class="jb-analytics-service-list">' + metrics.map(([label, value]) =>
        '<article><span>' + escapeHtml(label) + '</span><strong>' +
        (typeof value === "number" ? number(value) : escapeHtml(value)) + '</strong></article>'
      ).join("") + '</div>';
    }
  }

  function renderDashboard(data) {
    const summary = data.summary || {};
    renderMetricCards(summary);
    renderProcurement(data.procurement || {});
    renderFunnel(data.funnel);
    renderOnlineOrderOperations(data.onlineOrders || {});
    renderProducts(data.topProducts);
    renderBars("[data-jb-analytics-sources]", data.trafficSources, {
      labelKey: "source", valueKey: "visits", labelMap: labels,
    });
    renderBars("[data-jb-analytics-devices]", data.devices, {
      labelKey: "device", valueKey: "sessions", labelMap: labels,
    });
    renderGeography(data.geography);
    renderBars("[data-jb-analytics-whatsapp]", data.whatsappChannels, {
      labelKey: "channel", valueKey: "clicks", labelMap: labels,
    });
  }

  async function loadDashboard() {
    if (loading || !root || root.closest("[hidden]")) return;
    if (!apiRoot) {
      setStatus("La API segura todavía no está configurada.", true);
      return;
    }
    const token = readAdminSessionToken();
    if (!token) {
      setStatus("Iniciá sesión para consultar las estadísticas.");
      return;
    }
    loading = true;
    setStatus("Actualizando estadísticas…");
    const { from, to } = rangeFor($("[data-jb-analytics-period]")?.value || 30);
    const url = new URL("admin/analytics/dashboard", apiRoot);
    url.searchParams.set("from", from);
    url.searchParams.set("to", to);
    try {
      const response = await fetch(url, {
        method: "GET",
        credentials: "include",
        cache: "no-store",
        headers: { Accept: "application/json", Authorization: "Bearer " + token },
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.message || "No se pudieron cargar las estadísticas.");
      renderDashboard(result.dashboard || {});
      setStatus("Período: " + from + " a " + to + ".");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "No se pudieron cargar las estadísticas.", true);
    } finally {
      loading = false;
    }
  }

  $("[data-jb-analytics-period]")?.addEventListener("change", () => void loadDashboard());

  const dashboard = document.querySelector("#dashboard");
  if (dashboard) {
    const maybeLoad = () => {
      const home = document.querySelector("#admin-panel-home");
      const analyticsView = home?.querySelector('[data-operation-view="analytics"]');
      if (
        !dashboard.hidden &&
        dashboard.dataset.activeRoute === "reports" &&
        home && !home.hidden &&
        analyticsView && !analyticsView.hidden
      ) void loadDashboard();
    };
    const observer = new MutationObserver(maybeLoad);
    observer.observe(dashboard, { attributes: true, attributeFilter: ["hidden"] });
    const home = document.querySelector("#admin-panel-home");
    if (home) {
      observer.observe(home, { attributes: true, attributeFilter: ["hidden"] });
      const analyticsView = home.querySelector('[data-operation-view="analytics"]');
      if (analyticsView) observer.observe(analyticsView, { attributes: true, attributeFilter: ["hidden"] });
    }
    dashboard.addEventListener("jb:admin-module-change", event => {
      if (event.detail?.route === "reports") maybeLoad();
    });
    dashboard.addEventListener("jb:admin-operation-view-change", event => {
      if (event.detail?.module === "home" && event.detail?.view === "analytics" &&
          dashboard.dataset.activeRoute === "reports") maybeLoad();
    });
    maybeLoad();
  }
}
