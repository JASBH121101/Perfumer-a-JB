import test from "node:test";
import assert from "node:assert/strict";
import { initializeProductImageLightbox } from "../public/assets/product-image-lightbox.mjs";

class FakeClassList {
  constructor() { this.values = new Set(); }
  add(value) { this.values.add(value); }
  remove(value) { this.values.delete(value); }
  contains(value) { return this.values.has(value); }
}

class FakeElement {
  constructor(tagName) {
    this.tagName = tagName;
    this.listeners = new Map();
    this.attributes = new Map();
    this.children = [];
    this.dataset = {};
    this.open = false;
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
  remove() { this.removed = true; }
  closest(selector) { return selector === "[data-image-preview]" && this.dataset.imagePreview ? this : null; }
  showModal() { this.open = true; }
  close() { this.open = false; this.dispatch("close"); }
}
function setup() {
  const root = new FakeElement("div");
  root.contains = () => true;
  const created = [];
  const restored = [];
  const body = {
    style: { position: "", top: "", left: "", right: "", width: "", overflow: "", paddingRight: "" },
    classList: new FakeClassList(),
    append(element) { this.child = element; },
  };
  const documentElement = {
    style: { overflow: "" },
    classList: new FakeClassList(),
    clientWidth: 980,
  };
  const windowListeners = new Map();
  const windowRef = {
    scrollX: 0,
    scrollY: 420,
    innerWidth: 980,
    getComputedStyle: () => ({ paddingRight: "0px" }),
    scrollTo: (x, y) => restored.push([x, y]),
    addEventListener(name, callback) { const list = windowListeners.get(name) || []; list.push(callback); windowListeners.set(name, list); },
    removeEventListener(name, callback) { windowListeners.set(name, (windowListeners.get(name) || []).filter(item => item !== callback)); },
    lastDispatched: null,
    dispatch(name, event = {}) {
      const dispatched = { stopped: false, stopImmediatePropagation() { this.stopped = true; }, ...event };
      for (const callback of windowListeners.get(name) || []) callback(dispatched);
      this.lastDispatched = dispatched;
      return dispatched;
    },
  };
  const historyRef = {
    state: { jbCatalogState: true, jbCatalogScrollY: 1870 },
    entries: [],
    pushState(state) { this.entries.push(this.state); this.state = state; },
    back() { this.state = this.entries.pop() || null; windowRef.dispatch("popstate"); },
  };
  windowRef.history = historyRef;
  const documentRef = {
    baseURI: "https://perfumeria-jb.pages.dev/",
    body,
    documentElement,
    createElement(tag) {
      const item = new FakeElement(tag);
      created.push(item);
      return item;
    },
  };
  const viewer = initializeProductImageLightbox({ root, documentRef, windowRef, historyRef });
  return { root, documentRef, body, documentElement, windowRef, historyRef, restored, viewer, created };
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

test("opens the selected product photo in a modal viewer without triggering product navigation", () => {
  const { root, body, documentElement, restored, viewer } = setup();
  const trigger = new FakeElement("button");
  trigger.dataset.imagePreview = "https://assets.example.test/santal.webp";
  trigger.dataset.imageAlt = "Santal 33";
  const event = clickEvent(trigger);
  const dispatched = root.dispatch("click", event);

  assert.equal(viewer.dialog.open, true);
  assert.equal(body.style.position, "fixed");
  assert.equal(documentElement.style.overflow, "hidden");
  assert.deepEqual(restored, []);
  assert.equal(viewer.image.src, "https://assets.example.test/santal.webp");
  assert.equal(viewer.image.alt, "Santal 33");
  assert.equal(dispatched.defaultPrevented, true);
  assert.equal(dispatched.propagationStopped, true);
  viewer.close();
  assert.equal(body.style.position, "");
  assert.deepEqual(restored, [[0, 420]]);
});

test("closes the viewer and releases the image reference", () => {
  const { root, body, documentElement, restored, viewer } = setup();
  const trigger = new FakeElement("button");
  trigger.dataset.imagePreview = "https://assets.example.test/divine.webp";
  root.dispatch("click", clickEvent(trigger));
  viewer.close();
  assert.equal(viewer.dialog.open, false);
  assert.equal(viewer.image.src, "");
  assert.equal(viewer.image.alt, "");
  assert.equal(body.style.position, "");
  assert.equal(documentElement.style.overflow, "");
  assert.deepEqual(restored, [[0, 420]]);
});

test("rejects unsafe or malformed image URLs", () => {
  const { viewer } = setup();
  assert.equal(viewer.open("javascript:alert(1)", "bad"), false);
  assert.equal(viewer.open("https://[", "bad"), false);
  assert.equal(viewer.dialog.open, false);
});


test("supports pointer zoom, pan and gesture reset for touchscreens", () => {
  const { viewer } = setup();
  assert.equal(viewer.open("https://assets.example.test/divine.webp", "Divine"), true);
  const image = viewer.image;
  image.dispatch("pointerdown", { pointerId: 1, clientX: 120, clientY: 180 });
  image.dispatch("pointerdown", { pointerId: 2, clientX: 220, clientY: 180 });
  image.dispatch("pointermove", { pointerId: 2, clientX: 300, clientY: 180, preventDefault() {} });
  assert.match(image.style.transform, /scale\((?!1\))/u);
  image.dispatch("pointerup", { pointerId: 2, clientX: 300, clientY: 180 });
  image.dispatch("pointerup", { pointerId: 1, clientX: 120, clientY: 180 });
  viewer.close();
  assert.equal(image.style.transform, "translate3d(0px,0px,0) scale(1)");
});

test("destroy closes an open viewer, releases the background and removes listeners", () => {
  const { viewer, root, body, documentElement, restored } = setup();
  const trigger = new FakeElement("button");
  trigger.dataset.imagePreview = "https://assets.example.test/divine.webp";
  root.dispatch("click", clickEvent(trigger));
  const handlerCount = (root.listeners.get("click") || []).length;
  assert.equal(handlerCount, 1);
  assert.equal(body.style.position, "fixed");
  viewer.destroy();
  assert.equal((root.listeners.get("click") || []).length, 0);
  assert.equal(viewer.dialog.removed, true);
  assert.equal(viewer.dialog.open, false);
  assert.equal(viewer.image.src, "");
  assert.equal(body.style.position, "");
  assert.equal(documentElement.style.overflow, "");
  assert.deepEqual(restored, [[0, 420]]);
});


test("Android Back closes the image viewer without consuming catalog history or scroll", () => {
  const { root, historyRef, windowRef, restored, viewer } = setup();
  const trigger = new FakeElement("button");
  trigger.dataset.imagePreview = "https://assets.example.test/tommy-girl.webp";
  windowRef.scrollY = 1870;
  root.dispatch("click", clickEvent(trigger));
  assert.equal(historyRef.state.jbImageLightbox, true);
  assert.equal(viewer.dialog.open, true);

  historyRef.back();
  const backEvent = windowRef.lastDispatched;
  assert.equal(backEvent.stopped, true);
  assert.equal(viewer.dialog.open, false);
  assert.equal(viewer.image.src, "");
  assert.equal(historyRef.state.jbCatalogScrollY, 1870);
  assert.equal(historyRef.state.jbCatalogState, true);
  assert.deepEqual(restored, [[0, 1870]]);
});

test("closing with the viewer control removes only its temporary history entry", () => {
  const { root, historyRef, restored, viewer } = setup();
  const trigger = new FakeElement("button");
  trigger.dataset.imagePreview = "https://assets.example.test/tommy-girl.webp";
  root.dispatch("click", clickEvent(trigger));
  viewer.close();
  assert.equal(viewer.dialog.open, false);
  assert.equal(historyRef.state.jbCatalogScrollY, 1870);
  assert.equal(historyRef.state.jbCatalogState, true);
  assert.equal(historyRef.state.jbImageLightbox, undefined);
  assert.deepEqual(restored, [[0, 420]]);
});


test("native dialog dismissal removes its history marker without leaving the catalog", () => {
  const { root, historyRef, restored, viewer } = setup();
  const trigger = new FakeElement("button");
  trigger.dataset.imagePreview = "https://assets.example.test/tommy-girl.webp";
  root.dispatch("click", clickEvent(trigger));
  assert.equal(historyRef.state.jbImageLightbox, true);
  viewer.dialog.close();
  assert.equal(viewer.dialog.open, false);
  assert.equal(historyRef.state.jbCatalogScrollY, 1870);
  assert.equal(historyRef.state.jbImageLightbox, undefined);
  assert.deepEqual(restored, [[0, 420]]);
});
