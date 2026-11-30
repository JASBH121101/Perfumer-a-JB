function initializeAdminCatalogNavigation() {
  const catalog = document.querySelector("#admin-panel-catalog");
  if (!catalog || catalog.dataset.catalogMenuInitialized === "true") return;

  const menu = catalog.querySelector("#catalog-menu");
  const catalogViews = [...catalog.querySelectorAll("[data-catalog-view]")];
  const supplierViews = [...catalog.querySelectorAll("[data-supplier-view]")];

  const setSupplierView = (view) => {
    supplierViews.forEach(section => {
      section.hidden = section.dataset.supplierView !== view;
    });
    const target = catalog.querySelector('[data-supplier-view="' + view + '"]');
    target?.querySelector("[data-supplier-back],input,select,button")?.focus({ preventScroll: true });
    catalog.scrollIntoView({ block: "start", behavior: "auto" });
  };

  const setCatalogView = (view) => {
    const isMenu = view === "menu";
    menu.hidden = !isMenu;
    catalogViews.forEach(section => {
      section.hidden = section.dataset.catalogView !== view;
    });
    if (view === "suppliers") setSupplierView("menu");
    catalog.scrollIntoView({ block: "start", behavior: "auto" });
  };

  catalog.querySelectorAll("[data-catalog-open]").forEach(button => {
    button.addEventListener("click", () => {
      const action = button.dataset.catalogOpen;
      if (action === "products") setCatalogView("products");
      else if (action === "new-product") {
        setCatalogView("products");
        catalog.querySelector("#new-product")?.click();
      } else if (action === "sale") {
        catalog.querySelector('[data-admin-nav="sales"][data-open-sale-form]')?.click();
      } else if (action === "suppliers") setCatalogView("suppliers");
    });
  });

  catalog.querySelectorAll("[data-catalog-back]").forEach(button => {
    button.addEventListener("click", () => setCatalogView("menu"));
  });
  catalog.querySelectorAll("[data-supplier-open]").forEach(button => {
    button.addEventListener("click", () => setSupplierView(button.dataset.supplierOpen));
  });
  catalog.querySelectorAll("[data-supplier-back]").forEach(button => {
    button.addEventListener("click", () => setSupplierView("menu"));
  });

  // On opening Catalog, always start with the clean operations menu.
  menu.hidden = false;
  catalogViews.forEach(section => { section.hidden = true; });
  supplierViews.forEach(section => { section.hidden = section.dataset.supplierView !== "menu"; });
  catalog.dataset.catalogMenuInitialized = "true";
}
initializeAdminCatalogNavigation();
