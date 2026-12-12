function initializeAdminNavigation() {
  const dashboard = document.querySelector("#dashboard");
  const navigation = document.querySelector(".admin-nav");
  if (!dashboard || !navigation) return false;
  if (navigation.dataset.initialized === "true") return true;

  const modules = new Set(["home", "catalog", "sales", "orders", "expenses", "credits", "banks", "pdf", "settings"]);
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
    if (open && focusFirst) navigationControls[0]?.focus();
    else if (returnFocus && mobile) menuToggle?.focus();
  };

  const closeDrawer = ({ returnFocus = false } = {}) => setDrawerState(false, { returnFocus });
  menuToggle?.addEventListener("click", () => {
    const isOpen = menuToggle.getAttribute("aria-expanded") === "true";
    setDrawerState(!isOpen, { focusFirst: !isOpen, returnFocus: isOpen });
  });
  menuBackdrop?.addEventListener("click", () => closeDrawer({ returnFocus: true }));
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && menuToggle?.getAttribute("aria-expanded") === "true") closeDrawer({ returnFocus: true });
  });
  navigation.addEventListener("click", event => {
    // A selected destination may set its own focus (for example, Catalog's
    // first operation card); do not override it by returning focus to the toggle.
    if (event.target.closest("[data-admin-nav]") && mobileDrawer.matches) closeDrawer();
  });
  const syncDrawerViewport = () => closeDrawer();
  if (typeof mobileDrawer.addEventListener === "function") mobileDrawer.addEventListener("change", syncDrawerViewport);
  else mobileDrawer.addListener?.(syncDrawerViewport);
  setDrawerState(false);

  const moduleFromLocation = () => {
    const key = window.location.hash.slice(1).trim().toLowerCase();
    return modules.has(key) ? key : "home";
  };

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

  const activate = (key, { scrollToTop = true, updateLocation = false, replaceLocation = false } = {}) => {
    if (!modules.has(key)) return false;
    const activePanel = panels.find(panel => panel.dataset.adminPanel === key);
    if (!activePanel) return false;

    const changed = dashboard.dataset.activeModule !== key;
    panels.forEach(panel => {
      panel.hidden = panel !== activePanel;
    });

    navigationControls.forEach(button => {
      if (button.dataset.adminNav === key) {
        button.setAttribute("aria-current", "page");
      } else {
        button.removeAttribute("aria-current");
      }
    });

    dashboard.dataset.activeModule = key;
    navigation.dataset.activeModule = key;

    if (updateLocation) writeModuleLocation(key, { replace: replaceLocation });
    // Module changes must jump immediately even when the page uses global smooth scrolling.
    if (scrollToTop && changed) window.scrollTo({ top: 0, behavior: "instant" });
    if (changed) {
      dashboard.dispatchEvent(new CustomEvent("jb:admin-module-change", {
        bubbles: false,
        detail: { module: key }
      }));
    }
    return true;
  };

  controls.forEach(button => {
    if (button.dataset.adminNavInitialized === "true") return;
    button.dataset.adminNavInitialized = "true";
    button.addEventListener("click", () => {
      const activated = activate(button.dataset.adminNav, { updateLocation: true });
      if (!activated) return;

      if (button.hasAttribute("data-open-sale-form")) {
        dashboard.dispatchEvent(new CustomEvent("jb:admin-operation-open", {
          detail: { module: "sales", view: "register" }
        }));
        const formDetails = dashboard.querySelector(".sales-entry-details");
        if (formDetails) formDetails.open = true;
      }
    });
  });

  const syncFromLocation = () => {
    const hash = window.location.hash.slice(1).trim().toLowerCase();
    if (hash === lastSyncedRoute) return;
    lastSyncedRoute = hash;
    const key = moduleFromLocation();
    if (!modules.has(hash)) {
      writeModuleLocation("home", { replace: true });
      lastSyncedRoute = "home";
    }
    activate(key, { scrollToTop: true });
    closeDrawer();
  };

  navigation.dataset.initialized = "true";
  const initialHash = window.location.hash.slice(1).trim().toLowerCase();
  if (!modules.has(initialHash)) writeModuleLocation("home", { replace: true });
  activate(moduleFromLocation(), { scrollToTop: false });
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
