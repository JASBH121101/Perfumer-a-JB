function initializeAdminOperationNavigation() {
  const dashboard = document.querySelector("#dashboard");
  if (!dashboard) return false;
  if (dashboard.dataset.operationNavigationInitialized === "true") return true;

  const modules = ["home", "sales", "expenses", "credits", "pdf", "settings"];
  const panels = new Map(modules.map(key => [
    key,
    dashboard.querySelector('[data-admin-panel="' + key + '"]')
  ]));
  const returnFocus = new Map();
  const inlineReturn = new Map();
  const inlineOpeners = new Map();

  // Multi-location stock belongs to Inventory, not general Settings.
  const inventoryView = dashboard.querySelector('#admin-panel-home [data-operation-view="inventory"]');
  const locationsPanel = dashboard.querySelector("#admin-locations-panel");
  if (inventoryView && locationsPanel && !inventoryView.contains(locationsPanel)) {
    inventoryView.append(locationsPanel);
  }

  const defaultMenuFor = module => {
    const route = dashboard.dataset.activeRoute || "";
    if (module === "credits") return route === "credits" ? "credit-menu" : "customer-menu";
    if (module === "settings") return route === "security" ? "security-menu" : "menu";
    return "menu";
  };

  // Payment reconciliation is a Finance subview, not a Logistics setting.
  const reconciliationView = dashboard.querySelector('#admin-panel-expenses [data-operation-view="reconciliation"]');
  const reconciliationPanel = dashboard.querySelector("#payment-reconciliation");
  if (reconciliationView && reconciliationPanel && !reconciliationView.contains(reconciliationPanel)) {
    reconciliationView.append(reconciliationPanel);
  }

  // Move the operating-expense payment panel into its owning module before view discovery.
  dashboard.querySelectorAll("[data-admin-inline-module]").forEach(section => {
    const owner = panels.get(section.dataset.adminInlineModule);
    if (owner && !owner.contains(section)) owner.append(section);
  });

  const focus = element => element?.focus({ preventScroll: true });

  const setView = (module, view, { focusTarget = true, opener = null } = {}) => {
    const panel = panels.get(module);
    if (!panel) return false;
    const resolvedView = view === "menu" ? defaultMenuFor(module) : view;
    const views = [...panel.querySelectorAll("[data-operation-view]")];
    const target = views.find(section => section.dataset.operationView === resolvedView);
    if (!target) return false;

    if (opener) returnFocus.set(module, opener);
    views.forEach(section => {
      section.hidden = section !== target;
    });
    panel.dataset.activeOperation = resolvedView;
    dashboard.dispatchEvent(new CustomEvent("jb:admin-operation-view-change", {
      detail: { module, view: resolvedView }
    }));

    if (focusTarget) {
      if (resolvedView === "menu" || resolvedView.endsWith("-menu")) {
        const previous = returnFocus.get(module);
        focus(previous?.isConnected ? previous : target.querySelector("[data-operation-open], #credit-new-order"));
        returnFocus.delete(module);
      } else {
        focus(target.querySelector("[data-operation-back], [data-admin-inline-close]") || target);
      }
    }

    // Module changes already restore page scroll in the primary navigation controller.
    // Only explicit subview navigation should scroll the panel into view.
    if (focusTarget) panel.scrollIntoView({ block: "start", behavior: "instant" });
    return true;
  };

  for (const [module, panel] of panels) {
    if (!panel) continue;

    panel.querySelectorAll("[data-operation-open]").forEach(button => {
      button.addEventListener("click", () => {
        const view = button.dataset.operationOpen;
        if (!setView(module, view, { opener: button })) return;
        if (module === "sales" && view === "register") {
          const details = panel.querySelector(".sales-entry-details");
          if (details) details.open = true;
        }
      });
    });

    panel.querySelectorAll("[data-operation-back]").forEach(button => {
      button.addEventListener("click", () => {
        if (module === "home" && dashboard.dataset.activeRoute === "finance" &&
            ["finance", "cash", "bank-accounts"].includes(panel.dataset.activeOperation)) {
          dashboard.dispatchEvent(new CustomEvent("jb:admin-route-select", { detail: { route: "finance" } }));
          return;
        }
        setView(module, button.dataset.operationBackTo || "menu");
      });
    });

    panel.querySelectorAll('[data-operation-action="open-pdf-design"]').forEach(button => {
      button.addEventListener("click", () => panel.querySelector("#preview-pdf")?.click());
    });

    // Entering a module always starts at its operation menu, not a stale subview.
    dashboard.addEventListener("jb:admin-module-change", event => {
      if (event.detail?.module !== module) return;
      returnFocus.delete(module);
      setView(module, "menu", { focusTarget: false });
    });
  }

  dashboard.addEventListener("jb:admin-inline-operation-open", event => {
    const { module, view, section, opener } = event.detail || {};
    const panel = panels.get(module);
    if (!panel || !section || typeof view !== "string") return;
    if (!section.dataset.operationView) section.dataset.operationView = view;
    if (!panel.contains(section)) panel.append(section);
    inlineReturn.set(section, { module, view: panel.dataset.activeOperation || "menu" });
    inlineOpeners.set(section, opener || null);
    setView(module, view, { focusTarget: false });
    focus(section.querySelector("[data-admin-inline-close]") || section);
    panel.scrollIntoView({ block: "start", behavior: "instant" });
  });

  dashboard.addEventListener("jb:admin-inline-operation-close", event => {
    const { module, section } = event.detail || {};
    const restore = section && inlineReturn.get(section);
    if (!restore || restore.module !== module) return;
    setView(module, restore.view, { focusTarget: false });
    inlineReturn.delete(section);
    const opener = inlineOpeners.get(section);
    inlineOpeners.delete(section);
    focus(opener?.isConnected ? opener : panels.get(module)?.querySelector("[data-operation-open]"));
  });

  dashboard.addEventListener("jb:admin-module-change", event => {
    const nextModule = event.detail?.module;
    dashboard.querySelectorAll(".admin-inline-operation").forEach(section => {
      const ownerModule = section.dataset.adminInlineModule;
      if (ownerModule && ownerModule !== nextModule && typeof section.__adminInlineEscape === "function") {
        section.__adminInlineEscape();
      }
    });
  });

  dashboard.addEventListener("jb:admin-operation-open", event => {
    const module = event.detail?.module;
    const view = event.detail?.view;
    if (!panels.has(module) || typeof view !== "string") return;
    setView(module, view, { focusTarget: false });
    if (module === "sales" && view === "register") {
      const details = panels.get("sales").querySelector(".sales-entry-details");
      if (details) details.open = true;
    }
  });

  // A module starts in its menu on every fresh page load, including hash-based routes.
  for (const [module, panel] of panels) {
    if (!panel) continue;
    const views = [...panel.querySelectorAll("[data-operation-view]")];
    views.forEach(section => { section.hidden = section.dataset.operationView !== "menu"; });
    panel.dataset.activeOperation = "menu";
  }

  dashboard.dataset.operationNavigationInitialized = "true";
  return true;
}

function bootAdminOperationNavigation() {
  if (initializeAdminOperationNavigation()) return;
  const observer = new MutationObserver(() => {
    if (initializeAdminOperationNavigation()) observer.disconnect();
  });
  observer.observe(document.documentElement, { childList: true, subtree: true });
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", bootAdminOperationNavigation, { once: true });
} else {
  bootAdminOperationNavigation();
}
