export function resolveCatalogScrollPosition(savedValue, fallback = 0) {
  const saved = Number(savedValue);
  const fallbackTop = Number(fallback);
  const savedTop = Number.isFinite(saved) && saved >= 0 ? saved : 0;
  const fallbackY = Number.isFinite(fallbackTop) && fallbackTop >= 0 ? fallbackTop : 0;
  // A stale/default zero must not erase the scroll position captured when the
  // product detail was opened. Keep whichever valid position is farther down.
  return Math.max(savedTop, fallbackY);
}

export function initializeProductHistoryNavigation({
  $,
  state,
  buildShopifyCatalogUrl,
  readShopifyCatalogRoute,
  hasShopifyCatalogRouteChanged,
}) {
  let catalogScrollPersistenceTimer = null;
  let productScrollPersistenceTimer = null;
  const productScrollPositions = new Map();

  function rememberProductScrollPosition(slug, value) {
    const key = String(slug ?? "").trim();
    const numeric = Number(value);
    const top = Number.isFinite(numeric) ? Math.max(0, numeric) : 0;
    if (key) productScrollPositions.set(key, top);
    return top;
  }

  function readProductScrollPosition(slug) {
    const key = String(slug ?? "").trim();
    const persisted = Number(history.state?.jbProductScrollY);
    const cached = productScrollPositions.get(key) ?? 0;
    return Math.max(Number.isFinite(persisted) && persisted >= 0 ? persisted : 0, cached);
  }

  function currentWindowScrollY() {
    const value = Number(window.scrollY ?? document.documentElement?.scrollTop ?? 0);
    return Number.isFinite(value) ? Math.max(0, value) : 0;
  }

  function restoreCatalogScrollFromHistory(fallback = 0) {
    const top = resolveCatalogScrollPosition(history.state?.jbCatalogScrollY, fallback);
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

  function bindSearchInput({ input, loadCatalog, abortCurrentRequest, debounceMs = 280 } = {}) {
    let timer = null;

    function cancel() {
      if (timer !== null) clearTimeout(timer);
      timer = null;
    }

    function commitSearch({ closeKeyboard = false } = {}) {
      if (!input) return;
      if (timer !== null) clearTimeout(timer);
      timer = null;
      state.query = input.value.trim();
      state.page = 1;
      abortCurrentRequest?.();
      // Typing replaces the current URL entry instead of stacking one history
      // entry per query. Android Back can then dismiss the keyboard normally.
      syncCatalogUrl({ push: false });
      void loadCatalog();
      if (closeKeyboard) input.blur();
    }

    input?.addEventListener("input", () => {
      state.query = input.value.trim();
      state.page = 1;
      abortCurrentRequest?.();
      if (timer !== null) clearTimeout(timer);
      timer = setTimeout(() => commitSearch(), debounceMs);
    });

    input?.addEventListener("keydown", event => {
      if (event.isComposing) return;
      if (event.key === "Enter") {
        event.preventDefault();
        commitSearch({ closeKeyboard: true });
      } else if (event.key === "Escape") {
        event.preventDefault();
        cancel();
        input.blur();
      }
    });

    return { cancel, commit: () => commitSearch({ closeKeyboard: true }) };
  }

  function persistProductScrollPosition() {
    if (productScrollPersistenceTimer !== null) {
      clearTimeout(productScrollPersistenceTimer);
      productScrollPersistenceTimer = null;
    }
    const page = $("#product-page");
    if (!page) return;
    const top = rememberProductScrollPosition(state.productSlug, page.scrollTop);
    if (history.state?.jbProductPage !== true) return;
    history.replaceState(
      { ...history.state, jbProductScrollY: top },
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
    bindSearchInput,
    initializeProductScrollPersistence,
    clearPendingScrollPersistence,
    rememberProductScrollPosition,
    readProductScrollPosition,
  };
}
