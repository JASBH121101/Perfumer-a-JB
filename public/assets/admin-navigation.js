const ADMIN_ROUTES = Object.freeze({
  home: { panel: "home", owner: "home", operationView: "menu" },
  catalog: { panel: "catalog", owner: "catalog" },
  purchases: { panel: "catalog", owner: "catalog", catalogView: "suppliers" },
  inventory: { panel: "home", owner: "home", operationView: "inventory" },
  sales: { panel: "sales", owner: "sales", operationView: "menu" },
  orders: { panel: "orders", owner: "orders" },
  logistics: { panel: "orders", owner: "orders", logistics: true },
  customers: { panel: "credits", owner: "credits", operationView: "customer-menu" },
  credits: { panel: "credits", owner: "credits", operationView: "credit-menu" },
  finance: { panel: "expenses", owner: "expenses", operationView: "menu" },
  reports: { panel: "home", owner: "home", operationView: "analytics" },
  settings: { panel: "settings", owner: "settings", operationView: "menu" },
  security: { panel: "security", owner: "security", operationView: "security-menu" },
  creative: { panel: "creative", owner: "creative" },
});

const LEGACY_ADMIN_ROUTES = Object.freeze({
  expenses: "finance",
  pdf: "catalog",
});

const ADMIN_SURFACES = Object.freeze({
  pdf: { panel: "pdf", owner: "pdf", operationView: "menu" },
  "bank-accounts": { panel: "home", owner: "home", operationView: "bank-accounts" },
  "finance-summary": { panel: "home", owner: "home", operationView: "finance" },
  cash: { panel: "home", owner: "home", operationView: "cash" },
  locations: { panel: "home", owner: "home", operationView: "inventory", openLocations: true },
});

function initializeAdminNavigation() {
  const dashboard = document.querySelector("#dashboard");
  const navigation = document.querySelector(".admin-nav");
  if (!dashboard || !navigation) return false;
  if (navigation.dataset.initialized === "true") return true;

  const panels = [...dashboard.querySelectorAll("[data-admin-panel]")];
  const controls = [...dashboard.querySelectorAll("[data-admin-nav]")];
  const navigationControls = [...navigation.querySelectorAll("[data-admin-nav]")];
  const menuToggle = dashboard.querySelector("#admin-menu-toggle");
  const menuBackdrop = dashboard.querySelector("#admin-nav-backdrop");
  const mobileDrawer = window.matchMedia("(max-width: 900px)");

  const setDrawerState = (requestedOpen, { returnFocus = false, focusFirst = false } = {}) => {
    const mobile = mobileDrawer.matches;
    const open = mobile && Boolean(requestedOpen);
    document.body.classList.toggle("admin-nav-open", open);
    if (menuToggle) {
      menuToggle.hidden = !mobile;
      menuToggle.setAttribute("aria-expanded", open ? "true" : "false");
      menuToggle.setAttribute("aria-label", open ? "Cerrar menú de administración" : "Abrir menú de administración");
      const icon = menuToggle.querySelector("[data-admin-menu-icon]");
      const label = menuToggle.querySelector("[data-admin-menu-label]");
      if (icon) icon.textContent = open ? "×" : "☰";
      if (label) label.textContent = open ? "Cerrar" : "Menú";
    }
    navigation.setAttribute("aria-hidden", mobile && !open ? "true" : "false");
    navigation.inert = mobile && !open;
    if (menuBackdrop) menuBackdrop.hidden = !open;
    if (open && focusFirst) navigationControls.find(button => !button.hidden)?.focus();
    else if (returnFocus && mobile) menuToggle?.focus();
  };

  const closeDrawer = ({ returnFocus = false } = {}) => setDrawerState(false, { returnFocus });
  menuToggle?.addEventListener("click", () => {
    const isOpen = menuToggle.getAttribute("aria-expanded") === "true";
    setDrawerState(!isOpen, { focusFirst: !isOpen, returnFocus: isOpen });
  });
  menuBackdrop?.addEventListener("click", () => closeDrawer({ returnFocus: true }));
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && menuToggle?.getAttribute("aria-expanded") === "true") {
      closeDrawer({ returnFocus: true });
    }
  });
  navigation.addEventListener("click", event => {
    // A selected destination may set its own focus; do not move it back to the toggle.
    if (event.target.closest("[data-admin-nav]") && mobileDrawer.matches) closeDrawer();
  });
  const syncDrawerViewport = () => closeDrawer();
  if (typeof mobileDrawer.addEventListener === "function") mobileDrawer.addEventListener("change", syncDrawerViewport);
  else mobileDrawer.addListener?.(syncDrawerViewport);
  setDrawerState(false);

  let lastSyncedRoute = window.location.hash.slice(1).trim().toLowerCase();

  const writeModuleLocation = (key, { replace = false } = {}) => {
    const url = new URL(window.location.href);
    url.hash = key;
    lastSyncedRoute = key;
    if (url.href === window.location.href) return;
    const currentState = window.history.state && typeof window.history.state === "object"
      ? { ...window.history.state }
      : {};
    currentState.jbAdminModule = key;
    if (replace) window.history.replaceState(currentState, "", url);
    else window.history.pushState(currentState, "", url);
  };

  const setVisiblePanel = panelKey => {
    const activePanel = panels.find(panel => panel.dataset.adminPanel === panelKey);
    if (!activePanel) return false;
    panels.forEach(panel => { panel.hidden = panel !== activePanel; });
    return true;
  };

  const setCurrentNavigation = key => {
    navigationControls.forEach(button => {
      if (button.dataset.adminNav === key) button.setAttribute("aria-current", "page");
      else button.removeAttribute("aria-current");
    });
    navigation.dataset.activeModule = key;
  };

  const dispatchModuleChange = (owner, route, surface = "") => {
    dashboard.dataset.activeModule = owner;
    dashboard.dataset.activeSurface = surface;
    dashboard.dispatchEvent(new CustomEvent("jb:admin-module-change", {
      bubbles: false,
      detail: { module: owner, route, surface },
    }));
  };

  let creativeStudioLoadPromise = null;
  const loadCreativeStudio = () => {
    const creativePanel = dashboard.querySelector("#admin-panel-creative");
    if (!creativePanel) return Promise.resolve(false);
    if (creativePanel.dataset.initialized === "true") return Promise.resolve(true);
    if (creativeStudioLoadPromise) return creativeStudioLoadPromise;

    creativePanel.dataset.moduleLoading = "true";
    creativeStudioLoadPromise = import("./admin-creative-studio.js?v=20261224-lazy-init-v4")
      .then(() => {
        delete creativePanel.dataset.moduleLoading;
        if (creativePanel.dataset.initialized !== "true") {
          throw new Error("El módulo se descargó, pero no pudo inicializar el editor.");
        }
        return true;
      })
      .catch(error => {
        creativeStudioLoadPromise = null;
        delete creativePanel.dataset.moduleLoading;
        creativePanel.replaceChildren();
        const notice = document.createElement("section");
        notice.className = "creative-studio-load-error";
        notice.setAttribute("role", "alert");
        const title = document.createElement("h2");
        title.textContent = "No se pudo abrir Creative Studio";
        const detail = document.createElement("p");
        detail.textContent = error instanceof Error
          ? error.message
          : "Falló la carga del editor. Revisá la conexión e intentá de nuevo.";
        const retry = document.createElement("button");
        retry.type = "button";
        retry.className = "button button-outline";
        retry.textContent = "Recargar administración";
        retry.addEventListener("click", () => window.location.reload());
        notice.append(title, detail, retry);
        creativePanel.append(notice);
        console.error("[MAISON JB] Creative Studio failed to load:", error);
        return false;
      });
    return creativeStudioLoadPromise;
  };

  const openOperationView = (owner, view) => {
    dashboard.dispatchEvent(new CustomEvent("jb:admin-operation-open", {
      detail: { module: owner, view },
    }));
  };

  const activateRoute = (key, {
    scrollToTop = true,
    updateLocation = false,
    replaceLocation = false,
  } = {}) => {
    const route = ADMIN_ROUTES[key];
    const routeControl = navigation.querySelector('[data-admin-nav="' + key + '"]');
    if (!route || !routeControl || routeControl.hidden || !setVisiblePanel(route.panel)) return false;

    const changed = dashboard.dataset.activeRoute !== key ||
      dashboard.dataset.activePanel !== route.panel ||
      dashboard.dataset.activeSurface !== "";
    dashboard.dataset.activeRoute = key;
    dashboard.dataset.activePanel = route.panel;
    dashboard.removeAttribute("data-admin-logistics-mode");
    setCurrentNavigation(key);

    if (updateLocation) writeModuleLocation(key, { replace: replaceLocation });
    dispatchModuleChange(route.owner, key);
    if (key === "creative") void loadCreativeStudio();

    if (route.operationView) openOperationView(route.owner, route.operationView);
    if (route.logistics) {
      dashboard.dataset.activeRoute = "logistics";
      dashboard.setAttribute("data-admin-logistics-mode", "true");
      const settings = dashboard.querySelector("#admin-panel-orders .public-orders-settings-group");
      if (settings) settings.open = true;
    } else {
      const settings = dashboard.querySelector("#admin-panel-orders .public-orders-settings-group");
      if (settings) settings.open = false;
    }

    if (scrollToTop && changed) window.scrollTo({ top: 0, behavior: "instant" });
    if (changed) dashboard.dispatchEvent(new CustomEvent("jb:admin-route-change", {
      detail: { route: key, owner: route.owner, panel: route.panel, catalogView: route.catalogView || null, logistics: route.logistics === true },
    }));
    return true;
  };

  const activateSurface = (surfaceKey, routeKey = dashboard.dataset.activeRoute || "home") => {
    const surface = ADMIN_SURFACES[surfaceKey];
    if (!surface || !setVisiblePanel(surface.panel)) return false;
    dashboard.dataset.activeRoute = routeKey;
    dashboard.dataset.activePanel = surface.panel;
    setCurrentNavigation(routeKey);
    dispatchModuleChange(surface.owner, routeKey, surfaceKey);
    openOperationView(surface.owner, surface.operationView);
    if (surface.openLocations) {
      const locations = dashboard.querySelector("#admin-locations-panel");
      if (locations) locations.open = true;
    }
    dashboard.dispatchEvent(new CustomEvent("jb:admin-surface-change", {
      detail: { route: routeKey, surface: surfaceKey, owner: surface.owner },
    }));
    return true;
  };

  const resolveHash = hash => {
    const key = String(hash || "").replace(/^#/, "").trim().toLowerCase();
    if (key === "pdf") return { route: "catalog", surface: "pdf", legacy: true };
    if (LEGACY_ADMIN_ROUTES[key]) return { route: LEGACY_ADMIN_ROUTES[key], legacy: true };
    if (ADMIN_ROUTES[key]) return { route: key, legacy: false };
    return null;
  };

  controls.forEach(button => {
    if (button.dataset.adminNavInitialized === "true") return;
    button.dataset.adminNavInitialized = "true";
    button.addEventListener("click", () => {
      const key = button.dataset.adminNav;
      if (!activateRoute(key, { updateLocation: true })) return;

      if (button.hasAttribute("data-open-sale-form")) {
        openOperationView("sales", "register");
        const formDetails = dashboard.querySelector(".sales-entry-details");
        if (formDetails) formDetails.open = true;
      }
    });
  });

  dashboard.addEventListener("click", event => {
    const surfaceButton = event.target.closest("[data-admin-surface-open]");
    if (surfaceButton) {
      const activeRoute = dashboard.dataset.activeRoute || "home";
      activateSurface(surfaceButton.dataset.adminSurfaceOpen, activeRoute);
      return;
    }
    const backButton = event.target.closest("[data-admin-surface-back]");
    if (backButton) {
      const destination = backButton.dataset.adminSurfaceBack;
      activateRoute(destination, { updateLocation: false });
    }
  });

  dashboard.addEventListener("jb:admin-route-select", event => {
    const key = event.detail?.route;
    if (typeof key === "string") activateRoute(key, { updateLocation: false });
  });

  dashboard.addEventListener("jb:admin-surface-open", event => {
    const surface = event.detail?.surface;
    const route = event.detail?.route || dashboard.dataset.activeRoute || "catalog";
    if (typeof surface === "string") activateSurface(surface, route);
  });

  const syncFromLocation = () => {
    const hash = window.location.hash.slice(1).trim().toLowerCase();
    if (hash === lastSyncedRoute) return;
    lastSyncedRoute = hash;
    const resolved = resolveHash(hash);
    if (!resolved) {
      writeModuleLocation("home", { replace: true });
      activateRoute("home", { scrollToTop: true });
      return;
    }
    const activated = activateRoute(resolved.route, { scrollToTop: true });
    if (!activated) {
      const fallback = navigationControls.find(button => !button.hidden)?.dataset.adminNav || "home";
      writeModuleLocation(fallback, { replace: true });
      activateRoute(fallback, { scrollToTop: true });
      return;
    }
    if (resolved.surface) activateSurface(resolved.surface, resolved.route);
  };

  navigation.dataset.initialized = "true";
  const initialHash = window.location.hash.slice(1).trim().toLowerCase();
  const initial = resolveHash(initialHash);
  if (!initial) {
    writeModuleLocation("home", { replace: true });
    activateRoute("home", { scrollToTop: false });
  } else {
    if (!activateRoute(initial.route, { scrollToTop: false })) {
      const fallback = navigationControls.find(button => !button.hidden)?.dataset.adminNav || "home";
      writeModuleLocation(fallback, { replace: true });
      activateRoute(fallback, { scrollToTop: false });
    } else if (initial.surface) {
      activateSurface(initial.surface, initial.route);
    }
  }
  window.addEventListener("popstate", syncFromLocation);
  window.addEventListener("hashchange", syncFromLocation);
  return true;
}

function bootAdminNavigation() {
  if (initializeAdminNavigation()) return;
  const observer = new MutationObserver(() => {
    if (initializeAdminNavigation()) observer.disconnect();
  });
  observer.observe(document.documentElement, { childList: true, subtree: true });
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", bootAdminNavigation, { once: true });
} else {
  bootAdminNavigation();
}
