import { readAdminSessionToken } from "./admin-session.js?v=20261122-remember-me-v2";

const dashboard = document.querySelector("#dashboard");
const menuButton = document.querySelector("#admin-staff-access-menu");
const staffPanel = document.querySelector("#admin-staff-access");
const form = document.querySelector("#admin-staff-form");
const staffHost = document.querySelector("#admin-staff-list");
const auditHost = document.querySelector("#admin-staff-audit-list");
const formMessage = document.querySelector("#admin-staff-form-message");
const API_BASE_URL = String(globalThis.PERFUMERIA_CONFIG?.apiBaseUrl ?? "").trim();
const API_ROOT = API_BASE_URL
  ? new URL(API_BASE_URL.endsWith("/") ? API_BASE_URL : API_BASE_URL + "/")
  : new URL("../api/", import.meta.url);
let roles = [];
let staff = [];
let loading = false;
let currentUser = null;

function node(tag, className = "", text = "") {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined && text !== null) element.textContent = String(text);
  return element;
}
function setMessage(value, error = false) {
  if (!formMessage) return;
  formMessage.textContent = String(value || "");
  formMessage.dataset.tone = error ? "error" : "success";
}
async function adminApi(path, options = {}) {
  const token = readAdminSessionToken();
  if (!token) throw new Error("Iniciá sesión para administrar el personal.");
  const endpoint = new URL(String(path).replace(/^\/api\//u, ""), API_ROOT);
  const response = await fetch(endpoint, {
    ...options,
    credentials: "include",
    cache: "no-store",
    headers: {
      Accept: "application/json",
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      Authorization: "Bearer " + token,
      ...(options.headers || {}),
    },
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(result.message || "La operación de personal no pudo completarse.");
    error.status = response.status;
    throw error;
  }
  return result;
}
function applyNavigationPermissions(user) {
  const permissions = new Set(Array.isArray(user?.permissions) ? user.permissions : []);
  const owner = user?.isOwner === true;
  const has = permission => owner || permissions.has(permission);
  const routeAccess = {
    home: owner || permissions.has("analytics.read") || permissions.has("inventory.read"),
    catalog: has("catalog.read"),
    purchases: owner || permissions.has("procurement.read") || permissions.has("inventory.read"),
    inventory: has("inventory.read"),
    sales: has("sales.read"),
    orders: has("orders.read"),
    logistics: has("orders.read"),
    customers: owner || permissions.has("credits.read") || permissions.has("orders.read"),
    credits: has("credits.read"),
    finance: owner || permissions.has("sales.read") || permissions.has("finance.read"),
    reports: has("analytics.read"),
    settings: has("settings.read"),
    security: has("settings.read") || permissions.has("staff.manage") || permissions.has("audit.read") || permissions.has("backups.manage"),
  };
  const routePanels = {
    home: ["home"],
    catalog: ["catalog", "pdf"],
    purchases: ["catalog"],
    inventory: ["home"],
    sales: ["sales"],
    orders: ["orders"],
    logistics: ["orders"],
    customers: ["credits"],
    credits: ["credits"],
    finance: ["expenses"],
    reports: ["home"],
    settings: ["settings"],
    security: ["settings"],
  };

  for (const [route, allowed] of Object.entries(routeAccess)) {
    const button = document.querySelector('[data-admin-nav="' + route + '"]');
    if (button) button.hidden = !allowed;
  }

  for (const panel of document.querySelectorAll("#dashboard [data-admin-panel]")) {
    const panelKey = panel.dataset.adminPanel;
    const allowed = Object.entries(routePanels).some(([route, panels]) =>
      panels.includes(panelKey) && routeAccess[route]
    );
    if (!allowed) panel.hidden = true;
  }

  const homePanel = document.querySelector("#admin-panel-home");
  if (homePanel) {
    for (const button of homePanel.querySelectorAll("[data-admin-nav]")) {
      button.hidden = !routeAccess[button.dataset.adminNav];
    }
    const quickProduct = homePanel.querySelector("#admin-quick-new-product");
    if (quickProduct) quickProduct.hidden = !(owner || permissions.has("catalog.write"));
    const homeMenuPermissions = {
      analytics: "analytics.read",
      finance: "finance.read",
      cash: "sales.read",
      "bank-accounts": "finance.read",
      inventory: "inventory.read",
    };
    for (const button of homePanel.querySelectorAll("[data-operation-open]")) {
      const required = homeMenuPermissions[button.dataset.operationOpen];
      if (required) button.hidden = !has(required);
    }
  }
  if (homePanel && !owner && permissions.has("inventory.read") && !permissions.has("analytics.read")) {
    homePanel.querySelector(".stats-grid")?.setAttribute("hidden", "");
    homePanel.querySelector(".admin-home-actions [data-open-sale-form]")?.setAttribute("hidden", "");
    for (const view of homePanel.querySelectorAll("[data-operation-view]")) {
      if (["analytics", "finance", "cash", "bank-accounts"].includes(view.dataset.operationView)) {
        view.hidden = true;
      }
    }
  }

  const creditsPanel = document.querySelector("#admin-panel-credits");
  if (creditsPanel) {
    const canReadCustomers = has("credits.read");
    const canReadReviews = has("orders.read");
    for (const button of creditsPanel.querySelectorAll('[data-operation-open="customer-form"],[data-operation-open="customer-directory"]')) {
      button.hidden = !canReadCustomers;
    }
    const reviewsButton = creditsPanel.querySelector('[data-operation-open="customer-reviews"]');
    if (reviewsButton) reviewsButton.hidden = !canReadReviews;
    const creditButton = creditsPanel.querySelector('[data-operation-open="portfolio"]');
    if (creditButton) creditButton.hidden = !canReadCustomers;
    const creditSaleButton = creditsPanel.querySelector("#credit-new-order");
    if (creditSaleButton) creditSaleButton.hidden = !canReadCustomers;
    const customerViews = ["customer-form", "customer-directory", "customer-profile"];
    for (const view of customerViews) {
      const section = creditsPanel.querySelector('[data-operation-view="' + view + '"]');
      if (section && !canReadCustomers) section.hidden = true;
    }
    const reviewView = creditsPanel.querySelector('[data-operation-view="customer-reviews"]');
    if (reviewView && !canReadReviews) reviewView.hidden = true;
  }

  const catalogPanel = document.querySelector("#admin-panel-catalog");
  if (catalogPanel) {
    const canProcure = owner || permissions.has("procurement.read");
    const canCatalog = has("catalog.read");
    const canCatalogWrite = has("catalog.write");
    const canProcurementWrite = owner || permissions.has("procurement.write");
    for (const action of ["products", "new-product", "sale", "suppliers", "bundles", "pdf"]) {
      const button = catalogPanel.querySelector('[data-catalog-open="' + action + '"]');
      if (!button) continue;
      if (action === "products") button.hidden = !canCatalog;
      if (action === "new-product") button.hidden = !canCatalogWrite;
      if (action === "sale") button.hidden = !has("sales.read");
      if (action === "suppliers") button.hidden = !canProcure;
      if (action === "bundles") button.hidden = !canCatalogWrite;
      if (action === "pdf") button.hidden = !canCatalog;
    }
    const newProductButton = catalogPanel.querySelector("#new-product");
    if (newProductButton) newProductButton.hidden = !canCatalogWrite;
    const suppliersButton = catalogPanel.querySelector('[data-catalog-open="suppliers"]');
    if (suppliersButton) suppliersButton.hidden = !canProcure;
    for (const button of catalogPanel.querySelectorAll("[data-supplier-open]")) {
      const action = button.dataset.supplierOpen;
      if (["register", "supplier-profile"].includes(action)) {
        button.hidden = !canProcurementWrite;
      } else if (["directory", "purchase-payment"].includes(action)) {
        button.hidden = !canProcure;
      } else {
        button.hidden = !(canProcure || canInventory);
      }
    }
  }

  const supplierMenu = document.querySelector("#supplier-module-menu");
  if (supplierMenu) {
    const canReadProcurement = has("procurement.read");
    const canWriteProcurement = owner || permissions.has("procurement.write");
    const canReadInventory = has("inventory.read");
    const supplierActions = supplierMenu.querySelectorAll("[data-supplier-open]");
    supplierActions.forEach(button => {
      const action = button.dataset.supplierOpen;
      button.hidden = action === "pending" ? !canReadProcurement :
        action === "history" ? !canReadInventory :
        action === "directory" ? !canReadProcurement :
        action === "register" ? !canWriteProcurement :
        action === "purchase" ? !canWriteProcurement : true;
    });
    for (const selector of ["#supplier-form", "#purchase-form"]) {
      const form = document.querySelector(selector);
      if (form) form.hidden = !canWriteProcurement;
    }
    const supplierRegister = document.querySelector("#supplier-register-view");
    if (supplierRegister) supplierRegister.hidden = !canWriteProcurement;
    const supplierDirectory = document.querySelector("#supplier-directory-view");
    if (supplierDirectory) supplierDirectory.hidden = !canReadProcurement;
    const supplierPurchase = document.querySelector("#supplier-purchase-view");
    if (supplierPurchase) supplierPurchase.hidden = !canWriteProcurement;
    const purchaseHistory = document.querySelector("#supplier-history-view");
    if (purchaseHistory) purchaseHistory.hidden = !canReadInventory;
    for (const button of document.querySelectorAll("[data-purchase-payment]")) {
      button.hidden = !canReadProcurement;
    }
  }

  const financeMenu = document.querySelector('#admin-panel-expenses [data-operation-view="menu"]');
  if (financeMenu) {
    const canReadExpenses = has("sales.read");
    const canReadBanking = has("finance.read");
    for (const button of financeMenu.querySelectorAll('[data-operation-open="register"],[data-operation-open="summary"],[data-operation-open="history"]')) {
      button.hidden = !canReadExpenses;
    }
    const reconciliationButton = financeMenu.querySelector('[data-operation-open="reconciliation"]');
    if (reconciliationButton) reconciliationButton.hidden = !canReadExpenses;
    for (const button of financeMenu.querySelectorAll("[data-admin-surface-open]")) {
      const surface = button.dataset.adminSurfaceOpen;
      button.hidden = surface === "bank-accounts" || surface === "finance-summary"
        ? !canReadBanking
        : surface === "cash" ? !canReadExpenses : !(canReadExpenses || canReadBanking);
    }
  }

  const settingsPanel = document.querySelector("#admin-panel-settings");
  if (settingsPanel) {
    const securityMenu = settingsPanel.querySelector('[data-operation-view="security-menu"]');
    if (securityMenu) {
      const staffButton = securityMenu.querySelector('[data-operation-open="staff"]');
      if (staffButton) staffButton.hidden = !(owner || permissions.has("staff.manage"));
      const auditButton = securityMenu.querySelector('[data-operation-open="data"]');
      if (auditButton) auditButton.hidden = !(owner || permissions.has("audit.read") || permissions.has("backups.manage"));
    }
    const securityEntry = settingsPanel.querySelector('[data-operation-open="staff"]');
    if (securityEntry) securityEntry.hidden = !(owner || permissions.has("staff.manage"));
    const canManageSettings = owner || permissions.has("settings.write");
    for (const selector of ["#delivery-settings", "#after-sales-policy-settings"]) {
      const section = document.querySelector(selector);
      if (section) section.hidden = !canManageSettings;
    }
  }

  if (menuButton) menuButton.hidden = !owner;
  if (staffPanel && !(owner || permissions.has("staff.manage"))) staffPanel.hidden = true;
  const reconciliation = document.querySelector("#payment-reconciliation");
  if (reconciliation) reconciliation.hidden = !has("sales.read");

  if (dashboard) {
    dashboard.dataset.canReadProcurement = has("procurement.read") ? "true" : "false";
    dashboard.dataset.canWriteProcurement = has("procurement.write") ? "true" : "false";
    dashboard.dataset.canReadInventory = has("inventory.read") ? "true" : "false";
    dashboard.dataset.canWriteSales = has("sales.write") ? "true" : "false";
    dashboard.dataset.canReadSales = has("sales.read") ? "true" : "false";
    dashboard.dataset.canWriteSales = has("sales.write") ? "true" : "false";
    dashboard.dataset.canWriteOrders = has("orders.write") ? "true" : "false";
    dashboard.dataset.canWriteInventory = has("inventory.write") ? "true" : "false";
    const afterSalesForm = document.querySelector("#commerce-after-sales-form");
    if (afterSalesForm) afterSalesForm.hidden = !has("orders.write");
  }

  const activeRoute = dashboard?.dataset.activeRoute || "home";
  if (dashboard) {
    dashboard.dataset.adminPermissionsReady = "true";
    dashboard.dispatchEvent(new CustomEvent("jb:admin-permissions-ready"));
  }
  if (dashboard && !routeAccess[activeRoute]) {
    const firstAllowed = Object.keys(routeAccess).find(route => routeAccess[route]);
    if (firstAllowed) document.querySelector('[data-admin-nav="' + firstAllowed + '"]')?.click();
  }
}
async function loadSession() {
  const result = await adminApi("/api/auth/me");
  currentUser = result.user || null;
  applyNavigationPermissions(currentUser);
  return currentUser;
}
function renderStaff() {
  if (!staffHost) return;
  if (!staff.length) {
    staffHost.replaceChildren(node("p", "muted", "Todavía no hay colaboradores registrados."));
    return;
  }
  const list = node("div", "admin-staff-list");
  for (const member of staff) {
    const card = node("article", "admin-staff-item");
    const identity = node("div", "admin-staff-identity");
    identity.append(node("strong", "", member.displayName));
    identity.append(node("small", "", member.username + (member.email ? " · " + member.email : "")));
    identity.append(node("small", "muted", member.isOwner ? "Propietario · acceso total" : member.roleLabel + " · " + (member.isActive ? "Activo" : "Desactivado")));
    card.append(identity);
    if (!member.isOwner) {
      const controls = node("div", "admin-staff-controls");
      const roleSelect = node("select", "admin-staff-role");
      roleSelect.dataset.staffRole = member.id;
      for (const role of roles) {
        const option = node("option", "", role.label);
        option.value = role.roleKey;
        option.selected = role.roleKey === member.roleKey;
        roleSelect.append(option);
      }
      const toggle = node("button", "button button-outline admin-staff-toggle",
        member.isActive ? "Desactivar" : "Activar");
      toggle.type = "button";
      toggle.dataset.staffToggle = member.id;
      toggle.dataset.active = member.isActive ? "true" : "false";
      controls.append(roleSelect, toggle);
      card.append(controls);
    }
    list.append(card);
  }
  staffHost.replaceChildren(list);
}
function renderAudit(events = []) {
  if (!auditHost) return;
  if (!events.length) {
    auditHost.replaceChildren(node("p", "muted", "Todavía no hay eventos de auditoría."));
    return;
  }
  const list = node("div", "admin-staff-audit-list");
  for (const event of events) {
    const item = node("article", "admin-staff-audit-item");
    item.append(node("strong", "", event.action));
    item.append(node("small", "", (event.actorName || "Cuenta desconocida") + " · " + event.resourceType +
      (event.resourceId ? " · " + event.resourceId : "")));
    item.append(node("small", "muted", new Intl.DateTimeFormat("es-NI", {
      dateStyle: "medium", timeStyle: "short",
    }).format(new Date(event.createdAt))));
    list.append(item);
  }
  auditHost.replaceChildren(list);
}
async function loadStaff() {
  if (loading || currentUser?.isOwner !== true) return;
  loading = true;
  try {
    const [staffResult, auditResult] = await Promise.all([
      adminApi("/api/admin/staff"),
      adminApi("/api/admin/audit?limit=50"),
    ]);
    staff = Array.isArray(staffResult.staff) ? staffResult.staff : [];
    roles = Array.isArray(staffResult.roles) ? staffResult.roles : [];
    renderStaff();
    renderAudit(auditResult.events || []);
  } catch (error) {
    if (staffHost) staffHost.replaceChildren(node("p", "form-message", error.message));
    if (auditHost) auditHost.replaceChildren(node("p", "form-message", "No se pudo cargar la auditoría."));
  } finally {
    loading = false;
  }
}
form?.addEventListener("submit", async event => {
  event.preventDefault();
  const data = new FormData(form);
  const body = {
    displayName: String(data.get("displayName") || "").trim(),
    username: String(data.get("username") || "").trim(),
    email: String(data.get("email") || "").trim(),
    password: String(data.get("password") || ""),
    roleKey: String(data.get("roleKey") || "").trim(),
  };
  const button = form.querySelector('button[type="submit"]');
  if (button) button.disabled = true;
  try {
    await adminApi("/api/admin/staff", { method: "POST", body: JSON.stringify(body) });
    form.reset();
    setMessage("Acceso creado. Compartí la contraseña inicial de forma segura con el colaborador.");
    await loadStaff();
  } catch (error) {
    setMessage(error.message, true);
  } finally {
    if (button) button.disabled = false;
  }
});
staffHost?.addEventListener("change", async event => {
  const select = event.target.closest("[data-staff-role]");
  if (!select) return;
  select.disabled = true;
  try {
    await adminApi("/api/admin/staff/" + encodeURIComponent(select.dataset.staffRole) + "/role", {
      method: "PATCH", body: JSON.stringify({ roleKey: select.value }),
    });
    setMessage("Rol actualizado y registrado en auditoría.");
    await loadStaff();
  } catch (error) {
    setMessage(error.message, true);
    await loadStaff();
  } finally { select.disabled = false; }
});
staffHost?.addEventListener("click", async event => {
  const button = event.target.closest("[data-staff-toggle]");
  if (!button) return;
  button.disabled = true;
  const isActive = button.dataset.active !== "true";
  try {
    await adminApi("/api/admin/staff/" + encodeURIComponent(button.dataset.staffToggle) + "/status", {
      method: "PATCH", body: JSON.stringify({ isActive }),
    });
    setMessage(isActive ? "Colaborador activado." : "Colaborador desactivado.");
    await loadStaff();
  } catch (error) {
    setMessage(error.message, true);
  } finally { button.disabled = false; }
});
document.querySelector("#admin-staff-refresh")?.addEventListener("click", () => void loadStaff());
dashboard?.addEventListener("jb:admin-session-ready", async () => {
  try {
    await loadSession();
    if (dashboard.dataset.activeModule === "settings") void loadStaff();
  } catch {}
});
dashboard?.addEventListener("jb:admin-module-change", event => {
  if (event.detail?.module === "settings") void loadStaff();
});
void loadSession().then(user => {
  if (dashboard?.dataset.activeModule === "settings" && user?.isOwner) void loadStaff();
}).catch(() => {});
