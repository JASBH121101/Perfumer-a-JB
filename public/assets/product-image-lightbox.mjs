const IMAGE_TRIGGER = "[data-image-preview]";
const MIN_ZOOM = 1;
const MAX_ZOOM = 4;
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export function initializeProductImageLightbox({
  root,
  documentRef = globalThis.document,
  windowRef = globalThis.window,
  historyRef = windowRef?.history ?? globalThis.history,
} = {}) {
  if (!root?.addEventListener || !documentRef?.createElement || !documentRef?.body) {
    return { view: null, image: null, open: () => false, close: () => false, destroy: () => {} };
  }

  const view = documentRef.createElement("section");
  view.className = "product-image-lightbox";
  view.id = "product-image-viewer-" + (String(root.id || "storefront").replace(/[^a-z0-9_-]/giu, "") || "storefront");
  view.setAttribute("role", "region");
  view.setAttribute("aria-label", "Fotografía del producto ampliada");
  view.setAttribute("aria-hidden", "true");
  view.tabIndex = -1;
  view.hidden = true;

  const closeButton = documentRef.createElement("button");
  closeButton.type = "button";
  closeButton.className = "product-image-lightbox__close";
  closeButton.setAttribute("aria-label", "Cerrar fotografía ampliada");
  closeButton.textContent = "×";

  const image = documentRef.createElement("img");
  image.className = "product-image-lightbox__image";
  image.alt = "";
  image.draggable = false;
  image.decoding = "async";
  image.style.transformOrigin = "center center";
  image.style.touchAction = "none";

  const zoomControls = documentRef.createElement("div");
  zoomControls.className = "product-image-lightbox__zoom-controls";
  zoomControls.setAttribute("role", "group");
  zoomControls.setAttribute("aria-label", "Controles de ampliación");
  const zoomOutButton = documentRef.createElement("button");
  zoomOutButton.type = "button";
  zoomOutButton.className = "product-image-lightbox__zoom-button";
  zoomOutButton.textContent = "−";
  zoomOutButton.setAttribute("aria-label", "Reducir zoom");
  const zoomLevel = documentRef.createElement("span");
  zoomLevel.className = "product-image-lightbox__zoom-level";
  zoomLevel.setAttribute("aria-live", "polite");
  zoomLevel.textContent = "100%";
  const zoomInButton = documentRef.createElement("button");
  zoomInButton.type = "button";
  zoomInButton.className = "product-image-lightbox__zoom-button";
  zoomInButton.textContent = "+";
  zoomInButton.setAttribute("aria-label", "Aumentar zoom");
  const zoomResetButton = documentRef.createElement("button");
  zoomResetButton.type = "button";
  zoomResetButton.className = "product-image-lightbox__zoom-reset";
  zoomResetButton.textContent = "AJUSTAR";
  zoomResetButton.setAttribute("aria-label", "Ajustar fotografía a pantalla");
  zoomControls.append(zoomOutButton, zoomLevel, zoomInButton, zoomResetButton);

  view.append(closeButton, image, zoomControls);
  documentRef.body.append(view);

  let scale = 1;
  let offsetX = 0;
  let offsetY = 0;
  let pointers = new Map();
  let pointerMoved = new Set();
  let pinchStart = null;
  let lastTapAt = 0;
  let lastTapPoint = null;
  let historyEntryOpen = false;
  let historyTraversalPending = false;
  let hidePending = false;
  let savedCatalogScroll = null;
  let savedHistoryScrollRestoration = null;
  let returnFocusTarget = null;

  const restoreCatalogScroll = (afterRestore = null) => {
    if (!savedCatalogScroll) {
      afterRestore?.();
      return false;
    }
    const { x, y } = savedCatalogScroll;
    const previousScrollRestoration = savedHistoryScrollRestoration;
    savedCatalogScroll = null;
    savedHistoryScrollRestoration = null;

    const restore = () => {
      const scrollingElement = documentRef.scrollingElement || documentRef.documentElement;
      try {
        // Keep the original restoration policy suspended until the explicit
        // scroll position has survived the browser's history/paint cycle.
        windowRef?.scrollTo?.({ left: x, top: y, behavior: "instant" });
      } catch {
        try { windowRef?.scrollTo?.(x, y); } catch {}
      }
      try {
        if (scrollingElement) {
          scrollingElement.scrollLeft = x;
          scrollingElement.scrollTop = y;
        }
      } catch {}
      if (previousScrollRestoration !== null) {
        try { historyRef.scrollRestoration = previousScrollRestoration; } catch {}
      }
      afterRestore?.();
    };

    const frame = windowRef?.requestAnimationFrame?.bind(windowRef);
    if (frame) frame(() => frame(() => frame(restore)));
    else if (typeof windowRef?.setTimeout === "function") windowRef.setTimeout(restore, 0);
    else restore();
    return true;
  };

  const renderTransform = () => {
    image.style.transform = `translate3d(${offsetX}px,${offsetY}px,0) scale(${scale})`;
    zoomLevel.textContent = Math.round(scale * 100) + "%";
    zoomOutButton.disabled = scale <= MIN_ZOOM;
    zoomInButton.disabled = scale >= MAX_ZOOM;
    zoomResetButton.disabled = scale === MIN_ZOOM;
  };
  const resetZoom = () => {
    scale = 1;
    offsetX = 0;
    offsetY = 0;
    pointers.clear();
    pointerMoved.clear();
    pinchStart = null;
    lastTapAt = 0;
    lastTapPoint = null;
    renderTransform();
  };
  const constrainPan = (renderedScale = scale) => {
    const rect = image.getBoundingClientRect?.();
    // The DOM rectangle still reflects the last rendered transform until
    // renderTransform runs, so divide by that scale rather than the target.
    const baseWidth = (Number(rect?.width) || image.clientWidth || 1) / Math.max(renderedScale, 1);
    const baseHeight = (Number(rect?.height) || image.clientHeight || 1) / Math.max(renderedScale, 1);
    const maxX = Math.max(0, (baseWidth * scale - (view.clientWidth || windowRef.innerWidth || baseWidth)) / 2);
    const maxY = Math.max(0, (baseHeight * scale - (view.clientHeight || windowRef.innerHeight || baseHeight)) / 2);
    offsetX = clamp(offsetX, -maxX, maxX);
    offsetY = clamp(offsetY, -maxY, maxY);
  };
  const setZoom = (nextScale, centerX, centerY) => {
    const previous = scale;
    scale = clamp(nextScale, MIN_ZOOM, MAX_ZOOM);
    if (scale === 1) {
      offsetX = 0;
      offsetY = 0;
    } else if (centerX != null && centerY != null && previous > 0) {
      const rect = image.getBoundingClientRect?.();
      const center = rect
        ? { x: rect.left + rect.width / 2 - offsetX, y: rect.top + rect.height / 2 - offsetY }
        : { x: 0, y: 0 };
      const ratio = scale / previous;
      offsetX = centerX - center.x - (centerX - center.x - offsetX) * ratio;
      offsetY = centerY - center.y - (centerY - center.y - offsetY) * ratio;
    }
    constrainPan(previous);
    renderTransform();
  };
  const viewportCenter = () => ({
    x: (Number(view.clientWidth) || Number(windowRef?.innerWidth) || 0) / 2,
    y: (Number(view.clientHeight) || Number(windowRef?.innerHeight) || 0) / 2,
  });
  const onZoomIn = () => {
    const center = viewportCenter();
    setZoom(scale + 0.5, center.x, center.y);
  };
  const onZoomOut = () => {
    const center = viewportCenter();
    setZoom(scale - 0.5, center.x, center.y);
  };
  const onZoomReset = () => setZoom(1);
  zoomInButton.addEventListener("click", onZoomIn);
  zoomOutButton.addEventListener("click", onZoomOut);
  zoomResetButton.addEventListener("click", onZoomReset);

  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const midpoint = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

  const clearImage = () => {
    resetZoom();
    image.removeAttribute("src");
    image.src = "";
    image.alt = "";
  };

  const finishHide = ({ restoreFocus = true } = {}) => {
    if (view.hidden) {
      hidePending = false;
      return false;
    }
    view.hidden = true;
    view.setAttribute("aria-hidden", "true");
    if (returnFocusTarget?.setAttribute) returnFocusTarget.setAttribute("aria-expanded", "false");
    clearImage();
    const target = returnFocusTarget;
    returnFocusTarget = null;
    hidePending = false;
    if (restoreFocus && target?.isConnected) target.focus?.({ preventScroll: true });
    return true;
  };

  const hideView = ({ restoreFocus = true, restoreScroll = true } = {}) => {
    if (view.hidden || hidePending) return false;
    if (!restoreScroll || !savedCatalogScroll) return finishHide({ restoreFocus });
    // Keep the full-screen view in place until history traversal and exact scroll
    // restoration finish. Otherwise the catalogue can be clicked while a
    // history.back() is still pending and the next route may inherit stale state.
    hidePending = true;
    restoreCatalogScroll(() => finishHide({ restoreFocus }));
    return true;
  };

  const close = () => {
    if (view.hidden || hidePending || historyTraversalPending) return false;
    if (historyEntryOpen && historyRef?.state?.jbImageViewer === view.id &&
        typeof historyRef?.back === "function") {
      historyTraversalPending = true;
      try {
        // The matching popstate owns the close. Do not expose the catalogue until
        // the temporary history entry has actually been removed.
        historyRef.back();
        return true;
      } catch {
        historyTraversalPending = false;
      }
    }
    historyEntryOpen = false;
    return hideView();
  };

  // Explicit close and Android/system Back follow the same completed traversal.
  // Forward can revisit the temporary entry after the viewer was closed; consume
  // only its private marker so it cannot poison a later catalog/product route.
  const onPopState = event => {
    if (!historyEntryOpen) {
      if (historyRef?.state?.jbImageViewer === view.id) {
        const state = { ...(historyRef.state || {}) };
        delete state.jbImageViewer;
        try { historyRef.replaceState(state, ""); } catch {}
        event?.stopImmediatePropagation?.();
      }
      return;
    }
    if (historyRef?.state?.jbImageViewer === view.id) return;
    historyEntryOpen = false;
    historyTraversalPending = false;
    hideView();
    event?.stopImmediatePropagation?.();
  };

  const clearViewerHistoryMarker = () => {
    if (historyRef?.state?.jbImageViewer !== view.id) return false;
    const nextState = { ...(historyRef.state || {}) };
    delete nextState.jbImageViewer;
    try {
      historyRef.replaceState(nextState, "");
      return true;
    } catch {
      return false;
    }
  };

  const releasePageLifecycleState = () => {
    if (savedHistoryScrollRestoration !== null) {
      try { historyRef.scrollRestoration = savedHistoryScrollRestoration; } catch {}
    }
    savedHistoryScrollRestoration = null;
    savedCatalogScroll = null;
    historyEntryOpen = false;
    historyTraversalPending = false;
    hidePending = false;
  };

  // A fullscreen viewer must never be restored as the entry screen when a
  // standalone/PWA tab is closed, reopened, or restored from the back-forward
  // cache. Page lifecycle events own this cleanup; ordinary image close keeps
  // its existing asynchronous history/scroll restoration path.
  const onPageHide = () => {
    clearViewerHistoryMarker();
    if (view.hidden) return;
    releasePageLifecycleState();
    finishHide({ restoreFocus: false });
  };

  const onPageShow = event => {
    const staleMarker = historyRef?.state?.jbImageViewer === view.id;
    if (!event?.persisted && !staleMarker && view.hidden) return;
    clearViewerHistoryMarker();
    if (!view.hidden) {
      releasePageLifecycleState();
      finishHide({ restoreFocus: false });
    } else {
      releasePageLifecycleState();
    }
  };

  const onKeyDown = event => {
    if (view.hidden || event.key !== "Escape") return;
    event.preventDefault?.();
    event.stopPropagation?.();
    close();
  };

  const open = (source, alt = "", trigger = null) => {
    if (historyTraversalPending || hidePending) return false;
    const rawSource = String(source ?? "").trim();
    if (!rawSource || rawSource.length > 2048) return false;
    let url;
    try {
      url = new URL(rawSource, documentRef.baseURI);
    } catch {
      return false;
    }
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) return false;

    resetZoom();
    if (view.hidden) {
      returnFocusTarget = trigger || documentRef.activeElement || null;
      savedCatalogScroll = {
        x: Number(windowRef?.scrollX ?? windowRef?.pageXOffset ?? 0) || 0,
        y: Number(windowRef?.scrollY ?? windowRef?.pageYOffset ?? 0) || 0,
      };
      savedHistoryScrollRestoration = typeof historyRef?.scrollRestoration === "string"
        ? historyRef.scrollRestoration
        : null;
      if (savedHistoryScrollRestoration !== null) {
        try { historyRef.scrollRestoration = "manual"; } catch {}
      }
      returnFocusTarget?.setAttribute?.("aria-controls", view.id);
      returnFocusTarget?.setAttribute?.("aria-expanded", "true");
      if (typeof historyRef?.pushState === "function") {
        try {
          historyRef.pushState({ ...(historyRef.state || {}), jbImageViewer: view.id }, "");
          historyEntryOpen = true;
        } catch {
          historyEntryOpen = false;
        }
      }
      view.hidden = false;
      view.setAttribute("aria-hidden", "false");
    }
    image.src = url.href;
    image.alt = String(alt ?? "").trim().slice(0, 200);
    closeButton.focus?.({ preventScroll: true });
    return true;
  };

  const pointFromEvent = event => ({ x: Number(event.clientX) || 0, y: Number(event.clientY) || 0 });
  const onPointerDown = event => {
    if (view.hidden || !image.src || !Number.isFinite(event.clientX) || !Number.isFinite(event.clientY)) return;
    image.setPointerCapture?.(event.pointerId);
    pointers.set(event.pointerId, pointFromEvent(event));
    pointerMoved.delete(event.pointerId);
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      pinchStart = { distance: Math.max(1, distance(a, b)), scale, midpoint: midpoint(a, b) };
    }
  };
  const onPointerMove = event => {
    if (view.hidden || !pointers.has(event.pointerId)) return;
    const previous = pointers.get(event.pointerId);
    const current = pointFromEvent(event);
    if (distance(previous, current) > 8) pointerMoved.add(event.pointerId);
    pointers.set(event.pointerId, current);
    if (pointers.size >= 2) {
      const [a, b] = [...pointers.values()];
      const middle = midpoint(a, b);
      if (!pinchStart) pinchStart = { distance: Math.max(1, distance(a, b)), scale, midpoint: middle };
      setZoom(pinchStart.scale * distance(a, b) / pinchStart.distance, middle.x, middle.y);
    } else if (scale > 1) {
      offsetX += current.x - previous.x;
      offsetY += current.y - previous.y;
      constrainPan();
      renderTransform();
    }
    event.preventDefault?.();
  };
  const onPointerUp = event => {
    const point = pointFromEvent(event);
    const wasTap = pointers.size === 1 && !pointerMoved.has(event.pointerId);
    pointers.delete(event.pointerId);
    pointerMoved.delete(event.pointerId);
    if (pointers.size < 2) pinchStart = null;
    if (wasTap && event.type === "pointerup") {
      const now = Date.now();
      const nearPrevious = lastTapPoint && distance(point, lastTapPoint) < 28;
      if (now - lastTapAt < 320 && nearPrevious) {
        setZoom(scale > 1 ? 1 : 2.5, point.x, point.y);
        lastTapAt = 0;
        lastTapPoint = null;
      } else {
        lastTapAt = now;
        lastTapPoint = point;
      }
    }
  };
  const onWheel = event => {
    if (view.hidden || !image.src) return;
    event.preventDefault?.();
    setZoom(scale * (event.deltaY < 0 ? 1.15 : 1 / 1.15), event.clientX, event.clientY);
  };
  const onRootClick = event => {
    const target = event.target?.nodeType === 1 ? event.target : event.target?.parentElement;
    const trigger = target?.closest?.(IMAGE_TRIGGER);
    if (!trigger || (typeof root.contains === "function" && !root.contains(trigger))) return;
    const source = trigger.getAttribute("data-image-preview") || trigger.dataset?.imagePreview;
    const alt = trigger.getAttribute("data-image-alt") || trigger.dataset?.imageAlt || "Fotografía del producto";
    if (!open(source, alt, trigger)) return;
    event.preventDefault?.();
    event.stopPropagation?.();
  };

  root.addEventListener("click", onRootClick);
  closeButton.addEventListener("click", close);
  view.addEventListener("keydown", onKeyDown);
  windowRef?.addEventListener?.("popstate", onPopState, true);
  windowRef?.addEventListener?.("pagehide", onPageHide, true);
  windowRef?.addEventListener?.("pageshow", onPageShow, true);
  image.addEventListener("pointerdown", onPointerDown);
  image.addEventListener("pointermove", onPointerMove);
  image.addEventListener("pointerup", onPointerUp);
  image.addEventListener("pointercancel", onPointerUp);
  image.addEventListener("wheel", onWheel, { passive: false });

  return {
    view,
    image,
    zoomInButton,
    zoomOutButton,
    zoomResetButton,
    zoomLevel,
    open,
    close,
    destroy() {
      if (!view.hidden) {
        if (historyEntryOpen && historyRef?.state?.jbImageViewer === view.id) {
          const nextState = { ...(historyRef.state || {}) };
          delete nextState.jbImageViewer;
          try { historyRef.replaceState(nextState, ""); } catch {}
        }
        historyEntryOpen = false;
        historyTraversalPending = false;
        hideView({ restoreFocus: false });
      }
      root.removeEventListener?.("click", onRootClick);
      closeButton.removeEventListener("click", close);
      view.removeEventListener?.("keydown", onKeyDown);
      windowRef?.removeEventListener?.("popstate", onPopState, true);
      windowRef?.removeEventListener?.("pagehide", onPageHide, true);
      windowRef?.removeEventListener?.("pageshow", onPageShow, true);
      image.removeEventListener("pointerdown", onPointerDown);
      image.removeEventListener("pointermove", onPointerMove);
      image.removeEventListener("pointerup", onPointerUp);
      image.removeEventListener("pointercancel", onPointerUp);
      image.removeEventListener("wheel", onWheel);
      zoomInButton.removeEventListener("click", onZoomIn);
      zoomOutButton.removeEventListener("click", onZoomOut);
      zoomResetButton.removeEventListener("click", onZoomReset);
      view.remove();
    },
  };
}
