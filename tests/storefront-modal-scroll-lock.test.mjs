import test from "node:test";
import assert from "node:assert/strict";
import { closeStorefrontModal, showStorefrontModal } from "../public/assets/storefront-modal-scroll-lock.mjs";

class FakeClassList {
  constructor(values = []) { this.values = new Set(values); }
  add(value) { this.values.add(value); }
  remove(value) { this.values.delete(value); }
  contains(value) { return this.values.has(value); }
}

class FakeDialog {
  constructor({ throwsOnOpen = false } = {}) {
    this.open = false;
    this.throwsOnOpen = throwsOnOpen;
    this.listeners = new Map();
    this.openCalls = 0;
    this.closeCalls = 0;
  }
  addEventListener(name, callback) {
    const listeners = this.listeners.get(name) || [];
    listeners.push(callback);
    this.listeners.set(name, listeners);
  }
  removeEventListener(name, callback) {
    this.listeners.set(name, (this.listeners.get(name) || []).filter(item => item !== callback));
  }
  showModal() {
    this.openCalls += 1;
    if (this.throwsOnOpen) throw new Error("showModal failed");
    this.open = true;
  }
  close() {
    this.closeCalls += 1;
    this.open = false;
    this.dispatch("close");
  }
  dispatch(name) {
    const listeners = [...(this.listeners.get(name) || [])];
    for (const callback of listeners) callback({ target: this });
    this.listeners.set(name, (this.listeners.get(name) || []).filter(callback => !listeners.includes(callback)));
  }
}

function setup() {
  const body = {
    style: {
      position: "",
      top: "",
      left: "",
      right: "",
      width: "",
      overflow: "visible",
      paddingRight: "12px",
    },
    classList: new FakeClassList(),
  };
  const root = {
    style: { overflow: "auto" },
    classList: new FakeClassList(),
    clientWidth: 985,
  };
  const restored = [];
  const windowRef = {
    scrollX: 8,
    scrollY: 640,
    innerWidth: 1000,
    getComputedStyle: () => ({ paddingRight: "12px" }),
    scrollTo: (x, y) => restored.push([x, y]),
  };
  const documentRef = { body, documentElement: root };
  return { body, root, windowRef, documentRef, restored };
}

test("opening a storefront modal fixes the background and preserves the exact scroll position", () => {
  const env = setup();
  const dialog = new FakeDialog();

  assert.equal(showStorefrontModal(dialog, env), true);
  assert.equal(dialog.open, true);
  assert.equal(env.body.style.position, "fixed");
  assert.equal(env.body.style.top, "-640px");
  assert.equal(env.body.style.left, "-8px");
  assert.equal(env.body.style.overflow, "hidden");
  assert.equal(env.body.style.paddingRight, "27px");
  assert.equal(env.root.style.overflow, "hidden");
  assert.equal(env.body.classList.contains("storefront-modal-open"), true);
  assert.equal(env.root.classList.contains("storefront-modal-open"), true);
  assert.deepEqual(env.restored, []);
  assert.equal(closeStorefrontModal(dialog), true);
  assert.deepEqual(env.restored, [[8, 640]]);
});

test("closing a storefront modal restores prior inline styles, classes and scroll once", () => {
  const env = setup();
  const dialog = new FakeDialog();
  showStorefrontModal(dialog, env);

  assert.equal(closeStorefrontModal(dialog), true);
  assert.equal(dialog.open, false);
  assert.equal(env.body.style.position, "");
  assert.equal(env.body.style.top, "");
  assert.equal(env.body.style.left, "");
  assert.equal(env.body.style.right, "");
  assert.equal(env.body.style.width, "");
  assert.equal(env.body.style.overflow, "visible");
  assert.equal(env.body.style.paddingRight, "12px");
  assert.equal(env.root.style.overflow, "auto");
  assert.equal(env.body.classList.contains("storefront-modal-open"), false);
  assert.equal(env.root.classList.contains("storefront-modal-open"), false);
  assert.deepEqual(env.restored, [[8, 640]]);
  assert.equal(closeStorefrontModal(dialog), false);
  assert.deepEqual(env.restored, [[8, 640]]);
});

test("native dialog closure restores scroll after deferred focus restoration", () => {
  const env = setup();
  const scheduledFrames = [];
  env.windowRef.requestAnimationFrame = callback => {
    scheduledFrames.push(callback);
    return scheduledFrames.length;
  };
  env.windowRef.scrollTo = (x, y) => {
    env.restored.push([x, y]);
    env.windowRef.scrollX = x;
    env.windowRef.scrollY = y;
  };

  const dialog = new FakeDialog();
  showStorefrontModal(dialog, env);
  assert.equal(closeStorefrontModal(dialog), true);

  // Simulate the browser resetting scroll while it restores focus from the dialog.
  env.windowRef.scrollY = 0;
  assert.deepEqual(env.restored, []);
  assert.equal(scheduledFrames.length, 1);

  scheduledFrames.shift()();
  assert.deepEqual(env.restored, []);
  assert.equal(scheduledFrames.length, 1);

  scheduledFrames.shift()();
  assert.deepEqual(env.restored, [[8, 640]]);
  assert.equal(env.windowRef.scrollY, 640);
});

test("restores the previously focused trigger without allowing focus to move scroll", () => {
  const env = setup();
  const scheduledFrames = [];
  const focusCalls = [];
  const trigger = {
    isConnected: true,
    focus(options) { focusCalls.push(options); },
  };
  env.documentRef.activeElement = trigger;
  env.documentRef.scrollingElement = { scrollLeft: 0, scrollTop: 0 };
  env.windowRef.requestAnimationFrame = callback => {
    scheduledFrames.push(callback);
    return scheduledFrames.length;
  };
  env.windowRef.scrollTo = (x, y) => {
    env.restored.push([x, y]);
    env.windowRef.scrollX = x;
    env.windowRef.scrollY = y;
  };

  const dialog = new FakeDialog();
  showStorefrontModal(dialog, env);
  assert.equal(closeStorefrontModal(dialog), true);

  while (scheduledFrames.length) scheduledFrames.shift()();
  assert.deepEqual(focusCalls, [{ preventScroll: true }]);
  assert.deepEqual(env.restored, [[8, 640], [8, 640]]);
  assert.equal(env.documentRef.scrollingElement.scrollTop, 640);
  assert.equal(env.windowRef.scrollY, 640);
});

test("multiple public modals share one lock until the last dialog closes", () => {
  const env = setup();
  const account = new FakeDialog();
  const advisor = new FakeDialog();

  assert.equal(showStorefrontModal(account, env), true);
  assert.equal(showStorefrontModal(advisor, env), true);
  account.close();

  assert.equal(env.body.style.position, "fixed");
  assert.equal(env.root.style.overflow, "hidden");
  assert.deepEqual(env.restored, []);

  advisor.close();
  assert.equal(env.body.style.position, "");
  assert.equal(env.root.style.overflow, "auto");
  assert.deepEqual(env.restored, [[8, 640]]);
});

test("an already-open dialog cannot acquire duplicate locks", () => {
  const env = setup();
  const dialog = new FakeDialog();
  dialog.open = true;

  assert.equal(showStorefrontModal(dialog, env), false);
  assert.equal(env.body.style.position, "");
  assert.deepEqual(env.restored, []);
});

test("failed native dialog opening immediately releases its lock", () => {
  const env = setup();
  const dialog = new FakeDialog({ throwsOnOpen: true });

  assert.throws(() => showStorefrontModal(dialog, env), /showModal failed/u);
  assert.equal(env.body.style.position, "");
  assert.equal(env.root.style.overflow, "auto");
  assert.deepEqual(env.restored, [[8, 640]]);
});

test("a browser without showModal still releases the lock through the shared close helper", () => {
  const env = setup();
  const dialog = {
    open: false,
    attributes: new Set(),
    listeners: new Map(),
    addEventListener(name, callback) { this.listeners.set(name, callback); },
    removeEventListener(name) { this.listeners.delete(name); },
    setAttribute(name) { this.attributes.add(name); this.open = true; },
    removeAttribute(name) { this.attributes.delete(name); this.open = false; },
  };

  assert.equal(showStorefrontModal(dialog, env), true);
  assert.equal(dialog.attributes.has("open"), true);
  assert.equal(env.body.style.position, "fixed");
  assert.equal(closeStorefrontModal(dialog), true);
  assert.equal(dialog.attributes.has("open"), false);
  assert.equal(env.body.style.position, "");
  assert.deepEqual(env.restored, [[8, 640]]);
});
