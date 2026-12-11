const BODY_LOCK_PROPERTIES = Object.freeze([
  "position",
  "top",
  "left",
  "right",
  "width",
  "overflow",
  "paddingRight",
]);

let activeLockCount = 0;
let activeSnapshot = null;
const dialogReleases = new WeakMap();

function acquireStorefrontScrollLock(documentRef, windowRef) {
  const body = documentRef?.body;
  const root = documentRef?.documentElement;
  if (!body?.style || !root?.style || !windowRef) return () => {};

  if (activeLockCount === 0) {
    const bodyStyles = Object.fromEntries(
      BODY_LOCK_PROPERTIES.map(property => [property, body.style[property] || ""]),
    );
    const rootOverflow = root.style.overflow || "";
    const bodyHadLockClass = Boolean(body.classList?.contains?.("storefront-modal-open"));
    const rootHadLockClass = Boolean(root.classList?.contains?.("storefront-modal-open"));
    const scrollX = Number(windowRef.scrollX ?? windowRef.pageXOffset ?? 0) || 0;
    const scrollY = Number(windowRef.scrollY ?? windowRef.pageYOffset ?? 0) || 0;
    const scrollbarWidth = Math.max(0, Number(windowRef.innerWidth || 0) - Number(root.clientWidth || 0));
    const computedPadding = Number.parseFloat(
      windowRef.getComputedStyle?.(body)?.paddingRight || bodyStyles.paddingRight,
    ) || 0;

    activeSnapshot = {
      body,
      root,
      documentRef,
      windowRef,
      activeElement: documentRef.activeElement,
      bodyStyles,
      rootOverflow,
      bodyHadLockClass,
      rootHadLockClass,
      scrollX,
      scrollY,
    };

    body.classList?.add?.("storefront-modal-open");
    root.classList?.add?.("storefront-modal-open");
    root.style.overflow = "hidden";
    body.style.position = "fixed";
    body.style.top = "-" + scrollY + "px";
    body.style.left = "-" + scrollX + "px";
    body.style.right = "0";
    body.style.width = "100%";
    body.style.overflow = "hidden";
    if (scrollbarWidth > 0) {
      body.style.paddingRight = (computedPadding + scrollbarWidth) + "px";
    }
  }

  activeLockCount += 1;
  let released = false;

  return () => {
    if (released) return;
    released = true;
    activeLockCount = Math.max(0, activeLockCount - 1);
    if (activeLockCount !== 0 || !activeSnapshot) return;

    const snapshot = activeSnapshot;
    activeSnapshot = null;
    for (const [property, value] of Object.entries(snapshot.bodyStyles)) {
      snapshot.body.style[property] = value;
    }
    snapshot.root.style.overflow = snapshot.rootOverflow;
    if (!snapshot.bodyHadLockClass) snapshot.body.classList?.remove?.("storefront-modal-open");
    if (!snapshot.rootHadLockClass) snapshot.root.classList?.remove?.("storefront-modal-open");
    const restoreScrollPosition = () => {
      const scrollingElement = snapshot.documentRef.scrollingElement || snapshot.root;
      try {
        snapshot.windowRef.scrollTo?.(snapshot.scrollX, snapshot.scrollY);
      } catch {
        // A restricted browser context may not permit programmatic scroll restoration.
      }
      try {
        scrollingElement.scrollLeft = snapshot.scrollX;
        scrollingElement.scrollTop = snapshot.scrollY;
      } catch {
        // Some test or embedded documents expose a read-only scrolling element.
      }
    };
    const restoreFocusAndScroll = () => {
      const focusedElement = snapshot.activeElement;
      if (focusedElement && focusedElement !== snapshot.body &&
          focusedElement.isConnected !== false && typeof focusedElement.focus === "function") {
        try {
          focusedElement.focus({ preventScroll: true });
        } catch {
          // Older focus implementations may not accept the preventScroll option.
        }
      }
      restoreScrollPosition();
    };

    // Native dialog closure can restore focus and reset scroll after the close event.
    // Restore prior focus without scrolling, then reapply the saved document offset once more.
    if (typeof snapshot.windowRef.requestAnimationFrame === "function") {
      const requestFrame = snapshot.windowRef.requestAnimationFrame.bind(snapshot.windowRef);
      requestFrame(() => requestFrame(() => {
        restoreFocusAndScroll();
        requestFrame(restoreScrollPosition);
      }));
    } else if (typeof snapshot.windowRef.setTimeout === "function") {
      snapshot.windowRef.setTimeout(restoreFocusAndScroll, 0);
    } else {
      restoreFocusAndScroll();
    }
  };
}

function releaseDialogLock(dialog) {
  const record = dialogReleases.get(dialog);
  if (!record) return false;
  dialogReleases.delete(dialog);
  dialog.removeEventListener?.("close", record.onClose);
  record.release();
  return true;
}

/**
 * Opens a public storefront dialog and locks the page behind it.
 * Native close, Escape and application-driven close all release the same lock.
 */
export function showStorefrontModal(dialog, {
  documentRef = globalThis.document,
  windowRef = globalThis.window,
} = {}) {
  if (!dialog || dialog.open || dialogReleases.has(dialog) ||
      typeof dialog.addEventListener !== "function") return false;

  const release = acquireStorefrontScrollLock(documentRef, windowRef);
  const onClose = () => releaseDialogLock(dialog);
  dialogReleases.set(dialog, { release, onClose });
  dialog.addEventListener("close", onClose, { once: true });

  try {
    if (typeof dialog.showModal === "function") dialog.showModal();
    else dialog.setAttribute?.("open", "");
    return true;
  } catch (error) {
    releaseDialogLock(dialog);
    throw error;
  }
}

/** Closes a storefront dialog and releases its background lock if still held. */
export function closeStorefrontModal(dialog) {
  if (!dialog) return false;
  const wasOpen = Boolean(dialog.open);
  if (wasOpen && typeof dialog.close === "function") {
    dialog.close();
  } else {
    dialog.removeAttribute?.("open");
  }
  const released = releaseDialogLock(dialog);
  return wasOpen || released;
}
