import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { initializeProductImageLightbox } from "../public/assets/product-image-lightbox.mjs";

const lightboxStyles = await readFile(new URL("../public/assets/catalog-sharing.css", import.meta.url), "utf8");

class FakeClassList {
  constructor() { this.values = new Set(); }
  add(value) { this.values.add(value); }
  remove(value) { this.values.delete(value); }
  contains(value) { return this.values.has(value); }
}

class FakeElement {
  constructor(tagName) {
    this.tagName = tagName;
    this.style = {};
    this.classList = new FakeClassList();
    this.clientWidth = tagName === "dialog" ? 980 : 0;
    this.clientHeight = tagName === "dialog" ? 720 : 0;
    this.naturalWidth = tagName === "img" ? 1200 : 0;
    this.naturalHeight = tagName === "img" ? 1800 : 0;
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
  const windowRef = {
    scrollX: 0,
    scrollY: 420,
    innerWidth: 980,
    innerHeight: 720,
    getComputedStyle: () => ({ paddingRight: "0px" }),
    scrollTo: (x, y) => restored.push([x, y]),
  };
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
  const viewer = initializeProductImageLightbox({ root, documentRef, windowRef });
  return { root, documentRef, body, documentElement, windowRef, restored, viewer, created };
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


function pointerEvent(pointerId, clientX, clientY, timeStamp = 0) {
  return {
    pointerId,
    pointerType: "touch",
    button: 0,
    clientX,
    clientY,
    timeStamp,
    preventDefault() { this.defaultPrevented = true; },
  };
}

test("supports pinch zoom, bounded panning and reset on close", () => {
  const { viewer } = setup();
  viewer.open("https://assets.example.test/atelier.webp", "Atelier");
  viewer.image.dispatch("pointerdown", pointerEvent(1, 350, 350, 10));
  viewer.image.dispatch("pointerdown", pointerEvent(2, 630, 350, 20));
  viewer.image.dispatch("pointermove", pointerEvent(2, 760, 350, 30));
  assert.match(viewer.image.style.transform, /scale\(\d\.\d+\)/u);
  assert.ok(viewer.image.classList.contains("is-zoomed"), "zoom state is exposed for the viewer cursor");
  viewer.image.dispatch("pointerup", pointerEvent(1, 350, 350, 40));
  viewer.image.dispatch("pointerup", pointerEvent(2, 760, 350, 50));
  viewer.image.dispatch("pointerdown", pointerEvent(3, 490, 360, 60));
  viewer.image.dispatch("pointermove", pointerEvent(3, 490, 420, 70));
  viewer.image.dispatch("pointerup", pointerEvent(3, 490, 420, 80));
  const panOffset = Number(viewer.image.style.transform.match(/translate3d\\(0px, ([\\d.]+)px, 0\\)/u)?.[1]);
  assert.ok(panOffset > 60 && panOffset < 100, "pan follows the finger while retaining the pinch focal offset");
  viewer.close();
  assert.equal(viewer.image.style.transform, "translate3d(0, 0, 0) scale(1)");
  assert.equal(viewer.image.classList.contains("is-zoomed"), false);
});

test("double tap toggles zoom and reopening a different image starts at fit-to-screen", () => {
  const { viewer } = setup();
  viewer.open("https://assets.example.test/first.webp", "First");
  viewer.image.dispatch("pointerdown", pointerEvent(1, 490, 360, 100));
  viewer.image.dispatch("pointerup", pointerEvent(1, 490, 360, 110));
  viewer.image.dispatch("pointerdown", pointerEvent(1, 490, 360, 220));
  viewer.image.dispatch("pointerup", pointerEvent(1, 490, 360, 230));
  assert.match(viewer.image.style.transform, /scale\(2\.4\)/u);
  viewer.open("https://assets.example.test/second.webp", "Second");
  assert.equal(viewer.image.style.transform, "translate3d(0, 0, 0) scale(1)");
  assert.equal(viewer.image.alt, "Second");
});

test("lightbox image disables browser touch gestures so pinch and drag stay in the viewer", () => {
  assert.match(lightboxStyles, /\.product-image-lightbox__image\s*\{[\s\S]*?touch-action:none/u);
  assert.match(lightboxStyles, /\.product-image-lightbox__image\.is-zoomed\s*\{\s*cursor:grab/u);
});
