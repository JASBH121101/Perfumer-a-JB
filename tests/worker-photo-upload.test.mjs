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
    async put(key, value, options) {
      const object = { key, bytes: new Uint8Array(value), options };
      objects.set(key, object);
      writes.push(object);
    },
    async get(key) {
      return objects.get(key) || null;
    },
    async delete(key) {
      deletes.push(key);
      objects.delete(key);
    },
  };
  return { env: { DB: database, PHOTOS: photos }, writes, deletes };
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

function existingPhotoVariantRequest(key, form, method = "POST") {
  return new Request(origin + "/api/admin/photos/" + encodeURIComponent(key) + "/transparent", {
    method,
    headers: {
      Origin: origin,
      Authorization: "Bearer " + sessionToken,
    },
    ...(form ? { body: form } : {}),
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

test("saved product photo accepts a reviewed transparent WebP variant without replacing the source", async () => {
  const { env, writes, deletes } = await createUploadContext();
  const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46]);
  const originalUpload = await worker.fetch(uploadRequest(photoForm(jpeg, "image/jpeg", "born-in-roma.jpg")), env);
  assert.equal(originalUpload.status, 201, JSON.stringify(await originalUpload.clone().json()));
  const { image } = await originalUpload.json();
  const beforeVariantWrites = writes.length;
  const transparent = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0x04, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50]);
  const variantUpload = await worker.fetch(
    existingPhotoVariantRequest(image.key, photoForm(transparent, "image/webp", "born-in-roma-transparent.webp")),
    env,
  );
  assert.equal(variantUpload.status, 201, JSON.stringify(await variantUpload.clone().json()));
  const payload = await variantUpload.json();
  assert.equal(payload.image.key, image.key);
  assert.equal(payload.image.transparentKey, image.key.replace(/\.[^.]+$/u, ".transparent.webp"));
  assert.equal(payload.image.transparentPath, "/media/" + payload.image.transparentKey);
  assert.equal(writes.length, beforeVariantWrites + 1);
  assert.ok(env.PHOTOS && await env.PHOTOS.get(image.key), "the original photo object must remain stored");
  assert.equal((await env.PHOTOS.get(payload.image.transparentKey)).options.customMetadata.variant, "transparent");

  const duplicate = await worker.fetch(
    existingPhotoVariantRequest(image.key, photoForm(transparent, "image/webp", "duplicate.webp")),
    env,
  );
  assert.equal(duplicate.status, 409);
  assert.equal(writes.length, beforeVariantWrites + 1);

  const removal = await worker.fetch(existingPhotoVariantRequest(image.key, null, "DELETE"), env);
  assert.equal(removal.status, 200, JSON.stringify(await removal.clone().json()));
  assert.ok(await env.PHOTOS.get(image.key), "removing a draft derivative must not delete the source image");
  assert.equal(await env.PHOTOS.get(payload.image.transparentKey), null);
  assert.equal(deletes.length, 1);
});

test("existing-photo transparency rejects missing originals, duplicate variants and unsupported MIME without writes", async () => {
  const { env, writes } = await createUploadContext();
  const sourceKey = "products/12345678-1234-4234-8234-123456789abc.jpg";
  const sourceBytes = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46]);
  const transparentPng = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const missing = await worker.fetch(
    existingPhotoVariantRequest(sourceKey, photoForm(transparentPng, "image/png", "transparent.png")),
    env,
  );
  assert.equal(missing.status, 404);
  assert.equal(writes.length, 0);

  await env.PHOTOS.put(sourceKey, sourceBytes, {
    httpMetadata: { contentType: "image/jpeg" },
    customMetadata: { variant: "original" },
  });
  const transparentKey = sourceKey.replace(/\\.[^.]+$/u, ".transparent.png");
  await env.PHOTOS.put(transparentKey, transparentPng, {
    httpMetadata: { contentType: "image/png" },
    customMetadata: { variant: "transparent", sourceKey },
  });
  const writesBeforeRejectedRequests = writes.length;

  const duplicate = await worker.fetch(
    existingPhotoVariantRequest(sourceKey, photoForm(transparentPng, "image/png", "duplicate.png")),
    env,
  );
  assert.equal(duplicate.status, 409);
  assert.equal(writes.length, writesBeforeRejectedRequests);

  await env.PHOTOS.delete(transparentKey);
  const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46]);
  const unsupported = await worker.fetch(
    existingPhotoVariantRequest(sourceKey, photoForm(jpeg, "image/jpeg", "not-transparent.jpg")),
    env,
  );
  assert.equal(unsupported.status, 415);
  assert.equal(writes.length, writesBeforeRejectedRequests);
  assert.deepEqual((await env.PHOTOS.get(sourceKey)).bytes, sourceBytes);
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


test("saved product photo accepts a lossless transparent PNG without replacing the source", async () => {
  const { env, writes, deletes } = await createUploadContext();
  const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46]);
  const originalUpload = await worker.fetch(uploadRequest(photoForm(jpeg, "image/jpeg", "perfume-source.jpg")), env);
  assert.equal(originalUpload.status, 201, JSON.stringify(await originalUpload.clone().json()));
  const { image } = await originalUpload.json();
  const beforeVariantWrites = writes.length;
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const variantUpload = await worker.fetch(
    existingPhotoVariantRequest(image.key, photoForm(png, "image/png", "perfume-transparent.png")),
    env,
  );
  assert.equal(variantUpload.status, 201, JSON.stringify(await variantUpload.clone().json()));
  const payload = await variantUpload.json();
  assert.equal(payload.image.key, image.key);
  assert.equal(payload.image.transparentKey, image.key.replace(/\.[^.]+$/u, ".transparent.png"));
  assert.equal(payload.image.transparentPath, "/media/" + payload.image.transparentKey);
  assert.equal(writes.length, beforeVariantWrites + 1);
  assert.deepEqual((await env.PHOTOS.get(payload.image.transparentKey)).bytes, png);
  assert.equal((await env.PHOTOS.get(payload.image.transparentKey)).options.httpMetadata.contentType, "image/png");
  assert.ok(await env.PHOTOS.get(image.key), "the original photo object remains unchanged");

  const deletion = await worker.fetch(existingPhotoVariantRequest(image.key, null, "DELETE"), env);
  assert.equal(deletion.status, 200, JSON.stringify(await deletion.clone().json()));
  assert.ok(await env.PHOTOS.get(image.key), "deleting a transparent derivative never deletes the source");
  assert.equal(await env.PHOTOS.get(payload.image.transparentKey), null);
  assert.equal(deletes.length, 1);
});


test("studio PNG composition and untouched JPEG source are stored as separate R2 variants", async () => {
  const { env, writes } = await createUploadContext();
  const studioPng = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const sourceJpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46]);
  const form = new FormData();
  form.append("file", new Blob([studioPng], { type: "image/png" }), "maison-jb-studio.png");
  form.append("original", new Blob([sourceJpeg], { type: "image/jpeg" }), "perfume-source.jpg");

  const response = await worker.fetch(uploadRequest(form), env);
  assert.equal(response.status, 201, JSON.stringify(await response.clone().json()));
  const payload = await response.json();
  assert.match(payload.image.key, /^products\/[0-9a-f-]+\.png$/u);
  assert.match(payload.image.originalKey, /^products\/[0-9a-f-]+\.original\.jpg$/u);
  assert.equal(writes.length, 2);
  assert.deepEqual(writes.find(item => item.key === payload.image.key).bytes, studioPng);
  assert.deepEqual(writes.find(item => item.key === payload.image.originalKey).bytes, sourceJpeg);
  assert.equal(writes.find(item => item.key === payload.image.key).options.httpMetadata.contentType, "image/png");
  assert.equal(writes.find(item => item.key === payload.image.originalKey).options.httpMetadata.contentType, "image/jpeg");
});
