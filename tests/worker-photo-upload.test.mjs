import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/worker/index.mjs";
import { sha256Base64Url } from "../src/platform/admin-auth.mjs";

const origin = "https://perfumeria.example";
const sessionToken = "A".repeat(43);

class UploadDatabase {
  constructor() {
    this.user = {
      id: "owner-upload-test",
      username: "owner",
      email: null,
      display_name: "Owner",
      is_active: 1,
      is_owner: 1,
    };
    this.sessions = [];
  }

  prepare(sql) {
    const database = this;
    let values = [];
    return {
      bind(...args) {
        values = args;
        return this;
      },
      async all() {
        return { success: true, results: [] };
      },
      async first() {
        if (!sql.includes("FROM auth_sessions")) return null;
        const session = database.sessions.find(item =>
          item.token_hash === values[0] && item.expires_at > values[1],
        );
        if (!session || session.user_id !== database.user.id || database.user.is_active !== 1) return null;
        return {
          ...database.user,
          token_hash: session.token_hash,
          expires_at: session.expires_at,
        };
      },
      async run() {
        return { success: true, meta: { changes: 1 } };
      },
    };
  }

  async batch() {
    return [];
  }
}

async function createUploadContext() {
  const database = new UploadDatabase();
  database.sessions.push({
    token_hash: await sha256Base64Url(sessionToken),
    user_id: database.user.id,
    expires_at: "2999-01-01T00:00:00.000Z",
  });
  const writes = [];
  const deletes = [];
  const objects = new Map();
  const photos = {
    async get(key) {
      return objects.has(key) ? objects.get(key) : null;
    },
    async put(key, value, options) {
      const bytes = new Uint8Array(value);
      writes.push({ key, bytes, options });
      objects.set(key, { key, bytes, options });
    },
    async delete(key) {
      deletes.push(key);
      objects.delete(key);
    },
  };
  return { env: { DB: database, PHOTOS: photos }, writes, deletes, objects };
}

function photoVariantsForm() {
  const optimized = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0x04, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50]);
  const original = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46]);
  const transparent = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0x04, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50]);
  const form = new FormData();
  form.append("file", new Blob([optimized], { type: "image/webp" }), "perfume.webp");
  form.append("original", new Blob([original], { type: "image/jpeg" }), "perfume-original.jpg");
  form.append("transparent", new Blob([transparent], { type: "image/webp" }), "perfume-transparent.webp");
  return { form, optimized, original, transparent };
}

function photoForm(bytes, type, name = "product-photo") {
  const form = new FormData();
  form.append("file", new Blob([bytes], { type }), name);
  return form;
}

function uploadRequest(form) {
  return new Request(origin + "/api/admin/photos", {
    method: "POST",
    headers: {
      Origin: origin,
      Authorization: "Bearer " + sessionToken,
    },
    body: form,
  });
}

test("authenticated photo upload stores bytes using the detected MIME type", async () => {
  const { env, writes } = await createUploadContext();
  const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46]);
  const response = await worker.fetch(uploadRequest(photoForm(jpeg, "image/jpeg", "perfume.jpg")), env);

  assert.equal(response.status, 201, JSON.stringify(await response.clone().json()));
  assert.equal(writes.length, 1);
  assert.match(writes[0].key, /^products\/[0-9a-f-]+\.jpg$/u);
  assert.equal(writes[0].options.httpMetadata.contentType, "image/jpeg");
  assert.deepEqual(writes[0].bytes, jpeg);
  const payload = await response.json();
  assert.equal(payload.image.contentType, "image/jpeg");
  assert.equal(payload.image.size, jpeg.byteLength);
});


test("authenticated upload stores optimized, original and approved transparent variants as separate R2 objects", async () => {
  const { env, writes } = await createUploadContext();
  const variants = photoVariantsForm();
  const response = await worker.fetch(uploadRequest(variants.form), env);

  assert.equal(response.status, 201, JSON.stringify(await response.clone().json()));
  const payload = await response.json();
  const id = payload.image.key.match(/^products\/([0-9a-f-]{36})\.webp$/u)?.[1];
  assert.ok(id, "the optimized image must receive a stable product photo identifier");
  assert.equal(payload.image.originalKey, "products/" + id + ".original.jpg");
  assert.equal(payload.image.transparentKey, "products/" + id + ".transparent.webp");
  assert.equal(payload.image.originalPath, "/media/" + payload.image.originalKey);
  assert.equal(payload.image.transparentPath, "/media/" + payload.image.transparentKey);
  assert.equal(writes.length, 3);

  const byKey = new Map(writes.map(write => [write.key, write]));
  assert.deepEqual(byKey.get(payload.image.key).bytes, variants.optimized);
  assert.equal(byKey.get(payload.image.key).options.customMetadata.variant, "optimized");
  assert.deepEqual(byKey.get(payload.image.originalKey).bytes, variants.original);
  assert.equal(byKey.get(payload.image.originalKey).options.httpMetadata.contentType, "image/jpeg");
  assert.equal(byKey.get(payload.image.originalKey).options.customMetadata.variant, "original");
  assert.deepEqual(byKey.get(payload.image.transparentKey).bytes, variants.transparent);
  assert.equal(byKey.get(payload.image.transparentKey).options.httpMetadata.contentType, "image/webp");
  assert.equal(byKey.get(payload.image.transparentKey).options.customMetadata.variant, "transparent");
});

test("photo deletion removes the optimized image and its matching original and transparent variants", async () => {
  const { env, deletes } = await createUploadContext();
  const variants = photoVariantsForm();
  const upload = await worker.fetch(uploadRequest(variants.form), env);
  assert.equal(upload.status, 201, JSON.stringify(await upload.clone().json()));
  const { image } = await upload.json();

  const deleteUrl = new URL(origin + "/api/admin/photos/" + encodeURIComponent(image.key));
  deleteUrl.searchParams.set("originalKey", image.originalKey);
  deleteUrl.searchParams.set("transparentKey", image.transparentKey);
  const response = await worker.fetch(new Request(deleteUrl, {
    method: "DELETE",
    headers: { Origin: origin, Authorization: "Bearer " + sessionToken },
  }), env);

  assert.equal(response.status, 200, JSON.stringify(await response.clone().json()));
  assert.deepEqual([...deletes].sort(), [image.key, image.originalKey, image.transparentKey].sort());
});

test("authenticated photo upload rejects MIME spoofing before any R2 write", async () => {
  const { env, writes } = await createUploadContext();
  const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46]);
  const response = await worker.fetch(uploadRequest(photoForm(jpeg, "image/png", "spoofed.png")), env);

  assert.equal(response.status, 415, JSON.stringify(await response.clone().json()));
  assert.equal((await response.json()).error, "photo_mime_mismatch");
  assert.equal(writes.length, 0);
});

test("authenticated photo upload rejects unsupported content before any R2 write", async () => {
  const { env, writes } = await createUploadContext();
  const text = new TextEncoder().encode("<script>alert(1)</script>");
  const response = await worker.fetch(uploadRequest(photoForm(text, "image/jpeg", "not-an-image.jpg")), env);

  assert.equal(response.status, 415);
  assert.equal((await response.json()).error, "invalid_photo_content");
  assert.equal(writes.length, 0);
});


function transparentVariantRequest(sourceKey, bytes = new Uint8Array([
  0x52,0x49,0x46,0x46,0x04,0x00,0x00,0x00,0x57,0x45,0x42,0x50,
]), type = "image/webp") {
  const form = new FormData();
  form.append("file", new Blob([bytes], { type }), "product-transparent.webp");
  return new Request(origin + "/api/admin/photos/" + encodeURIComponent(sourceKey) + "/transparent", {
    method: "POST",
    headers: { Origin: origin, Authorization: "Bearer " + sessionToken },
    body: form,
  });
}

test("approved transparent variant can be attached to an existing stored photo without replacing its original", async () => {
  const { env, writes, objects } = await createUploadContext();
  const sourceKey = "products/12345678-1234-4234-8234-123456789abc.webp";
  const originalBytes = new Uint8Array([0x52,0x49,0x46,0x46,0x04,0x00,0x00,0x00,0x57,0x45,0x42,0x50]);
  objects.set(sourceKey, { key: sourceKey, bytes: originalBytes });
  const response = await worker.fetch(transparentVariantRequest(sourceKey), env);

  assert.equal(response.status, 201, JSON.stringify(await response.clone().json()));
  const payload = await response.json();
  const expectedKey = "products/12345678-1234-4234-8234-123456789abc.transparent.webp";
  assert.equal(payload.image.key, expectedKey);
  assert.equal(payload.image.path, "/media/" + expectedKey);
  assert.equal(payload.image.contentType, "image/webp");
  assert.equal(writes.length, 1);
  assert.equal(writes[0].key, expectedKey);
  assert.equal(writes[0].options.customMetadata.variant, "transparent");
  assert.equal(writes[0].options.customMetadata.sourceKey, sourceKey);
  assert.deepEqual(objects.get(sourceKey).bytes, originalBytes);
});

test("transparent variant endpoint refuses missing originals, overwrites and non-WebP candidates", async () => {
  const { env, writes, objects } = await createUploadContext();
  const sourceKey = "products/12345678-1234-4234-8234-123456789abc.webp";
  assert.equal((await worker.fetch(transparentVariantRequest(sourceKey), env)).status, 404);

  objects.set(sourceKey, { key: sourceKey, bytes: new Uint8Array([1]) });
  objects.set("products/12345678-1234-4234-8234-123456789abc.transparent.webp", { key: "already-there" });
  assert.equal((await worker.fetch(transparentVariantRequest(sourceKey), env)).status, 409);

  objects.delete("products/12345678-1234-4234-8234-123456789abc.transparent.webp");
  const jpeg = new Uint8Array([0xff,0xd8,0xff,0xe0,0x00,0x10,0x4a,0x46,0x49,0x46]);
  const invalid = await worker.fetch(transparentVariantRequest(sourceKey, jpeg, "image/jpeg"), env);
  assert.equal(invalid.status, 415);
  assert.equal(writes.length, 0);
});

test("transparent variant can be discarded without deleting the original image", async () => {
  const { env, deletes, objects } = await createUploadContext();
  const sourceKey = "products/12345678-1234-4234-8234-123456789abc.webp";
  const transparentKey = "products/12345678-1234-4234-8234-123456789abc.transparent.webp";
  objects.set(sourceKey, { key: sourceKey });
  objects.set(transparentKey, { key: transparentKey });
  const response = await worker.fetch(new Request(
    origin + "/api/admin/photos/" + encodeURIComponent(sourceKey) + "/transparent",
    { method: "DELETE", headers: { Origin: origin, Authorization: "Bearer " + sessionToken } },
  ), env);

  assert.equal(response.status, 200, JSON.stringify(await response.clone().json()));
  assert.deepEqual(deletes, [transparentKey]);
  assert.equal(objects.has(sourceKey), true);
  assert.equal(objects.has(transparentKey), false);
});
