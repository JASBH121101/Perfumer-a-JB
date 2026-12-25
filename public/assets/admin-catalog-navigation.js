function initializeAdminCatalogNavigation() {
  const catalog = document.querySelector("#admin-panel-catalog");
  if (!catalog || catalog.dataset.catalogMenuInitialized === "true") return;

  const dashboard = document.querySelector("#dashboard");
  const menu = catalog.querySelector("#catalog-menu");
  const supplierHost = catalog.querySelector("#catalog-suppliers-view");
  const productEditor = dashboard?.querySelector("#product-editor");
  if (productEditor && !catalog.contains(productEditor)) catalog.append(productEditor);
  const productReview = dashboard?.querySelector("#admin-record-review-dialog");
  if (productReview && !catalog.contains(productReview)) catalog.append(productReview);
  dashboard?.querySelectorAll("[data-admin-inline-catalog-supplier]").forEach(section => {
    supplierHost?.append(section);
  });
  const catalogViews = [...catalog.querySelectorAll("[data-catalog-view]")];
  const supplierViews = [...catalog.querySelectorAll("[data-supplier-view]")];
  const supplierInlineReturn = new Map();
  let catalogReturnFocus = null;
  let supplierReturnFocus = null;

  const focus = element => element?.focus({ preventScroll: true });

  const setSupplierView = (view) => {
    supplierViews.forEach(section => {
      section.hidden = section.dataset.supplierView !== view;
    });
    const target = catalog.querySelector('[data-supplier-view="' + view + '"]');
    if (view === "menu") {
      focus(supplierReturnFocus || target?.querySelector("[data-supplier-open]"));
      supplierReturnFocus = null;
    } else {
      focus(target?.querySelector("[data-supplier-back], [data-admin-inline-close]") || target);
    }
    catalog.scrollIntoView({ block: "start", behavior: "auto" });
  };

  const setCatalogView = (view) => {
    const isMenu = view === "menu";
    menu.hidden = !isMenu;
    catalogViews.forEach(section => {
      section.hidden = section.dataset.catalogView !== view;
    });
    if (view === "suppliers") {
      supplierReturnFocus = null;
      setSupplierView("menu");
    } else if (isMenu) {
      focus(catalogReturnFocus || menu.querySelector("[data-catalog-open]"));
      catalogReturnFocus = null;
    } else {
      const target = catalog.querySelector('[data-catalog-view="' + view + '"]');
      focus(target?.querySelector("[data-catalog-back], [data-product-editor-back]") || target);
    }
    catalog.scrollIntoView({ block: "start", behavior: "auto" });
  };

  dashboard?.addEventListener("jb:admin-product-editor-open", () => setCatalogView("product-editor"));
  dashboard?.addEventListener("jb:admin-product-editor-close", () => setCatalogView("products"));
  dashboard?.addEventListener("jb:admin-product-review-open", () => setCatalogView("product-review"));
  dashboard?.addEventListener("jb:admin-product-review-close", () => setCatalogView("product-editor"));

  catalog.querySelectorAll("[data-catalog-open]").forEach(button => {
    button.addEventListener("click", () => {
      const action = button.dataset.catalogOpen;
      if (action === "products") {
        catalogReturnFocus = button;
        setCatalogView("products");
      } else if (action === "new-product") {
        catalogReturnFocus = button;
        setCatalogView("products");
        catalog.querySelector("#new-product")?.click();
      } else if (action === "sale") {
        dashboard?.querySelector('.admin-nav [data-admin-nav="sales"]')?.click();
        dashboard?.dispatchEvent(new CustomEvent("jb:admin-operation-open", {
          detail: { module: "sales", view: "register" }
        }));
        const saleForm = dashboard?.querySelector(".sales-entry-details");
        if (saleForm) saleForm.open = true;
      } else if (action === "suppliers") {
        catalogReturnFocus = button;
        setCatalogView("suppliers");
      } else if (action === "bundles") {
        catalogReturnFocus = button;
        setCatalogView("bundles");
      } else if (action === "pdf") {
        dashboard?.dispatchEvent(new CustomEvent("jb:admin-surface-open", {
          detail: { route: "catalog", surface: "pdf" },
        }));
      }
    });
  });

  catalog.querySelectorAll("[data-catalog-back]").forEach(button => {
    button.addEventListener("click", () => setCatalogView("menu"));
  });
  catalog.querySelectorAll("[data-supplier-open]").forEach(button => {
    button.addEventListener("click", () => {
      supplierReturnFocus = button;
      const action = button.dataset.supplierOpen;
      const filter = action === "pending" ? "pending" : "all";
      catalog.dataset.supplierPurchaseFilter = filter;
      setSupplierView(action === "pending" ? "history" : action);
      catalog.querySelector("#catalog-suppliers-view")?.dispatchEvent(new CustomEvent("jb:supplier-purchase-filter", {
        detail: { filter },
      }));
    });
  });
  catalog.querySelectorAll("[data-supplier-back]").forEach(button => {
    button.addEventListener("click", () => setSupplierView("menu"));
  });

  dashboard?.addEventListener("jb:admin-supplier-inline-open", event => {
    const { section, view, opener } = event.detail || {};
    if (!section || typeof view !== "string" || !supplierHost) return;
    const previous = supplierViews.find(item => !item.hidden && item !== section)?.dataset.supplierView || "menu";
    const previousCatalogView = catalogViews.find(item => !item.hidden)?.dataset.catalogView || "menu";
    supplierInlineReturn.set(section, { view: previous, catalogView: previousCatalogView, opener: opener || null });
    if (!supplierHost.contains(section)) supplierHost.append(section);
    section.dataset.supplierView = view;
    if (!supplierViews.includes(section)) supplierViews.push(section);
    setCatalogView("suppliers");
    supplierReturnFocus = opener || null;
    setSupplierView(view);
    focus(section.querySelector("[data-admin-inline-close]") || section);
  });

  dashboard?.addEventListener("jb:admin-supplier-inline-close", event => {
    const { section } = event.detail || {};
    const restore = section && supplierInlineReturn.get(section);
    if (!restore) return;
    supplierInlineReturn.delete(section);
    if (restore.catalogView === "suppliers") {
      setCatalogView("suppliers");
      setSupplierView(restore.view);
    } else {
      // Restore the exact catalog subview that launched the inline operation.
      setCatalogView(restore.catalogView || "menu");
    }
    focus(restore.opener?.isConnected ? restore.opener : catalog.querySelector("[data-catalog-open]"));
  });

  // Purchases is a first-class navigation route, while the supplier/purchase UI
  // remains the single existing implementation hosted inside Catalog.
  dashboard?.addEventListener("jb:admin-route-change", event => {
    if (event.detail?.route === "purchases") {
      catalogReturnFocus = null;
      setCatalogView("suppliers");
    }
  });

  // Re-entering Catalog starts from the operations menu rather than a stale subview.
  dashboard?.addEventListener("jb:admin-module-change", event => {
    if (event.detail?.module !== "catalog") return;
    catalogReturnFocus = null;
    supplierReturnFocus = null;
    setCatalogView("menu");
  });

  menu.hidden = false;
  catalogViews.forEach(section => { section.hidden = true; });
  supplierViews.forEach(section => { section.hidden = section.dataset.supplierView !== "menu"; });
  catalog.dataset.catalogMenuInitialized = "true";
}
initializeAdminCatalogNavigation();
