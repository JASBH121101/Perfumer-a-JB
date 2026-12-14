import { closeStorefrontModal, showStorefrontModal } from "./storefront-modal-scroll-lock.mjs?v=20261211-keyboard-viewport-v1";

const IMAGE_TRIGGER = "[data-image-preview]";
const MAX_ZOOM = 4;
const DOUBLE_TAP_MS = 360;
const TAP_DISTANCE_PX = 48;

export function initializeProductImageLightbox({
  root,
  documentRef = globalThis.document,
  windowRef = globalThis.window,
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
  image.style.touchAction = "none";
  image.style.transformOrigin = "center center";

  dialog.append(closeButton, image);
  documentRef.body.append(dialog);

  let zoom = 1;
  let translateX = 0;
  let translateY = 0;
  let lastTapTime = 0;
  let lastTapPoint = null;
  let pinchStart = null;
  let hadMultiPointer = false;
  const pointers = new Map();

  const viewportSize = () => {
    const rect = dialog.getBoundingClientRect?.();
    return {
      width: Math.max(1, Number(rect?.width || dialog.clientWidth || windowRef?.visualViewport?.width || windowRef?.innerWidth || 1)),
      height: Math.max(1, Number(rect?.height || dialog.clientHeight || windowRef?.visualViewport?.height || windowRef?.innerHeight || 1)),
    };
  };

  const fittedImageSize = (width, height) => {
    const naturalWidth = Number(image.naturalWidth) || 0;
    const naturalHeight = Number(image.naturalHeight) || 0;
    if (!naturalWidth || !naturalHeight) return { width, height };
    const ratio = naturalWidth / naturalHeight;
    if (ratio >= width / height) return { width, height: width / ratio };
    return { width: height * ratio, height };
  };

  const constrainTranslation = () => {
    const viewport = viewportSize();
    const fitted = fittedImageSize(viewport.width, viewport.height);
    const maxX = Math.max(0, (fitted.width * zoom - viewport.width) / 2);
    const maxY = Math.max(0, (fitted.height * zoom - viewport.height) / 2);
    translateX = Math.max(-maxX, Math.min(maxX, translateX));
    translateY = Math.max(-maxY, Math.min(maxY, translateY));
  };

  const applyTransform = () => {
    constrainTranslation();
    image.style.transform = `translate3d(${Math.round(translateX * 100) / 100}px, ${Math.round(translateY * 100) / 100}px, 0) scale(${Math.round(zoom * 1000) / 1000})`;
    if (zoom > 1.02) image.classList?.add?.("is-zoomed");
    else image.classList?.remove?.("is-zoomed");
  };

  const resetView = () => {
    zoom = 1;
    translateX = 0;
    translateY = 0;
    lastTapTime = 0;
    lastTapPoint = null;
    pinchStart = null;
    hadMultiPointer = false;
    pointers.clear();
    image.classList?.remove?.("is-zoomed");
    image.classList?.remove?.("is-dragging");
    if (image.style) image.style.transform = "translate3d(0, 0, 0) scale(1)";
  };

  const zoomAt = (point, targetZoom) => {
    const viewport = viewportSize();
    const nextZoom = Math.max(1, Math.min(MAX_ZOOM, targetZoom));
    const relativeX = point.x - viewport.width / 2;
    const relativeY = point.y - viewport.height / 2;
    translateX = relativeX - ((relativeX - translateX) / zoom) * nextZoom;
    translateY = relativeY - ((relativeY - translateY) / zoom) * nextZoom;
    zoom = nextZoom;
    applyTransform();
  };

  const eventPoint = event => ({
    x: Number(event.clientX) || 0,
    y: Number(event.clientY) || 0,
  });

  const eventTime = event => Number.isFinite(Number(event.timeStamp))
    ? Number(event.timeStamp)
    : Date.now();

  const onPointerDown = event => {
    if (!dialog.open || (event.pointerType === "mouse" && event.button !== 0)) return;
    const pointerId = Number(event.pointerId);
    if (!Number.isFinite(pointerId)) return;
    if (pointers.size > 0) hadMultiPointer = true;
    const point = eventPoint(event);
    pointers.set(pointerId, {
      ...point,
      startX: point.x,
      startY: point.y,
      startTranslateX: translateX,
      startTranslateY: translateY,
      moved: false,
    });
    if (pointers.size === 2) {
      const [first, second] = [...pointers.values()];
      const midpoint = { x: (first.x + second.x) / 2, y: (first.y + second.y) / 2 };
      const viewport = viewportSize();
      pinchStart = {
        distance: Math.max(1, Math.hypot(second.x - first.x, second.y - first.y)),
        zoom,
        anchorX: (midpoint.x - viewport.width / 2 - translateX) / zoom,
        anchorY: (midpoint.y - viewport.height / 2 - translateY) / zoom,
      };
    }
    try { image.setPointerCapture?.(pointerId); } catch {}
    event.preventDefault?.();
  };

  const onPointerMove = event => {
    const pointerId = Number(event.pointerId);
    const pointer = pointers.get(pointerId);
    if (!pointer) return;
    const point = eventPoint(event);
    pointer.x = point.x;
    pointer.y = point.y;
    if (Math.hypot(point.x - pointer.startX, point.y - pointer.startY) > 6) pointer.moved = true;

    if (pointers.size >= 2 && pinchStart) {
      const [first, second] = [...pointers.values()].slice(0, 2);
      const distance = Math.max(1, Math.hypot(second.x - first.x, second.y - first.y));
      const midpoint = { x: (first.x + second.x) / 2, y: (first.y + second.y) / 2 };
      const viewport = viewportSize();
      zoom = Math.max(1, Math.min(MAX_ZOOM, pinchStart.zoom * distance / pinchStart.distance));
      translateX = midpoint.x - viewport.width / 2 - pinchStart.anchorX * zoom;
      translateY = midpoint.y - viewport.height / 2 - pinchStart.anchorY * zoom;
      for (const activePointer of pointers.values()) activePointer.moved = true;
      applyTransform();
    } else if (zoom > 1.02) {
      translateX = pointer.startTranslateX + point.x - pointer.startX;
      translateY = pointer.startTranslateY + point.y - pointer.startY;
      image.classList?.add?.("is-dragging");
      applyTransform();
    }
    event.preventDefault?.();
  };

  const onPointerUp = event => {
    const pointerId = Number(event.pointerId);
    const pointer = pointers.get(pointerId);
    if (!pointer) return;
    const point = eventPoint(event);
    if (Math.hypot(point.x - pointer.startX, point.y - pointer.startY) > 6) pointer.moved = true;
    pointers.delete(pointerId);
    try { image.releasePointerCapture?.(pointerId); } catch {}
    image.classList?.remove?.("is-dragging");

    if (pointers.size === 1) {
      hadMultiPointer = true;
      const remaining = [...pointers.values()][0];
      remaining.startX = remaining.x;
      remaining.startY = remaining.y;
      remaining.startTranslateX = translateX;
      remaining.startTranslateY = translateY;
      remaining.moved = true;
      pinchStart = null;
      return;
    }

    if (pointers.size === 0) {
      pinchStart = null;
      if (!pointer.moved && !hadMultiPointer) {
        const now = eventTime(event);
        if (lastTapPoint && now - lastTapTime <= DOUBLE_TAP_MS &&
            Math.hypot(point.x - lastTapPoint.x, point.y - lastTapPoint.y) <= TAP_DISTANCE_PX) {
          if (zoom > 1.02) resetView();
          else zoomAt(point, 2.4);
          lastTapTime = 0;
          lastTapPoint = null;
        } else {
          lastTapTime = now;
          lastTapPoint = point;
        }
      }
      hadMultiPointer = false;
    }
    event.preventDefault?.();
  };

  const onPointerCancel = event => {
    const pointer = pointers.get(Number(event.pointerId));
    if (pointer) pointer.moved = true;
    onPointerUp(event);
  };

  const onImageLoad = () => {
    if (zoom > 1.02) applyTransform();
  };

  const clearImage = () => {
    resetView();
    image.removeAttribute("src");
    image.src = "";
    image.alt = "";
  };

  const close = () => {
    closeStorefrontModal(dialog);
    clearImage();
    return true;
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

    resetView();
    image.src = url.href;
    image.alt = String(alt ?? "").trim().slice(0, 200);
    if (!dialog.open) showStorefrontModal(dialog, { documentRef, windowRef });
    return true;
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
  image.addEventListener("pointerdown", onPointerDown);
  image.addEventListener("pointermove", onPointerMove);
  image.addEventListener("pointerup", onPointerUp);
  image.addEventListener("pointercancel", onPointerCancel);
  image.addEventListener("load", onImageLoad);
  closeButton.addEventListener("click", close);
  dialog.addEventListener("close", clearImage);

  return {
    dialog,
    image,
    open,
    close,
    resetView,
    destroy() {
      close();
      root.removeEventListener?.("click", onRootClick);
      dialog.removeEventListener?.("click", onDialogClick);
      image.removeEventListener?.("pointerdown", onPointerDown);
      image.removeEventListener?.("pointermove", onPointerMove);
      image.removeEventListener?.("pointerup", onPointerUp);
      image.removeEventListener?.("pointercancel", onPointerCancel);
      image.removeEventListener?.("load", onImageLoad);
      dialog.removeEventListener?.("close", clearImage);
      dialog.remove();
    },
  };
}
