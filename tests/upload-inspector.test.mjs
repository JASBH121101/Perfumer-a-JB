import test from "node:test";
import assert from "node:assert/strict";
import {
  inspectProductPhotoUpload,
  PhotoUploadError,
  PHOTO_UPLOAD_LIMITS,
} from "../src/security/jb-security-guard/cloudflare-worker-upload-inspector.js";

const url = "https://perfumeria.example/api/admin/photos";

function multipartRequest({ bytes, type, name = "product-image", extraFields = [], contentLength } = {}) {
  const form = new FormData();
  if (bytes) form.append("file", new Blob([bytes], { type }), name);
  for (const [field, value] of extraFields) form.append(field, value);
  const request = new Request(url, { method: "POST", body: form });
  if (contentLength === undefined) return request;
  const headers = new Headers(request.headers);
  headers.set("Content-Length", String(contentLength));
  return new Request(url, { method: "POST", headers, body: form });
}

function expectUploadError(promise, status, code) {
  return assert.rejects(promise, error => {
    assert.ok(error instanceof PhotoUploadError);
    assert.equal(error.status, status);
    assert.equal(error.code, code);
    return true;
  });
}

const signatures = [
  {
    type: "image/jpeg",
    bytes: new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46]),
    extension: "jpg",
  },
  {
    type: "image/png",
    bytes: new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]),
    extension: "png",
  },
  {
    type: "image/webp",
    bytes: new Uint8Array([0x52, 0x49, 0x46, 0x46, 0x04, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]),
    extension: "webp",
  },
  {
    type: "image/avif",
    bytes: new Uint8Array([
      0, 0, 0, 16, 0x66, 0x74, 0x79, 0x70,
      0x61, 0x76, 0x69, 0x66, 0, 0, 0, 0,
    ]),
    extension: "avif",
  },
];

for (const fixture of signatures) {
  test("accepts " + fixture.type + " only when its signature matches", async () => {
    const result = await inspectProductPhotoUpload(multipartRequest({
      bytes: fixture.bytes,
      type: fixture.type,
      name: "perfume." + fixture.extension,
    }));
    assert.equal(result.contentType, fixture.type);
    assert.equal(result.extension, fixture.extension);
    assert.equal(result.size, fixture.bytes.byteLength);
    assert.deepEqual(result.bytes, fixture.bytes);
  });
}

test("accepts a validated original plus an optional transparent WebP variant", async () => {
  const jpeg = signatures.find(item => item.type === "image/jpeg");
  const webp = signatures.find(item => item.type === "image/webp");
  const form = new FormData();
  form.append("file", new Blob([webp.bytes], { type: "image/webp" }), "optimized.webp");
  form.append("original", new Blob([jpeg.bytes], { type: "image/jpeg" }), "original.jpg");
  form.append("transparent", new Blob([webp.bytes], { type: "image/webp" }), "cutout.webp");
  const result = await inspectProductPhotoUpload(new Request(url, { method: "POST", body: form }));
  assert.equal(result.contentType, "image/webp");
  assert.equal(result.original.contentType, "image/jpeg");
  assert.equal(result.transparent.contentType, "image/webp");
  assert.deepEqual(result.original.bytes, jpeg.bytes);
  assert.deepEqual(result.transparent.bytes, webp.bytes);
});

test("rejects text content declared as image/jpeg", async () => {
  await expectUploadError(
    inspectProductPhotoUpload(multipartRequest({
      bytes: new TextEncoder().encode("<script>alert(1)</script>"),
      type: "image/jpeg",
    })),
    415,
    "invalid_photo_content",
  );
});

test("rejects a declared MIME type that disagrees with the detected signature", async () => {
  const jpeg = signatures.find(item => item.type === "image/jpeg");
  await expectUploadError(
    inspectProductPhotoUpload(multipartRequest({ bytes: jpeg.bytes, type: "image/png" })),
    415,
    "photo_mime_mismatch",
  );
});

test("rejects unsupported image and non-image types", async () => {
  const jpeg = signatures.find(item => item.type === "image/jpeg");
  await expectUploadError(
    inspectProductPhotoUpload(multipartRequest({ bytes: jpeg.bytes, type: "image/svg+xml" })),
    415,
    "unsupported_photo_type",
  );
});

test("rejects multiple files and unexpected multipart fields", async () => {
  const form = new FormData();
  const jpeg = signatures.find(item => item.type === "image/jpeg");
  form.append("file", new Blob([jpeg.bytes], { type: "image/jpeg" }), "one.jpg");
  form.append("file", new Blob([jpeg.bytes], { type: "image/jpeg" }), "two.jpg");
  await expectUploadError(
    inspectProductPhotoUpload(new Request(url, { method: "POST", body: form })),
    400,
    "invalid_photo_fields",
  );

  const withExtraField = multipartRequest({
    bytes: jpeg.bytes,
    type: "image/jpeg",
    extraFields: [["caption", "ignored"]],
  });
  await expectUploadError(
    inspectProductPhotoUpload(withExtraField),
    400,
    "invalid_photo_fields",
  );
});

test("rejects requests with a declared Content-Length above the multipart boundary before parsing", async () => {
  const request = new Request(url, {
    method: "POST",
    headers: {
      "Content-Type": "multipart/form-data; boundary=----fixture",
      "Content-Length": String(PHOTO_UPLOAD_LIMITS.maxRequestBytes + 1),
    },
    body: "ignored",
  });
  await expectUploadError(
    inspectProductPhotoUpload(request),
    413,
    "photo_request_too_large",
  );
});

test("bounds streamed request bytes even when Content-Length is absent", async () => {
  const maxRequestBytes = 1024;
  const stream = new ReadableStream({
    start(controller) {
      controller.enqueue(new Uint8Array(maxRequestBytes));
      controller.enqueue(new Uint8Array(1));
      controller.close();
    },
  });
  const request = new Request(url, {
    method: "POST",
    headers: { "Content-Type": "multipart/form-data; boundary=----fixture" },
    body: stream,
    duplex: "half",
  });
  await expectUploadError(
    inspectProductPhotoUpload(request, { maxFileBytes: 512, maxRequestBytes }),
    413,
    "photo_request_too_large",
  );
});

test("rejects unsupported request content-encoding", async () => {
  const request = new Request(url, {
    method: "POST",
    headers: {
      "Content-Type": "multipart/form-data; boundary=----fixture",
      "Content-Encoding": "gzip",
    },
    body: "compressed",
  });
  await expectUploadError(
    inspectProductPhotoUpload(request),
    415,
    "unsupported_photo_encoding",
  );
});

test("rejects non-multipart requests before reading their body", async () => {
  const request = new Request(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{}",
  });
  await expectUploadError(
    inspectProductPhotoUpload(request),
    415,
    "multipart_required",
  );
});

test("rejects an oversized file even when the full multipart request is within its overall bound", async () => {
  const maxFileBytes = 32;
  const maxRequestBytes = 1024;
  const request = multipartRequest({
    bytes: new Uint8Array(33),
    type: "image/jpeg",
  });
  await expectUploadError(
    inspectProductPhotoUpload(request, { maxFileBytes, maxRequestBytes }),
    413,
    "photo_too_large",
  );
});

test("sanitizes filenames used in public metadata and response fields", async () => {
  const jpeg = signatures.find(item => item.type === "image/jpeg");
  const result = await inspectProductPhotoUpload(multipartRequest({
    bytes: jpeg.bytes,
    type: "image/jpeg",
    name: "../../danger\r\nname.jpg",
  }));
  assert.equal(result.originalName, ".._.._danger__name.jpg");
});

test("publishes the intended 5 MiB file limit with bounded multipart overhead", () => {
  assert.equal(PHOTO_UPLOAD_LIMITS.maxFileBytes, 5 * 1024 * 1024);
  assert.equal(PHOTO_UPLOAD_LIMITS.maxRequestBytes, 3 * 5 * 1024 * 1024 + 64 * 1024);
});
