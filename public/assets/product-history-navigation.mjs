export function initializeProductHistoryNavigation({
  $,
  state,
  buildShopifyCatalogUrl,
  readShopifyCatalogRoute,
}) {
  let catalogScrollPersistenceTimer = null;
  let productScrollPersistenceTimer = null;

  function currentWindowScrollY() {
    const value = Number(window.scrollY ?? document.documentElement?.scrollTop ?? 0);
    return Number.isFinite(value) ? Math.max(0, value) : 0;
  }

  function restoreCatalogScrollFromHistory(fallback = 0) {
    const saved = Number(history.state?.jbCatalogScrollY);
    const top = Number.isFinite(saved) && saved >= 0 ? saved : Math.max(0, Number(fallback) || 0);
    const root = document.documentElement;
    const previousScrollBehavior = root.style.scrollBehavior;
    root.style.scrollBehavior = "auto";
    window.scrollTo({ top, behavior: "auto" });
    root.style.scrollBehavior = previousScrollBehavior;
  }

  function persistCatalogScrollPosition() {
    if (catalogScrollPersistenceTimer !== null) {
      clearTimeout(catalogScrollPersistenceTimer);
      catalogScrollPersistenceTimer = null;
    }
    if (history.state?.jbProductPage === true || document.body.classList.contains("is-product-page")) return;
    history.replaceState(
      { ...history.state, jbCatalogState: true, jbCatalogScrollY: currentWindowScrollY() },
      "",
      location.href,
    );
  }

  function scheduleCatalogScrollPersistence() {
    if (document.body.classList.contains("is-product-page") || history.state?.jbProductPage === true) return;
    if (catalogScrollPersistenceTimer !== null) clearTimeout(catalogScrollPersistenceTimer);
    catalogScrollPersistenceTimer = setTimeout(persistCatalogScrollPosition, 140);
  }

  function syncCatalogUrl({ push = false, preserveScroll = false } = {}) {
    const target = buildShopifyCatalogUrl(location.href, state);
    const storedScroll = Number(history.state?.jbCatalogScrollY);
    const scrollY = preserveScroll && Number.isFinite(storedScroll) && storedScroll >= 0
      ? storedScroll
      : currentWindowScrollY();

    if (push) {
      history.replaceState(
        { ...history.state, jbCatalogState: true, jbProductPage: false, jbCatalogScrollY: currentWindowScrollY() },
        "",
        location.href,
      );
      history.pushState(
        { ...history.state, jbCatalogState: true, jbProductPage: false, jbCatalogScrollY: currentWindowScrollY(), jbProductScrollY: 0 },
        "",
        target,
      );
      return;
    }

    history.replaceState(
      {
        ...history.state,
        jbCatalogState: true,
        jbProductPage: Boolean(state.productSlug && history.state?.jbProductPage === true),
        jbCatalogScrollY: scrollY,
      },
      "",
      target,
    );
  }

  function routeStateFromLocation() {
    const next = readShopifyCatalogRoute(location.search);
    Object.assign(state, next);
    const search = $("#search");
    if (search) search.value = state.query;
    return next;
  }

  function persistProductScrollPosition() {
    if (productScrollPersistenceTimer !== null) {
      clearTimeout(productScrollPersistenceTimer);
      productScrollPersistenceTimer = null;
    }
    const page = $("#product-page");
    if (!page || history.state?.jbProductPage !== true) return;
    history.replaceState(
      { ...history.state, jbProductScrollY: page.scrollTop },
      "",
      location.href,
    );
  }

  function scheduleProductScrollPersistence() {
    if (history.state?.jbProductPage !== true) {
      if (productScrollPersistenceTimer !== null) {
        clearTimeout(productScrollPersistenceTimer);
        productScrollPersistenceTimer = null;
      }
      return;
    }
    if (productScrollPersistenceTimer !== null) clearTimeout(productScrollPersistenceTimer);
    productScrollPersistenceTimer = setTimeout(persistProductScrollPosition, 120);
  }

  function initializeProductScrollPersistence() {
    $("#product-page")?.addEventListener("scroll", scheduleProductScrollPersistence, { passive: true });
    $("#product-page")?.addEventListener("scrollend", persistProductScrollPosition, { passive: true });
  }

  function clearPendingScrollPersistence() {
    if (catalogScrollPersistenceTimer !== null) {
      clearTimeout(catalogScrollPersistenceTimer);
      catalogScrollPersistenceTimer = null;
    }
    if (productScrollPersistenceTimer !== null) {
      clearTimeout(productScrollPersistenceTimer);
      productScrollPersistenceTimer = null;
    }
  }

  window.addEventListener("scroll", scheduleCatalogScrollPersistence, { passive: true });
  window.addEventListener("scrollend", persistCatalogScrollPosition, { passive: true });

  return {
    currentWindowScrollY,
    restoreCatalogScrollFromHistory,
    syncCatalogUrl,
    routeStateFromLocation,
    initializeProductScrollPersistence,
    clearPendingScrollPersistence,
  };
}
