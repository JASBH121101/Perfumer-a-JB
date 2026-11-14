import { createCatalogApplication } from "../application/catalog-application.mjs";
import { D1CatalogRepository } from "../platform/d1-catalog-repository.mjs";
import {
  constantTimeEqual,
  createAdminSession,
  resolveAdminSession,
  revokeAdminSession,
  sessionCookie,
  sha256Base64Url,
} from "../platform/admin-auth.mjs";

const JSON_HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "same-origin",
};
const MAX_BODY_BYTES = 128 * 1024;
const LOGIN_MAX_FAILURES = 6;
const LOGIN_LOCK_MINUTES = 15;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/u;
const USERNAME_PATTERN = /^[a-z0-9._-]{3,32}$/u;

class HttpError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function json(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...JSON_HEADERS, ...extraHeaders },
  });
}

function assertSameOrigin(request, url) {
  const origin = request.headers.get("Origin");
  if (!origin || origin !== url.origin) {
    throw new HttpError(403, "origin_rejected", "Request origin is not allowed");
  }
  const contentType = request.headers.get("Content-Type") || "";
  if (!contentType.toLowerCase().startsWith("application/json")) {
    throw new HttpError(415, "json_required", "Content-Type application/json is required");
  }
}

async function readJson(request) {
  const declaredLength = Number(request.headers.get("Content-Length") || 0);
  if (declaredLength > MAX_BODY_BYTES) {
    throw new HttpError(413, "payload_too_large", "Request body is too large");
  }
  const text = await request.text();
  if (new TextEncoder().encode(text).length > MAX_BODY_BYTES) {
    throw new HttpError(413, "payload_too_large", "Request body is too large");
  }
  try {
    const value = JSON.parse(text);
    if (!value || typeof value !== "object" || Array.isArray(value)) {
      throw new Error("JSON body must be an object");
    }
    return value;
  } catch {
    throw new HttpError(400, "invalid_json", "Request body must be a valid JSON object");
  }
}

function nowFrom(clock) {
  const value = clock ? clock() : new Date();
  return value instanceof Date ? value : new Date(value);
}

function requireD1(env) {
  if (!env?.DB || typeof env.DB.prepare !== "function") {
    throw new HttpError(503, "database_unavailable", "Catalog database binding is not configured");
  }
  return env.DB;
}

async function bootstrapOwner(request, env, database, now) {
  assertSameOrigin(request, new URL(request.url));
  if (typeof env.BOOTSTRAP_TOKEN !== "string" || env.BOOTSTRAP_TOKEN.length < 32) {
    throw new HttpError(503, "bootstrap_not_configured", "Owner bootstrap is not configured");
  }
  if (typeof env.ADMIN_ACCESS_KEY !== "string" || env.ADMIN_ACCESS_KEY.length < 32) {
    throw new HttpError(503, "admin_access_not_configured", "Owner access key is not configured");
  }
  const supplied = request.headers.get("X-Bootstrap-Token") || "";
  const [providedBootstrapDigest, configuredBootstrapDigest] = await Promise.all([
    sha256Base64Url(supplied),
    sha256Base64Url(env.BOOTSTRAP_TOKEN),
  ]);
  if (!constantTimeEqual(providedBootstrapDigest, configuredBootstrapDigest)) {
    throw new HttpError(403, "bootstrap_rejected", "Bootstrap authorization failed");
  }
  const body = await readJson(request);
  const displayName = String(body.displayName ?? "").trim();
  const username = String(body.username ?? "").trim().toLowerCase();
  const emailValue = String(body.email ?? "").trim().toLowerCase();
  const email = emailValue || null;
  if (displayName.length < 2 || displayName.length > 100) {
    throw new HttpError(400, "invalid_display_name", "Display name must contain 2 to 100 characters");
  }
  if (!USERNAME_PATTERN.test(username)) {
    throw new HttpError(400, "invalid_username", "Username must contain 3 to 32 letters, numbers, dots, underscores or hyphens");
  }
  if (email && (!EMAIL_PATTERN.test(email) || email.length > 254)) {
    throw new HttpError(400, "invalid_email", "A valid email address is required when provided");
  }
  const id = crypto.randomUUID();
  const timestamp = now.toISOString();
  const result = await database.prepare(`
    INSERT INTO admin_users (id, username, email, display_name, is_active, created_at, updated_at)
    SELECT ?, ?, ?, ?, 1, ?, ?
    WHERE NOT EXISTS (SELECT 1 FROM admin_users)
  `).bind(id, username, email, displayName, timestamp, timestamp).run();
  if (Number(result?.meta?.changes ?? 0) !== 1) {
    throw new HttpError(409, "owner_already_initialized", "The owner account has already been initialized");
  }
  return json({ success: true, owner: { id, username, displayName, email } }, 201);
}

async function recordLoginFailure(database, username, now) {
  const previous = await database.prepare(
    "SELECT failed_attempts, locked_until FROM auth_login_attempts WHERE username = ?",
  ).bind(username).first();
  const activeLock = previous?.locked_until && previous.locked_until > now.toISOString();
  if (activeLock) return;
  const failures = previous?.locked_until && previous.locked_until <= now.toISOString()
    ? 1
    : (previous?.failed_attempts ?? 0) + 1;
  const lockedUntil = failures >= LOGIN_MAX_FAILURES
    ? new Date(now.getTime() + LOGIN_LOCK_MINUTES * 60_000).toISOString()
    : null;
  await database.prepare(`
    INSERT INTO auth_login_attempts (username, failed_attempts, locked_until, last_attempt_at)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(username) DO UPDATE SET
      failed_attempts = excluded.failed_attempts,
      locked_until = excluded.locked_until,
      last_attempt_at = excluded.last_attempt_at
  `).bind(username, failures, lockedUntil, now.toISOString()).run();
}

async function login(request, env, database, now) {
  assertSameOrigin(request, new URL(request.url));
  const body = await readJson(request);
  const username = String(body.username ?? "").trim().toLowerCase();
  const accessKey = body.accessKey;
  if (!USERNAME_PATTERN.test(username)) {
    throw new HttpError(400, "invalid_credentials", "Username or access key is invalid");
  }
  const attempt = await database.prepare(
    "SELECT failed_attempts, locked_until FROM auth_login_attempts WHERE username = ?",
  ).bind(username).first();
  if (attempt?.locked_until && attempt.locked_until > now.toISOString()) {
    throw new HttpError(429, "login_temporarily_locked", "Too many attempts. Try again later.");
  }
  const user = await database.prepare(
    "SELECT id, username, email, display_name, is_active FROM admin_users WHERE username = ? LIMIT 1",
  ).bind(username).first();
  if (typeof env.ADMIN_ACCESS_KEY !== "string" || env.ADMIN_ACCESS_KEY.length < 32) {
    throw new HttpError(503, "admin_access_not_configured", "Owner access key is not configured");
  }
  if (typeof accessKey !== "string" || accessKey.length < 32 || accessKey.length > 256) {
    throw new HttpError(400, "invalid_access_key", "A valid private access key is required");
  }
  const [providedKeyDigest, configuredKeyDigest] = await Promise.all([
    sha256Base64Url(accessKey),
    sha256Base64Url(env.ADMIN_ACCESS_KEY),
  ]);
  const keyMatches = constantTimeEqual(providedKeyDigest, configuredKeyDigest);
  if (!user || !keyMatches || Number(user.is_active) !== 1) {
    await recordLoginFailure(database, username, now);
    throw new HttpError(401, "invalid_credentials", "Username or access key is invalid");
  }
  await database.prepare("DELETE FROM auth_login_attempts WHERE username = ?").bind(username).run();
  const session = await createAdminSession(database, user.id, now);
  return json(
    { success: true, user: { id: user.id, username: user.username, displayName: user.display_name } },
    200,
    { "Set-Cookie": sessionCookie(session.token) },
  );
}

async function requireAdmin(request, database, now) {
  const session = await resolveAdminSession(database, request, now);
  if (!session) throw new HttpError(401, "authentication_required", "A valid owner session is required");
  return session;
}

async function handlePublicCatalog(url, application) {
  const result = await application.getPublicCatalog({
    filters: {
      q: url.searchParams.get("q") || "",
      category: url.searchParams.get("category") || "",
      page: url.searchParams.get("page") || "1",
    },
    locale: url.searchParams.get("locale") === "en" ? "en" : "es",
    pageSize: 12,
  });
  return json({ success: true, ...result });
}

async function handleAdmin(request, url, application, database, now) {
  const session = await requireAdmin(request, database, now);
  const pathname = url.pathname;
  const productMatch = pathname.match(/^\/api\/admin\/products\/([^/]+)$/u);
  const categoryStatusMatch = pathname.match(/^\/api\/admin\/categories\/([^/]+)\/status$/u);

  if (pathname === "/api/admin/bootstrap-data" && request.method === "GET") {
    return json({ success: true, ...await application.getAdminBootstrapData() });
  }
  if (pathname === "/api/admin/products" && request.method === "GET") {
    return json({ success: true, products: await application.listAdminProducts() });
  }
  if (pathname === "/api/admin/products" && request.method === "POST") {
    assertSameOrigin(request, url);
    const product = await application.createProduct(await readJson(request));
    return json({ success: true, product }, 201);
  }
  if (productMatch && request.method === "PUT") {
    assertSameOrigin(request, url);
    const productId = decodeURIComponent(productMatch[1]);
    const product = await application.updateProduct(productId, await readJson(request));
    return json({ success: true, product });
  }
  if (productMatch && request.method === "DELETE") {
    assertSameOrigin(request, url);
    const productId = decodeURIComponent(productMatch[1]);
    const deleted = await application.deleteProduct(productId);
    if (!deleted) throw new HttpError(404, "product_not_found", "Product was not found");
    return json({ success: true, deleted: true });
  }
  if (pathname === "/api/admin/categories" && request.method === "GET") {
    return json({ success: true, categories: await application.listCategories() });
  }
  if (pathname === "/api/admin/categories" && request.method === "POST") {
    assertSameOrigin(request, url);
    const category = await application.createCategory(await readJson(request));
    return json({ success: true, category }, 201);
  }
  if (categoryStatusMatch && request.method === "PATCH") {
    assertSameOrigin(request, url);
    const categoryId = decodeURIComponent(categoryStatusMatch[1]);
    const body = await readJson(request);
    if (typeof body.isActive !== "boolean") {
      throw new HttpError(400, "invalid_category_status", "isActive must be a boolean");
    }
    const category = await application.setCategoryActive(categoryId, body.isActive);
    return json({ success: true, category });
  }
  throw new HttpError(404, "admin_route_not_found", "Admin API route was not found");
}

export async function handleRequest(request, env, { clock } = {}) {
  const url = new URL(request.url);
  const now = nowFrom(clock);

  if (url.pathname === "/api/auth/bootstrap" && request.method === "POST") {
    const database = requireD1(env);
    return bootstrapOwner(request, env, database, now);
  }
  if (url.pathname === "/api/auth/login" && request.method === "POST") {
    const database = requireD1(env);
    return login(request, env, database, now);
  }
  if (url.pathname === "/api/auth/logout" && request.method === "POST") {
    assertSameOrigin(request, url);
    const database = requireD1(env);
    await revokeAdminSession(database, request);
    return json({ success: true }, 200, { "Set-Cookie": sessionCookie("", 0) });
  }
  if (url.pathname === "/api/auth/me" && request.method === "GET") {
    const database = requireD1(env);
    const session = await resolveAdminSession(database, request, now);
    if (!session) throw new HttpError(401, "authentication_required", "A valid owner session is required");
    return json({ success: true, user: session.user });
  }
  if (url.pathname === "/api/health" && request.method === "GET") {
    const database = requireD1(env);
    const result = await database.prepare("SELECT 1 AS ok").first();
    return json({ success: true, database: result?.ok === 1 ? "connected" : "unavailable" });
  }
  if (url.pathname === "/api/catalog" && request.method === "GET") {
    const database = requireD1(env);
    const application = createCatalogApplication({ repository: new D1CatalogRepository(database) });
    return handlePublicCatalog(url, application);
  }
  if (url.pathname.startsWith("/api/catalog/") && request.method === "GET") {
    const database = requireD1(env);
    const slug = decodeURIComponent(url.pathname.slice("/api/catalog/".length));
    if (!slug || slug.includes("/")) throw new HttpError(400, "invalid_product_slug", "A valid product slug is required");
    const application = createCatalogApplication({ repository: new D1CatalogRepository(database) });
    const product = await application.getPublicProduct(slug, {
      locale: url.searchParams.get("locale") === "en" ? "en" : "es",
    });
    if (!product) throw new HttpError(404, "product_not_found", "Published product was not found");
    return json({ success: true, product });
  }
  if (url.pathname.startsWith("/api/admin/")) {
    const database = requireD1(env);
    const application = createCatalogApplication({ repository: new D1CatalogRepository(database) });
    return handleAdmin(request, url, application, database, now);
  }
  throw new HttpError(404, "api_route_not_found", "API route was not found");
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    try {
      if (!url.pathname.startsWith("/api/")) {
        if (env?.ASSETS?.fetch) return env.ASSETS.fetch(request);
        return json({ success: false, error: "static_assets_not_configured" }, 404);
      }
      return await handleRequest(request, env);
    } catch (error) {
      if (error instanceof HttpError) {
        return json({ success: false, error: error.code, message: error.message }, error.status);
      }
      if (error instanceof TypeError) {
        return json({ success: false, error: "validation_failed", message: error.message }, 400);
      }
      console.error(JSON.stringify({
        level: "error",
        event: "perfumeria_api_error",
        message: error instanceof Error ? error.message : "Unknown error",
        path: url.pathname,
        method: request.method,
      }));
      return json({ success: false, error: "internal_error", message: "The request could not be completed" }, 500);
    }
  },
};
