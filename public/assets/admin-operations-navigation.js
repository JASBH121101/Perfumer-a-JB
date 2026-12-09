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

  const focus = element => element?.focus({ preventScroll: true });

  const setView = (module, view, { focusTarget = true, opener = null } = {}) => {
    const panel = panels.get(module);
    if (!panel) return false;
    const views = [...panel.querySelectorAll("[data-operation-view]")];
    const target = views.find(section => section.dataset.operationView === view);
    if (!target) return false;

    if (opener) returnFocus.set(module, opener);
    views.forEach(section => {
      section.hidden = section !== target;
    });
    panel.dataset.activeOperation = view;
    dashboard.dispatchEvent(new CustomEvent("jb:admin-operation-view-change", {
      detail: { module, view }
    }));

    if (focusTarget) {
      if (view === "menu") {
        const previous = returnFocus.get(module);
        focus(previous?.isConnected ? previous : target.querySelector("[data-operation-open], #credit-new-order"));
        returnFocus.delete(module);
      } else {
        focus(target.querySelector("[data-operation-back]"));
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
      button.addEventListener("click", () => setView(module, "menu"));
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
