import test from "node:test";
import assert from "node:assert/strict";
import {
  analyzeLightBackground,
  buildConnectedBackgroundMask,
  PRODUCT_BACKGROUND_REMOVAL,
  analyzeForegroundComponents,
  removeProductImageBackground,
  refineConnectedBackgroundEdge,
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

function whiteCreamPerfumeImage() {
  const image = rgbaImage(80, 100, [255, 255, 255, 255]);
  paintRect(image, 0, 0, 80, 18, [242, 235, 221, 255]);
  paintRect(image, 0, 82, 80, 18, [242, 235, 221, 255]);

  // A pale cap, gold neck and light bottle on a two-tone white/cream matte.
  // Dark contour details model the fine edge/shadow visible around real glass.
  paintRect(image, 31, 15, 18, 24, [140, 108, 35, 255]);
  paintRect(image, 33, 17, 14, 20, [246, 234, 216, 255]);
  paintRect(image, 33, 22, 14, 1, [218, 204, 178, 255]);
  paintRect(image, 33, 29, 14, 1, [218, 204, 178, 255]);
  paintRect(image, 37, 37, 6, 8, [185, 157, 85, 255]);
  paintRect(image, 24, 44, 32, 42, [173, 143, 62, 255]);
  paintRect(image, 26, 46, 28, 38, [239, 213, 133, 255]);
  paintRect(image, 26, 82, 28, 7, [196, 176, 116, 255]);
  paintRect(image, 35, 56, 10, 14, [90, 8, 28, 255]);
  return image;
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


test("accepts a single connected perfume silhouette after removing the outer matte", () => {
  const image = rgbaImage(40, 40);
  paintRect(image, 11, 5, 18, 30, [38, 34, 32, 255]);
  paintRect(image, 16, 9, 8, 5, [248, 246, 240, 255]);
  const { mask } = buildConnectedBackgroundMask(image, 40, 40, [255, 255, 255]);
  const result = analyzeForegroundComponents(image, 40, 40, mask);
  assert.equal(result.safe, true);
  assert.equal(result.componentCount, 1);
});

test("rejects a cutout that leaves a detached cap fragment instead of a continuous bottle", () => {
  const image = rgbaImage(40, 40);
  paintRect(image, 11, 17, 18, 19, [38, 34, 32, 255]);
  paintRect(image, 16, 6, 8, 7, [70, 65, 60, 255]);
  const { mask } = buildConnectedBackgroundMask(image, 40, 40, [255, 255, 255]);
  const result = analyzeForegroundComponents(image, 40, 40, mask);
  assert.equal(result.safe, false);
  assert.equal(result.reason, "foreground-fragmented");
  assert.equal(result.componentCount, 2);
});


test("accepts a bright perimeter that combines warm cream bands and a white center", () => {
  const image = whiteCreamPerfumeImage();
  const result = analyzeLightBackground(image, image.width, image.height);
  assert.equal(result.eligible, true);
  assert.equal(result.reason, "uniform-light-background");
  assert.ok(result.standardDeviation < 24);
});

test("removes a two-tone white/cream background without erasing the pale cap, bottle or label", async () => {
  const image = whiteCreamPerfumeImage();
  let processedImage = null;
  const canvas = {
    getContext() {
      return {
        drawImage() {},
        getImageData() { return image; },
        putImageData(value) { processedImage = value; },
      };
    },
    toBlob(callback, type) {
      callback(new Blob([
        type === "image/png"
          ? new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
          : new Uint8Array([0x52, 0x49, 0x46, 0x46, 0x04, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50])
      ], { type }));
    },
  };
  class PreviewFile {
    constructor(parts, name, options) {
      this.name = name;
      this.type = options.type;
      this.size = parts.reduce((total, part) => total + part.size, 0);
    }
  }

  const result = await removeProductImageBackground(
    { type: "image/jpeg", size: 128, name: "frasco-blanco-crema.jpg" },
    {
      createBitmap: async () => ({ width: image.width, height: image.height, close() {} }),
      canvasFactory: () => canvas,
      FileConstructor: PreviewFile,
    },
  );

  assert.equal(result.eligible, true);
  assert.ok(result.coverage > PRODUCT_BACKGROUND_REMOVAL.minimumBackgroundCoverage);
  assert.ok(result.coverage < PRODUCT_BACKGROUND_REMOVAL.maximumBackgroundCoverage);
  assert.ok(processedImage);
  const alphaAt = (x, y) => processedImage.data[(y * image.width + x) * 4 + 3];
  assert.equal(alphaAt(5, 5), 0, "warm-cream border becomes transparent");
  assert.equal(alphaAt(5, 50), 0, "white center becomes transparent");
  assert.equal(alphaAt(5, 95), 0, "lower cream border becomes transparent");
  assert.equal(alphaAt(40, 25), 255, "the pale cap remains opaque");
  assert.equal(alphaAt(30, 62), 255, "the pale bottle remains opaque");
  assert.equal(alphaAt(40, 62), 255, "the label area remains in the bottle silhouette");
});

test("accepts a centered cap separated from the bottle by a hairline gap", () => {
  const image = rgbaImage(40, 40, [0, 0, 0, 0]);
  paintRect(image, 11, 16, 18, 20, [38, 34, 32, 255]);
  paintRect(image, 16, 6, 8, 7, [70, 65, 60, 255]);
  const result = analyzeForegroundComponents(image, 40, 40, new Uint8Array(40 * 40));
  assert.equal(result.safe, true);
  assert.equal(result.reason, "coherent-bottle-with-attached-detail");
  assert.equal(result.componentCount, 2);
  assert.equal(result.attachedDetails, 1);
});


test("accepts an aligned cap whose bounds touch the bottle body at one row", () => {
  const image = rgbaImage(40, 40, [0, 0, 0, 0]);
  paintRect(image, 11, 17, 18, 19, [38, 34, 32, 255]);
  // Keep the cap and body as separate components, but make their bounding
  // boxes touch on one row as happens with the pale cap in the catalog photo.
  for (let y = 17; y <= 18; y += 1) {
    for (let x = 15; x <= 24; x += 1) {
      image.data[(y * 40 + x) * 4 + 3] = 0;
    }
  }
  paintRect(image, 17, 8, 6, 10, [70, 65, 60, 255]);
  const result = analyzeForegroundComponents(image, 40, 40, new Uint8Array(40 * 40));
  assert.equal(result.safe, true);
  assert.equal(result.reason, "coherent-bottle-with-attached-detail");
  assert.equal(result.componentCount, 2);
});

test("rejects malformed pixel buffers", () => {
  assert.throws(() => buildConnectedBackgroundMask({ data: [] }, 4, 4, [255, 255, 255]), /valid RGBA/u);
});
test("preserves bright reflective details that touch the outside matte only diagonally", () => {
  const image = rgbaImage(9, 9);
  paintRect(image, 1, 1, 5, 5, [32, 32, 34, 255]);
  // A thin chain of silver highlights is only diagonally connected to the
  // outer light matte. Four-neighbour connectivity must keep it as product.
  for (const [x, y] of [[1, 1], [2, 2], [3, 3]]) {
    image.data.set([245, 245, 243, 255], (y * 9 + x) * 4);
  }
  // Block cardinal paths from the diagonal chain to the image perimeter.
  image.data.set([32, 32, 34, 255], (0 * 9 + 1) * 4);
  image.data.set([32, 32, 34, 255], (1 * 9 + 0) * 4);

  const { mask } = buildConnectedBackgroundMask(image, 9, 9, [255, 255, 255]);
  assert.equal(mask[0], 1, "outer background remains removable");
  assert.equal(mask[1 * 9 + 1], 0, "the first metallic reflection remains opaque");
  assert.equal(mask[2 * 9 + 2], 0, "the diagonal highlight chain remains opaque");
  assert.equal(mask[3 * 9 + 3], 0, "the interior bright detail remains opaque");
});



test("creates a lossless transparent PNG at source resolution while keeping isolated light product details opaque", async () => {
  const image = rgbaImage(15, 15);
  paintRect(image, 4, 3, 7, 9, [30, 25, 25, 255]);
  paintRect(image, 6, 6, 3, 2, [250, 250, 250, 255]);
  let processedImage = null;

  const canvas = {
    getContext() {
      return {
        drawImage() {},
        getImageData() { return image; },
        putImageData(value) { processedImage = value; },
      };
    },
    toBlob(callback, type) {
      const bytes = type === "image/png"
        ? new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
        : new Uint8Array([0x52, 0x49, 0x46, 0x46, 0x04, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50]);
      callback(new Blob([bytes], { type }));
    },
  };
  class PreviewFile {
    constructor(parts, name, options) {
      this.name = name;
      this.type = options.type;
      this.size = parts.reduce((total, part) => total + part.size, 0);
    }
  }

  const result = await removeProductImageBackground(
    { type: "image/jpeg", size: 128, name: "frasco.jpg" },
    {
      createBitmap: async () => ({ width: 15, height: 15, close() {} }),
      canvasFactory: () => canvas,
      FileConstructor: PreviewFile,
    },
  );

  assert.equal(result.eligible, true);
  assert.equal(result.file.name, "frasco-sin-fondo.png");
  assert.equal(result.file.type, "image/png");
  assert.equal(result.width, 15);
  assert.equal(result.height, 15);
  assert.equal(result.scaled, false);
  assert.equal(result.outputFormat, "png");
  assert.ok(processedImage);
  assert.equal(processedImage.data[3], 0, "the border-connected background becomes transparent");
  assert.equal(processedImage.data[(5 * 15 + 5) * 4 + 3], 255, "the bottle body remains opaque");
  assert.equal(processedImage.data[(6 * 15 + 7) * 4 + 3], 255, "an isolated bright label remains opaque");
});



test("preserves normal source dimensions instead of reducing product photographs to 1200 px", async () => {
  const image = rgbaImage(1800, 2000);
  paintRect(image, 650, 450, 500, 1100, [30, 25, 25, 255]);
  let canvasSize = null;
  const canvas = {
    getContext() {
      return {
        drawImage() {},
        getImageData() { return image; },
        putImageData() {},
      };
    },
    toBlob(callback, type) {
      const bytes = type === "image/png"
        ? new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
        : new Uint8Array([0x52, 0x49, 0x46, 0x46, 0x04, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50]);
      callback(new Blob([bytes], { type }));
    },
  };
  class PreviewFile {
    constructor(parts, name, options) {
      this.name = name;
      this.type = options.type;
      this.size = parts.reduce((total, part) => total + part.size, 0);
    }
  }
  const result = await removeProductImageBackground(
    { type: "image/jpeg", size: 1800, name: "frasco.jpg" },
    {
      createBitmap: async () => ({ width: 1800, height: 2000, close() {} }),
      canvasFactory: (width, height) => { canvasSize = { width, height }; return canvas; },
      FileConstructor: PreviewFile,
    },
  );
  assert.equal(result.eligible, true);
  assert.deepEqual(canvasSize, { width: 1800, height: 2000 });
  assert.equal(result.width, 1800);
  assert.equal(result.height, 2000);
  assert.equal(result.scaled, false);
});

test("falls back to near-lossless WebP when the PNG derivative exceeds the storage limit", async () => {
  const image = rgbaImage(15, 15);
  paintRect(image, 4, 3, 7, 9, [30, 25, 25, 255]);
  const qualities = [];
  const canvas = {
    getContext() {
      return {
        drawImage() {},
        getImageData() { return image; },
        putImageData() {},
      };
    },
    toBlob(callback, type, quality) {
      if (type === "image/png") {
        callback(new Blob([new Uint8Array(PRODUCT_BACKGROUND_REMOVAL.maxOutputBytes + 1)], { type }));
      } else {
        qualities.push(quality);
        callback(new Blob([new Uint8Array([0x52, 0x49, 0x46, 0x46, 0x04, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50])], { type }));
      }
    },
  };
  class PreviewFile {
    constructor(parts, name, options) {
      this.name = name;
      this.type = options.type;
      this.size = parts.reduce((total, part) => total + part.size, 0);
    }
  }
  const result = await removeProductImageBackground(
    { type: "image/jpeg", size: 128, name: "frasco.jpg" },
    {
      createBitmap: async () => ({ width: 15, height: 15, close() {} }),
      canvasFactory: () => canvas,
      FileConstructor: PreviewFile,
    },
  );
  assert.equal(result.eligible, true);
  assert.equal(result.file.name, "frasco-sin-fondo.webp");
  assert.equal(result.file.type, "image/webp");
  assert.equal(result.outputFormat, "webp");
  assert.equal(qualities[0], 1, "WebP fallback starts at maximum encoder quality");
});


test("decontaminates a white matte from semi-transparent bottle edges before studio compositing", () => {
  const image = rgbaImage(15, 15);
  paintRect(image, 5, 3, 6, 9, [40, 35, 30, 255]);
  // Simulate an anti-aliased edge pixel captured against white: 50% bottle,
  // 50% white background. It must become the original bottle color with alpha.
  image.data.set([148,145,143,255], (7 * 15 + 4) * 4);
  const { mask } = buildConnectedBackgroundMask(image,15,15,[255,255,255]);
  const result = refineConnectedBackgroundEdge(image,15,15,mask,[255,255,255]);

  const edge = (7 * 15 + 4) * 4;
  assert.ok(result.refinedPixels > 0);
  assert.ok(image.data[edge + 3] >= 120 && image.data[edge + 3] <= 140,
    "the matte pixel should retain approximately 50% opacity");
  assert.ok(Math.abs(image.data[edge] - 40) <= 2);
  assert.ok(Math.abs(image.data[edge + 1] - 35) <= 2);
  assert.ok(Math.abs(image.data[edge + 2] - 30) <= 2);
  assert.equal(image.data[(7 * 15 + 6) * 4 + 3],255,
    "opaque interior pixels must remain unchanged");
});

test("refines a confident second-ring matte fringe without touching pixels farther from the silhouette", () => {
  const image = rgbaImage(17, 17);
  paintRect(image, 6, 3, 7, 11, [40, 35, 30, 255]);

  // One masked background pixel separates this 60%-foreground edge pixel from
  // the opaque bottle body, placing it in the stricter second refinement ring.
  image.data.set([148, 145, 143, 255], (8 * 17 + 4) * 4);
  image.data.set([126, 123, 121, 255], (8 * 17 + 3) * 4);
  // A similarly contaminated pixel three pixels away must remain untouched.
  image.data.set([169, 167, 165, 255], (8 * 17 + 2) * 4);

  const secondRingOffset = (8 * 17 + 3) * 4;
  const distantOffset = (8 * 17 + 2) * 4;
  const distantBefore = Array.from(image.data.slice(distantOffset, distantOffset + 4));
  // Isolate the edge-distance rule from the flood-fill fixture: one matte
  // sample lies three columns away from the distant pixel under test.
  const mask = new Uint8Array(17 * 17);
  mask[8 * 17 + 5] = 1;
  const result = refineConnectedBackgroundEdge(image, 17, 17, mask, [255, 255, 255]);

  assert.ok(result.refinedPixels > 0);
  assert.ok(image.data[secondRingOffset + 3] >= 140 && image.data[secondRingOffset + 3] <= 170,
    "the second-ring pixel should recover a partial alpha rather than a hard edge");
  assert.ok(Math.abs(image.data[secondRingOffset] - 40) <= 2);
  assert.ok(Math.abs(image.data[secondRingOffset + 1] - 35) <= 2);
  assert.ok(Math.abs(image.data[secondRingOffset + 2] - 30) <= 2);
  assert.deepEqual(Array.from(image.data.slice(distantOffset, distantOffset + 4)), distantBefore,
    "pixels outside the two-pixel silhouette band remain unchanged");
});

test("does not decontaminate interior light details that are not connected to the cutout edge", () => {
  const image = rgbaImage(18, 18);
  paintRect(image,5,4,8,10,[35,30,28,255]);
  paintRect(image,7,7,3,2,[245,242,238,255]);
  const before = new Uint8ClampedArray(image.data);
  const { mask } = buildConnectedBackgroundMask(image,18,18,[255,255,255]);
  refineConnectedBackgroundEdge(image,18,18,mask,[255,255,255]);
  const interior = (7 * 18 + 8) * 4;
  assert.deepEqual(
    Array.from(image.data.slice(interior,interior + 4)),
    Array.from(before.slice(interior,interior + 4)),
  );
});
