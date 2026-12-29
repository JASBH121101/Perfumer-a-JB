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
  let fetchCount = 0;
  const result = await applyProductImageFraming(image, {
    frameElement,
    fetcher: async () => { fetchCount += 1; return response; },
    analyze: async decodedImage => {
      analysisSource = decodedImage;
      return { canAutoFrame: true, contentBounds: { left: .3, top: .1, right: .7, bottom: .9 } };
    },
    frameCalculator: () => ({
      mode: "subject", zoom: 1.35, leftPercent: -4.2, topPercent: -18.5, reason: "safe-subject-fill",
    }),
  });
  assert.equal(result.mode, "subject");
  assert.equal(analysisSource, image);
  assert.equal(fetchCount, 0, "image framing must not download the same URL a second time");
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

test("keeps the original photo and contain fallback without a second network request", async () => {
  const image = fakeImage();
  const originalSource = image.src;
  let fetchCount = 0;
  const result = await applyProductImageFraming(image, {
    frameElement: fakeFrame(),
    fetcher: async () => { fetchCount += 1; throw new Error("should not fetch"); },
    analyze: async () => { throw new Error("analysis unavailable"); },
  });
  assert.equal(result.mode, "contain");
  assert.equal(result.reason, "image-framing-fallback");
  assert.equal(fetchCount, 0);
  assert.equal(image.src, originalSource);
  assert.equal(image.classList.contains("is-subject-framed"), false);
});

test("frames only images explicitly marked by a rendered catalog/gallery", async () => {
  const image = fakeImage();
  const listeners = {};
  image.complete = false;
  image.naturalWidth = 0;
  image.addEventListener = (name, callback) => { listeners[name] = callback; };
  image.parentElement = fakeFrame();
  const visualFrame = fakeFrame();
  image.closest = selector => {
    assert.equal(selector, ".product-visual");
    return visualFrame;
  };
  const root = { querySelectorAll: selector => {
    assert.equal(selector, "img[data-product-image-frame]");
    return [image];
  } };
  const pending = frameProductImages(root);
  assert.ok(pending instanceof Promise, "framing returns a promise that export flows can await");
  assert.equal(typeof listeners.load, "function");
  assert.equal(typeof listeners.error, "function");
  listeners.load();
  const result = await pending;
  assert.equal(result.length, 1);
  assert.equal(result[0].mode, "contain");
  assert.equal(image.style.transform, "");
  assert.equal(visualFrame.style.overflow, undefined, "uncertain photos stay fully contained in the actual card media box");
});

test("subject framing targets the visible product card instead of its inline picture wrapper", async () => {
  const image = fakeImage();
  const pictureFrame = fakeFrame();
  const visualFrame = fakeFrame();
  image.parentElement = pictureFrame;
  image.closest = selector => selector === ".product-visual" ? visualFrame : null;
  const root = { querySelectorAll: () => [image] };
  const result = await frameProductImages(root, {
    analyze: async () => ({ canAutoFrame: true, contentBounds: { left: .3, top: .1, right: .7, bottom: .9 } }),
    frameCalculator: () => ({ mode: "subject", zoom: 1.35, leftPercent: -4.2, topPercent: -18.5, reason: "safe-subject-fill" }),
  });
  assert.equal(result[0].mode, "subject");
  assert.equal(visualFrame.style.position, "relative");
  assert.equal(visualFrame.style.overflow, "hidden");
  assert.equal(pictureFrame.style.position, undefined);
  assert.equal(image.style.transform, "scale(1.35)");
});

test("Admin editor and public catalog both invoke the shared framing helper", async () => {
  const { readFileSync } = await import("node:fs");
  const admin = readFileSync(new URL("../public/assets/admin-v2.js", import.meta.url), "utf8");
  const storefront = readFileSync(new URL("../public/assets/store.js", import.meta.url), "utf8");
  const productDetailPage = readFileSync(new URL("../public/assets/product-detail-page.mjs", import.meta.url), "utf8");
  const commercialUi = readFileSync(new URL("../public/assets/catalog-commercial-ui.mjs", import.meta.url), "utf8");
  const styles = readFileSync(new URL("../public/assets/styles.css", import.meta.url), "utf8");
  const adminHtml = readFileSync(new URL("../public/admin/index.html", import.meta.url), "utf8");
  const storeHtml = readFileSync(new URL("../public/index.html", import.meta.url), "utf8");

  assert.ok(admin.includes("product-image-framing-ui.js?v=20261213-centered-subject-normalization-v1"));
  assert.ok(admin.includes("frameAdminProductImage(image,visual,{maxZoom:1})"), "the Admin review keeps the entire source image visible while editing");
  assert.ok(admin.includes("card.append(visual);"));
  assert.ok(admin.includes("if(comparison)card.append(comparison);"));
  assert.ok(admin.includes("card.append(badge,caption,roleLabel,progress,controls);"));
  assert.ok(storefront.includes('import { frameProductImages } from "./product-image-framing-ui.js?v=20261214-card-frame-container-v1";'));
  assert.ok(storefront.includes('import { initializeProductImageLightbox } from "./product-image-lightbox.mjs?v=20261228-fullscreen-zoom-controls-v2";'));
  assert.ok(storefront.includes("initializeProductImageLightbox({ root: $(\"#catalogo\") })"));
  assert.ok(storefront.includes("initializeProductImageLightbox({ root: $(\"#product-detail\") })"));
  assert.ok(storefront.includes("dataset.imagePreview"));
  assert.ok(storefront.includes("frameProductImages(targetGrid)"));
  assert.ok(storefront.includes("dataset.productImageFrame"));
  assert.ok(productDetailPage.includes("detail-image-frame"));
  assert.ok(productDetailPage.includes("data-image-preview"));
  assert.ok(productDetailPage.includes('previewButton.setAttribute("data-image-preview", images[index])'));
  assert.doesNotMatch(commercialUi, /frameProductImages|openPublicCatalogPdf|catalog-pdf\.js/u, "public commercial UI must not contain PDF generation or its image-processing pipeline");
  assert.match(storefront, /frameProductImages\(targetGrid\)/u, "public product cards and commercial-line grids continue using the shared image-framing helper");
  assert.match(adminHtml, /id="export-pdf"[^>]*>Generar PDF/u, "PDF generation remains available in Admin");
  assert.ok(productDetailPage.includes("detail-gallery-single"));
  assert.ok(productDetailPage.includes('frameProductImages($("#product-detail"))'));
  assert.ok(styles.includes(".product-image-card-visual>img"));
  assert.match(storeHtml, /catalog-sharing\.css\?v=\d{8}-[a-z0-9-]+/u);
  assert.ok(adminHtml.includes("catalog-sharing.css?v=20261205-availability-and-viewer-v1&lightbox-gestures=20261214-v1"));
  assert.ok(styles.includes(".detail-image-frame>img"));
  assert.ok(styles.includes(".product-visual img.is-subject-framed"));
  const sharingStyles = readFileSync(new URL("../public/assets/catalog-sharing.css", import.meta.url), "utf8");
  assert.ok(sharingStyles.includes(".product-image-lightbox:not([hidden])"));
  assert.ok(sharingStyles.includes(".product-image-frame>img"));
  assert.ok(adminHtml.includes("admin-v2.js?v=20261228-customer-codes-reminders-v1"));
  assert.ok(storeHtml.includes("store.js?v=20261228-carousel-pause-fullscreen-zoom-v3"));
  assert.ok(storefront.includes('import { initializeCatalogCommercialUI } from "./catalog-commercial-ui.mjs?v=20261215-product-detail-order-layer-v1";'));
  assert.doesNotMatch(commercialUi, /catalog-pdf\.js/u, "public storefront must not load the PDF generator");
});


test("public storefront invalidates cached CSS, app entrypoint and gesture lightbox module", async () => {
  const { readFileSync } = await import("node:fs");
  const storeHtml = readFileSync(new URL("../public/index.html", import.meta.url), "utf8");
  const adminHtml = readFileSync(new URL("../public/admin/index.html", import.meta.url), "utf8");
  const storefront = readFileSync(new URL("../public/assets/store.js", import.meta.url), "utf8");
  assert.ok(storeHtml.includes("catalog-sharing.css?v=20261228-lightbox-zoom-controls-v2"));
  assert.ok(storeHtml.includes("store.js?v=20261228-carousel-pause-fullscreen-zoom-v3"));
  assert.ok(storefront.includes("product-image-lightbox.mjs?v=20261228-fullscreen-zoom-controls-v2"));
  assert.ok(adminHtml.includes("catalog-sharing.css?v=20261205-availability-and-viewer-v1&lightbox-gestures=20261214-v1"));
});


test("lightbox double tap toggles zoom both ways and ignores pan gestures", async () => {
  const { readFileSync } = await import("node:fs");
  const lightbox = readFileSync(new URL("../public/assets/product-image-lightbox.mjs", import.meta.url), "utf8");
  assert.match(lightbox, /const wasTap = pointers\.size === 1 && !pointerMoved\.has\(event\.pointerId\)/u,
    "a tap while zoomed must remain eligible to toggle back to 1x");
  assert.match(lightbox, /setZoom\(scale > 1 \? 1 : 2\.5, point\.x, point\.y\)/u,
    "the second tap must zoom in or return an already zoomed image to 1x");
  assert.match(lightbox, /if \(distance\(previous, current\) > 8\) pointerMoved\.add\(event\.pointerId\)/u,
    "dragging to pan must not be mistaken for a tap");
  assert.match(lightbox, /pointerMoved\.clear\(\)/u, "closing or resetting the viewer clears stale pointer movement state");
});
