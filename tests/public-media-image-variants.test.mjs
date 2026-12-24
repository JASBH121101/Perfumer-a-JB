import test from "node:test";
import assert from "node:assert/strict";
import {
  getOriginalPublicMediaUrl,
  resolvePublicMediaImageTransform,
} from "../src/worker/public-media-image-variants.mjs";

test("catalog cards use a bounded 640px rendition and AVIF when accepted", () => {
  assert.deepEqual(
    resolvePublicMediaImageTransform(
      "https://media.example/media/products/demo.webp?v=card",
      new Headers({ Accept: "image/avif,image/webp,image/*" }),
    ),
    { fit: "scale-down", width: 640, quality: 82, format: "avif" },
  );
});

test("gallery thumbnails use a smaller 240px WebP rendition", () => {
  assert.deepEqual(
    resolvePublicMediaImageTransform(
      "https://media.example/media/products/demo.webp?v=thumb",
      new Headers({ Accept: "image/webp,image/*" }),
    ),
    { fit: "scale-down", width: 240, quality: 78, format: "webp" },
  );
});

test("supported presets resize without forcing a format unsupported by the browser", () => {
  assert.deepEqual(
    resolvePublicMediaImageTransform(
      "https://media.example/media/products/demo.jpg?v=card",
      new Headers({ Accept: "image/jpeg,image/*" }),
    ),
    { fit: "scale-down", width: 640, quality: 82 },
  );
});

test("unknown variants and non-product media paths are rejected", () => {
  assert.equal(resolvePublicMediaImageTransform(
    "https://media.example/media/products/demo.webp?v=__proto__",
    new Headers({ Accept: "image/avif" }),
  ), null);
  assert.equal(resolvePublicMediaImageTransform(
    "https://media.example/media/products/demo.webp?v=custom&width=4000",
    new Headers({ Accept: "image/avif" }),
  ), null);
  assert.equal(resolvePublicMediaImageTransform(
    "https://media.example/media/admin/logo.webp?v=card",
    new Headers({ Accept: "image/avif" }),
  ), null);
});

test("Cloudflare's internal image-resizing request bypasses recursive transforms", () => {
  assert.equal(resolvePublicMediaImageTransform(
    "https://media.example/media/products/demo.webp?v=card",
    new Headers({ Accept: "image/avif", Via: "1.1 cloudflare image-resizing" }),
  ), null);
});

test("range requests and traversal paths use the original delivery route", () => {
  assert.equal(resolvePublicMediaImageTransform(
    "https://media.example/media/products/demo.webp?v=card",
    new Headers({ Accept: "image/avif", Range: "bytes=0-100" }),
  ), null);
  assert.equal(resolvePublicMediaImageTransform(
    "https://media.example/media/products/../private.webp?v=card",
    new Headers({ Accept: "image/avif" }),
  ), null);
});

test("original source URL drops all rendition query parameters", () => {
  assert.equal(
    getOriginalPublicMediaUrl("https://media.example/media/products/demo.webp?v=card&width=640#photo"),
    "https://media.example/media/products/demo.webp",
  );
});
