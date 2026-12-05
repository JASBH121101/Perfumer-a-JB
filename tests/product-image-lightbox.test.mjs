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
    this.open = false;
    this.src = "";
    this.alt = "";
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
  const documentRef = {
    baseURI: "https://perfumeria-jb.pages.dev/",
    body: { append(element) { this.child = element; } },
    createElement(tag) {
      const item = new FakeElement(tag);
      created.push(item);
      return item;
    },
  };
  const viewer = initializeProductImageLightbox({ root, documentRef });
  return { root, documentRef, viewer, created };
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
  const { root, viewer } = setup();
  const trigger = new FakeElement("button");
  trigger.dataset.imagePreview = "https://assets.example.test/santal.webp";
  trigger.dataset.imageAlt = "Santal 33";
  const event = clickEvent(trigger);
  const dispatched = root.dispatch("click", event);

  assert.equal(viewer.dialog.open, true);
  assert.equal(viewer.image.src, "https://assets.example.test/santal.webp");
  assert.equal(viewer.image.alt, "Santal 33");
  assert.equal(dispatched.defaultPrevented, true);
  assert.equal(dispatched.propagationStopped, true);
});

test("closes the viewer and releases the image reference", () => {
  const { root, viewer } = setup();
  const trigger = new FakeElement("button");
  trigger.dataset.imagePreview = "https://assets.example.test/divine.webp";
  root.dispatch("click", clickEvent(trigger));
  viewer.close();
  assert.equal(viewer.dialog.open, false);
  assert.equal(viewer.image.src, "");
  assert.equal(viewer.image.alt, "");
});

test("rejects unsafe or malformed image URLs", () => {
  const { viewer } = setup();
  assert.equal(viewer.open("javascript:alert(1)", "bad"), false);
  assert.equal(viewer.open("https://[", "bad"), false);
  assert.equal(viewer.dialog.open, false);
});

test("destroy detaches listeners and removes the dialog", () => {
  const { viewer, root } = setup();
  const handlerCount = (root.listeners.get("click") || []).length;
  assert.equal(handlerCount, 1);
  viewer.destroy();
  assert.equal((root.listeners.get("click") || []).length, 0);
  assert.equal(viewer.dialog.removed, true);
});
