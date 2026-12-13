import test from "node:test";
import assert from "node:assert/strict";
import {
  analyzeProductImage,
  analyzeProductImagePixels,
  calculateProductImageFrame,
  PRODUCT_IMAGE_FRAMING,
} from "../public/assets/product-image-framing.js";

function rgbaImage(width, height, color = [255, 255, 255, 255]) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i += 1) data.set(color, i * 4);
  return data;
}
function paintRect(data, width, x1, y1, x2, y2, color) {
  for (let y = y1; y < y2; y += 1) {
    for (let x = x1; x < x2; x += 1) data.set(color, (y * width + x) * 4);
  }
}

test("detects a centered product on a clean white background and returns safe subject bounds", () => {
  const width = 160, height = 200;
  const data = rgbaImage(width, height);
  paintRect(data, width, 54, 28, 106, 174, [28, 24, 20, 255]);
  const analysis = analyzeProductImagePixels({ width, height, data });
  assert.equal(analysis.backgroundType, "uniform-light");
  assert.equal(analysis.canAutoFrame, true);
  assert.equal(analysis.strategy, "subject");
  assert.ok(analysis.contentBounds.left < 54 / width);
  assert.ok(analysis.contentBounds.right > 106 / width);
  assert.ok(analysis.contentBounds.top < 28 / height);
  assert.ok(analysis.contentBounds.bottom > 174 / height);
});

test("detects product bottles against a clean mid-tone grey photographic background", () => {
  const width = 160, height = 200;
  const data = rgbaImage(width, height, [138, 137, 135, 255]);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const shade = 134 + ((x * 3 + y * 5) % 9);
      data.set([shade, shade - 1, shade - 2, 255], (y * width + x) * 4);
    }
  }
  paintRect(data, width, 54, 28, 106, 174, [24, 21, 18, 255]);
  const analysis = analyzeProductImagePixels({ width, height, data });
  assert.equal(analysis.backgroundType, "uniform-neutral");
  assert.equal(analysis.canAutoFrame, true);
  assert.equal(analysis.strategy, "subject");
  assert.match(analysis.reason, /uniform-neutral-subject-bounds/u);
  assert.ok(analysis.contentBounds.left < 54 / width);
  assert.ok(analysis.contentBounds.right > 106 / width);
  assert.ok(analysis.contentBounds.top < 28 / height);
  assert.ok(analysis.contentBounds.bottom > 174 / height);
});

test("detects transparent product cutouts without treating transparent pixels as content", () => {
  const width = 160, height = 200;
  const data = rgbaImage(width, height, [255, 255, 255, 0]);
  paintRect(data, width, 48, 24, 112, 180, [178, 122, 34, 255]);
  const analysis = analyzeProductImagePixels({ width, height, data });
  assert.equal(analysis.backgroundType, "transparent");
  assert.equal(analysis.canAutoFrame, true);
  assert.equal(analysis.reason, "transparent-subject-bounds");
});

test("does not auto-crop textured or non-neutral photographic backgrounds", () => {
  const width = 160, height = 200;
  const data = rgbaImage(width, height);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const shade = 180 + ((x * 7 + y * 11) % 65);
      data.set([shade, shade - 18, shade - 35, 255], (y * width + x) * 4);
    }
  }
  paintRect(data, width, 58, 40, 102, 165, [22, 19, 16, 255]);
  const analysis = analyzeProductImagePixels({ width, height, data });
  assert.equal(analysis.canAutoFrame, false);
  assert.equal(analysis.strategy, "contain");
  assert.equal(analysis.reason, "background-not-uniform-or-neutral");
});

test("keeps full-frame photos and blank images in contain mode", () => {
  const width = 160, height = 200;
  const blank = analyzeProductImagePixels({ width, height, data: rgbaImage(width, height) });
  assert.equal(blank.canAutoFrame, false);
  assert.equal(blank.strategy, "contain");
  const tight = rgbaImage(width, height);
  paintRect(tight, width, 5, 5, 155, 195, [30, 25, 18, 255]);
  const full = analyzeProductImagePixels({ width, height, data: tight });
  assert.equal(full.canAutoFrame, false);
  assert.equal(full.strategy, "contain");
});

test("calculates a safe zoom and centers the complete detected subject in the target frame", () => {
  const analysis = {
    canAutoFrame: true,
    contentBounds: { left: 0.30, top: 0.16, right: 0.70, bottom: 0.86 },
    reason: "uniform-light-subject-bounds",
  };
  const frame = calculateProductImageFrame({
    analysis, sourceWidth: 1200, sourceHeight: 1600, frameAspectRatio: 1,
  });
  assert.equal(frame.mode, "subject");
  assert.ok(frame.zoom > 1);
  assert.ok(frame.zoom <= PRODUCT_IMAGE_FRAMING.maxZoom);
  assert.ok(Number.isFinite(frame.leftPercent));
  assert.ok(Number.isFinite(frame.topPercent));
  const baseHeight = 1;
  const top = frame.topPercent / 100 +
    frame.heightPercent / 100 * (analysis.contentBounds.top * baseHeight);
  const bottom = frame.topPercent / 100 +
    frame.heightPercent / 100 * (analysis.contentBounds.bottom * baseHeight);
  assert.ok(top >= PRODUCT_IMAGE_FRAMING.safeMargin - 0.01);
  assert.ok(bottom <= 1 - PRODUCT_IMAGE_FRAMING.safeMargin + 0.01);
  assert.equal(PRODUCT_IMAGE_FRAMING.safeMargin, 0.025, "subject framing leaves a slim protective edge around the bottle");
});

test("preserves contain mode for uncertain images and low-resolution sources", () => {
  const fallback = calculateProductImageFrame({
    analysis: { canAutoFrame: false, contentBounds: null, reason: "background-not-uniform-or-neutral" },
    sourceWidth: 1800, sourceHeight: 2400,
  });
  assert.equal(fallback.mode, "contain");
  assert.equal(fallback.zoom, 1);
  const lowResolution = calculateProductImageFrame({
    analysis: {
      canAutoFrame: true,
      contentBounds: { left: 0.25, top: 0.2, right: 0.75, bottom: 0.8 },
      reason: "uniform-light-subject-bounds",
    },
    sourceWidth: 420, sourceHeight: 620,
  });
  assert.equal(lowResolution.mode, "contain");
  assert.equal(lowResolution.reason, "source-resolution-too-low");
});

test("browser analysis downsamples safely and always closes the bitmap", async () => {
  const bitmap = { width: 1600, height: 2000, closed: false, close() { this.closed = true; } };
  let canvasSize = null;
  const result = await analyzeProductImage({ type: "image/jpeg" }, {
    createBitmap: async () => bitmap,
    canvasFactory(width, height) {
      canvasSize = { width, height };
      return {
        getContext() {
          return {
            drawImage() {},
            getImageData() {
              const data = rgbaImage(width, height);
              paintRect(data, width, 90, 60, 166, 220, [25, 25, 25, 255]);
              return { data };
            },
          };
        },
      };
    },
  });
  assert.equal(result.canAutoFrame, true);
  assert.deepEqual(canvasSize, { width: 205, height: 256 });
  assert.equal(bitmap.closed, true);
});


test("normalizes a centered bottle on a smooth colored studio gradient without cropping it", () => {
  const width = 192, height = 256;
  const data = rgbaImage(width, height, [12, 24, 36, 255]);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const dx = (x - width / 2) / width;
      const dy = (y - height * 0.43) / height;
      const glow = Math.max(0, 1 - Math.sqrt(dx * dx * 2 + dy * dy * 1.5));
      const offset = (y * width + x) * 4;
      data[offset] = Math.round(10 + glow * 34);
      data[offset + 1] = Math.round(18 + glow * 48);
      data[offset + 2] = Math.round(28 + glow * 62);
    }
  }
  paintRect(data, width, 65, 14, 127, 62, [196, 151, 65, 255]);
  paintRect(data, width, 59, 58, 133, 231, [91, 151, 213, 255]);
  paintRect(data, width, 62, 62, 130, 224, [154, 199, 240, 255]);
  const analysis = analyzeProductImagePixels({ width, height, data });
  assert.equal(analysis.backgroundType, "complex-centered-subject");
  assert.equal(analysis.canAutoFrame, true);
  assert.equal(analysis.reason, "centered-subject-contrast");
  const frame = calculateProductImageFrame({
    analysis, sourceWidth: 900, sourceHeight: 1200, frameAspectRatio: 0.75,
  });
  assert.equal(frame.mode, "subject");
  assert.ok(frame.zoom > 1.05);
  assert.ok(frame.zoom < 1.3);
  assert.ok(Number.isFinite(frame.leftPercent));
  assert.ok(Number.isFinite(frame.topPercent));
});

test("analysis failures fall back to contain instead of inventing a crop", async () => {
  const missing = await analyzeProductImage(null, { createBitmap: null });
  assert.equal(missing.strategy, "contain");
  assert.equal(missing.canAutoFrame, false);
  const failed = await analyzeProductImage({}, { createBitmap: async () => { throw new Error("decode failed"); } });
  assert.equal(failed.strategy, "contain");
  assert.equal(failed.reason, "image-analysis-failed");
});

test("invalid pixel buffers are rejected", () => {
  assert.throws(() => analyzeProductImagePixels({ width: 1, height: 1, data: new Uint8Array(4) }), /píxeles RGBA válidos/u);
});
