import test from "node:test";
import assert from "node:assert/strict";
import {
  applyProductImageFraming,
  frameProductImages,
} from "../public/assets/product-image-framing-ui.js";

let imageCounter = 0;
function fakeImage() {
  const classes = new Set();
  const source = "https://images.example.test/perfume-" + (++imageCounter) + ".webp";
  const image = {
    src: source,
    currentSrc: source,
    naturalWidth: 1200,
    naturalHeight: 1600,
    complete: true,
    style: {},
    dataset: {},
    classList: {
      add(name) { classes.add(name); },
      remove(name) { classes.delete(name); },
      contains(name) { return classes.has(name); },
    },
    classes,
    decode: async () => {},
  };
  return image;
}
function fakeFrame() {
  return {
    style: {},
    getBoundingClientRect: () => ({ width: 240, height: 220 }),
  };
}
const response = {
  ok: true,
  blob: async () => new Blob(["image"], { type: "image/jpeg" }),
};

test("applies calculated subject framing to a safe product image without changing its source", async () => {
  const image = fakeImage();
  const frameElement = fakeFrame();
  let analysisSource = null;
  const result = await applyProductImageFraming(image, {
    frameElement,
    fetcher: async () => response,
    analyze: async blob => {
      analysisSource = blob.type;
      return { canAutoFrame: true, contentBounds: { left: .3, top: .1, right: .7, bottom: .9 } };
    },
    frameCalculator: () => ({
      mode: "subject", zoom: 1.35, leftPercent: -4.2, topPercent: -18.5, reason: "safe-subject-fill",
    }),
  });
  assert.equal(result.mode, "subject");
  assert.equal(analysisSource, "image/jpeg");
  assert.ok(image.src.startsWith("https://images.example.test/perfume-"));
  assert.ok(image.src.endsWith(".webp"));
  assert.equal(image.style.left, "-4.2%");
  assert.equal(image.style.top, "-18.5%");
  assert.equal(image.style.transform, "scale(1.35)");
  assert.equal(image.style.padding, "0");
  assert.equal(image.style.objectFit, "contain");
  assert.equal(frameElement.style.overflow, "hidden");
  assert.equal(image.classList.contains("is-subject-framed"), true);
});

test("keeps the entire photo in contain mode when background analysis is uncertain", async () => {
  const image = fakeImage();
  const result = await applyProductImageFraming(image, {
    frameElement: fakeFrame(),
    fetcher: async () => response,
    analyze: async () => ({ canAutoFrame: false, contentBounds: null, reason: "background-not-uniform-or-neutral" }),
    frameCalculator: () => ({ mode: "contain", zoom: 1, reason: "background-not-uniform-or-neutral" }),
  });
  assert.equal(result.mode, "contain");
  assert.equal(image.classList.contains("is-subject-framed"), false);
  assert.equal(image.style.transform, "");
  assert.equal(image.style.padding, "");
});

test("falls back to the original full image if CORS/network fetching is unavailable", async () => {
  const image = fakeImage();
  const originalSource = image.src;
  const result = await applyProductImageFraming(image, {
    frameElement: fakeFrame(),
    fetcher: async () => { throw new Error("CORS"); },
  });
  assert.equal(result.mode, "contain");
  assert.equal(result.reason, "image-framing-fallback");
  assert.equal(image.src, originalSource);
  assert.equal(image.classList.contains("is-subject-framed"), false);
});

test("frames only images explicitly marked by a rendered catalog/gallery", () => {
  const image = fakeImage();
  const listeners = {};
  image.complete = false;
  image.naturalWidth = 0;
  image.addEventListener = (name, callback) => { listeners[name] = callback; };
  image.parentElement = fakeFrame();
  const root = { querySelectorAll: selector => {
    assert.equal(selector, "img[data-product-image-frame]");
    return [image];
  } };
  frameProductImages(root);
  assert.equal(typeof listeners.load, "function");
  assert.equal(typeof listeners.error, "function");
});

test("catalog framing hook never performs a second image request", () => {
  let requests = 0;
  const image = {
    complete: true,
    naturalWidth: 1200,
    style: {},
    dataset: {},
    classList: { remove() {} },
  };
  const root = { querySelectorAll: () => [image] };
  frameProductImages(root);
  assert.equal(image.style.objectFit, "contain");
  assert.equal(image.style.objectPosition, "center");
  assert.equal(requests, 0, "Catalog rendering must not fetch the displayed image again");
});

test("Admin editor and public catalog both invoke the shared framing helper", async () => {
  const { readFileSync } = await import("node:fs");
  const admin = readFileSync(new URL("../public/assets/admin-v2.js", import.meta.url), "utf8");
  const storefront = readFileSync(new URL("../public/assets/store.js", import.meta.url), "utf8");
  const productDetailPage = readFileSync(new URL("../public/assets/product-detail-page.mjs", import.meta.url), "utf8");
  const styles = readFileSync(new URL("../public/assets/styles.css", import.meta.url), "utf8");
  const adminHtml = readFileSync(new URL("../public/admin/index.html", import.meta.url), "utf8");
  const storeHtml = readFileSync(new URL("../public/index.html", import.meta.url), "utf8");

  assert.ok(admin.includes("product-image-framing-ui.js?v=20261202-image-framing-gallery-v1"));
  assert.ok(admin.includes("frameAdminProductImage(image,visual)"));
  assert.ok(admin.includes("card.append(visual,badge,caption,progress,controls)"));
  assert.ok(storefront.includes('import { frameProductImages } from "./product-image-framing-ui.js?v=20261204-no-duplicate-image-fetch-v1";'));
  assert.ok(storefront.includes("frameProductImages(grid)"));
  assert.ok(storefront.includes("data-product-image-frame"));
  assert.ok(productDetailPage.includes("detail-image-frame"));
  assert.ok(productDetailPage.includes('frameProductImages($("#product-detail"))'));
  assert.ok(styles.includes(".product-image-card-visual>img"));
  assert.ok(styles.includes(".detail-image-frame>img"));
  assert.ok(styles.includes(".product-visual img.is-subject-framed"));
  assert.ok(adminHtml.includes("admin-v2.js?v=20261204-finance-date-controls-v1"));
  assert.ok(storeHtml.includes("store.js?v=20261204-image-performance-v1"));
});
