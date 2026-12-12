import test from "node:test";
import assert from "node:assert/strict";
import {
  analyzeLightBackground,
  buildConnectedBackgroundMask,
  PRODUCT_BACKGROUND_REMOVAL,
} from "../public/assets/product-image-background-removal.js";

function rgbaImage(width, height, fill = [255, 255, 255, 255]) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let index = 0; index < width * height; index += 1) {
    data.set(fill, index * 4);
  }
  return { width, height, data };
}

function paintRect(image, left, top, width, height, color) {
  for (let y = top; y < top + height; y += 1) {
    for (let x = left; x < left + width; x += 1) {
      image.data.set(color, (y * image.width + x) * 4);
    }
  }
}

test("accepts a uniform bright perimeter as a safe candidate background", () => {
  const image = rgbaImage(24, 24);
  paintRect(image, 7, 4, 10, 16, [35, 30, 30, 255]);
  const result = analyzeLightBackground(image, image.width, image.height);
  assert.equal(result.eligible, true);
  assert.equal(result.reason, "uniform-light-background");
  assert.ok(result.uniformity >= PRODUCT_BACKGROUND_REMOVAL.minimumPerimeterMatch);
});

test("declines dark or non-uniform backgrounds instead of forcing a cutout", () => {
  const dark = rgbaImage(24, 24, [35, 35, 35, 255]);
  assert.equal(analyzeLightBackground(dark, 24, 24).eligible, false);
  const uneven = rgbaImage(24, 24);
  for (let y = 0; y < 24; y += 1) {
    uneven.data.set([130, 130, 130, 255], (y * 24) * 4);
  }
  assert.equal(analyzeLightBackground(uneven, 24, 24).eligible, false);
});

test("removes only the bright background connected to the image border", () => {
  const image = rgbaImage(15, 15);
  paintRect(image, 4, 3, 7, 9, [30, 25, 25, 255]);
  // An isolated white label/surface inside the dark object must remain opaque.
  paintRect(image, 6, 6, 3, 2, [250, 250, 250, 255]);
  const { mask, coverage } = buildConnectedBackgroundMask(image, 15, 15, [255, 255, 255]);
  assert.ok(coverage > 0.5);
  assert.equal(mask[0], 1);
  assert.equal(mask[7 * 15 + 7], 0);
  assert.equal(mask[4 * 15 + 5], 0);
});

test("rejects malformed pixel buffers", () => {
  assert.throws(() => buildConnectedBackgroundMask({ data: [] }, 4, 4, [255, 255, 255]), /valid RGBA/u);
});
