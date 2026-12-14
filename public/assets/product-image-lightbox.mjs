import { closeStorefrontModal, showStorefrontModal } from "./storefront-modal-scroll-lock.mjs?v=20261211-keyboard-viewport-v1";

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
    return { open: () => false, close: () => false, destroy: () => {} };
  }

  const dialog = documentRef.createElement("dialog");
  dialog.className = "product-image-lightbox";
  dialog.setAttribute("aria-label", "Fotografía del producto ampliada");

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

  dialog.append(closeButton, image);
  documentRef.body.append(dialog);

  let scale = 1;
  let offsetX = 0;
  let offsetY = 0;
  let pointers = new Map();
  let pinchStart = null;
  let lastTapAt = 0;
  let lastTapPoint = null;
  let historyEntryOpen = false;
  let suppressNextPopState = false;
  let savedCatalogScroll = null;

  const restoreCatalogScroll = () => {
    if (!savedCatalogScroll) return;
    const { x, y } = savedCatalogScroll;
    const restore = () => {
      const scrollingElement = documentRef.scrollingElement || documentRef.documentElement;
      const currentX = Number(windowRef?.scrollX ?? windowRef?.pageXOffset ?? scrollingElement?.scrollLeft ?? 0) || 0;
      const currentY = Number(windowRef?.scrollY ?? windowRef?.pageYOffset ?? scrollingElement?.scrollTop ?? 0) || 0;
      if (Math.abs(currentX - x) < 1 && Math.abs(currentY - y) < 1) return;
      try { windowRef?.scrollTo?.(x, y); } catch {}
      try {
        if (scrollingElement) {
          scrollingElement.scrollLeft = x;
          scrollingElement.scrollTop = y;
        }
      } catch {}
    };
    const frame = windowRef?.requestAnimationFrame?.bind(windowRef);
    if (frame) frame(() => frame(restore));
    else if (typeof windowRef?.setTimeout === "function") windowRef.setTimeout(restore, 0);
    else restore();
  };

  const renderTransform = () => {
    image.style.transform = `translate3d(${offsetX}px,${offsetY}px,0) scale(${scale})`;
  };
  const resetZoom = () => {
    scale = 1;
    offsetX = 0;
    offsetY = 0;
    pointers.clear();
    pinchStart = null;
    renderTransform();
  };
  const constrainPan = (renderedScale = scale) => {
    const rect = image.getBoundingClientRect?.();
    // The DOM rectangle still reflects the last rendered transform until
    // renderTransform runs, so divide by that scale rather than the target.
    const baseWidth = (Number(rect?.width) || image.clientWidth || 1) / Math.max(renderedScale, 1);
    const baseHeight = (Number(rect?.height) || image.clientHeight || 1) / Math.max(renderedScale, 1);
    const maxX = Math.max(0, (baseWidth * scale - (dialog.clientWidth || windowRef.innerWidth || baseWidth)) / 2);
    const maxY = Math.max(0, (baseHeight * scale - (dialog.clientHeight || windowRef.innerHeight || baseHeight)) / 2);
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
      // getBoundingClientRect includes the current CSS translation. Remove it
      // to recover the stable, untransformed image center before anchoring zoom.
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
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const midpoint = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

  const clearImage = () => {
    resetZoom();
    image.removeAttribute("src");
    image.src = "";
    image.alt = "";
  };

  const close = () => {
    if (historyEntryOpen) {
      historyEntryOpen = false;
      if (historyRef?.state?.jbImageLightbox === true) {
        suppressNextPopState = true;
        try { historyRef?.back?.(); } catch { suppressNextPopState = false; }
      }
    }
    closeStorefrontModal(dialog);
    restoreCatalogScroll();
    clearImage();
    return true;
  };

  // Treat the image viewer as a temporary history layer. Android's system
  // Back button then closes the viewer instead of navigating away from the
  // catalog entry and losing its scroll position.
  const onPopState = event => {
    if (suppressNextPopState) {
      suppressNextPopState = false;
      event?.stopImmediatePropagation?.();
      return;
    }
    if (!historyEntryOpen) return;
    historyEntryOpen = false;
    if (dialog.open) {
      closeStorefrontModal(dialog);
      restoreCatalogScroll();
      clearImage();
    }
    event?.stopImmediatePropagation?.();
  };
  const onDialogClose = () => {
    restoreCatalogScroll();
    clearImage();
    // Escape or a native dialog dismissal closes the visual layer first;
    // remove its matching history entry without exposing that popstate to
    // the storefront's product/catalog navigation handlers.
    if (historyEntryOpen) {
      historyEntryOpen = false;
      suppressNextPopState = true;
      try { historyRef?.back?.(); } catch { suppressNextPopState = false; }
    }
  };

  const open = (source, alt = "") => {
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
    savedCatalogScroll = {
      x: Number(windowRef?.scrollX ?? windowRef?.pageXOffset ?? 0) || 0,
      y: Number(windowRef?.scrollY ?? windowRef?.pageYOffset ?? 0) || 0,
    };
    image.src = url.href;
    image.alt = String(alt ?? "").trim().slice(0, 200);
    if (!dialog.open) {
      if (typeof historyRef?.pushState === "function") {
        try {
          historyRef.pushState({ ...(historyRef.state || {}), jbImageLightbox: true }, "");
          historyEntryOpen = true;
        } catch {
          historyEntryOpen = false;
        }
      }
      showStorefrontModal(dialog, { documentRef, windowRef });
    }
    return true;
  };

  const pointFromEvent = event => ({ x: Number(event.clientX) || 0, y: Number(event.clientY) || 0 });
  const onPointerDown = event => {
    if (!image.src || !Number.isFinite(event.clientX) || !Number.isFinite(event.clientY)) return;
    image.setPointerCapture?.(event.pointerId);
    pointers.set(event.pointerId, pointFromEvent(event));
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      pinchStart = { distance: Math.max(1, distance(a, b)), scale, midpoint: midpoint(a, b) };
    }
  };
  const onPointerMove = event => {
    if (!pointers.has(event.pointerId)) return;
    const previous = pointers.get(event.pointerId);
    const current = pointFromEvent(event);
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
    const wasTap = pointers.size === 1 && scale === 1;
    pointers.delete(event.pointerId);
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
    if (!image.src) return;
    event.preventDefault?.();
    setZoom(scale * (event.deltaY < 0 ? 1.15 : 1 / 1.15), event.clientX, event.clientY);
  };
  const onRootClick = event => {
    const target = event.target?.nodeType === 1 ? event.target : event.target?.parentElement;
    const trigger = target?.closest?.(IMAGE_TRIGGER);
    if (!trigger || (typeof root.contains === "function" && !root.contains(trigger))) return;
    const source = trigger.getAttribute("data-image-preview") || trigger.dataset?.imagePreview;
    const alt = trigger.getAttribute("data-image-alt") || trigger.dataset?.imageAlt || "Fotografía del producto";
    if (!open(source, alt)) return;
    event.preventDefault?.();
    event.stopPropagation?.();
  };

  const onDialogClick = event => {
    if (event.target === dialog) close();
  };

  root.addEventListener("click", onRootClick);
  dialog.addEventListener("click", onDialogClick);
  closeButton.addEventListener("click", close);
  dialog.addEventListener("close", onDialogClose);
  windowRef?.addEventListener?.("popstate", onPopState, true);
  image.addEventListener("pointerdown", onPointerDown);
  image.addEventListener("pointermove", onPointerMove);
  image.addEventListener("pointerup", onPointerUp);
  image.addEventListener("pointercancel", onPointerUp);
  image.addEventListener("wheel", onWheel, { passive: false });

  return {
    dialog,
    image,
    open,
    close,
    destroy() {
      close();
      root.removeEventListener?.("click", onRootClick);
      dialog.removeEventListener?.("click", onDialogClick);
      dialog.removeEventListener?.("close", onDialogClose);
      windowRef?.removeEventListener?.("popstate", onPopState, true);
      image.removeEventListener("pointerdown", onPointerDown);
      image.removeEventListener("pointermove", onPointerMove);
      image.removeEventListener("pointerup", onPointerUp);
      image.removeEventListener("pointercancel", onPointerUp);
      image.removeEventListener("wheel", onWheel);
      dialog.remove();
    },
  };
}
