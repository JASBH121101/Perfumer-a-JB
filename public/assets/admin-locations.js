import { readAdminSessionToken } from "./admin-session.js?v=20261122-remember-me-v2";

const panel = document.querySelector("#admin-locations-panel");
if (panel) {
  const $ = selector => panel.querySelector(selector);
  const apiBase = String(globalThis.PERFUMERIA_CONFIG?.apiBaseUrl ?? "").trim();
  const apiRoot = apiBase
    ? new URL(apiBase.endsWith("/") ? apiBase : apiBase + "/")
    : new URL("../api/", import.meta.url);
  let branches = [];
  let warehouses = [];
  let products = [];
  let transfers = [];
  let transferItems = [];
  let loaded = false;

  const dashboard = document.querySelector("#dashboard");
  function syncInventoryWritePermissions() {
    const canWrite = dashboard?.dataset.canWriteInventory === "true";
    for (const selector of ["#location-branch-form","#location-warehouse-form","#location-transfer-form","#location-transfer-add-item"]) {
      const control = $(selector);
      if (control) control.hidden = !canWrite;
    }
    if (canWrite) panel.dataset.canWriteInventory = "true";
    else panel.dataset.canWriteInventory = "false";
    renderTransfers();
  }

  function setMessage(message, isError = false) {
    $("#locations-message").textContent = String(message || "");
    $("#locations-message").dataset.tone = isError ? "error" : "";
  }

  async function api(path, options = {}) {
    const url = new URL(String(path).replace(/^\/api\//u, ""), apiRoot);
    const headers = new Headers(options.headers || {});
    const token = readAdminSessionToken();
    if (!token) throw new Error("La sesión de administrador no está disponible. Volvé a iniciar sesión.");
    headers.set("Authorization", "Bearer " + token);
    if (options.body !== undefined) headers.set("Content-Type", "application/json");
    const response = await fetch(url, {
      method: options.method || "GET",
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      credentials: "omit",
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload.message || "No se pudo completar la operación de inventario.");
    return payload;
  }

  function node(tag, text, className = "") {
    const element = document.createElement(tag);
    if (className) element.classList.add(...String(className).split(/\s+/u).filter(Boolean));
    if (text !== undefined && text !== null) element.textContent = String(text);
    return element;
  }

  function fillSelect(select, values, placeholder, selected = "") {
    const options = [new Option(placeholder, "")];
    for (const value of values) {
      const option = new Option(value.label, value.id);
      if (value.id === selected) option.selected = true;
      options.push(option);
    }
    select.replaceChildren(...options);
    if (!selected || !values.some(value => value.id === selected)) select.value = "";
  }

  function renderBranches() {
    const list = $("#location-branches");
    list.replaceChildren();
    if (!branches.length) {
      list.append(node("li", "Todavía no hay sucursales registradas."));
      return;
    }
    for (const branch of branches) {
      const item = node("li");
      item.append(node("strong", branch.name), node("span", " · " + branch.code));
      item.append(node("p", [branch.address, branch.phone].filter(Boolean).join(" · ") || "Sin datos de contacto"));
      item.append(node("small", branch.isActive ? "Activa" : "Inactiva"));
      list.append(item);
    }
  }

  function renderWarehouses() {
    const list = $("#location-warehouses");
    list.replaceChildren();
    if (!warehouses.length) {
      list.append(node("li", "Todavía no hay bodegas registradas."));
      return;
    }
    for (const warehouse of warehouses) {
      const item = node("li");
      item.append(node("strong", warehouse.name), node("span", " · " + warehouse.code));
      item.append(node("p", warehouse.branchName + (warehouse.address ? " · " + warehouse.address : "")));
      item.append(node("small", [
        warehouse.isPrimary ? "Principal" : "Secundaria",
        warehouse.isActive ? "Activa" : "Inactiva",
      ].join(" · ")));
      list.append(item);
    }
  }

  function renderTransferItems() {
    const list = $("#location-transfer-items");
    list.replaceChildren();
    if (!transferItems.length) {
      list.append(node("li", "Agregá al menos un producto."));
      return;
    }
    for (const item of transferItems) {
      const row = node("li");
      row.append(node("strong", item.productName), node("span", " · " + item.quantity + " unidades"));
      const remove = node("button", "Quitar", "button button-outline");
      remove.type = "button";
      remove.addEventListener("click", () => {
        transferItems = transferItems.filter(value => value.productId !== item.productId);
        renderTransferItems();
      });
      row.append(remove);
      list.append(row);
    }
  }

  function renderStock(items) {
    const body = $("#location-stock-body");
    body.replaceChildren();
    if (!items.length) {
      body.append(Object.assign(document.createElement("tr"), {
        innerHTML: '<td colspan="5">No hay existencias registradas en esta bodega.</td>',
      }));
      return;
    }
    for (const item of items) {
      const row = document.createElement("tr");
      for (const value of [
        item.productName,
        item.sku || "—",
        item.quantity,
        item.reservedQuantity,
        item.availableQuantity,
      ]) row.append(node("td", value));
      body.append(row);
    }
  }

  const statusLabels = {
    draft: "Borrador / reservado",
    in_transit: "En tránsito",
    received: "Recibida",
    cancelled: "Cancelada",
  };

  function renderTransfers() {
    const canWrite = dashboard?.dataset.canWriteInventory === "true";
    const list = $("#location-transfers");
    list.replaceChildren();
    if (!transfers.length) {
      list.append(node("p", "No hay transferencias registradas."));
      return;
    }
    for (const transfer of transfers) {
      const card = node("article", undefined, "admin-card");
      const heading = node("div", undefined, "card-heading");
      heading.append(node("strong", transfer.transferNumber), node("span", statusLabels[transfer.status] || transfer.status));
      card.append(heading);
      card.append(node("p", transfer.sourceWarehouseName + " → " + transfer.destinationWarehouseName));
      card.append(node("small", new Date(transfer.createdAt).toLocaleString("es-NI")));
      for (const item of transfer.items) {
        const detail = node("p", item.productName + " · enviado: " + item.quantity +
          " · recibido: " + item.receivedQuantity + " · faltante: " + (item.missingQuantity || 0) +
          (item.receiptNote ? " · motivo: " + item.receiptNote : ""));
        card.append(detail);
      }
      if (transfer.note) card.append(node("p", "Nota: " + transfer.note));
      const actions = node("div", undefined, "form-actions");
      if (canWrite && transfer.status === "draft") {
        const dispatch = node("button", "Despachar", "button button-dark");
        dispatch.type = "button";
        dispatch.addEventListener("click", () => transition(transfer.id, "dispatch"));
        const cancel = node("button", "Cancelar", "button button-outline");
        cancel.type = "button";
        cancel.addEventListener("click", () => transition(transfer.id, "cancel"));
        actions.append(dispatch, cancel);
      } else if (canWrite && transfer.status === "in_transit") {
        const receiptFields = node("div", undefined, "form-grid");
        const receipt = transfer.items.map(item => {
          const label = node("label", item.productName + " · enviado: " + item.quantity);
          const input = document.createElement("input");
          input.type = "number";
          input.min = "0";
          input.max = String(item.quantity);
          input.step = "1";
          input.value = String(item.quantity);
          input.setAttribute("data-received-product", item.productId);
          const reason = document.createElement("textarea");
          reason.rows = 2;
          reason.maxLength = 500;
          reason.setAttribute("aria-label", "Motivo del faltante para " + item.productName);
          const reasonHelp = node("small", "Completá el motivo si la cantidad recibida es menor que la enviada.");
          label.append(input, reason, reasonHelp);
          receiptFields.append(label);
          return { productId: item.productId, quantity: item.quantity, input, reason };
        });
        const receive = node("button", "Registrar recepción", "button button-dark");
        receive.type = "button";
        receive.addEventListener("click", async () => {
          const items = receipt.map(item => {
            const receivedQuantity = Number(item.input.value);
            const missingQuantity = item.quantity - receivedQuantity;
            return {
              productId: item.productId,
              receivedQuantity,
              missingQuantity,
              receiptNote: missingQuantity > 0 ? item.reason.value.trim() : "",
            };
          });
          const invalid = items.find(item =>
            !Number.isSafeInteger(item.receivedQuantity) || item.receivedQuantity < 0 ||
            item.missingQuantity < 0 ||
            (item.missingQuantity > 0 && item.receiptNote.length < 3)
          );
          if (invalid) {
            setMessage("Verificá las cantidades e indicá el motivo de cada faltante.", true);
            return;
          }
          await transition(transfer.id, "receive", { items });
        });
        actions.append(receiptFields, receive);
      }
      if (actions.childElementCount) card.append(actions);
      list.append(card);
    }
  }

  async function loadStock() {
    const warehouseId = $("#location-stock-warehouse").value;
    if (!warehouseId) {
      renderStock([]);
      return;
    }
    const result = await api("/api/admin/locations/stock?warehouseId=" + encodeURIComponent(warehouseId));
    renderStock(result.stock || []);
  }

  async function loadAll() {
    syncInventoryWritePermissions();
    if (loaded && !readAdminSessionToken()) return;
    setMessage("Actualizando sucursales, bodegas e inventario…");
    try {
      const [branchResult, warehouseResult, productResult, transferResult] = await Promise.all([
        api("/api/admin/locations/branches"),
        api("/api/admin/locations/warehouses"),
        api("/api/admin/products"),
        api("/api/admin/locations/transfers"),
      ]);
      branches = branchResult.branches || [];
      warehouses = warehouseResult.warehouses || [];
      products = productResult.products || [];
      transfers = transferResult.transfers || [];
      renderBranches();
      renderWarehouses();
      renderTransferItems();
      renderTransfers();

      const activeBranches = branches.filter(item => item.isActive);
      const activeWarehouses = warehouses.filter(item => item.isActive);
      fillSelect($("#location-warehouse-branch"), activeBranches.map(item => ({
        id: item.id, label: item.name + " · " + item.code,
      })), "Seleccioná una sucursal");
      for (const id of ["location-stock-warehouse", "location-transfer-source", "location-transfer-destination"]) {
        fillSelect($("#" + id), activeWarehouses.map(item => ({
          id: item.id, label: item.branchName + " · " + item.name,
        })), "Seleccioná una bodega", $("#" + id).value);
      }
      fillSelect($("#location-transfer-product"), products.map(item => ({
        id: String(item.id), label: item.name + (item.sku ? " · " + item.sku : ""),
      })), "Seleccioná un producto");
      loaded = true;
      setMessage("Datos de ubicaciones actualizados.");
      if ($("#location-stock-warehouse").value) await loadStock();
    } catch (error) {
      setMessage(error.message, true);
    }
  }

  async function transition(id, action, body = {}) {
    setMessage("Procesando transferencia…");
    try {
      await api("/api/admin/locations/transfers/" + encodeURIComponent(id) + "/" + action, {
        method: "POST", body,
      });
      setMessage(action === "dispatch" ? "Transferencia despachada." :
        action === "receive" ? "Recepción registrada." : "Transferencia cancelada.");
      await loadAll();
    } catch (error) {
      setMessage(error.message, true);
    }
  }

  $("#location-branch-form").addEventListener("submit", async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    setMessage("Creando sucursal y bodega principal…");
    try {
      await api("/api/admin/locations/branches", { method: "POST", body: data });
      form.reset();
      await loadAll();
      setMessage("Sucursal creada con su bodega principal.");
    } catch (error) { setMessage(error.message, true); }
  });

  $("#location-warehouse-form").addEventListener("submit", async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    setMessage("Creando bodega…");
    try {
      await api("/api/admin/locations/warehouses", { method: "POST", body: data });
      form.reset();
      await loadAll();
      setMessage("Bodega creada. Ingresá existencias mediante una transferencia.");
    } catch (error) { setMessage(error.message, true); }
  });

  $("#location-transfer-add-item").addEventListener("click", () => {
    const productId = $("#location-transfer-product").value;
    const quantity = Number($("#location-transfer-quantity").value);
    const product = products.find(item => String(item.id) === productId);
    if (!productId || !product || !Number.isSafeInteger(quantity) || quantity < 1 || quantity > 1000000) {
      setMessage("Seleccioná un producto y una cantidad entera válida.", true);
      return;
    }
    const existing = transferItems.find(item => item.productId === productId);
    if (existing) existing.quantity += quantity;
    else transferItems.push({ productId, productName: product.name, quantity });
    renderTransferItems();
    setMessage("");
  });

  $("#location-transfer-form").addEventListener("submit", async event => {
    event.preventDefault();
    const form = event.currentTarget;
    if (!transferItems.length) {
      setMessage("Agregá al menos un producto a la transferencia.", true);
      return;
    }
    const data = Object.fromEntries(new FormData(form));
    if (data.sourceWarehouseId === data.destinationWarehouseId) {
      setMessage("La bodega de origen y destino deben ser distintas.", true);
      return;
    }
    setMessage("Creando transferencia y reservando existencias…");
    try {
      await api("/api/admin/locations/transfers", {
        method: "POST",
        body: {
          sourceWarehouseId: data.sourceWarehouseId,
          destinationWarehouseId: data.destinationWarehouseId,
          note: data.note || "",
          items: transferItems.map(({ productId, quantity }) => ({ productId, quantity })),
        },
      });
      form.reset();
      transferItems = [];
      renderTransferItems();
      setMessage("Transferencia creada. Las cantidades quedaron reservadas en origen.");
      await loadAll();
    } catch (error) { setMessage(error.message, true); }
  });

  $("#locations-refresh").addEventListener("click", loadAll);
  $("#location-stock-load").addEventListener("click", async () => {
    try { await loadStock(); setMessage("Existencias consultadas."); }
    catch (error) { setMessage(error.message, true); }
  });
  $("#location-stock-warehouse").addEventListener("change", async () => {
    try { await loadStock(); }
    catch (error) { setMessage(error.message, true); }
  });

  dashboard?.addEventListener("jb:admin-permissions-ready",syncInventoryWritePermissions);
  dashboard?.addEventListener("jb:admin-session-ready",syncInventoryWritePermissions);
  syncInventoryWritePermissions();
  panel.addEventListener("toggle", () => { if (panel.open) loadAll(); });
  if (panel.open) loadAll();
}
