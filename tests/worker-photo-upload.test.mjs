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
      permissions_json: [],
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
  const photos = {
    async put(key, value, options) {
      writes.push({
        key,
        bytes: new Uint8Array(value),
        options,
      });
    },
  };
  return { env: { DB: database, PHOTOS: photos }, writes };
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
