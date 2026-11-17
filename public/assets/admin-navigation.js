function initializeAdminNavigation() {
  const dashboard = document.querySelector("#dashboard");
  const navigation = document.querySelector(".admin-nav");
  if (!dashboard || !navigation) return;

  const panels = [...dashboard.querySelectorAll("[data-admin-panel]")];
  const controls = [...dashboard.querySelectorAll("[data-admin-nav]")];
  const navigationControls = [...navigation.querySelectorAll("[data-admin-nav]")];

  const activate = key => {
    if (!panels.some(panel => panel.dataset.adminPanel === key)) return;
    panels.forEach(panel => {
      panel.hidden = panel.dataset.adminPanel !== key;
    });
    navigationControls.forEach(button => {
      if (button.dataset.adminNav === key) button.setAttribute("aria-current", "page");
      else button.removeAttribute("aria-current");
    });
    dashboard.dataset.activeModule = key;
  };

  controls.forEach(button => {
    if (button.dataset.adminNavInitialized === "true") return;
    button.dataset.adminNavInitialized = "true";
    button.addEventListener("click", () => {
      activate(button.dataset.adminNav);
      if (button.hasAttribute("data-open-sale-form")) {
        const formDetails = dashboard.querySelector(".sales-entry-details");
        if (formDetails) formDetails.open = true;
      }
    });
  });

  activate("home");
}

initializeAdminNavigation();
