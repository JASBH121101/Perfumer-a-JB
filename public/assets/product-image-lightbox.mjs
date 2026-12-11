import { closeStorefrontModal, showStorefrontModal } from "./storefront-modal-scroll-lock.mjs?v=20261211-shared-modal-scroll-lock-v2";

const IMAGE_TRIGGER = "[data-image-preview]";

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

  dialog.append(closeButton, image);
  documentRef.body.append(dialog);

  const clearImage = () => {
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
  closeButton.addEventListener("click", close);
  dialog.addEventListener("close", clearImage);

  return {
    dialog,
    image,
    open,
    close,
    destroy() {
      close();
      root.removeEventListener?.("click", onRootClick);
      dialog.removeEventListener?.("click", onDialogClick);
      dialog.removeEventListener?.("close", clearImage);
      dialog.remove();
    },
  };
}
