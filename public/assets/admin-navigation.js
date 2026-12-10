function initializeAdminNavigation() {
  const dashboard = document.querySelector("#dashboard");
  const navigation = document.querySelector(".admin-nav");
  if (!dashboard || !navigation) return false;
  if (navigation.dataset.initialized === "true") return true;

  const modules = new Set(["home", "catalog", "sales", "orders", "expenses", "credits", "pdf", "settings"]);
  const panels = [...dashboard.querySelectorAll("[data-admin-panel]")];
  const controls = [...dashboard.querySelectorAll("[data-admin-nav]")];
  const navigationControls = [...navigation.querySelectorAll("[data-admin-nav]")];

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
