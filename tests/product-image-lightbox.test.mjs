import test from "node:test";
import assert from "node:assert/strict";
import { initializeProductImageLightbox } from "../public/assets/product-image-lightbox.mjs";

class FakeElement {
  constructor(tagName) {
    this.tagName = tagName;
    this.listeners = new Map();
    this.attributes = new Map();
    this.children = [];
    this.dataset = {};
    this.hidden = false;
    this.isConnected = true;
    this.src = "";
    this.alt = "";
    this.style = {};
    this.clientWidth = 320;
    this.clientHeight = 480;
    this.nodeType = 1;
  }
  setAttribute(name, value) { this.attributes.set(name, String(value)); }
  getAttribute(name) { return this.attributes.get(name) ?? null; }
  removeAttribute(name) { this.attributes.delete(name); }
  addEventListener(name, callback) {
    const handlers = this.listeners.get(name) || [];
    handlers.push(callback);
    this.listeners.set(name, handlers);
  }
  removeEventListener(name, callback) {
    this.listeners.set(name, (this.listeners.get(name) || []).filter(item => item !== callback));
  }
  dispatch(name, event = {}) {
    const dispatched = { target: this, ...event };
    for (const callback of this.listeners.get(name) || []) callback(dispatched);
    return dispatched;
  }
  append(...items) { this.children.push(...items); }
  remove() { this.removed = true; this.isConnected = false; }
  focus(options) { this.focused = true; this.focusOptions = options; }
  setPointerCapture() {}
  closest(selector) { return selector === "[data-image-preview]" && this.dataset.imagePreview ? this : null; }
}
function setup() {
  const root = new FakeElement("div");
  root.id = "catalogo";
  root.contains = () => true;
  const created = [];
  const body = {
    children: [],
    append(element) { this.children.push(element); element.isConnected = true; },
  };
  const documentElement = { scrollLeft: 0, scrollTop: 420 };
  const scrollingElement = { scrollLeft: 0, scrollTop: 420 };
  const windowListeners = new Map();
  const animationFrames = [];
  const windowRef = {
    scrollX: 0,
    scrollY: 420,
    innerWidth: 980,
    requestAnimationFrame(callback) { animationFrames.push(callback); return animationFrames.length; },
    scrollTo(positionOrX, nextY) {
      const isOptions = positionOrX && typeof positionOrX === "object";
      const x = Number(isOptions ? positionOrX.left : positionOrX) || 0;
      const y = Number(isOptions ? positionOrX.top : nextY) || 0;
      this.scrollX = x;
      this.scrollY = y;
      documentElement.scrollLeft = x;
      documentElement.scrollTop = y;
      scrollingElement.scrollLeft = x;
      scrollingElement.scrollTop = y;
    },
    addEventListener(name, callback) { const list = windowListeners.get(name) || []; list.push(callback); windowListeners.set(name, list); },
    removeEventListener(name, callback) { windowListeners.set(name, (windowListeners.get(name) || []).filter(item => item !== callback)); },
    dispatch(name, event = {}) {
      const dispatched = { stopped: false, stopImmediatePropagation() { this.stopped = true; }, ...event };
      for (const callback of windowListeners.get(name) || []) callback(dispatched);
      this.lastDispatched = dispatched;
      return dispatched;
    },
  };
  const historyRef = {
    state: { jbCatalogState: true, jbCatalogScrollY: 1870 },
    scrollRestoration: "auto",
    entries: [],
    forwardEntries: [],
    pushState(state) {
      this.entries.push(this.state);
      this.forwardEntries = [];
      this.state = state;
    },
    replaceState(state) { this.state = state; },
    back() {
      this.forwardEntries.push(this.state);
      this.state = this.entries.pop() || null;
      windowRef.dispatch("popstate");
    },
    forward() {
      const next = this.forwardEntries.pop();
      if (!next) return;
      this.entries.push(this.state);
      this.state = next;
      windowRef.dispatch("popstate");
    },
  };
  windowRef.history = historyRef;
  const documentRef = {
    baseURI: "https://perfumeria-jb.pages.dev/",
    body,
    documentElement,
    scrollingElement,
    activeElement: null,
    createElement(tag) {
      const item = new FakeElement(tag);
      created.push(item);
      return item;
    },
  };
  const viewer = initializeProductImageLightbox({ root, documentRef, windowRef, historyRef });
  const flushAnimationFrames = () => {
    let frameCount = 0;
    while (animationFrames.length && frameCount < 10) {
      const callbacks = animationFrames.splice(0);
      for (const callback of callbacks) callback();
      frameCount += 1;
    }
  };
  return { root, documentRef, body, documentElement, scrollingElement, windowRef, historyRef, viewer, created, flushAnimationFrames };
}
function clickEvent(target) {
  return {
    target,
    defaultPrevented: false,
    propagationStopped: false,
    preventDefault() { this.defaultPrevented = true; },
    stopPropagation() { this.propagationStopped = true; },
  };
}
function imageTrigger(src = "https://assets.example.test/santal.webp", alt = "Santal 33") {
  const trigger = new FakeElement("button");
  trigger.dataset.imagePreview = src;
  trigger.dataset.imageAlt = alt;
  return trigger;
}

test("a fresh catalogue entry keeps the fullscreen image viewer hidden", () => {
  const { windowRef, viewer, historyRef } = setup();
  assert.equal(viewer.view.hidden, true);
  assert.equal(viewer.view.getAttribute("aria-hidden"), "true");
  windowRef.dispatch("pageshow", { persisted: false });
  assert.equal(viewer.view.hidden, true);
  assert.equal(historyRef.state.jbImageViewer, undefined);
});

test("leaving the catalogue while a photo is expanded clears the viewer before back-forward cache restoration", () => {
  const { root, windowRef, historyRef, viewer } = setup();
  const trigger = imageTrigger("https://assets.example.test/divine.webp", "Divine");
  root.dispatch("click", clickEvent(trigger));
  assert.equal(viewer.view.hidden, false);
  assert.equal(historyRef.state.jbImageViewer, viewer.view.id);
  assert.equal(historyRef.scrollRestoration, "manual");

  windowRef.dispatch("pagehide", { persisted: true });
  assert.equal(viewer.view.hidden, true);
  assert.equal(viewer.view.getAttribute("aria-hidden"), "true");
  assert.equal(viewer.image.src, "");
  assert.equal(historyRef.state.jbImageViewer, undefined);
  assert.equal(historyRef.scrollRestoration, "auto");

  windowRef.dispatch("pageshow", { persisted: true });
  assert.equal(viewer.view.hidden, true, "restoring a standalone catalogue must return to the catalogue, not the previous photo overlay");
  assert.equal(historyRef.state.jbImageViewer, undefined);
});

test("pageshow removes a stale fullscreen marker without reopening an image", () => {
  const { windowRef, historyRef, viewer } = setup();
  historyRef.state = { ...(historyRef.state || {}), jbImageViewer: viewer.view.id };
  windowRef.dispatch("pageshow", { persisted: true });
  assert.equal(viewer.view.hidden, true);
  assert.equal(historyRef.state.jbImageViewer, undefined);
  assert.equal(historyRef.state.jbCatalogState, true);
});

test("opens selected product photo in an accessible expanded view without product navigation", () => {
  const { root, body, viewer } = setup();
  const trigger = imageTrigger();
  const dispatched = root.dispatch("click", clickEvent(trigger));

  assert.equal(viewer.view.hidden, false);
  assert.equal(viewer.view.getAttribute("role"), "region");
  assert.equal(viewer.view.getAttribute("aria-hidden"), "false");
  assert.equal(body.children.includes(viewer.view), true);
  assert.equal(trigger.getAttribute("aria-controls"), viewer.view.id);
  assert.equal(trigger.getAttribute("aria-expanded"), "true");
  assert.equal(viewer.image.src, "https://assets.example.test/santal.webp");
  assert.equal(viewer.image.alt, "Santal 33");
  assert.equal(dispatched.defaultPrevented, true);
  assert.equal(dispatched.propagationStopped, true);
});

test("closing the expanded view clears the image and restores focus only after history and scroll settle", () => {
  const { root, viewer, flushAnimationFrames } = setup();
  const trigger = imageTrigger("https://assets.example.test/divine.webp", "Divine");
  root.dispatch("click", clickEvent(trigger));
  assert.equal(viewer.close(), true);
  assert.equal(viewer.view.hidden, false, "the image view stays mounted while its history entry is being removed");
  flushAnimationFrames();
  assert.equal(viewer.view.hidden, true);
  assert.equal(viewer.view.getAttribute("aria-hidden"), "true");
  assert.equal(viewer.image.src, "");
  assert.equal(viewer.image.alt, "");
  assert.equal(trigger.getAttribute("aria-expanded"), "false");
  assert.equal(trigger.focused, true);
  assert.deepEqual(trigger.focusOptions, { preventScroll: true });
});

test("Escape waits for asynchronous history traversal before restoring the exact catalog scroll", () => {
  const { root, historyRef, windowRef, scrollingElement, viewer, flushAnimationFrames } = setup();
  const trigger = imageTrigger("https://assets.example.test/divine.webp", "Divine");
  const pendingPopStates = [];
  historyRef.back = () => {
    const previousState = historyRef.entries.pop() || null;
    pendingPopStates.push(() => {
      historyRef.state = previousState;
      windowRef.dispatch("popstate");
    });
  };
  windowRef.scrollTo(0, 620);

  root.dispatch("click", clickEvent(trigger));
  assert.equal(historyRef.scrollRestoration, "manual");

  viewer.view.dispatch("keydown", {
    key: "Escape",
    preventDefault() {},
    stopPropagation() {},
  });
  assert.equal(viewer.view.hidden, false, "do not expose the catalogue before the asynchronous popstate");
  assert.equal(viewer.view.getAttribute("aria-hidden"), "false");
  assert.equal(historyRef.scrollRestoration, "manual");
  assert.equal(historyRef.state.jbImageViewer, viewer.view.id);
  assert.equal(viewer.open("https://assets.example.test/another.webp"), false, "a second image cannot open during history restoration");
  assert.equal(viewer.close(), false, "a repeated close cannot queue another history traversal");

  // Browser traversal resolves after close() has requested history.back().
  windowRef.scrollTo(0, 1964);
  pendingPopStates.shift()();
  assert.equal(viewer.view.hidden, false, "the catalogue remains covered while exact scroll is being reapplied");
  flushAnimationFrames();

  assert.equal(viewer.view.hidden, true);
  assert.equal(historyRef.state.jbImageViewer, undefined);
  assert.equal(windowRef.scrollY, 620);
  assert.equal(scrollingElement.scrollTop, 620);
  assert.equal(historyRef.scrollRestoration, "auto");
});

test("rejects unsafe or malformed image URLs", () => {
  const { viewer } = setup();
  assert.equal(viewer.open("javascript:alert(1)", "bad"), false);
  assert.equal(viewer.open("https://[", "bad"), false);
  assert.equal(viewer.view.hidden, true);
});

test("a double tap toggles product image zoom between 1× and 2.5×", () => {
  const { viewer } = setup();
  assert.equal(viewer.open("https://assets.example.test/divine.webp", "Divine"), true);
  const image = viewer.image;
  const tap = () => {
    image.dispatch("pointerdown", {
      type: "pointerdown",
      pointerId: 1,
      pointerType: "touch",
      clientX: 160,
      clientY: 220,
    });
    image.dispatch("pointerup", {
      type: "pointerup",
      pointerId: 1,
      pointerType: "touch",
      clientX: 160,
      clientY: 220,
    });
  };

  tap();
  tap();
  assert.match(image.style.transform, /scale\(2\.5\)/u, "a second tap inside the double-tap window zooms to 2.5×");

  tap();
  tap();
  assert.match(image.style.transform, /scale\(1\)/u, "a second double tap restores the image to 1×");
});

test("supports pointer zoom, pan and gesture reset for touchscreens", () => {
  const { viewer, flushAnimationFrames } = setup();
  assert.equal(viewer.open("https://assets.example.test/divine.webp", "Divine"), true);
  const image = viewer.image;
  image.dispatch("pointerdown", { pointerId: 1, clientX: 120, clientY: 180 });
  image.dispatch("pointerdown", { pointerId: 2, clientX: 220, clientY: 180 });
  image.dispatch("pointermove", { pointerId: 2, clientX: 300, clientY: 180, preventDefault() {} });
  assert.match(image.style.transform, /scale\((?!1\))/u);
  image.dispatch("pointerup", { pointerId: 2, clientX: 300, clientY: 180 });
  image.dispatch("pointerup", { pointerId: 1, clientX: 120, clientY: 180 });
  viewer.close();
  flushAnimationFrames();
  assert.equal(viewer.view.hidden, true);
  assert.equal(image.style.transform, "translate3d(0px,0px,0) scale(1)");
});

test("destroy closes an open viewer, clears the image and removes listeners", () => {
  const { viewer, root, body, flushAnimationFrames } = setup();
  const trigger = imageTrigger("https://assets.example.test/divine.webp", "Divine");
  root.dispatch("click", clickEvent(trigger));
  assert.equal((root.listeners.get("click") || []).length, 1);
  assert.equal(viewer.view.hidden, false);
  viewer.destroy();
  flushAnimationFrames();
  assert.equal((root.listeners.get("click") || []).length, 0);
  assert.equal(viewer.view.removed, true);
  assert.equal(viewer.view.hidden, true);
  assert.equal(viewer.image.src, "");
  assert.equal(body.children.length, 1);
});

test("Android Back closes the image view and restores the captured catalog scroll", () => {
  const { root, historyRef, windowRef, viewer, flushAnimationFrames } = setup();
  const trigger = imageTrigger("https://assets.example.test/tommy-girl.webp", "Tommy Girl");
  windowRef.scrollY = 1870;
  root.dispatch("click", clickEvent(trigger));
  assert.equal(historyRef.state.jbImageViewer, viewer.view.id);
  assert.equal(viewer.view.hidden, false);

  windowRef.scrollTo(0, 1964);
  historyRef.back();
  const backEvent = windowRef.lastDispatched;
  flushAnimationFrames();

  assert.equal(backEvent.stopped, true);
  assert.equal(viewer.view.hidden, true);
  assert.equal(viewer.image.src, "");
  assert.equal(historyRef.state.jbCatalogScrollY, 1870);
  assert.equal(historyRef.state.jbCatalogState, true);
  assert.equal(windowRef.scrollY, 1870);
  assert.equal(historyRef.scrollRestoration, "auto");
  assert.equal(trigger.focused, true);
});

test("closing with the viewer control removes only its temporary history entry after scroll restoration", () => {
  const { root, historyRef, viewer, flushAnimationFrames } = setup();
  const trigger = imageTrigger("https://assets.example.test/tommy-girl.webp", "Tommy Girl");
  root.dispatch("click", clickEvent(trigger));
  viewer.view.children[0].dispatch("click");
  assert.equal(viewer.view.hidden, false);
  flushAnimationFrames();
  assert.equal(viewer.view.hidden, true);
  assert.equal(historyRef.state.jbCatalogScrollY, 1870);
  assert.equal(historyRef.state.jbCatalogState, true);
  assert.equal(historyRef.state.jbImageViewer, undefined);
  assert.equal(trigger.focused, true);
});

test("Escape closes the expanded view after removing its temporary history marker and restoring scroll", () => {
  const { root, historyRef, viewer, flushAnimationFrames } = setup();
  const trigger = imageTrigger("https://assets.example.test/tommy-girl.webp", "Tommy Girl");
  root.dispatch("click", clickEvent(trigger));
  let prevented = false;
  let stopped = false;
  viewer.view.dispatch("keydown", {
    key: "Escape",
    preventDefault() { prevented = true; },
    stopPropagation() { stopped = true; },
  });
  assert.equal(prevented, true);
  assert.equal(stopped, true);
  assert.equal(viewer.view.hidden, false);
  flushAnimationFrames();
  assert.equal(viewer.view.hidden, true);
  assert.equal(historyRef.state.jbImageViewer, undefined);
  assert.equal(trigger.focused, true);
});

test("browser Forward consumes a stale closed-viewer marker without reopening the image", () => {
  const { root, historyRef, windowRef, viewer, flushAnimationFrames } = setup();
  const trigger = imageTrigger("https://assets.example.test/tommy-girl.webp", "Tommy Girl");

  root.dispatch("click", clickEvent(trigger));
  const viewerId = viewer.view.id;
  assert.equal(historyRef.state.jbImageViewer, viewerId);

  historyRef.back();
  flushAnimationFrames();
  assert.equal(viewer.view.hidden, true);
  assert.equal(historyRef.state.jbImageViewer, undefined);

  historyRef.forward();
  assert.equal(viewer.view.hidden, true, "Forward must not reopen a viewer that no longer has an image session");
  assert.equal(historyRef.state.jbImageViewer, undefined, "the stale temporary marker must be removed from the active history entry");
  assert.equal(historyRef.state.jbCatalogState, true);
  assert.equal(windowRef.lastDispatched.stopped, true);
});

test("browser Forward during deferred scroll restoration clears its marker without reopening the viewer", () => {
  const { root, historyRef, windowRef, viewer, flushAnimationFrames } = setup();
  const trigger = imageTrigger("https://assets.example.test/tommy-girl.webp", "Tommy Girl");
  windowRef.scrollTo(0, 620);

  root.dispatch("click", clickEvent(trigger));
  historyRef.back();
  assert.equal(viewer.view.hidden, false, "the view remains mounted until the Back traversal's scroll restoration completes");

  historyRef.forward();
  assert.equal(viewer.view.hidden, false, "Forward during restoration must not expose the catalogue early");
  assert.equal(historyRef.state.jbImageViewer, undefined, "the re-entered temporary marker is consumed while the viewer is still visible");

  flushAnimationFrames();
  assert.equal(viewer.view.hidden, true);
  assert.equal(historyRef.state.jbImageViewer, undefined);
  assert.equal(windowRef.scrollY, 620);
  assert.equal(historyRef.scrollRestoration, "auto");
  assert.equal(trigger.focused, true);
});

test("mouse-wheel zoom keeps the image point beneath the cursor anchored across repeated zooms", () => {
  const { viewer } = setup();
  assert.equal(viewer.open("https://assets.example.test/divine.webp", "Divine"), true);
  const image = viewer.image;
  const base = { centerX: 400, centerY: 300, width: 600, height: 500 };
  const readTransform = () => {
    const match = image.style.transform.match(/translate3d\(([-\d.]+)px,([-\d.]+)px,0\) scale\(([-\d.]+)\)/u);
    assert.ok(match, "the image transform should expose translation and scale");
    return { x: Number(match[1]), y: Number(match[2]), scale: Number(match[3]) };
  };
  image.getBoundingClientRect = () => {
    const transform = readTransform();
    const width = base.width * transform.scale;
    const height = base.height * transform.scale;
    const centerX = base.centerX + transform.x;
    const centerY = base.centerY + transform.y;
    return {
      left: centerX - width / 2,
      right: centerX + width / 2,
      top: centerY - height / 2,
      bottom: centerY + height / 2,
      width,
      height
    };
  };
  const imagePointAt = point => {
    const transform = readTransform();
    return {
      x: (point.x - base.centerX - transform.x) / transform.scale,
      y: (point.y - base.centerY - transform.y) / transform.scale
    };
  };
  const firstCursor = { x: 200, y: 160 };
  const firstImagePoint = imagePointAt(firstCursor);
  let prevented = false;
  image.dispatch("wheel", {
    deltaY: -120,
    clientX: firstCursor.x,
    clientY: firstCursor.y,
    preventDefault() { prevented = true; }
  });
  assert.equal(prevented, true);
  const firstAfter = imagePointAt(firstCursor);
  assert.ok(Math.abs(firstAfter.x - firstImagePoint.x) < 0.001);
  assert.ok(Math.abs(firstAfter.y - firstImagePoint.y) < 0.001);

  const secondCursor = { x: 530, y: 250 };
  const secondImagePoint = imagePointAt(secondCursor);
  image.dispatch("wheel", {
    deltaY: -120,
    clientX: secondCursor.x,
    clientY: secondCursor.y,
    preventDefault() {}
  });
  const secondAfter = imagePointAt(secondCursor);
  assert.ok(Math.abs(secondAfter.x - secondImagePoint.x) < 0.001);
  assert.ok(Math.abs(secondAfter.y - secondImagePoint.y) < 0.001);
});


test("full-screen viewer provides explicit zoom-in, zoom-out and fit controls", () => {
  const { viewer } = setup();
  assert.equal(viewer.open("https://assets.example.test/divine.webp", "Divine"), true);
  assert.equal(viewer.zoomInButton.disabled, false);
  viewer.zoomInButton.dispatch("click");
  assert.match(viewer.image.style.transform, /scale\(1\.5\)/u);
  assert.equal(viewer.zoomLevel.textContent, "150%");
  viewer.zoomOutButton.dispatch("click");
  assert.match(viewer.image.style.transform, /scale\(1\)/u);
  assert.equal(viewer.zoomOutButton.disabled, true);
  viewer.zoomInButton.dispatch("click");
  viewer.zoomInButton.dispatch("click");
  viewer.zoomResetButton.dispatch("click");
  assert.match(viewer.image.style.transform, /scale\(1\)/u);
  assert.equal(viewer.zoomLevel.textContent, "100%");
  assert.equal(viewer.zoomResetButton.disabled, true);
});
