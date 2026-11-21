function initializeAdminNavigation() {
  const dashboard = document.querySelector("#dashboard");
  const navigation = document.querySelector(".admin-nav");
  if (!dashboard || !navigation || navigation.dataset.initialized === "true") return;

  const panels = [...dashboard.querySelectorAll("[data-admin-panel]")];
  const controls = [...dashboard.querySelectorAll("[data-admin-nav]")];
  const navigationControls = [...navigation.querySelectorAll("[data-admin-nav]")];

  const activate = (key, { scrollToTop = true } = {}) => {
    const activePanel = panels.find(panel => panel.dataset.adminPanel === key);
    if (!activePanel) return false;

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

    if (scrollToTop) {
      window.scrollTo({ top: 0, behavior: "auto" });
    }

    return true;
  };

  controls.forEach(button => {
    if (button.dataset.adminNavInitialized === "true") return;
    button.dataset.adminNavInitialized = "true";
    button.addEventListener("click", () => {
      const activated = activate(button.dataset.adminNav);
      if (!activated) return;

      if (button.hasAttribute("data-open-sale-form")) {
        const formDetails = dashboard.querySelector(".sales-entry-details");
        if (formDetails) formDetails.open = true;
      }
    });
  });

  navigation.dataset.initialized = "true";
  activate("home", { scrollToTop: false });
}

initializeAdminNavigation();
