import { normalizeStorefrontSettings } from "../domain/storefront-settings.mjs";
import { createCatalogApplication, PurchasePaymentConflictError, PurchaseStateConflictError } from "../application/catalog-application.mjs";
import { PostgresCatalogRepository } from "../platform/postgres-catalog-repository.mjs";
import { PostgresBankAccountRepository } from "../platform/postgres-bank-account-repository.mjs";
import { PostgresInventoryReservationRepository, InventoryReservationConflictError, InventoryReservationStockError } from "../platform/postgres-inventory-reservation-repository.mjs";
import { PostgresPublicOrderRepository, PublicOrderProductError, PublicOrderConflictError, PublicOrderOwnershipConflictError } from "../platform/postgres-public-order-repository.mjs";
import { PostgresOrderDeliveryRepository, DeliveryConflictError } from "../platform/postgres-order-delivery-repository.mjs";
import { PostgresPublicOrderPaymentRepository, PublicOrderPaymentConflictError } from "../platform/postgres-public-order-payment-repository.mjs";
import { PostgresAfterSalesPolicyRepository } from "../platform/postgres-after-sales-policy-repository.mjs";
import { PostgresCustomerEngagementRepository } from "../platform/postgres-customer-engagement-repository.mjs";
import { PostgresAdminStaffRepository, AdminStaffConflictError } from "../platform/postgres-admin-staff-repository.mjs";
import { canAccessAdminRoute, normalizeAdminStaffInput } from "../domain/admin-rbac.mjs";
import { PostgresAdminSecurityRepository, AdminSecurityConflictError } from "../platform/postgres-admin-security-repository.mjs";
import { createEncryptedDatabaseBackup, restoreEncryptedDatabaseBackup } from "../platform/database-backup.mjs";
import { canAccessAdminSecurityRoute, canReadAdminFinancialData, filterAdminBootstrapDataForSession, filterAdminProductForSession, filterAdminPurchaseForSession, filterInventoryIntelligenceForSession } from "../domain/admin-access-control.mjs";
import { PostgresCommerceOperationsRepository } from "../platform/postgres-commerce-operations-repository.mjs";
import { PostgresInventoryLocationsRepository, InventoryLocationConflictError, InventoryLocationStockError } from "../platform/postgres-inventory-locations-repository.mjs";
import { normalizeReviewSubmission, transitionReviewModeration, normalizeCustomerAddress, normalizeCustomerUsername } from "../domain/customer-engagement.mjs";
import { InventoryStockConflictError } from "../domain/inventory-errors.mjs";
import { NeonDatabase } from "../platform/neon-database.mjs";
import { checkOwnerAuthRateLimit, checkPublicCatalogRateLimit, checkPublicAnalyticsRateLimit, checkPublicAdvisorRateLimit, checkPublicMediaRateLimit, checkPublicOrderRateLimit, checkPublicCustomerAuthRateLimit } from "./security-guard.mjs";
import { getOriginalPublicMediaUrl, resolvePublicMediaImageTransform } from "./public-media-image-variants.mjs";
import { normalizeAnalyticsEvent } from "../domain/jb-analytics.mjs";
import { PostgresAnalyticsRepository } from "../platform/postgres-analytics-repository.mjs";
import { verifyMetaWebhookChallenge, verifyMetaWebhookSignature } from "../automation/meta-webhooks.mjs";
import { processMetaWebhookPayload } from "../automation/meta-webhook-processor.mjs";
import { PostgresAutomationRepository } from "../platform/postgres-automation-repository.mjs";
import { PostgresAdminNotificationsRepository, AdminNotificationSubscriptionConflictError } from "../platform/postgres-admin-notifications-repository.mjs";

import { dispatchPendingAutomationAdminAlerts } from "../platform/automation-admin-alert-dispatcher.mjs";
import { getWebPushConfig, normalizePushSubscription, sendWebPushNotification } from "../platform/admin-web-push.mjs";
import { applyCloudflareWorkerSecurityHeaders } from "../security/jb-security-guard/cloudflare-worker-security-headers.js";
import { inspectProductPhotoUpload, PhotoUploadError } from "../security/jb-security-guard/cloudflare-worker-upload-inspector.js";
import {
  createAdminSession,
  resolveAdminSession,
  revokeAdminSession,
  readSessionCookie,
  updateAdminSessionPersistence,
  sessionCookie,
  SESSION_TTL_SECONDS,
  hashPassword,
  verifyPassword,
} from "../platform/admin-auth.mjs";
import {
  AdminPasskeyError,
  listAdminPasskeys,
  createAdminPasskeyRegistrationOptions,
  verifyAdminPasskeyRegistration,
  createAdminPasskeyAuthenticationOptions,
  verifyAdminPasskeyAuthentication,
  revokeAdminPasskey,
} from "../platform/admin-passkeys.mjs";

const JSON_HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "same-origin",
};
const MAX_BODY_BYTES = 128 * 1024;
const DUMMY_PASSWORD_HASH = "pbkdf2-sha256-peppered$100000$MDEyMzQ1Njc4OWFiY2RlZg$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";
const LOGIN_MAX_FAILURES = 6;
const LOGIN_LOCK_MINUTES = 15;
const USERNAME_PATTERN = /^[a-z0-9._-]{3,32}$/u;
const DEFAULT_ALLOWED_ORIGINS = ["https://jasbh121101.github.io","http://localhost:8788","http://127.0.0.1:8788"];
function allowedOrigins(env = {}) {
  const values = Array.isArray(env.ALLOWED_ORIGINS) ? env.ALLOWED_ORIGINS :
    typeof env.ALLOWED_ORIGINS === "string" ? env.ALLOWED_ORIGINS.split(",") : [];
  return new Set([...DEFAULT_ALLOWED_ORIGINS, ...values].map(value => String(value).trim()).filter(Boolean));
}
function isAllowedOrigin(request, env = {}) {
  const origin = request.headers.get("Origin");
  if (!origin) return false;
  if (origin === new URL(request.url).origin || allowedOrigins(env).has(origin)) return true;
  // Only HTTPS preview hosts with exactly one generated label are trusted.
  try {
    const parsed = new URL(origin);
    return parsed.protocol === "https:" &&
      parsed.origin === origin &&
      /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.perfumeria-jb\.pages\.dev$/u.test(parsed.hostname);
  } catch {
    return false;
  }
}
function corsHeaders(request, env = {}) {
  const origin = request.headers.get("Origin");
  if (!origin || !isAllowedOrigin(request, env)) return {};
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Accept, Authorization, Content-Type",
    "Access-Control-Allow-Credentials": "true",
    "Access-Control-Expose-Headers": "Server-Timing, CF-Ray",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin",
  };
}
function withCors(response, request, env = {}) {
  const headers = new Headers(response.headers);
  for (const [key, value] of Object.entries(corsHeaders(request, env))) headers.set(key, value);
  return new Response(response.body, {status:response.status,statusText:response.statusText,headers});
}

function secureResponse(response, request, env = {}, startedAt = null) {
  const secured = applyCloudflareWorkerSecurityHeaders(withCors(response, request, env), request);
  if (startedAt === null) return secured;
  const headers = new Headers(secured.headers);
  const duration = Math.max(0, performance.now() - startedAt);
  headers.set("Server-Timing", "app;dur=" + duration.toFixed(1));
  return new Response(secured.body, {
    status: secured.status,
    statusText: secured.statusText,
    headers,
  });
}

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

function assertOrigin(request, url, env = {}) {
  if (!isAllowedOrigin(request, env)) {
    throw new HttpError(403, "origin_rejected", "Request origin is not allowed");
  }
}
function assertSameOrigin(request, url, env = {}) {
  assertOrigin(request, url, env);
  const contentType = request.headers.get("Content-Type") || "";
  if (!contentType.toLowerCase().startsWith("application/json")) throw new HttpError(415, "json_required", "Content-Type application/json is required");
}

async function readRawBody(request) {
  const contentLength = request.headers.get("Content-Length");
  if (contentLength !== null) {
    const declaredLength = Number(contentLength);
    if (Number.isFinite(declaredLength) && declaredLength > MAX_BODY_BYTES) {
      throw new HttpError(413, "payload_too_large", "Webhook body is too large");
    }
  }
  const reader = request.body?.getReader();
  if (!reader) throw new HttpError(400, "invalid_webhook_body", "Webhook body is required");
  const chunks = [];
  let totalBytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      const chunk = value instanceof Uint8Array ? value : new Uint8Array(value);
      totalBytes += chunk.byteLength;
      if (totalBytes > MAX_BODY_BYTES) {
        await reader.cancel().catch(() => {});
        throw new HttpError(413, "payload_too_large", "Webhook body is too large");
      }
      chunks.push(chunk);
    }
  } catch (error) {
    if (error instanceof HttpError) throw error;
    throw new HttpError(400, "invalid_webhook_body", "Webhook body could not be read");
  } finally {
    reader.releaseLock?.();
  }
  const bytes = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    throw new HttpError(400, "invalid_webhook_body", "Webhook body must be valid UTF-8");
  }
}

async function readJson(request) {
  const contentLength = request.headers.get("Content-Length");
  if (contentLength !== null) {
    const declaredLength = Number(contentLength);
    if (Number.isFinite(declaredLength) && declaredLength > MAX_BODY_BYTES) {
      throw new HttpError(413, "payload_too_large", "Request body is too large");
    }
  }

  const reader = request.body?.getReader();
  if (!reader) throw new HttpError(400, "invalid_json", "Request body must be a valid JSON object");

  const chunks = [];
  let totalBytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      const chunk = value instanceof Uint8Array ? value : new Uint8Array(value);
      totalBytes += chunk.byteLength;
      if (totalBytes > MAX_BODY_BYTES) {
        await reader.cancel().catch(() => {});
        throw new HttpError(413, "payload_too_large", "Request body is too large");
      }
      chunks.push(chunk);
    }
  } catch (error) {
    if (error instanceof HttpError) throw error;
    throw new HttpError(400, "invalid_json", "Request body could not be read");
  } finally {
    reader.releaseLock?.();
  }

  const bytes = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }

  try {
    const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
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

function requireAuthPepper(env) {
  const pepper = env?.AUTH_PEPPER;
  if (typeof pepper !== "string" || pepper.length < 32) {
    throw new HttpError(503, "auth_secret_unavailable", "El servicio de autenticación no está configurado.");
  }
  return pepper;
}

function requireDatabase(env) {
  if (!env?.DB || typeof env.DB.prepare !== "function") {
    throw new HttpError(503, "database_unavailable", "Neon PostgreSQL connection is not configured");
  }
  return env.DB;
}

async function setupOwner(request, database, now, env = {}) {
  const url = new URL(request.url);
  assertSameOrigin(request, url, env);
  const body = await readJson(request);
  const displayName = String(body.displayName ?? "").trim();
  const username = String(body.username ?? "").trim().toLowerCase();
  const password = body.password;
  if (displayName.length < 2 || displayName.length > 100) throw new HttpError(400, "invalid_display_name", "El nombre debe tener entre 2 y 100 caracteres.");
  if (!USERNAME_PATTERN.test(username)) throw new HttpError(400, "invalid_username", "El usuario debe tener entre 3 y 32 caracteres válidos.");
  if (typeof password !== "string" || password.length < 8 || password.length > 128) throw new HttpError(400, "weak_password", "La contraseña debe tener entre 8 y 128 caracteres.");
  if (password !== body.passwordConfirmation) throw new HttpError(400, "password_mismatch", "Las contraseñas no coinciden.");
  const passwordHash = await hashPassword(password, requireAuthPepper(env));
  const id = crypto.randomUUID();
  const timestamp = now.toISOString();
  const result = await database.prepare(`
    INSERT INTO admin_users
      (id, username, email, display_name, password_hash, is_owner, is_active, created_at, updated_at)
    SELECT ?, ?, NULL, ?, ?, 1, 1, ?, ?
    WHERE NOT EXISTS (SELECT 1 FROM admin_users WHERE is_owner = 1)
    ON CONFLICT DO NOTHING
  `).bind(id, username, displayName, passwordHash, timestamp, timestamp).run();
  if (Number(result?.meta?.changes ?? 0) !== 1) throw new HttpError(409, "owner_already_initialized", "El propietario ya fue registrado.");
  const session = await createAdminSession(database, id, now);
  return json({ success: true, owner: { id, username, displayName }, sessionToken: session.token }, 201, { "Set-Cookie": sessionCookie(session.token) });
}

async function getSetupStatus(database) {
  const row = await database.prepare("SELECT COUNT(*) AS owner_count FROM admin_users WHERE is_owner = 1").first();
  return json({ success: true, setupRequired: Number(row?.owner_count ?? 0) === 0 });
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

async function login(request, database, now, env = {}) {
  assertSameOrigin(request, new URL(request.url), env);
  const body = await readJson(request);
  if (body.rememberMe !== undefined && typeof body.rememberMe !== "boolean") {
    throw new HttpError(400, "invalid_remember_me", "La opción Recordarme debe ser verdadera o falsa.");
  }
  const rememberMe = body.rememberMe === true;
  const username = String(body.username ?? "").trim().toLowerCase();
  if (!USERNAME_PATTERN.test(username)) throw new HttpError(400, "invalid_credentials", "Usuario o contraseña incorrectos.");
  const attempt = await database.prepare("SELECT failed_attempts, locked_until FROM auth_login_attempts WHERE username = ?").bind(username).first();
  if (attempt?.locked_until && attempt.locked_until > now.toISOString()) throw new HttpError(429, "login_temporarily_locked", "Demasiados intentos. Probá de nuevo más tarde.");
  const user = await database.prepare("SELECT id, username, email, display_name, password_hash, is_active FROM admin_users WHERE username = ? LIMIT 1").bind(username).first();
  const password = typeof body.password === "string" ? body.password : "";
  const passwordMatches = await verifyPassword(password, user?.password_hash || DUMMY_PASSWORD_HASH, requireAuthPepper(env));
  if (!user || !passwordMatches || Number(user.is_active) !== 1) {
    await recordLoginFailure(database, username, now);
    throw new HttpError(401, "invalid_credentials", "Usuario o contraseña incorrectos.");
  }
  await database.prepare("DELETE FROM auth_login_attempts WHERE username = ?").bind(username).run();
  const session = await createAdminSession(database, user.id, now, { rememberMe });
  return json({ success: true, user: { id: user.id, username: user.username, displayName: user.display_name }, sessionToken: session.token, rememberMe: session.rememberMe }, 200, { "Set-Cookie": sessionCookie(session.token, session.ttlSeconds) });
}

async function requireAdmin(request, database, now) {
  const session = await resolveAdminSession(database, request, now);
  if (!session) throw new HttpError(401, "authentication_required", "A valid owner session is required");
  return session;
}
async function withAdminPasskeyErrors(operation) {
  try {
    return await operation();
  } catch (error) {
    if (error instanceof AdminPasskeyError) {
      throw new HttpError(error.status, error.code, error.message);
    }
    throw error;
  }
}


const CUSTOMER_SESSION_COOKIE = "jb_customer_session";
const CUSTOMER_SESSION_TTL_SECONDS = 30 * 24 * 60 * 60;

function randomCustomerSessionToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/gu,"-").replace(/\//gu,"_").replace(/=+$/gu,"");
}
function readCustomerSessionToken(request) {
  const authorization = request.headers.get("Authorization") || "";
  const bearer = authorization.match(/^Bearer ([A-Za-z0-9_-]{32,128})$/u);
  if (bearer) return bearer[1];
  const cookie = request.headers.get("Cookie") || "";
  for (const part of cookie.split(";")) {
    const index = part.indexOf("=");
    if (index >= 0 && part.slice(0,index).trim() === CUSTOMER_SESSION_COOKIE) {
      try { return decodeURIComponent(part.slice(index+1).trim()); } catch { return null; }
    }
  }
  return null;
}
function customerSessionCookie(token,maxAge=CUSTOMER_SESSION_TTL_SECONDS) {
  return CUSTOMER_SESSION_COOKIE+"="+encodeURIComponent(token)+"; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age="+maxAge;
}
async function requireCustomer(request,database,now) {
  const token=readCustomerSessionToken(request);
  if(!token||token.length>128) throw new HttpError(401,"customer_authentication_required","Iniciá sesión para continuar.");
  const tokenHash=await sha256Base64Url(token);
  const session=await new PostgresCustomerEngagementRepository(database,{clock:()=>now}).resolveSession(tokenHash,now);
  if(!session) throw new HttpError(401,"customer_authentication_required","La sesión de cliente no está activa.");
  return {...session,sessionToken:token};
}
async function issueCustomerSession(repository,account,now) {
  const token=randomCustomerSessionToken();
  const tokenHash=await sha256Base64Url(token);
  const expiresAt=new Date(now.getTime()+CUSTOMER_SESSION_TTL_SECONDS*1000);
  await repository.createSession({tokenHash,customerId:account.id,expiresAt,now});
  return {token,expiresAt};
}
async function registerCustomerAccount(request,database,now,env) {
  assertSameOrigin(request,new URL(request.url),env);
  const body=await readJson(request);
  const email=String(body.email??"").trim().toLowerCase();
  const fullName=String(body.fullName??"").trim().replace(/\s+/gu," ");
  const phone=String(body.phone??"").trim();
  let username;
  try { username=normalizeCustomerUsername(body.username); }
  catch(error) { throw new HttpError(400,"invalid_customer_username",error.message); }
  if(fullName.length<2||fullName.length>120) throw new HttpError(400,"invalid_customer_name","El nombre debe contener entre 2 y 120 caracteres.");
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(email)||email.length>160) throw new HttpError(400,"invalid_customer_email","El correo electrónico no es válido.");
  if(body.password!==undefined&&(typeof body.password!=="string"||body.password.length<10||body.password.length>128)) throw new HttpError(400,"invalid_customer_password","La contraseña debe contener entre 10 y 128 caracteres.");
  if(!body.password) throw new HttpError(400,"invalid_customer_password","Ingresá una contraseña de al menos 10 caracteres.");
  const repository=new PostgresCustomerEngagementRepository(database,{clock:()=>now});
  if(await repository.getAccountByEmail(email)) throw new HttpError(409,"customer_account_exists","Ya existe una cuenta con ese correo electrónico.");
  if(await repository.getAccountByUsername(username)) throw new HttpError(409,"customer_username_exists","Ese nombre de usuario ya está en uso. Elegí otro.");
  const app=createCatalogApplication({repository:new PostgresCatalogRepository(database,{clock:()=>now})});
  // Email and phone are supplied by the registrant but are not verified; never
  // attach the new account to an existing CRM customer by matching those fields.
  const customer=await app.saveCustomer({fullName,phone,email,notes:"",isActive:true});
  const accountId=crypto.randomUUID();
  const passwordHash=await hashPassword(body.password,requireAuthPepper(env));
  let account;
  try {
    account=await repository.createAccount({id:accountId,customerId:customer.id,username,email,passwordHash,now});
  } catch(error) {
    if(error?.code==="23505"||/idx_customer_accounts_username|customer_accounts_username/i.test(String(error?.message??""))) {
      throw new HttpError(409,"customer_username_exists","Ese nombre de usuario ya está en uso. Elegí otro.");
    }
    throw error;
  }
  const session=await issueCustomerSession(repository,{id:accountId},now);
  return json({success:true,customer:{id:account.customerId,username:account.username,email:account.email,fullName:account.fullName},sessionToken:session.token},201,{"Set-Cookie":customerSessionCookie(session.token)});
}
async function loginCustomerAccount(request,database,now,env) {
  assertSameOrigin(request,new URL(request.url),env);
  const body=await readJson(request);
  const username=String(body.username??"").trim().toLowerCase();
  const accountRepository=new PostgresCustomerEngagementRepository(database,{clock:()=>now});
  const account=USERNAME_PATTERN.test(username)?await accountRepository.getAccountByUsername(username):null;
  const password=typeof body.password==="string"?body.password:"";
  const matches=await verifyPassword(password,account?.passwordHash??DUMMY_PASSWORD_HASH,requireAuthPepper(env));
  if(!account||!matches) throw new HttpError(401,"invalid_customer_credentials","Usuario o contraseña incorrectos.");
  const session=await issueCustomerSession(accountRepository,{id:account.id},now);
  return json({success:true,customer:{id:account.customerId,username:account.username,email:account.email,fullName:account.fullName},sessionToken:session.token},200,{"Set-Cookie":customerSessionCookie(session.token)});
}

async function handlePublicCatalog(url, application) {
  const result = await application.getPublicCatalog({
    filters: {
      q: url.searchParams.get("q") || "",
      category: url.searchParams.get("category") || "",
      segment: url.searchParams.get("segment") || "",
      productType: url.searchParams.get("productType") || url.searchParams.get("tipo") || "",
      classification: url.searchParams.get("classification") || url.searchParams.get("clasificacion") || "",
      family: url.searchParams.get("family") || url.searchParams.get("familia") || "",
      audience: url.searchParams.get("audience") || url.searchParams.get("genero") || "",
      department: url.searchParams.get("department") || "",
      collection: url.searchParams.get("collection") || "",
      availability: url.searchParams.get("availability") || "",
      page: url.searchParams.get("page") || "1",
    },
    locale: url.searchParams.get("locale") === "en" ? "en" : "es",
    pageSize: 12,
  });
  return json({ success: true, ...result });
}

async function registerAutomatedBackup(securityRepository, snapshot, actor) {
  let record;
  try {
    record = await securityRepository.registerBackup({
      provider: "cloudflare-r2",
      reference: snapshot.key,
    }, { actor, recordedManually: false });
  } catch (error) {
    throw error;
  }
  await securityRepository.updateBackupStatus(record.id, "succeeded", { actor });
  return await securityRepository.getBackup(record.id) || {
    ...record,
    status: "succeeded",
    metadata: { recordedManually: false },
  };
}

function requireBackupConfiguration(env) {
  if (!env?.PHOTOS || typeof env.PHOTOS.put !== "function" || typeof env.PHOTOS.get !== "function") {
    throw new HttpError(503, "backup_storage_unavailable", "El almacenamiento privado R2 no está configurado.");
  }
  if (typeof env.BACKUP_ENCRYPTION_KEY !== "string" || !env.BACKUP_ENCRYPTION_KEY.trim()) {
    throw new HttpError(503, "backup_encryption_unavailable", "Falta configurar el secreto BACKUP_ENCRYPTION_KEY.");
  }
}

function mapInventoryReservationError(error) {
  if (error instanceof InventoryReservationStockError) {
    throw new HttpError(409, "inventory_stock_unavailable", error.message);
  }
  if (error instanceof InventoryReservationConflictError) {
    throw new HttpError(409, "inventory_reservation_conflict", error.message);
  }
  if (error instanceof TypeError) {
    throw new HttpError(400, "invalid_inventory_reservation", error.message);
  }
  throw error;
}

function mapPublicOrderError(error) {
  if (error instanceof PublicOrderProductError) throw new HttpError(409, "public_order_product_unavailable", error.message);
  if (error instanceof PublicOrderConflictError) throw new HttpError(409, "public_order_conflict", error.message);
  if (error instanceof InventoryReservationStockError) throw new HttpError(409, "inventory_stock_unavailable", error.message);
  if (error instanceof InventoryReservationConflictError) throw new HttpError(409, "inventory_reservation_conflict", error.message);
  if (error instanceof TypeError) throw new HttpError(400, "invalid_public_order_transition", error.message);
  throw error;
}

async function handleAdmin(request, url, application, database, now, env) {
  const session = await requireAdmin(request, database, now);
  const pathname = url.pathname;
  const auditActor = {
    id: session.user?.id ?? session.id ?? null,
    displayName: session.user?.displayName ?? "",
  };
  const securityRepository = new PostgresAdminSecurityRepository(database, { clock: () => now });
  if (!canAccessAdminRoute(session, pathname, request.method)) {
    await securityRepository.recordSecurityEvent({
      action: "admin.access_denied", resourceType: "admin_route", resourceId: pathname,
      outcome: "denied", metadata: { method: request.method },
    }, auditActor);
    throw new HttpError(403, "admin_permission_denied", "Tu rol no tiene permiso para realizar esta acción.");
  }
  if (pathname.startsWith("/api/admin/security/") && !canAccessAdminSecurityRoute(session, pathname)) {
    await securityRepository.recordSecurityEvent({
      action: "admin.security_access_denied", resourceType: "admin_security_route", resourceId: pathname,
      outcome: "denied", metadata: { method: request.method },
    }, auditActor);
    throw new HttpError(403, "admin_security_permission_denied", "Solo el propietario o un rol autorizado puede acceder a esta sección.");
  }
  const adminUserId = String(session.user?.id ?? session.userId ?? session.id ?? "");
  const notificationsRepository = new PostgresAdminNotificationsRepository(database, { clock: () => now });
  if (pathname === "/api/admin/notifications" && request.method === "GET") {
    const limit = Number(url.searchParams.get("limit") || 30);
    const [notifications, unreadCount] = await Promise.all([
      notificationsRepository.listNotifications(adminUserId, limit),
      notificationsRepository.countUnreadNotifications(adminUserId),
    ]);
    return json({ success: true, notifications, unreadCount });
  }
  if (pathname === "/api/admin/push/status" && request.method === "GET") {
    return json({
      success: true,
      enabled: getWebPushConfig(env).enabled,
      registeredDevices: await notificationsRepository.countActiveSubscriptions(adminUserId),
    });
  }
  if (pathname === "/api/admin/push/subscriptions" && request.method === "POST") {
    assertSameOrigin(request, url, env);
    const body = await readJson(request);
    let subscription;
    try {
      subscription = normalizePushSubscription(body.subscription);
    } catch (error) {
      throw new HttpError(400, "invalid_push_subscription", error.message);
    }
    try {
      const saved = await notificationsRepository.saveSubscription({
        adminUserId,
        subscription,
        userAgent: request.headers.get("User-Agent") || "",
      });
      return json({ success: true, subscriptionId: saved.id });
    } catch (error) {
      if (error instanceof AdminNotificationSubscriptionConflictError) {
        throw new HttpError(409, "push_subscription_conflict", error.message);
      }
      throw error;
    }
  }
  if (pathname === "/api/admin/push/subscriptions/current" && request.method === "DELETE") {
    assertSameOrigin(request, url, env);
    const body = await readJson(request);
    let subscription;
    try {
      subscription = normalizePushSubscription(body.subscription);
    } catch (error) {
      throw new HttpError(400, "invalid_push_subscription", error.message);
    }
    const removed = await notificationsRepository.removeSubscription({
      adminUserId,
      endpoint: subscription.endpoint,
    });
    return json({ success: true, removed });
  }
  if (pathname === "/api/admin/notifications/test" && request.method === "POST") {
    assertSameOrigin(request, url, env);
    const notification = await notificationsRepository.createNotification({
      adminUserId,
      type: "system_test",
      channel: "admin",
      priority: "normal",
      title: "Notificación de prueba",
      body: "Las alertas de MAISON JB están funcionando en este dispositivo.",
      metadata: { source: "admin-pwa-test" },
    });
    const subscriptions = await notificationsRepository.listActiveSubscriptions(adminUserId);
    const push = { sent: 0, failed: 0, expired: 0, disabled: 0 };
    const payload = {
      title: "MAISON JB · Aviso",
      body: "Hay una notificación pendiente en tu panel.",
      notificationId: notification.id,
      url: "/admin/?notification=" + encodeURIComponent(notification.id),
    };
    await Promise.all(subscriptions.map(async subscription => {
      try {
        const result = await sendWebPushNotification(subscription, payload, env);
        if (result.status === "sent") push.sent += 1;
        else if (result.status === "expired") {
          push.expired += 1;
          await notificationsRepository.removeExpiredSubscription(subscription.id);
        } else if (result.status === "disabled") push.disabled += 1;
        else push.failed += 1;
      } catch {
        push.failed += 1;
      }
    }));
    if (!getWebPushConfig(env).enabled) push.disabled = Math.max(push.disabled, subscriptions.length);
    return json({ success: true, notification, push }, 201);
  }
  const notificationActionMatch = pathname.match(/^\/api\/admin\/notifications\/([^/]+)\/(read|resolve)$/u);
  if (notificationActionMatch && request.method === "PATCH") {
    assertSameOrigin(request, url, env);
    const notificationId = decodeURIComponent(notificationActionMatch[1]);
    const notification = notificationActionMatch[2] === "read"
      ? await notificationsRepository.markNotificationRead(adminUserId, notificationId)
      : await notificationsRepository.resolveNotification(adminUserId, notificationId);
    if (!notification) throw new HttpError(404, "admin_notification_not_found", "La notificación no existe o ya fue atendida.");
    return json({ success: true, notification });
  }

  const bankAccountRepository = new PostgresBankAccountRepository(database, { clock: () => now });
  const bankAccountMatch = pathname.match(/^\/api\/admin\/bank-accounts\/([^/]+)$/u);
  const bankMovementMatch = pathname.match(/^\/api\/admin\/bank-accounts\/([^/]+)\/movements$/u);
  const bankTransactionsMatch = pathname.match(/^\/api\/admin\/bank-accounts\/([^/]+)\/transactions$/u);

  if (pathname === "/api/admin/bank-accounts/options" && request.method === "GET") {
    return json({ success: true, accounts: await bankAccountRepository.listAccountOptions() });
  }
  if (pathname === "/api/admin/bank-accounts" && request.method === "GET") {
    const [accounts, transactions] = await Promise.all([
      bankAccountRepository.listAccounts(),
      bankAccountRepository.listTransactions({ limit: 50 }),
    ]);
    return json({ success: true, accounts, transactions });
  }
  if (pathname === "/api/admin/bank-accounts" && request.method === "POST") {
    assertSameOrigin(request, url, env);
    try {
      const input = await readJson(request);
      const account = await bankAccountRepository.createAccount({
        ...input,
        id: String(input.id ?? globalThis.crypto.randomUUID()),
      }, auditActor);
      return json({ success: true, account }, 201);
    } catch (error) {
      if (error instanceof TypeError) throw new HttpError(400, "invalid_bank_account", error.message);
      throw error;
    }
  }
  if (pathname === "/api/admin/bank-accounts/transfers" && request.method === "POST") {
    assertSameOrigin(request, url, env);
    try {
      const result = await bankAccountRepository.transferFunds(await readJson(request), auditActor);
      return json({ success: true, transfer: result }, 201);
    } catch (error) {
      if (error instanceof TypeError) throw new HttpError(400, "invalid_bank_transfer", error.message);
      throw error;
    }
  }
  if (bankMovementMatch && request.method === "POST") {
    assertSameOrigin(request, url, env);
    try {
      const input = await readJson(request);
      const movement = await bankAccountRepository.recordMovement(
        decodeURIComponent(bankMovementMatch[1]),
        { ...input, id: String(input.id ?? globalThis.crypto.randomUUID()) },
        auditActor,
      );
      if (!movement) throw new HttpError(404, "bank_account_not_found", "La cuenta bancaria no existe");
      return json({ success: true, movement }, 201);
    } catch (error) {
      if (error instanceof HttpError) throw error;
      if (error instanceof TypeError) throw new HttpError(400, "invalid_bank_movement", error.message);
      throw error;
    }
  }
  if (bankTransactionsMatch && request.method === "GET") {
    return json({
      success: true,
      transactions: await bankAccountRepository.listTransactions({
        accountId: decodeURIComponent(bankTransactionsMatch[1]),
        limit: Number(url.searchParams.get("limit") || 100),
      }),
    });
  }
  if (bankAccountMatch && request.method === "PATCH") {
    assertSameOrigin(request, url, env);
    try {
      const input = await readJson(request);
      const account = await bankAccountRepository.setAccountActive(
        decodeURIComponent(bankAccountMatch[1]), input.isActive, auditActor,
      );
      if (!account) throw new HttpError(404, "bank_account_not_found", "La cuenta bancaria no existe");
      return json({ success: true, account });
    } catch (error) {
      if (error instanceof HttpError) throw error;
      if (error instanceof TypeError) throw new HttpError(400, "invalid_bank_account_status", error.message);
      throw error;
    }
  }
  const locationRepository = new PostgresInventoryLocationsRepository(database, { clock: () => now });
  const locationBranchMatch = pathname.match(/^\/api\/admin\/locations\/branches\/([^/]+)$/u);
  const locationTransferActionMatch = pathname.match(/^\/api\/admin\/locations\/transfers\/([^/]+)\/(dispatch|receive|cancel)$/u);
  if (pathname === "/api/admin/locations/branches" && request.method === "GET") {
    return json({ success: true, branches: await locationRepository.listBranches() });
  }
  if (pathname === "/api/admin/locations/branches" && request.method === "POST") {
    assertSameOrigin(request, url, env);
    try { return json({ success: true, branch: await locationRepository.saveBranch(await readJson(request)) }, 201); }
    catch (error) {
      if (error instanceof TypeError) throw new HttpError(400, "invalid_branch", error.message);
      if (error instanceof InventoryLocationConflictError) throw new HttpError(409, "branch_conflict", error.message);
      throw error;
    }
  }
  if (locationBranchMatch && request.method === "PUT") {
    assertSameOrigin(request, url, env);
    try { return json({ success: true, branch: await locationRepository.saveBranch({
      ...await readJson(request), id: decodeURIComponent(locationBranchMatch[1]),
    }) }); }
    catch (error) {
      if (error instanceof TypeError) throw new HttpError(400, "invalid_branch", error.message);
      if (error instanceof InventoryLocationConflictError) throw new HttpError(409, "branch_conflict", error.message);
      throw error;
    }
  }
  if (pathname === "/api/admin/locations/warehouses" && request.method === "GET") {
    return json({ success: true, warehouses: await locationRepository.listWarehouses({
      branchId: url.searchParams.get("branchId") || null,
    }) });
  }
  if (pathname === "/api/admin/locations/warehouses" && request.method === "POST") {
    assertSameOrigin(request, url, env);
    try { return json({ success: true, warehouse: await locationRepository.saveWarehouse(await readJson(request)) }, 201); }
    catch (error) {
      if (error instanceof TypeError) throw new HttpError(400, "invalid_warehouse", error.message);
      if (error instanceof InventoryLocationConflictError) throw new HttpError(409, "warehouse_conflict", error.message);
      throw error;
    }
  }
  if (pathname === "/api/admin/locations/stock" && request.method === "GET") {
    const warehouseId = url.searchParams.get("warehouseId");
    if (!warehouseId) throw new HttpError(400, "warehouse_required", "Seleccioná una bodega para consultar existencias.");
    return json({ success: true, stock: await locationRepository.listStock({ warehouseId }) });
  }
  if (pathname === "/api/admin/locations/transfers" && request.method === "GET") {
    return json({ success: true, transfers: await locationRepository.listTransfers() });
  }
  if (pathname === "/api/admin/locations/transfers" && request.method === "POST") {
    assertSameOrigin(request, url, env);
    try { return json({ success: true, transfer: await locationRepository.createTransfer(await readJson(request), {
      actorId: session.userId ?? session.id ?? null,
    }) }, 201); }
    catch (error) {
      if (error instanceof TypeError) throw new HttpError(400, "invalid_inventory_transfer", error.message);
      if (error instanceof InventoryLocationStockError) throw new HttpError(409, "inventory_location_stock_conflict", error.message);
      if (error instanceof InventoryLocationConflictError) throw new HttpError(409, "inventory_transfer_conflict", error.message);
      throw error;
    }
  }
  if (locationTransferActionMatch && request.method === "POST") {
    assertSameOrigin(request, url, env);
    const action = locationTransferActionMatch[2];
    const body = await readJson(request);
    const status = action === "dispatch" ? "in_transit" : action === "receive" ? "received" : "cancelled";
    try {
      const transfer = await locationRepository.transitionTransfer(decodeURIComponent(locationTransferActionMatch[1]), status, {
        actorId: session.userId ?? session.id ?? null, receivedItems: body.items ?? null,
      });
      if (!transfer) throw new HttpError(404, "inventory_transfer_not_found", "La transferencia no existe.");
      return json({ success: true, transfer });
    } catch (error) {
      if (error instanceof HttpError) throw error;
      if (error instanceof TypeError) throw new HttpError(400, "invalid_inventory_transfer_transition", error.message);
      if (error instanceof InventoryLocationStockError) throw new HttpError(409, "inventory_location_stock_conflict", error.message);
      if (error instanceof InventoryLocationConflictError) throw new HttpError(409, "inventory_transfer_conflict", error.message);
      throw error;
    }
  }
  const publicOrderDetailMatch = pathname.match(/^\/api\/admin\/public-orders\/([^/]+)$/u);
  const publicOrderStatusMatch = pathname.match(/^\/api\/admin\/public-orders\/([^/]+)\/status$/u);
  const publicOrderPaymentsMatch = pathname.match(/^\/api\/admin\/public-orders\/([^/]+)\/payments$/u);
  const deliveryZoneMatch = pathname.match(/^\/api\/admin\/delivery-zones\/([^/]+)$/u);
  const deliveryCarrierMatch = pathname.match(/^\/api\/admin\/delivery-carriers\/([^/]+)$/u);
  const orderDeliveryQuoteMatch = pathname.match(/^\/api\/admin\/public-orders\/([^/]+)\/delivery$/u);
  const deliveryStatusMatch = pathname.match(/^\/api\/admin\/deliveries\/([^/]+)\/status$/u);

  const deliveryRepository = new PostgresOrderDeliveryRepository(database, { clock: () => now });
  const deliveryActor = { type: "admin", id: session.userId ?? session.id ?? null };
  const paymentRepository = new PostgresPublicOrderPaymentRepository(database, { clock: () => now });
  const afterSalesPolicyRepository = new PostgresAfterSalesPolicyRepository(database, { clock: () => now });
  const staffRepository = new PostgresAdminStaffRepository(database, { clock: () => now });

  const commerceOperations = new PostgresCommerceOperationsRepository(database, { clock: () => now });
  const afterSalesCaseStatusMatch = pathname.match(/^\/api\/admin\/after-sales\/([^/]+)\/status$/u);
  const afterSalesSettlementMatch = pathname.match(/^\/api\/admin\/after-sales\/([^/]+)\/settlements$/u);
  const bundleStatusMatch = pathname.match(/^\/api\/admin\/commerce\/bundles\/([^/]+)\/status$/u);

  if (pathname === "/api/admin/commerce/products" && request.method === "GET") {
    return json({ success: true, products: await commerceOperations.listProducts() });
  }
  if (pathname === "/api/admin/commerce/bundles" && request.method === "GET") {
    return json({ success: true, bundles: await commerceOperations.listBundles() });
  }
  if (pathname === "/api/admin/commerce/bundles" && request.method === "POST") {
    assertSameOrigin(request, url, env);
    try {
      const bundle = await commerceOperations.saveBundle(await readJson(request));
      return json({ success: true, bundle }, 201);
    } catch (error) {
      if (error instanceof TypeError) throw new HttpError(400, "invalid_commerce_bundle", error.message);
      throw error;
    }
  }
  if (bundleStatusMatch && request.method === "PATCH") {
    assertSameOrigin(request, url, env);
    try {
      const body = await readJson(request);
      const bundle = await commerceOperations.setBundleActive(decodeURIComponent(bundleStatusMatch[1]), body.isActive);
      if (!bundle) throw new HttpError(404, "commerce_bundle_not_found", "El combo no existe.");
      return json({ success: true, bundle });
    } catch (error) {
      if (error instanceof HttpError) throw error;
      if (error instanceof TypeError) throw new HttpError(400, "invalid_commerce_bundle_status", error.message);
      throw error;
    }
  }
  if (pathname === "/api/admin/after-sales" && request.method === "GET") {
    return json({ success: true, cases: await commerceOperations.listAfterSalesCases({
      status: url.searchParams.get("status") || "all",
      limit: Number(url.searchParams.get("limit") || 100),
    }) });
  }
  if (pathname === "/api/admin/after-sales" && request.method === "POST") {
    assertSameOrigin(request, url, env);
    try {
      const record = await commerceOperations.createAfterSalesCase(await readJson(request), {
        actorId: session.userId ?? session.id ?? null,
      });
      if (!record) throw new HttpError(404, "after_sales_order_not_found", "La venta indicada no existe.");
      return json({ success: true, case: record }, 201);
    } catch (error) {
      if (error instanceof HttpError) throw error;
      if (error instanceof TypeError) throw new HttpError(400, "invalid_after_sales_case", error.message);
      throw error;
    }
  }
  if (afterSalesCaseStatusMatch && request.method === "PATCH") {
    assertSameOrigin(request, url, env);
    try {
      const body = await readJson(request);
      const record = await commerceOperations.transitionCase(
        decodeURIComponent(afterSalesCaseStatusMatch[1]),
        { status: body.status, note: body.note ?? "" },
        { actorId: session.userId ?? session.id ?? null },
      );
      if (!record) throw new HttpError(404, "after_sales_case_not_found", "El caso posventa no existe.");
      return json({ success: true, case: record });
    } catch (error) {
      if (error instanceof HttpError) throw error;
      if (error?.name === "AfterSalesConflictError") throw new HttpError(409, "after_sales_case_conflict", error.message);
      if (error instanceof TypeError) throw new HttpError(400, "invalid_after_sales_transition", error.message);
      throw error;
    }
  }
  if (afterSalesSettlementMatch && request.method === "POST") {
    assertSameOrigin(request, url, env);
    try {
      const settlement = await commerceOperations.addSettlement(
        decodeURIComponent(afterSalesSettlementMatch[1]),
        await readJson(request),
        { actorId: session.userId ?? session.id ?? null },
      );
      if (!settlement) throw new HttpError(404, "after_sales_case_not_found", "El caso posventa no existe.");
      return json({ success: true, case: settlement }, 201);
    } catch (error) {
      if (error instanceof HttpError) throw error;
      if (error instanceof TypeError) throw new HttpError(400, "invalid_after_sales_settlement", error.message);
      throw error;
    }
  }


  const customerEngagement = new PostgresCustomerEngagementRepository(database,{clock:()=>now});
  const reviewMatch = pathname.match(/^\/api\/admin\/reviews\/([^/]+)$/u);
  if(pathname==="/api/admin/reviews"&&request.method==="GET"){
    const status=url.searchParams.get("status")||"pending";
    return json({success:true,reviews:await customerEngagement.listReviews({status})});
  }
  if(reviewMatch&&request.method==="PATCH"){
    assertSameOrigin(request,url,env);
    const body=await readJson(request);
    try{
      const current=(await customerEngagement.listReviews({status:"pending"})).find(item=>item.id===decodeURIComponent(reviewMatch[1]));
      if(!current) throw new HttpError(404,"review_not_found","La reseña no existe o ya fue moderada.");
      const next=transitionReviewModeration(current,{status:body.status,actorId:session.user?.id??session.id??"admin",note:body.note??""},{now});
      const review=await customerEngagement.moderateReview(current.id,{status:next.status,moderatedBy:next.moderatedBy,note:next.moderationNote});
      return json({success:true,review});
    }catch(error){
      if(error instanceof TypeError) throw new HttpError(400,"invalid_review_moderation",error.message);
      throw error;
    }
  }

  if (pathname === "/api/admin/delivery-zones" && request.method === "GET") {
    return json({ success: true, zones: await deliveryRepository.listZones() });
  }
  if (pathname === "/api/admin/delivery-zones" && request.method === "POST") {
    assertSameOrigin(request, url, env);
    try {
      return json({ success: true, zone: await deliveryRepository.saveZone(await readJson(request)) }, 201);
    } catch (error) {
      if (error instanceof TypeError) throw new HttpError(400, "invalid_delivery_zone", error.message);
      throw error;
    }
  }
  if (deliveryZoneMatch && request.method === "PATCH") {
    assertSameOrigin(request, url, env);
    try {
      const body = await readJson(request);
      return json({ success: true, zone: await deliveryRepository.saveZone({ ...body, id: decodeURIComponent(deliveryZoneMatch[1]) }) });
    } catch (error) {
      if (error instanceof TypeError) throw new HttpError(400, "invalid_delivery_zone", error.message);
      throw error;
    }
  }
  if (pathname === "/api/admin/delivery-carriers" && request.method === "GET") {
    return json({ success: true, carriers: await deliveryRepository.listCarriers() });
  }
  if (pathname === "/api/admin/delivery-carriers" && request.method === "POST") {
    assertSameOrigin(request, url, env);
    try {
      return json({ success: true, carrier: await deliveryRepository.saveCarrier(await readJson(request)) }, 201);
    } catch (error) {
      if (error instanceof TypeError) throw new HttpError(400, "invalid_delivery_carrier", error.message);
      throw error;
    }
  }
  if (deliveryCarrierMatch && request.method === "PATCH") {
    assertSameOrigin(request, url, env);
    try {
      const body = await readJson(request);
      return json({ success: true, carrier: await deliveryRepository.saveCarrier({ ...body, id: decodeURIComponent(deliveryCarrierMatch[1]) }) });
    } catch (error) {
      if (error instanceof TypeError) throw new HttpError(400, "invalid_delivery_carrier", error.message);
      throw error;
    }
  }
  if (orderDeliveryQuoteMatch && request.method === "POST") {
    assertSameOrigin(request, url, env);
    try {
      const delivery = await deliveryRepository.createQuote(
        decodeURIComponent(orderDeliveryQuoteMatch[1]),
        await readJson(request),
        { actor: deliveryActor },
      );
      if (!delivery) throw new HttpError(404, "public_order_not_found", "El pedido no existe.");
      return json({ success: true, delivery }, 201);
    } catch (error) {
      if (error instanceof HttpError) throw error;
      if (error instanceof DeliveryConflictError) throw new HttpError(409, "delivery_conflict", error.message);
      if (error instanceof TypeError) throw new HttpError(400, "invalid_delivery_quote", error.message);
      if (error?.code === "delivery_manual_quote_required" || error?.code === "delivery_zone_required" || error?.code === "delivery_zone_inactive" || error?.code === "delivery_carrier_inactive") {
        throw new HttpError(409, error.code, error.message);
      }
      throw error;
    }
  }
  if (deliveryStatusMatch && request.method === "PATCH") {
    assertSameOrigin(request, url, env);
    const deliveryId = decodeURIComponent(deliveryStatusMatch[1]);
    const body = await readJson(request);
    const deliveryRow = await database.prepare("SELECT order_id FROM order_deliveries WHERE id = ?").bind(deliveryId).first();
    if (!deliveryRow) throw new HttpError(404, "delivery_not_found", "La entrega no existe.");
    const reservation = await new PostgresInventoryReservationRepository(database, { clock: () => now })
      .getReservationByOrder(deliveryRow.order_id);
    if (body.toStatus === "delivered" && reservation?.status !== "committed") {
      throw new HttpError(409, "inventory_commit_required", "Comprometé el inventario antes de confirmar la entrega.");
    }
    if (body.toStatus === "return_pending" && reservation?.status !== "return_pending") {
      throw new HttpError(409, "inventory_return_pending_required", "Primero registrá la devolución pendiente en el ciclo de inventario.");
    }
    if (body.toStatus === "returned" && reservation?.status !== "restocked") {
      throw new HttpError(409, "inventory_restock_verification_required", "La devolución debe estar físicamente verificada y repuesta antes de cerrar el retorno logístico.");
    }
    try {
      const delivery = await deliveryRepository.transition(deliveryId, {
        toStatus: body.toStatus,
        reason: body.reason || "",
        publicMessage: body.publicMessage || "",
        isPublic: body.isPublic === true,
        metadata: body.metadata || {},
      }, { actor: deliveryActor });
      if (!delivery) throw new HttpError(404, "delivery_not_found", "La entrega no existe.");
      return json({ success: true, delivery });
    } catch (error) {
      if (error instanceof HttpError) throw error;
      if (error instanceof DeliveryConflictError) throw new HttpError(409, "delivery_conflict", error.message);
      if (error instanceof TypeError) throw new HttpError(400, "invalid_delivery_transition", error.message);
      throw error;
    }
  }

  if (pathname === "/api/admin/public-orders" && request.method === "GET") {
    const limitValue = Number(url.searchParams.get("limit") || 50);
    const status = url.searchParams.get("status") || null;
    try {
      const orders = await new PostgresPublicOrderRepository(database, { clock: () => now })
        .listOrders({ limit: Number.isSafeInteger(limitValue) ? limitValue : 50, status });
      return json({ success: true, orders });
    } catch (error) {
      mapPublicOrderError(error);
    }
  }

  if (publicOrderDetailMatch && request.method === "GET") {
    const orderId = decodeURIComponent(publicOrderDetailMatch[1]);
    const orderRepository = new PostgresPublicOrderRepository(database, { clock: () => now });
    const [order, reservation, delivery] = await Promise.all([
      orderRepository.getOrder(orderId),
      new PostgresInventoryReservationRepository(database, { clock: () => now }).getReservationByOrder(orderId),
      new PostgresOrderDeliveryRepository(database, { clock: () => now }).getByOrder(orderId),
    ]);
    if (!order) throw new HttpError(404, "public_order_not_found", "El pedido no existe.");
    return json({ success: true, order, reservation, delivery });
  }

  if (publicOrderStatusMatch && request.method === "PATCH") {
    assertSameOrigin(request, url, env);
    const orderId = decodeURIComponent(publicOrderStatusMatch[1]);
    const body = await readJson(request);
    const actor = { type: "admin", id: session.userId ?? session.id ?? null };
    const orderRepository = new PostgresPublicOrderRepository(database, { clock: () => now });
    const reservationRepository = new PostgresInventoryReservationRepository(database, { clock: () => now });
    const delivery = await deliveryRepository.getByOrder(orderId);
    if (["awaiting_customer_acceptance", "accepted"].includes(body.toStatus) && !delivery) {
      throw new HttpError(409, "delivery_quote_required", "Prepará y guardá la cotización de entrega o recogida antes de solicitar la confirmación del cliente.");
    }
    if (body.toStatus === "in_transit" && delivery?.status !== "dispatched") {
      throw new HttpError(409, "delivery_dispatch_required", "Registrá el despacho logístico antes de marcar el pedido en camino.");
    }
    if (body.toStatus === "delivered" && delivery?.status !== "delivered") {
      throw new HttpError(409, "delivery_completion_required", "Completá primero la entrega en el seguimiento logístico.");
    }
    try {
      if (body.toStatus === "accepted") {
        const result = await reservationRepository.acceptOrderWithReservation(orderId, {
          actor,
          reason: body.reason || "Pedido aceptado desde la bandeja administrativa",
          metadata: body.metadata || {},
        });
        return json({ success: true, order: result.order, reservation: result.reservation });
      }
      const reservation = await reservationRepository.getReservationByOrder(orderId);
      if (body.toStatus === "delivered" && reservation?.status !== "committed") {
        throw new HttpError(409, "inventory_commit_required", "Comprometé la reserva y el movimiento de inventario antes de marcar el pedido como entregado.");
      }
      if (body.toStatus === "cancelled" && reservation?.status === "active") {
        throw new HttpError(409, "inventory_release_required", "Liberá la reserva antes de cancelar el pedido.");
      }
      if (body.toStatus === "cancelled" && reservation?.status === "committed") {
        throw new HttpError(409, "return_pending_required", "Registrá la devolución pendiente; no se repone stock hasta verificar físicamente el retorno.");
      }
      const order = await orderRepository.transitionOrder(orderId, {
        toStatus: body.toStatus,
        actor,
        reason: body.reason || "",
        metadata: body.metadata || {},
      });
      if (!order) throw new HttpError(404, "public_order_not_found", "El pedido no existe.");
      return json({ success: true, order, reservation });
    } catch (error) {
      if (error instanceof HttpError) throw error;
      mapPublicOrderError(error);
    }
  }
  if (publicOrderPaymentsMatch && request.method === "GET") {
    const result = await paymentRepository.getOrderPayments(decodeURIComponent(publicOrderPaymentsMatch[1]));
    if (!result) throw new HttpError(404, "public_order_not_found", "El pedido no existe.");
    return json({ success: true, ...result });
  }
  if (publicOrderPaymentsMatch && request.method === "POST") {
    assertSameOrigin(request, url, env);
    try {
      const result = await paymentRepository.registerPayment(
        decodeURIComponent(publicOrderPaymentsMatch[1]),
        await readJson(request),
        { actor: deliveryActor },
      );
      if (!result) throw new HttpError(404, "public_order_not_found", "El pedido no existe.");
      return json({ success: true, ...result }, 201);
    } catch (error) {
      if (error instanceof HttpError) throw error;
      if (error instanceof PublicOrderPaymentConflictError) {
        throw new HttpError(409, "public_order_payment_conflict", error.message);
      }
      if (error instanceof TypeError) throw new HttpError(400, "invalid_public_order_payment", error.message);
      throw error;
    }
  }
  if (pathname === "/api/admin/payments/reconciliation" && request.method === "GET") {
    try {
      const reconciliation = await paymentRepository.getReconciliation({
        from: url.searchParams.get("from"),
        to: url.searchParams.get("to"),
      });
      return json({ success: true, reconciliation });
    } catch (error) {
      if (error instanceof TypeError) throw new HttpError(400, "invalid_payment_reconciliation_range", error.message);
      throw error;
    }
  }

  if (pathname === "/api/admin/staff" && request.method === "GET") {
    const [staff, roles] = await Promise.all([staffRepository.listStaff(), staffRepository.listRoles()]);
    return json({ success: true, staff, roles });
  }
  if (pathname === "/api/admin/staff" && request.method === "POST") {
    assertSameOrigin(request, url, env);
    try {
      const input = normalizeAdminStaffInput(await readJson(request));
      const passwordHash = await hashPassword(input.password, env.AUTH_PEPPER);
      const staff = await staffRepository.createStaff({
        id: crypto.randomUUID(),
        username: input.username,
        email: input.email,
        displayName: input.displayName,
        passwordHash,
        roleKey: input.roleKey,
      }, { actor: { id: session.user?.id } });
      return json({ success: true, staff }, 201);
    } catch (error) {
      if (error instanceof TypeError) throw new HttpError(400, "invalid_admin_staff", error.message);
      if (error instanceof AdminStaffConflictError || error?.code === "23505") {
        throw new HttpError(409, "admin_staff_conflict", error.message || "El usuario o correo ya existe.");
      }
      throw error;
    }
  }
  const staffRoleMatch = pathname.match(/^\/api\/admin\/staff\/([^/]+)\/role$/u);
  if (staffRoleMatch && request.method === "PATCH") {
    assertSameOrigin(request, url, env);
    try {
      const body = await readJson(request);
      return json({ success: true, staff: await staffRepository.assignRole(
        decodeURIComponent(staffRoleMatch[1]), body.roleKey, { actor: { id: session.user?.id } },
      ) });
    } catch (error) {
      if (error instanceof TypeError) throw new HttpError(400, "invalid_admin_staff_role", error.message);
      if (error instanceof AdminStaffConflictError) throw new HttpError(409, "admin_staff_conflict", error.message);
      throw error;
    }
  }
  const staffStatusMatch = pathname.match(/^\/api\/admin\/staff\/([^/]+)\/status$/u);
  if (staffStatusMatch && request.method === "PATCH") {
    assertSameOrigin(request, url, env);
    try {
      const body = await readJson(request);
      return json({ success: true, staff: await staffRepository.setActive(
        decodeURIComponent(staffStatusMatch[1]), body.isActive, { actor: { id: session.user?.id } },
      ) });
    } catch (error) {
      if (error instanceof TypeError) throw new HttpError(400, "invalid_admin_staff_status", error.message);
      if (error instanceof AdminStaffConflictError) throw new HttpError(409, "admin_staff_conflict", error.message);
      throw error;
    }
  }
  if (pathname === "/api/admin/audit" && request.method === "GET") {
    const limit = Number(url.searchParams.get("limit") || 50);
    return json({ success: true, events: await staffRepository.listAudit(limit) });
  }


  if (pathname === "/api/admin/security/audit" && request.method === "GET") {
    const limit = Number(url.searchParams.get("limit") || 50);
    const outcome = url.searchParams.get("outcome") || null;
    return json({ success: true, events: await securityRepository.listAudit({ limit, outcome }) });
  }
  if (pathname === "/api/admin/security/backups/create" && request.method === "POST") {
    assertSameOrigin(request, url, env);
    requireBackupConfiguration(env);
    if (session.isOwner !== true) {
      throw new HttpError(403, "backup_create_owner_required", "Solo el propietario puede crear respaldos cifrados.");
    }
    try {
      const snapshot = await createEncryptedDatabaseBackup({
        database,
        bucket: env.PHOTOS,
        encryptionKey: env.BACKUP_ENCRYPTION_KEY,
      });
      const backup = await registerAutomatedBackup(securityRepository, snapshot, auditActor);
      return json({ success: true, backup, encrypted: true, storage: "cloudflare-r2" }, 201);
    } catch (error) {
      if (error instanceof HttpError) throw error;
      throw new HttpError(500, "backup_creation_failed", error.message || "No se pudo crear el respaldo cifrado.");
    }
  }
  const securityBackupRestoreMatch = pathname.match(/^\/api\/admin\/security\/backups\/([^/]+)\/restore$/u);
  if (securityBackupRestoreMatch && request.method === "POST") {
    assertSameOrigin(request, url, env);
    if (session.isOwner !== true) {
      throw new HttpError(403, "backup_restore_owner_required", "Solo el propietario puede restaurar una copia completa.");
    }
    requireBackupConfiguration(env);
    const body = await readJson(request);
    if (String(body.confirmation || "") !== "RESTORE PERFUMERIA JB DATABASE") {
      throw new HttpError(400, "backup_restore_confirmation_required", "La confirmación de restauración no coincide.");
    }
    const targetBackup = await securityRepository.getBackup(decodeURIComponent(securityBackupRestoreMatch[1]));
    if (!targetBackup || targetBackup.provider !== "cloudflare-r2" ||
        targetBackup.metadata?.recordedManually === true ||
        !["succeeded", "verified"].includes(targetBackup.status)) {
      throw new HttpError(409, "backup_not_restorable", "La referencia no corresponde a un respaldo cifrado disponible.");
    }
    let preRestoreSnapshot;
    try {
      preRestoreSnapshot = await createEncryptedDatabaseBackup({
        database,
        bucket: env.PHOTOS,
        encryptionKey: env.BACKUP_ENCRYPTION_KEY,
      });
    } catch (error) {
      throw new HttpError(500, "pre_restore_backup_failed", "No se pudo generar el respaldo preventivo; no se ejecutó la restauración. " + (error.message || ""));
    }
    let restored;
    try {
      restored = await restoreEncryptedDatabaseBackup({
        database,
        bucket: env.PHOTOS,
        encryptionKey: env.BACKUP_ENCRYPTION_KEY,
        key: targetBackup.reference,
      });
    } catch (error) {
      try {
        await registerAutomatedBackup(securityRepository, preRestoreSnapshot, auditActor);
        await securityRepository.recordSecurityEvent({
          action: "backup.restore_failed",
          resourceType: "backup",
          resourceId: targetBackup.id,
          outcome: "failure",
          metadata: { reason: String(error?.message || "restore_failed").slice(0, 300), preRestoreSnapshotSaved: true },
        }, auditActor);
      } catch {}
      throw new HttpError(500, "backup_restore_failed", error.message || "La restauración no pudo completarse; PostgreSQL revirtió la transacción.");
    }
    // A historical snapshot can reintroduce sessions that existed when it was created.
    // Revoke every restored session before returning control to the browser.
    await database.prepare("DELETE FROM auth_sessions").run();
    let preRestoreBackup = null;
    let restoredBackupRecord = null;
    const restorationActor = { id: null, displayName: "Restauración de respaldo" };
    try {
      preRestoreBackup = await registerAutomatedBackup(securityRepository, preRestoreSnapshot, restorationActor);
      restoredBackupRecord = await registerAutomatedBackup(securityRepository, {
        key: targetBackup.reference,
      }, restorationActor);
      await securityRepository.recordSecurityEvent({
        action: "backup.restored",
        resourceType: "backup",
        resourceId: targetBackup.id,
        outcome: "success",
        metadata: {
          preRestoreBackupId: preRestoreBackup.id,
          restoredBackupRecordId: restoredBackupRecord.id,
          restoredRows: restored.rowCount,
          restoredTables: restored.tableCount,
          actorSessionReplacedBySnapshot: true,
          allSessionsRevoked: true,
        },
      }, restorationActor);
    } catch (error) {
      throw new HttpError(500, "backup_restore_registry_warning",
        "La base de datos fue restaurada, pero no se pudo completar toda la bitácora posterior. Conservá esta referencia: " + preRestoreSnapshot.key);
    }
    return json({
      success: true,
      restored,
      preRestoreBackup,
      restoredBackupRecord,
      sessionWillRequireLogin: true,
    });
  }
  if (pathname === "/api/admin/security/backups" && request.method === "GET") {
    const limit = Number(url.searchParams.get("limit") || 50);
    return json({ success: true, backups: await securityRepository.listBackups({ limit }) });
  }
  if (pathname === "/api/admin/security/backups" && request.method === "POST") {
    assertSameOrigin(request, url, env);
    try {
      const backup = await securityRepository.registerBackup(await readJson(request), { actor: auditActor });
      return json({ success: true, backup, manualRegistryOnly: true }, 201);
    } catch (error) {
      if (error instanceof TypeError) throw new HttpError(400, "invalid_backup_record", error.message);
      if (error instanceof AdminSecurityConflictError) throw new HttpError(409, "backup_record_conflict", error.message);
      throw error;
    }
  }
  const securityBackupStatusMatch = pathname.match(/^\/api\/admin\/security\/backups\/([^/]+)\/status$/u);
  if (securityBackupStatusMatch && request.method === "PATCH") {
    assertSameOrigin(request, url, env);
    try {
      const body = await readJson(request);
      const backup = await securityRepository.updateBackupStatus(
        decodeURIComponent(securityBackupStatusMatch[1]),
        body.status,
        { actor: auditActor, verificationEvidence: body.verificationEvidence },
      );
      if (!backup) throw new HttpError(404, "backup_not_found", "No se encontró el registro del respaldo.");
      return json({ success: true, backup, manualRegistryOnly: true });
    } catch (error) {
      if (error instanceof TypeError) throw new HttpError(400, "invalid_backup_status", error.message);
      if (error instanceof AdminSecurityConflictError) throw new HttpError(409, "backup_status_conflict", error.message);
      throw error;
    }
  }

  if (pathname === "/api/admin/after-sales-policy" && request.method === "GET") {
    return json({ success: true, policy: await afterSalesPolicyRepository.getAdminPolicy() });
  }
  if (pathname === "/api/admin/after-sales-policy" && request.method === "PUT") {
    assertSameOrigin(request, url, env);
    try {
      const policy = await afterSalesPolicyRepository.savePolicy(await readJson(request), {
        actorId: session.userId ?? session.id ?? null,
      });
      return json({ success: true, policy });
    } catch (error) {
      if (error instanceof TypeError) throw new HttpError(400, "invalid_after_sales_policy", error.message);
      throw error;
    }
  }

  if (pathname === "/api/admin/analytics/dashboard" && request.method === "GET") {
    try {
      const dashboard = await new PostgresAnalyticsRepository(database, { clock: () => now })
        .getDashboard({ from: url.searchParams.get("from"), to: url.searchParams.get("to") });
      return json({ success: true, dashboard });
    } catch (error) {
      if (error instanceof TypeError) throw new HttpError(400, "invalid_analytics_range", error.message);
      throw error;
    }
  }
  // Private JBAE lookup uses the same-account Service Binding. It returns research
  // candidates only; the Admin preview decides which approved fields are applied.
  if (pathname === "/api/admin/advisor/fragrance-search" && request.method === "POST") {
    assertSameOrigin(request, url, env);
    if (!env?.JBAE_FRAGRANCE || typeof env.JBAE_FRAGRANCE.fetch !== "function") {
      throw new HttpError(503, "jbae_fragrance_unavailable", "El motor olfativo JBAE todavía no está conectado. No se aplicó ni guardó ningún dato.");
    }
    const input = await readJson(request);
    if (!input || typeof input !== "object" || Array.isArray(input)
      || typeof input.query !== "string" || input.query.trim().length < 2 || input.query.trim().length > 120
      || (input.brand !== undefined && (typeof input.brand !== "string" || input.brand.trim().length > 80))) {
      throw new HttpError(400, "invalid_fragrance_search", "Indicá un perfume de referencia válido y una marca opcional.");
    }
    const requestBody = { query: input.query.trim(), ...(input.brand?.trim() ? { brand: input.brand.trim() } : {}), limit: 6 };
    let upstream;
    try {
      upstream = await env.JBAE_FRAGRANCE.fetch(new Request("https://jbae.internal/v1/fragrance/search", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Accept": "application/json" },
        body: JSON.stringify(requestBody),
      }));
    } catch {
      throw new HttpError(503, "jbae_fragrance_unavailable", "No se pudo contactar el motor olfativo JBAE. Los datos del producto siguen sin cambios.");
    }
    if (!upstream.ok) throw new HttpError(503, "jbae_fragrance_unavailable", "JBAE no pudo completar la búsqueda. Los datos del producto siguen sin cambios.");
    const result = await upstream.json().catch(() => null);
    if (!result || result.engine !== "JBAE" || !Array.isArray(result.matches)) {
      throw new HttpError(502, "invalid_jbae_response", "JBAE devolvió una respuesta no reconocida. No se aplicó ningún dato.");
    }
    return json({ success: true, ...result });
  }
  const productMatch = pathname.match(/^\/api\/admin\/products\/([^/]+)$/u);
  const categoryStatusMatch = pathname.match(/^\/api\/admin\/categories\/([^/]+)\/status$/u);
  const categoryDepartmentMatch = pathname.match(/^\/api\/admin\/categories\/([^/]+)\/department$/u);
  const categoryParentMatch = pathname.match(/^\/api\/admin\/categories\/([^/]+)\/parent$/u);

  const contactMatch = pathname.match(/^\/api\/admin\/contacts\/([^/]+)$/u);
  const customerMatch = pathname.match(/^\/api\/admin\/customers\/([^/]+)$/u);
  const customerStatusMatch = pathname.match(/^\/api\/admin\/customers\/([^/]+)\/status$/u);
  const supplierMatch = pathname.match(/^\/api\/admin\/suppliers\/([^/]+)$/u);
  const supplierStatusMatch = pathname.match(/^\/api\/admin\/suppliers\/([^/]+)\/status$/u);
  const supplierProfileMatch = pathname.match(/^\/api\/admin\/suppliers\/([^/]+)\/profile$/u);
  const purchasePaymentMatch = pathname.match(/^\/api\/admin\/purchases\/([^/]+)\/payments$/u);
  const purchaseReceiveMatch = pathname.match(/^\/api\/admin\/purchases\/([^/]+)\/receive$/u);
  const operatingExpenseMatch = pathname.match(/^\/api\/admin\/operating-expenses\/([^/]+)$/u);
  const operatingExpensePaymentMatch = pathname.match(/^\/api\/admin\/operating-expenses\/([^/]+)\/payments$/u);

  if (pathname === "/api/admin/catalog-settings" && request.method === "PUT") {
    assertSameOrigin(request, url, env);
    try {
      const settings = await application.updateCatalogSettings(await readJson(request));
      return json({ success: true, settings });
    } catch (error) {
      if (error instanceof TypeError) {
        throw new HttpError(400, "invalid_catalog_settings", error.message);
      }
      throw error;
    }
  }

  if (pathname === "/api/admin/currency-settings" && request.method === "PUT") {
    assertSameOrigin(request, url, env);
    try {
      const settings = await application.updateCurrencySettings(await readJson(request));
      return json({ success: true, settings });
    } catch (error) {
      if (error instanceof TypeError) throw new HttpError(400, "invalid_currency_settings", error.message);
      throw error;
    }
  }
  if (pathname === "/api/admin/storefront-settings" && request.method === "PUT") {
    assertSameOrigin(request, url, env);
    const body = await readJson(request);
    let settings;
    try {
      settings = normalizeStorefrontSettings(body);
    } catch (error) {
      if (error instanceof TypeError) {
        throw new HttpError(400, "invalid_storefront_settings", error.message);
      }
      throw error;
    }
    return json({ success: true, settings: await application.updateStorefrontSettings(settings) });
  }

  if (pathname === "/api/admin/contacts" && request.method === "POST") {
    assertSameOrigin(request, url, env);
    const contact = await application.saveBusinessContact(await readJson(request));
    return json({ success: true, contact }, 201);
  }
  if (contactMatch && request.method === "PUT") {
    assertSameOrigin(request, url, env);
    const contact = await application.saveBusinessContact({ ...await readJson(request), id: decodeURIComponent(contactMatch[1]) });
    return json({ success: true, contact });
  }
  if (contactMatch && request.method === "DELETE") {
    assertSameOrigin(request, url, env);
    const deleted = await application.deleteBusinessContact(decodeURIComponent(contactMatch[1]));
    if (!deleted) throw new HttpError(404, "contact_not_found", "Business contact was not found");
    return json({ success: true, deleted: true });
  }


  if (pathname === "/api/admin/customers" && request.method === "GET") {
    return json({ success: true, customers: await application.listCustomers() });
  }
  if (pathname === "/api/admin/customers" && request.method === "POST") {
    assertSameOrigin(request, url, env);
    try {
      return json({ success: true, customer: await application.saveCustomer(await readJson(request)) }, 201);
    } catch (error) {
      if (error instanceof TypeError) throw new HttpError(400, "invalid_customer", error.message);
      throw error;
    }
  }
  if (customerMatch && request.method === "PUT") {
    assertSameOrigin(request, url, env);
    try {
      const customer = await application.saveCustomer({ ...await readJson(request), id: decodeURIComponent(customerMatch[1]) });
      return json({ success: true, customer });
    } catch (error) {
      if (error instanceof TypeError) throw new HttpError(400, "invalid_customer", error.message);
      throw error;
    }
  }
  if (customerStatusMatch && request.method === "PATCH") {
    assertSameOrigin(request, url, env);
    const body = await readJson(request);
    if (typeof body.isActive !== "boolean") {
      throw new HttpError(400, "invalid_customer_status", "isActive debe ser verdadero o falso");
    }
    const customer = await application.setCustomerActive(decodeURIComponent(customerStatusMatch[1]), body.isActive);
    if (!customer) throw new HttpError(404, "customer_not_found", "El cliente no existe");
    return json({ success: true, customer });
  }

  if (pathname === "/api/admin/suppliers" && request.method === "GET") {
    return json({ success: true, suppliers: await application.listSuppliers() });
  }
  if (pathname === "/api/admin/suppliers" && request.method === "POST") {
    assertSameOrigin(request, url, env);
    try {
      return json({ success: true, supplier: await application.saveSupplier(await readJson(request)) }, 201);
    } catch (error) {
      if (error instanceof TypeError) throw new HttpError(400, "invalid_supplier", error.message);
      throw error;
    }
  }
  if (supplierMatch && request.method === "PUT") {
    assertSameOrigin(request, url, env);
    try {
      const supplier = await application.saveSupplier({ ...await readJson(request), id: decodeURIComponent(supplierMatch[1]) });
      return json({ success: true, supplier });
    } catch (error) {
      if (error instanceof TypeError) throw new HttpError(400, "invalid_supplier", error.message);
      throw error;
    }
  }
  if (supplierStatusMatch && request.method === "PATCH") {
    assertSameOrigin(request, url, env);
    const body = await readJson(request);
    if (typeof body.isActive !== "boolean") throw new HttpError(400, "invalid_supplier_status", "isActive debe ser verdadero o falso");
    const supplier = await application.setSupplierActive(decodeURIComponent(supplierStatusMatch[1]), body.isActive);
    if (!supplier) throw new HttpError(404, "supplier_not_found", "El proveedor no existe");
    return json({ success: true, supplier });
  }
  if (supplierProfileMatch && request.method === "GET") {
    const profile = await application.getSupplierProfile(decodeURIComponent(supplierProfileMatch[1]));
    if (!profile) throw new HttpError(404, "supplier_not_found", "El proveedor no existe");
    return json({ success: true, profile });
  }

  if (pathname === "/api/admin/purchases" && request.method === "GET") {
    const supplierId = url.searchParams.get("supplierId") || null;
    const rawPendingOnly = url.searchParams.get("pendingOnly");
    if (rawPendingOnly !== null && !["true", "false"].includes(rawPendingOnly)) {
      throw new HttpError(400, "invalid_purchase_filter", "El filtro de cuentas pendientes no es válido.");
    }
    const pendingOnly = rawPendingOnly === "true";
    const rawLimit = url.searchParams.get("limit");
    const limit = rawLimit === null ? 100 : Number(rawLimit);
    if (!Number.isSafeInteger(limit) || limit < 1 || limit > 200) {
      throw new HttpError(400, "invalid_purchase_limit", "El límite debe estar entre 1 y 200 registros.");
    }
    const purchases = await application.listPurchases({ supplierId, limit, pendingOnly });
    return json({ success: true, purchases: purchases.map(purchase => filterAdminPurchaseForSession(purchase, session)) });
  }
  if (pathname === "/api/admin/purchases" && request.method === "POST") {
    assertSameOrigin(request, url, env);
    try {
      return json({ success: true, purchase: await application.createPurchaseOrder(await readJson(request)) }, 201);
    } catch (error) {
      if (error instanceof TypeError) throw new HttpError(400, "invalid_purchase", error.message);
      throw error;
    }
  }
  if (purchaseReceiveMatch && request.method === "POST") {
    assertSameOrigin(request, url, env);
    try {
      const purchase = await application.receivePurchaseOrder(
        decodeURIComponent(purchaseReceiveMatch[1]),
        await readJson(request),
      );
      if (!purchase) throw new HttpError(404, "purchase_not_found", "La compra no existe");
      return json({ success: true, purchase: filterAdminPurchaseForSession(purchase, session) });
    } catch (error) {
      if (error instanceof PurchaseStateConflictError) {
        throw new HttpError(409, "purchase_already_received", error.message);
      }
      if (error instanceof TypeError) throw new HttpError(400, "invalid_purchase_receipt", error.message);
      throw error;
    }
  }
  if (purchasePaymentMatch && request.method === "GET") {
    return json({ success: true, payments: await application.listPurchasePayments(decodeURIComponent(purchasePaymentMatch[1])) });
  }
  if (purchasePaymentMatch && request.method === "POST") {
    assertSameOrigin(request, url, env);
    try {
      const result = await application.registerPurchasePayment(decodeURIComponent(purchasePaymentMatch[1]), await readJson(request));
      return json({ success: true, ...result }, 201);
    } catch (error) {
      if (error instanceof PurchasePaymentConflictError) {
        throw new HttpError(409, "purchase_payment_conflict", error.message);
      }
      if (error instanceof TypeError) throw new HttpError(400, "invalid_purchase_payment", error.message);
      throw error;
    }
  }
  if (pathname === "/api/admin/inventory/intelligence" && request.method === "GET") {
    const intelligence = await application.getInventoryIntelligence();
    return json({ success: true, products: filterInventoryIntelligenceForSession(intelligence, session) });
  }
  if (pathname === "/api/admin/inventory/rotation" && request.method === "GET") {
    const rawDays = url.searchParams.get("days");
    const days = rawDays === null ? 30 : Number(rawDays);
    if (![30, 60, 90].includes(days)) throw new HttpError(400, "invalid_inventory_rotation_period", "El período debe ser de 30, 60 o 90 días");
    return json({ success: true, rotation: await application.getInventoryRotation({ days }) });
  }

  if (pathname === "/api/admin/photos" && request.method === "POST") {
    assertOrigin(request, url, env);
    if (!env?.PHOTOS || typeof env.PHOTOS.put !== "function") throw new HttpError(503, "photo_storage_unavailable", "El almacenamiento de fotos no está configurado.");
    const photo = await inspectProductPhotoUpload(request);
    const photoId = crypto.randomUUID();
    const key = "products/" + photoId + "." + photo.extension;
    const storedKeys = [];
    let originalKey = null;
    let transparentKey = null;
    try {
      await env.PHOTOS.put(key, photo.bytes, {
        httpMetadata: { contentType: photo.contentType, cacheControl: "public, max-age=31536000, immutable" },
        customMetadata: { originalName: photo.originalName, variant: "optimized" },
      });
      storedKeys.push(key);
      if (photo.original) {
        originalKey = "products/" + photoId + ".original." + photo.original.extension;
        await env.PHOTOS.put(originalKey, photo.original.bytes, {
          httpMetadata: { contentType: photo.original.contentType, cacheControl: "private, max-age=31536000, immutable" },
          customMetadata: { originalName: photo.original.originalName, variant: "original" },
        });
        storedKeys.push(originalKey);
      }
      if (photo.transparent) {
        transparentKey = "products/" + photoId + ".transparent." + photo.transparent.extension;
        await env.PHOTOS.put(transparentKey, photo.transparent.bytes, {
          httpMetadata: { contentType: photo.transparent.contentType, cacheControl: "public, max-age=31536000, immutable" },
          customMetadata: { originalName: photo.original?.originalName || photo.originalName, variant: "transparent" },
        });
        storedKeys.push(transparentKey);
      }
    } catch (error) {
      await Promise.allSettled(storedKeys.map(storedKey => env.PHOTOS.delete(storedKey)));
      throw error;
    }
    return json({
      success: true,
      image: {
        key, path: "/media/" + key, alt: photo.original?.originalName || photo.originalName,
        contentType: photo.contentType, size: photo.size,
        ...(originalKey ? { originalKey, originalPath: "/media/" + originalKey } : {}),
        ...(transparentKey ? { transparentKey, transparentPath: "/media/" + transparentKey } : {}),
      },
    }, 201);
  }
  // Approved cutouts are immutable sibling objects; the original storage key is never overwritten.
  const photoTransparentMatch = pathname.match(/^\/api\/admin\/photos\/(.+)\/transparent$/u);
  if (photoTransparentMatch && request.method === "POST") {
    assertOrigin(request, url, env);
    if (!env?.PHOTOS || typeof env.PHOTOS.get !== "function" || typeof env.PHOTOS.put !== "function") {
      throw new HttpError(503, "photo_storage_unavailable", "El almacenamiento de fotos no está configurado.");
    }
    const key = decodeURIComponent(photoTransparentMatch[1]);
    const keyMatch = key.match(/^products\/([a-f0-9-]{36})\.(?:jpg|png|webp|avif)$/iu);
    if (!keyMatch || key.includes("..")) throw new HttpError(400, "invalid_photo_key", "La ruta de la imagen no es válida.");
    const source = await env.PHOTOS.get(key);
    if (!source) throw new HttpError(404, "photo_not_found", "La fotografía original ya no existe en el almacenamiento.");
    const photo = await inspectProductPhotoUpload(request);
    if (photo.original || photo.transparent) {
      throw new HttpError(400, "invalid_photo_fields", "Enviá únicamente la variante transparente aprobada.");
    }
    if (photo.contentType !== "image/webp" && photo.contentType !== "image/png") {
      throw new HttpError(415, "transparent_photo_format_unsupported", "La variante transparente debe estar en formato PNG o WebP.");
    }
    const extension = photo.contentType === "image/png" ? "png" : "webp";
    const transparentKey = "products/" + keyMatch[1] + ".transparent." + extension;
    if (await env.PHOTOS.get(transparentKey)) {
      throw new HttpError(409, "transparent_variant_already_exists", "Este producto ya tiene una variante transparente guardada.");
    }
    await env.PHOTOS.put(transparentKey, photo.bytes, {
      httpMetadata: { contentType: photo.contentType, cacheControl: "public, max-age=31536000, immutable" },
      customMetadata: { originalName: photo.originalName, variant: "transparent", sourceKey: key },
    });
    return json({
      success: true,
      image: { key, transparentKey, transparentPath: "/media/" + transparentKey },
    }, 201);
  }
  if (photoTransparentMatch && request.method === "DELETE") {
    assertOrigin(request, url, env);
    if (!env?.PHOTOS || typeof env.PHOTOS.get !== "function" || typeof env.PHOTOS.delete !== "function") {
      throw new HttpError(503, "photo_storage_unavailable", "El almacenamiento de fotos no está configurado.");
    }
    const key = decodeURIComponent(photoTransparentMatch[1]);
    const keyMatch = key.match(/^products\/([a-f0-9-]{36})\.(?:jpg|png|webp|avif)$/iu);
    if (!keyMatch || key.includes("..")) throw new HttpError(400, "invalid_photo_key", "La ruta de la imagen no es válida.");
    const transparentKeys = [
      "products/" + keyMatch[1] + ".transparent.webp",
      "products/" + keyMatch[1] + ".transparent.png",
    ];
    const deletedKeys = [];
    for (const transparentKey of transparentKeys) {
      if (await env.PHOTOS.get(transparentKey)) {
        await env.PHOTOS.delete(transparentKey);
        deletedKeys.push(transparentKey);
      }
    }
    return json({ success: true, deleted: true, transparentKeys: deletedKeys });
  }
  const photoDeleteMatch = pathname.match(/^\/api\/admin\/photos\/(.+)$/u);
  if (photoDeleteMatch && request.method === "DELETE") {
    assertOrigin(request, url, env);
    if (!env?.PHOTOS || typeof env.PHOTOS.delete !== "function") throw new HttpError(503, "photo_storage_unavailable", "El almacenamiento de fotos no está configurado.");
    const key = decodeURIComponent(photoDeleteMatch[1]);
    if (!key.startsWith("products/") || key.includes("..")) throw new HttpError(400, "invalid_photo_key", "La ruta de la imagen no es válida.");
    const photoId = key.match(/^products\/([a-f0-9-]{36})\.[a-z0-9]+$/iu)?.[1] || null;
    const removeKeys = [key];
    const originalKey = url.searchParams.get("originalKey");
    const transparentKey = url.searchParams.get("transparentKey");
    if (originalKey || transparentKey) {
      if (!photoId ||
          (originalKey && !new RegExp("^products/" + photoId + "\\.original\\.[a-z0-9]+$", "iu").test(originalKey)) ||
          (transparentKey && !new RegExp("^products/" + photoId + "\\.transparent\\.[a-z0-9]+$", "iu").test(transparentKey))) {
        throw new HttpError(400, "invalid_photo_variant_key", "La ruta de una variante de imagen no es válida.");
      }
      if (originalKey) removeKeys.push(originalKey);
      if (transparentKey) removeKeys.push(transparentKey);
    }
    await Promise.all([...new Set(removeKeys)].map(removeKey => env.PHOTOS.delete(removeKey)));
    return json({ success: true, deleted: true });
  }

  if (pathname === "/api/admin/sales/credit-summary" && request.method === "GET") {
    return json({ success: true, summary: await application.getCreditSummary() });
  }
  if (pathname === "/api/admin/sales/orders" && request.method === "GET") {
    const paymentType = url.searchParams.get("paymentType") || null;
    const customerId = url.searchParams.get("customerId") || null;
    const rawLimit = url.searchParams.get("limit");
    const limit = rawLimit === null ? 100 : Number(rawLimit);
    if (!Number.isSafeInteger(limit) || limit < 1 || limit > 500) {
      throw new HttpError(400, "invalid_order_limit", "El límite debe estar entre 1 y 500 registros.");
    }
    return json({ success: true, orders: await application.listSaleOrders({ paymentType, customerId, limit }) });
  }
  if (pathname === "/api/admin/sales/orders" && request.method === "POST") {
    assertSameOrigin(request, url, env);
    try {
      return json({ success: true, order: await application.createSaleOrder(await readJson(request)) }, 201);
    } catch (error) {
      if (error instanceof InventoryStockConflictError) {
        throw new HttpError(409, "inventory_stock_conflict", error.message);
      }
      throw new HttpError(400, "invalid_sale_order", error.message);
    }
  }

  const creditPaymentsMatch = pathname.match(/^\/api\/admin\/sales\/orders\/([^/]+)\/payments$/u);
  if (creditPaymentsMatch && request.method === "GET") {
    try {
      return json({ success: true, payments: await application.listSaleOrderPayments(decodeURIComponent(creditPaymentsMatch[1])) });
    } catch (error) {
      throw new HttpError(404, "credit_payment_history_not_found", error.message);
    }
  }
  if (creditPaymentsMatch && request.method === "POST") {
    assertSameOrigin(request, url, env);
    try {
      const order = await application.registerCreditPayment(
        decodeURIComponent(creditPaymentsMatch[1]),
        await readJson(request),
      );
      return json({ success: true, order }, 201);
    } catch (error) {
      throw new HttpError(400, "invalid_credit_payment", error.message);
    }
  }

  const creditAdjustmentsMatch = pathname.match(/^\/api\/admin\/sales\/orders\/([^/]+)\/adjustments$/u);
  if (creditAdjustmentsMatch && request.method === "GET") {
    try {
      return json({ success: true, adjustments: await application.listSaleOrderAdjustments(decodeURIComponent(creditAdjustmentsMatch[1])) });
    } catch (error) {
      throw new HttpError(404, "credit_adjustment_history_not_found", error.message);
    }
  }
  if (creditAdjustmentsMatch && request.method === "POST") {
    assertSameOrigin(request, url, env);
    try {
      const order = await application.registerCreditAdjustment(
        decodeURIComponent(creditAdjustmentsMatch[1]),
        await readJson(request),
      );
      return json({ success: true, order }, 201);
    } catch (error) {
      if (error instanceof TypeError) throw new HttpError(400, "invalid_credit_adjustment", error.message);
      throw error;
    }
  }

  if (pathname === "/api/admin/sales" && request.method === "GET") {
    return json({ success: true, sales: await application.listSales() });
  }
  if (pathname === "/api/admin/stock-movements" && request.method === "GET") {
    return json({ success: true, movements: await application.listStockMovements() });
  }
  const reservationDetailMatch = pathname.match(/^\/api\/admin\/inventory-reservations\/([^/]+)$/u);
  if (reservationDetailMatch && request.method === "GET") {
    const reservation = await new PostgresInventoryReservationRepository(database, { clock: () => now })
      .getReservation(decodeURIComponent(reservationDetailMatch[1]));
    if (!reservation) throw new HttpError(404, "inventory_reservation_not_found", "La reserva no existe.");
    return json({ success: true, reservation });
  }
  if (pathname === "/api/admin/inventory-reservations" && request.method === "GET") {
    const limitValue = Number(url.searchParams.get("limit") || 50);
    const status = url.searchParams.get("status") || null;
    try {
      const reservations = await new PostgresInventoryReservationRepository(database, { clock: () => now })
        .listReservations({ limit: Number.isSafeInteger(limitValue) ? limitValue : 50, status });
      return json({ success: true, reservations });
    } catch (error) {
      mapInventoryReservationError(error);
    }
  }
  const reservationOrderMatch = pathname.match(/^\/api\/admin\/inventory-reservations\/orders\/([^/]+)$/u);
  const reservationActionMatch = pathname.match(/^\/api\/admin\/inventory-reservations\/([^/]+)\/(release|commit|return-pending|restock)$/u);
  if (reservationOrderMatch && request.method === "POST") {
    assertSameOrigin(request, url, env);
    try {
      const reservation = await new PostgresInventoryReservationRepository(database, { clock: () => now })
        .createForOrder(decodeURIComponent(reservationOrderMatch[1]), await readJson(request));
      return json({ success: true, reservation }, 201);
    } catch (error) {
      mapInventoryReservationError(error);
    }
  }
  if (reservationActionMatch && request.method === "POST") {
    assertSameOrigin(request, url, env);
    const reservationId = decodeURIComponent(reservationActionMatch[1]);
    const action = reservationActionMatch[2];
    const body = await readJson(request);
    const repository = new PostgresInventoryReservationRepository(database, { clock: () => now });
    try {
      let reservation;
      if (action === "release") reservation = await repository.release(reservationId, body);
      else if (action === "commit") reservation = await repository.commit(reservationId, body);
      else if (action === "return-pending") reservation = await repository.markReturnPending(reservationId, body);
      else reservation = await repository.restockReturned(reservationId, body);
      return json({ success: true, reservation });
    } catch (error) {
      mapInventoryReservationError(error);
    }
  }
  if (pathname === "/api/admin/operating-expenses" && request.method === "GET") {
    const from = url.searchParams.get("from") || null;
    const to = url.searchParams.get("to") || null;
    for (const value of [from, to]) {
      const parsed = value ? new Date(value + "T12:00:00Z") : null;
      if (value && (!/^\d{4}-\d{2}-\d{2}$/u.test(value) ||
          !Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value)) {
        throw new HttpError(400, "invalid_expense_date_range", "El rango de fechas no es válido");
      }
    }
    if (from && to && from > to) throw new HttpError(400, "invalid_expense_date_range", "La fecha inicial no puede superar la fecha final");
    return json({ success: true, expenses: await application.listOperatingExpenses({ from, to }) });
  }
  if (pathname === "/api/admin/operating-expenses" && request.method === "POST") {
    assertSameOrigin(request, url, env);
    try {
      return json({ success: true, expense: await application.createOperatingExpense(await readJson(request)) }, 201);
    } catch (error) {
      if (error instanceof TypeError) throw new HttpError(400, "invalid_operating_expense", error.message);
      throw error;
    }
  }
  if (operatingExpensePaymentMatch && request.method === "POST") {
    assertSameOrigin(request, url, env);
    try {
      const payment = await application.registerOperatingExpensePayment(
        decodeURIComponent(operatingExpensePaymentMatch[1]),
        await readJson(request),
      );
      if (!payment) throw new HttpError(404, "operating_expense_not_found", "El gasto no existe");
      return json({ success: true, payment }, 201);
    } catch (error) {
      if (error instanceof TypeError) throw new HttpError(400, "invalid_operating_expense_payment", error.message);
      throw error;
    }
  }
  if (operatingExpenseMatch && request.method === "DELETE") {
    assertSameOrigin(request, url, env);
    const deleted = await application.deleteOperatingExpense(decodeURIComponent(operatingExpenseMatch[1]));
    if (!deleted) throw new HttpError(404, "operating_expense_not_found", "El gasto no existe");
    return json({ success: true, deleted: true });
  }

  if (pathname === "/api/admin/cash-register/session" && request.method === "GET") {
    return json({ success: true, ...await application.getCashRegisterState() });
  }
  if (pathname === "/api/admin/cash-register/open" && request.method === "POST") {
    assertSameOrigin(request, url, env);
    try {
      const state = await application.openCashRegisterSession(await readJson(request));
      return json({ success: true, ...state }, 201);
    } catch (error) {
      if (error instanceof TypeError) {
        const conflict = /Ya existe una caja abierta/u.test(error.message);
        throw new HttpError(conflict ? 409 : 400, conflict ? "cash_register_already_open" : "invalid_cash_register_opening", error.message);
      }
      throw error;
    }
  }
  if (pathname === "/api/admin/cash-register/close" && request.method === "POST") {
    assertSameOrigin(request, url, env);
    try {
      const state = await application.closeCashRegisterSession(await readJson(request));
      return json({ success: true, ...state });
    } catch (error) {
      if (error instanceof TypeError) throw new HttpError(400, "invalid_cash_register_closing", error.message);
      throw error;
    }
  }
  if (pathname === "/api/admin/cash-register/movements" && request.method === "POST") {
    assertSameOrigin(request, url, env);
    try {
      const state = await application.recordCashRegisterMovement(await readJson(request));
      return json({ success: true, ...state }, 201);
    } catch (error) {
      if (error instanceof TypeError) throw new HttpError(400, "invalid_cash_register_movement", error.message);
      throw error;
    }
  }

  if (pathname === "/api/admin/sales/summary" && request.method === "GET") {
    const period = url.searchParams.get("period") || "all";
    if (!["all", "30d", "month"].includes(period)) throw new HttpError(400, "invalid_period", "El período solicitado no es válido");
    let from = null, to = null;
    if (period === "30d") from = new Date(now.getTime() - 30 * 86400000).toISOString().slice(0, 10);
    if (period === "month") {
      const month = url.searchParams.get("month") || now.toISOString().slice(0, 7);
      const match = month.match(/^(\d{4})-(0[1-9]|1[0-2])$/u);
      if (!match) throw new HttpError(400, "invalid_month", "El mes solicitado no es válido");
      from = month + "-01";
      to = new Date(Date.UTC(Number(match[1]), Number(match[2]), 0)).toISOString().slice(0, 10);
    }
    return json({ success: true, summary: await application.getSalesSummary({ from, to }) });
  }
  if (pathname === "/api/admin/finance/reconciliation" && request.method === "GET") {
    const period = url.searchParams.get("period") || "all";
    if (!["all", "30d", "month"].includes(period)) throw new HttpError(400, "invalid_period", "El período solicitado no es válido");
    let from = null, to = null;
    if (period === "30d") from = new Date(now.getTime() - 30 * 86400000).toISOString().slice(0, 10);
    if (period === "month") {
      const month = url.searchParams.get("month") || now.toISOString().slice(0, 7);
      const match = month.match(/^(\d{4})-(0[1-9]|1[0-2])$/u);
      if (!match) throw new HttpError(400, "invalid_month", "El mes solicitado no es válido");
      from = month + "-01";
      to = new Date(Date.UTC(Number(match[1]), Number(match[2]), 0)).toISOString().slice(0, 10);
    }
    try {
      return json({ success: true, reconciliation: await application.getFinancialReconciliation({ from, to }) });
    } catch (error) {
      if (error instanceof TypeError) throw new HttpError(400, "invalid_finance_range", error.message);
      throw error;
    }
  }
  if (pathname === "/api/admin/sales" && request.method === "POST") {
    assertSameOrigin(request, url, env);
    try { return json({ success: true, sale: await application.createSale(await readJson(request)) }, 201); }
    catch (error) {
      if (error instanceof InventoryStockConflictError) {
        throw new HttpError(409, "inventory_stock_conflict", error.message);
      }
      throw new HttpError(400, "invalid_sale", error.message);
    }
  }
  const saleMatch = pathname.match(/^\/api\/admin\/sales\/([^/]+)$/u);
  if (saleMatch && request.method === "DELETE") {
    assertSameOrigin(request, url, env);
    const deleted = await application.deleteSale(decodeURIComponent(saleMatch[1]));
    if (!deleted) throw new HttpError(404, "sale_not_found", "La venta no existe");
    return json({ success: true, deleted: true });
  }

  if (pathname === "/api/admin/promotions" && request.method === "GET") {
    const [promotions, products, categories] = await Promise.all([
      application.listProductPromotions(), application.listAdminProducts(), application.listCategories(),
    ]);
    return json({
      success: true, promotions,
      products: products.map(product => ({ id: String(product.id), name: String(product.name ?? ""), productType: String(product.productType ?? ""), status: String(product.status ?? "") })),
      currencies: [...new Set(products.flatMap(product => [
        ...(Array.isArray(product.prices) ? product.prices.map(price => price.currency) : []),
        ...(product.price?.currency ? [product.price.currency] : []),
      ]).map(code => String(code ?? "").trim().toUpperCase()).filter(code => /^[A-Z]{3}$/u.test(code)))].sort(),
      categories: categories.map(category => ({ id: String(category.id), name: String(category.name ?? ""), isActive: category.isActive !== false })),
    });
  }
  if (pathname === "/api/admin/promotions" && request.method === "PUT") {
    assertSameOrigin(request, url, env);
    const body = await readJson(request);
    try { return json({ success: true, promotions: await application.saveProductPromotions(body.promotions) }); }
    catch (error) {
      if (error instanceof TypeError) throw new HttpError(400, "invalid_product_promotions", error.message);
      throw error;
    }
  }

  if (pathname === "/api/admin/bootstrap-data" && request.method === "GET") {
    const bootstrap = await application.getAdminBootstrapData();
    return json({ success: true, canReadFinancialData: canReadAdminFinancialData(session), ...filterAdminBootstrapDataForSession(bootstrap, session) });
  }
  if (pathname === "/api/admin/product-templates" && request.method === "POST") {
    assertSameOrigin(request, url, env);
    const template = await application.saveProductTemplate(await readJson(request));
    return json({ success: true, template }, 201);
  }
  if (pathname === "/api/admin/products" && request.method === "GET") {
    const products = await application.listAdminProducts();
    return json({ success: true, products: products.map(product => filterAdminProductForSession(product, session)) });
  }
  if (pathname === "/api/admin/products" && request.method === "POST") {
    assertSameOrigin(request, url, env);
    const input = await readJson(request);
    const canReadFinancial = canReadAdminFinancialData(session);
    if (!canReadFinancial) { delete input.purchaseCost; delete input.purchaseCostCurrencyCode; }
    const product = await application.createProduct(input, { allowZeroPurchaseCost: !canReadFinancial });
    return json({ success: true, product: filterAdminProductForSession(product, session) }, 201);
  }
  if (productMatch && request.method === "PUT") {
    assertSameOrigin(request, url, env);
    const productId = decodeURIComponent(productMatch[1]);
    const canReadFinancial = canReadAdminFinancialData(session);
    const product = await application.updateProduct(productId, await readJson(request), { preserveFinancials: !canReadFinancial });
    return json({ success: true, product: filterAdminProductForSession(product, session) });
  }
  if (productMatch && request.method === "DELETE") {
    assertSameOrigin(request, url, env);
    const productId = decodeURIComponent(productMatch[1]);
    const deleted = await application.deleteProduct(productId);
    if (!deleted) throw new HttpError(404, "product_not_found", "Product was not found");
    return json({ success: true, deleted: true });
  }
  if (pathname === "/api/admin/categories" && request.method === "GET") {
    return json({ success: true, categories: await application.listCategories() });
  }
  if (pathname === "/api/admin/categories" && request.method === "POST") {
    assertSameOrigin(request, url, env);
    const category = await application.createCategory(await readJson(request));
    return json({ success: true, category }, 201);
  }
  if (categoryStatusMatch && request.method === "PATCH") {
    assertSameOrigin(request, url, env);
    const categoryId = decodeURIComponent(categoryStatusMatch[1]);
    const body = await readJson(request);
    if (typeof body.isActive !== "boolean") {
      throw new HttpError(400, "invalid_category_status", "isActive must be a boolean");
    }
    const category = await application.setCategoryActive(categoryId, body.isActive);
    return json({ success: true, category });
  }
  if (categoryDepartmentMatch && request.method === "PATCH") {
    assertSameOrigin(request, url, env);
    const categoryId = decodeURIComponent(categoryDepartmentMatch[1]);
    const body = await readJson(request);
    if (!body || typeof body !== "object" || Array.isArray(body)
      || !Object.prototype.hasOwnProperty.call(body, "departmentId")
      || (body.departmentId !== null && typeof body.departmentId !== "string")) {
      throw new HttpError(400, "invalid_category_department", "departmentId must be a known department or null");
    }
    try {
      const category = await application.setCategoryDepartment(categoryId, body.departmentId);
      return json({ success: true, category });
    } catch (error) {
      if (error instanceof TypeError) throw new HttpError(400, "invalid_category_department", error.message);
      throw error;
    }
  }
  if (categoryParentMatch && request.method === "PATCH") {
    assertSameOrigin(request, url, env);
    const categoryId = decodeURIComponent(categoryParentMatch[1]);
    const body = await readJson(request);
    if (!body || typeof body !== "object" || Array.isArray(body)
      || !Object.prototype.hasOwnProperty.call(body, "parentCategoryId")
      || (body.parentCategoryId !== null && typeof body.parentCategoryId !== "string")) {
      throw new HttpError(400, "invalid_category_parent", "parentCategoryId must be a category ID or null");
    }
    try {
      const category = await application.setCategoryParent(categoryId, body.parentCategoryId);
      return json({ success: true, category });
    } catch (error) {
      if (error instanceof TypeError) throw new HttpError(400, "invalid_category_parent", error.message);
      throw error;
    }
  }
  throw new HttpError(404, "admin_route_not_found", "Admin API route was not found");
}

export async function handleRequest(request, env, { clock } = {}) {
  const url = new URL(request.url);
  const now = nowFrom(clock);

  if (url.pathname === "/api/webhooks/meta" && request.method === "GET") {
    const verifyToken = String(env?.META_VERIFY_TOKEN ?? "").trim();
    if (!verifyToken) throw new HttpError(503, "meta_webhook_not_configured", "Meta webhook verification is not configured");
    const challenge = verifyMetaWebhookChallenge(url, verifyToken);
    if (challenge === null) throw new HttpError(403, "meta_webhook_challenge_rejected", "Meta webhook challenge was rejected");
    return new Response(challenge, {
      status: 200,
      headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
    });
  }

  if (url.pathname === "/api/webhooks/meta" && request.method === "POST") {
    const appSecret = String(env?.META_APP_SECRET ?? "");
    if (!appSecret) throw new HttpError(503, "meta_webhook_not_configured", "Meta webhook signature validation is not configured");
    const rawBody = await readRawBody(request);
    const signature = request.headers.get("X-Hub-Signature-256");
    if (!(await verifyMetaWebhookSignature(rawBody, signature, appSecret))) {
      throw new HttpError(401, "meta_webhook_signature_invalid", "Meta webhook signature is invalid");
    }
    let payload;
    try {
      payload = JSON.parse(rawBody);
    } catch {
      throw new HttpError(400, "invalid_meta_webhook_payload", "Meta webhook payload must be valid JSON");
    }
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
      throw new HttpError(400, "invalid_meta_webhook_payload", "Meta webhook payload must be an object");
    }
    const channel = payload.object === "whatsapp_business_account" ? "whatsapp"
      : payload.object === "page" ? "messenger" : null;
    if (!channel) throw new HttpError(400, "unsupported_meta_webhook_object", "Unsupported Meta webhook object");
    const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(rawBody)));
    const payloadSha256 = [...digest].map(byte => byte.toString(16).padStart(2, "0")).join("");
    const database = requireDatabase(env);
    const stats = await processMetaWebhookPayload({
      channel,
      payload,
      payloadSha256,
      repository: new PostgresAutomationRepository(database, { clock: () => now }),
      catalogRepository: new PostgresCatalogRepository(database),
      clock: () => now,
    });
    return json({ success: true, ...stats });
  }

  if (url.pathname === "/api/auth/setup-status" && request.method === "GET") return getSetupStatus(requireDatabase(env));
  if (url.pathname === "/api/auth/setup" && request.method === "POST") return setupOwner(request, requireDatabase(env), now, env);
  if (url.pathname === "/api/auth/login" && request.method === "POST") {
    const database = requireDatabase(env);
    return login(request, database, now, env);
  }
  if (url.pathname === "/api/auth/passkeys" && request.method === "GET") {
    const database = requireDatabase(env);
    const current = await requireAdmin(request, database, now);
    const passkeys = await withAdminPasskeyErrors(() => listAdminPasskeys(database, current.user.id));
    return json({ success: true, passkeys });
  }
  if (url.pathname === "/api/auth/passkeys/register/options" && request.method === "POST") {
    assertSameOrigin(request, url, env);
    const database = requireDatabase(env);
    const current = await requireAdmin(request, database, now);
    const options = await withAdminPasskeyErrors(() =>
      createAdminPasskeyRegistrationOptions(database, current, request, env, now));
    return json({ success: true, ...options });
  }
  if (url.pathname === "/api/auth/passkeys/register/verify" && request.method === "POST") {
    assertSameOrigin(request, url, env);
    const database = requireDatabase(env);
    const current = await requireAdmin(request, database, now);
    const body = await readJson(request);
    const result = await withAdminPasskeyErrors(() =>
      verifyAdminPasskeyRegistration(database, current, request, env, body, now));
    return json({ success: true, ...result });
  }
  if (url.pathname === "/api/auth/passkeys/login/options" && request.method === "POST") {
    assertSameOrigin(request, url, env);
    const database = requireDatabase(env);
    const options = await withAdminPasskeyErrors(() =>
      createAdminPasskeyAuthenticationOptions(database, request, env, now));
    return json({ success: true, ...options });
  }
  if (url.pathname === "/api/auth/passkeys/login/verify" && request.method === "POST") {
    assertSameOrigin(request, url, env);
    const database = requireDatabase(env);
    const body = await readJson(request);
    const result = await withAdminPasskeyErrors(() =>
      verifyAdminPasskeyAuthentication(database, request, env, body, now));
    return json(result, 200, {
      "Set-Cookie": sessionCookie(result.sessionToken, SESSION_TTL_SECONDS),
    });
  }
  const passkeyRevokeMatch = url.pathname.match(/^\/api\/auth\/passkeys\/([^/]+)$/u);
  if (passkeyRevokeMatch && request.method === "DELETE") {
    assertSameOrigin(request, url, env);
    const database = requireDatabase(env);
    const current = await requireAdmin(request, database, now);
    const body = await readJson(request);
    const credentialId = decodeURIComponent(passkeyRevokeMatch[1]);
    const result = await withAdminPasskeyErrors(() =>
      revokeAdminPasskey(database, current, credentialId, body.password, env, now));
    return json({ success: true, ...result });
  }
  if (url.pathname === "/api/auth/remember" && request.method === "POST") {
    assertSameOrigin(request, url, env);
    const body = await readJson(request);
    if (typeof body.rememberMe !== "boolean") {
      throw new HttpError(400, "invalid_remember_me", "La opción Recordarme debe ser verdadera o falsa.");
    }
    const database = requireDatabase(env);
    const current = await requireAdmin(request, database, now);
    const updated = await updateAdminSessionPersistence(database, current.tokenHash, body.rememberMe, now);
    if (!updated) throw new HttpError(401, "authentication_required", "La sesión de administrador ya no está activa.");
    const token = readSessionCookie(request);
    return json({ success: true, rememberMe: body.rememberMe }, 200, {
      "Set-Cookie": sessionCookie(token, SESSION_TTL_SECONDS),
    });
  }
  if (url.pathname === "/api/auth/logout" && request.method === "POST") {
    assertSameOrigin(request, url, env);
    const database = requireDatabase(env);
    await revokeAdminSession(database, request);
    return json({ success: true }, 200, { "Set-Cookie": sessionCookie("", 0) });
  }
  if (url.pathname === "/api/push/public-key" && request.method === "GET") {
    const config = getWebPushConfig(env);
    return json({ success: true, enabled: config.enabled, publicKey: config.publicKey });
  }
  if (url.pathname === "/api/auth/me" && request.method === "GET") {
    const database = requireDatabase(env);
    const session = await resolveAdminSession(database, request, now);
    if (!session) throw new HttpError(401, "authentication_required", "A valid owner session is required");
    return json({ success: true, user: session.user });
  }
  if(url.pathname==="/api/customer/auth/register"&&request.method==="POST"){
    return registerCustomerAccount(request,requireDatabase(env),now,env);
  }
  if(url.pathname==="/api/customer/auth/login"&&request.method==="POST"){
    return loginCustomerAccount(request,requireDatabase(env),now,env);
  }
  if(url.pathname==="/api/customer/auth/logout"&&request.method==="POST"){
    assertSameOrigin(request,url,env);
    const database=requireDatabase(env),token=readCustomerSessionToken(request);
    if(token) await new PostgresCustomerEngagementRepository(database,{clock:()=>now}).revokeSession(await sha256Base64Url(token));
    return json({success:true},200,{"Set-Cookie":customerSessionCookie("",0)});
  }
  if(url.pathname==="/api/customer/auth/me"&&request.method==="GET"){
    const session=await requireCustomer(request,requireDatabase(env),now);
    return json({success:true,customer:{id:session.customerId,username:session.username,email:session.email,fullName:session.fullName,phone:session.phone}});
  }
  if(url.pathname==="/api/customer/orders"&&request.method==="GET"){
    const database=requireDatabase(env),session=await requireCustomer(request,database,now);
    const orders=await new PostgresCustomerEngagementRepository(database,{clock:()=>now}).listCustomerOrders(session.accountId);
    return json({success:true,orders});
  }
  if(url.pathname==="/api/customer/addresses"&&request.method==="GET"){
    const database=requireDatabase(env),session=await requireCustomer(request,database,now);
    return json({success:true,addresses:await new PostgresCustomerEngagementRepository(database,{clock:()=>now}).listCustomerAddresses(session.customerId)});
  }
  if(url.pathname==="/api/customer/addresses"&&request.method==="POST"){
    assertSameOrigin(request,url,env);
    const database=requireDatabase(env),session=await requireCustomer(request,database,now),body=await readJson(request);
    try{
      const address=normalizeCustomerAddress(body);
      const saved=await new PostgresCustomerEngagementRepository(database,{clock:()=>now}).saveCustomerAddress(session.customerId,address);
      return json({success:true,address:saved},201);
    }catch(error){if(error instanceof TypeError)throw new HttpError(400,"invalid_customer_address",error.message);throw error;}
  }
  const customerAddressMatch=url.pathname.match(/^\/api\/customer\/addresses\/([^/]+)$/u);
  if(customerAddressMatch&&request.method==="PUT"){
    assertSameOrigin(request,url,env);
    const database=requireDatabase(env),session=await requireCustomer(request,database,now),body=await readJson(request);
    try{
      const address=normalizeCustomerAddress({...body,id:decodeURIComponent(customerAddressMatch[1])});
      const saved=await new PostgresCustomerEngagementRepository(database,{clock:()=>now}).saveCustomerAddress(session.customerId,address);
      if(!saved)throw new HttpError(404,"customer_address_not_found","La dirección no existe.");
      return json({success:true,address:saved});
    }catch(error){if(error instanceof TypeError)throw new HttpError(400,"invalid_customer_address",error.message);throw error;}
  }
  if(customerAddressMatch&&request.method==="DELETE"){
    assertSameOrigin(request,url,env);
    const database=requireDatabase(env),session=await requireCustomer(request,database,now);
    const removed=await new PostgresCustomerEngagementRepository(database,{clock:()=>now}).removeCustomerAddress(session.customerId,decodeURIComponent(customerAddressMatch[1]));
    return json({success:true,removed});
  }
  if(url.pathname==="/api/customer/favorites"&&request.method==="GET"){
    const database=requireDatabase(env),session=await requireCustomer(request,database,now);
    return json({success:true,favorites:await new PostgresCustomerEngagementRepository(database,{clock:()=>now}).listFavorites(session.customerId)});
  }
  if(url.pathname==="/api/customer/favorites"&&request.method==="POST"){
    assertSameOrigin(request,url,env);
    const database=requireDatabase(env),session=await requireCustomer(request,database,now),body=await readJson(request);
    const favorite=await new PostgresCustomerEngagementRepository(database,{clock:()=>now}).addFavorite(session.customerId,String(body.productId??""));
    if(!favorite) throw new HttpError(404,"favorite_product_not_found","El producto ya no está publicado.");
    return json({success:true,favorite},201);
  }
  const customerFavoriteMatch=url.pathname.match(/^\/api\/customer\/favorites\/([^/]+)$/u);
  if(customerFavoriteMatch&&request.method==="DELETE"){
    assertSameOrigin(request,url,env);
    const database=requireDatabase(env),session=await requireCustomer(request,database,now);
    const removed=await new PostgresCustomerEngagementRepository(database,{clock:()=>now}).removeFavorite(session.customerId,decodeURIComponent(customerFavoriteMatch[1]));
    return json({success:true,removed});
  }
  if(url.pathname==="/api/customer/reviews"&&request.method==="POST"){
    assertSameOrigin(request,url,env);
    const database=requireDatabase(env),session=await requireCustomer(request,database,now),body=await readJson(request);
    const repository=new PostgresCustomerEngagementRepository(database,{clock:()=>now});
    const verified=await repository.hasVerifiedPurchase(session.accountId,String(body.productId??""),String(body.orderId??""));
    try{
      const review=normalizeReviewSubmission({...body,customerId:session.customerId,id:crypto.randomUUID()},{verifiedPurchase:verified});
      return json({success:true,review:await repository.createReview({...review,customerAccountId:session.accountId})},201);
    }catch(error){
      if(error instanceof TypeError) throw new HttpError(400,"invalid_customer_review",error.message);
      throw error;
    }
  }
  const catalogReviewsMatch=url.pathname.match(/^\/api\/catalog\/([^/]+)\/reviews$/u);
  if(catalogReviewsMatch&&request.method==="GET"){
    const database=requireDatabase(env),slug=decodeURIComponent(catalogReviewsMatch[1]);
    const app=createCatalogApplication({repository:new PostgresCatalogRepository(database,{clock:()=>now})});
    const product=await app.getPublicProduct(slug,{locale:"es"});
    if(!product) throw new HttpError(404,"product_not_found","No se encontró el producto.");
    const reviews=await new PostgresCustomerEngagementRepository(database,{clock:()=>now}).listPublicReviews(product.id);
    return json({success:true,reviews});
  }

  if (url.pathname.startsWith("/media/") && request.method === "GET") {
    if (!env?.PHOTOS || typeof env.PHOTOS.get !== "function") throw new HttpError(503, "photo_storage_unavailable", "El almacenamiento de fotos no está configurado.");
    const key = decodeURIComponent(url.pathname.slice("/media/".length));
    if (!key.startsWith("products/") || key.includes("..")) throw new HttpError(400, "invalid_photo_key", "La ruta de la imagen no es válida.");

    // Fixed, bounded renditions for public product photos. Any transformation
    // failure falls through to the original R2 object so images remain available.
    const imageTransform = resolvePublicMediaImageTransform(request.url, request.headers);
    if (imageTransform) {
      try {
        const sourceUrl = getOriginalPublicMediaUrl(request.url);
        const transformHeaders = new Headers();
        const accept = request.headers.get("Accept");
        if (accept) transformHeaders.set("Accept", accept);
        const transformed = await fetch(
          new Request(sourceUrl, { method: "GET", headers: transformHeaders }),
          { cf: { image: imageTransform } },
        );
        const contentType = transformed.headers.get("Content-Type") || "";
        if (transformed.ok && /^image\//iu.test(contentType)) {
          const headers = new Headers(transformed.headers);
          headers.set("Cache-Control", "public, max-age=31536000, immutable");
          headers.set("X-Content-Type-Options", "nosniff");
          const vary = new Set((headers.get("Vary") || "").split(",").map(value => value.trim()).filter(Boolean));
          vary.add("Accept");
          headers.set("Vary", [...vary].join(", "));
          return new Response(transformed.body, {
            status: transformed.status,
            statusText: transformed.statusText,
            headers,
          });
        }
      } catch {
        // Transformation is an optimization only; original delivery remains the fallback.
      }
    }

    const object = await env.PHOTOS.get(key);
    if (!object) throw new HttpError(404, "photo_not_found", "La imagen no existe.");
    const headers = new Headers();
    if (typeof object.writeHttpMetadata === "function") object.writeHttpMetadata(headers);
    headers.set("Cache-Control","public, max-age=31536000, immutable");
    if (object.httpEtag) headers.set("ETag",object.httpEtag);
    headers.set("X-Content-Type-Options","nosniff");
    return new Response(object.body,{headers});
  }
  if (url.pathname === "/api/health" && request.method === "GET") {
    const database = requireDatabase(env);
    const result = await database.prepare("SELECT 1 AS ok").first();
    return json({ success: true, database: result?.ok === 1 ? "connected" : "unavailable" });
  }
  if (url.pathname === "/api/public/after-sales-policy" && request.method === "GET") {
    const policy = await new PostgresAfterSalesPolicyRepository(requireDatabase(env), { clock: () => now }).getPublicPolicy();
    return json({ success: true, policy });
  }
  if (url.pathname === "/api/analytics/events" && request.method === "POST") {
    assertSameOrigin(request, url, env);
    const event = normalizeAnalyticsEvent(await readJson(request), {
      userAgent: request.headers.get("User-Agent") || "",
      referer: request.headers.get("Referer") || "",
      origin: request.headers.get("Origin") || "",
      cf: request.cf || null,
      now,
    });
    const result = await new PostgresAnalyticsRepository(requireDatabase(env), { clock: () => now })
      .recordEvent(event);
    return json({ success: true, recorded: result.recorded }, 202);
  }
  if (url.pathname === "/api/public/orders" && request.method === "POST") {
    assertSameOrigin(request, url, env);
    const body = await readJson(request);
    const database = requireDatabase(env);
    try {
      let customerAccountId = null;
      const customerToken = readCustomerSessionToken(request);
      if (customerToken && customerToken.length <= 128) {
        const customerSession = await new PostgresCustomerEngagementRepository(database, { clock: () => now })
          .resolveSession(await sha256Base64Url(customerToken), now);
        customerAccountId = customerSession?.accountId ?? null;
      }
      const order = await new PostgresPublicOrderRepository(database, { clock: () => now })
        .createOrder(body, { customerAccountId });
      return json({ success: true, order: {
        id: order.id, reference: order.reference, status: order.status,
        currencyCode: order.currencyCode, paymentMethod: order.paymentMethod, totalMinor: order.totalMinor, createdAt: order.createdAt,
        items: order.items.map(item => ({ productId: item.productId, productName: item.productName, quantity: item.quantity,
          currencyCode: item.currencyCode, minorUnit: item.minorUnit, unitPriceMinor: item.unitPriceMinor, lineTotalMinor: item.lineTotalMinor })),
      } }, 201);
    } catch (error) {
      if (error instanceof PublicOrderProductError) throw new HttpError(409, "public_order_product_unavailable", error.message);
      if (error instanceof PublicOrderOwnershipConflictError) throw new HttpError(409, "public_order_idempotency_conflict", error.message);
      if (error instanceof TypeError) throw new HttpError(400, "invalid_public_order", error.message);
      throw error;
    }
  }
  const publicTrackingMatch = url.pathname.match(/^\/api\/public\/deliveries\/track\/([A-F0-9]{32})$/u);
  if (publicTrackingMatch && request.method === "GET") {
    const delivery = await new PostgresOrderDeliveryRepository(requireDatabase(env), { clock: () => now })
      .getByTrackingReference(publicTrackingMatch[1]);
    if (!delivery) throw new HttpError(404, "delivery_not_found", "No se encontró el seguimiento solicitado.");
    return json({
      success: true,
      tracking: {
        trackingReference: delivery.trackingReference,
        status: delivery.status,
        carrier: delivery.carrier,
        estimatedMinDays: delivery.estimatedMinDays,
        estimatedMaxDays: delivery.estimatedMaxDays,
        updatedAt: delivery.updatedAt,
        events: delivery.events,
      },
    });
  }

  if (url.pathname === "/api/advisor/similar-fragrance" && request.method === "POST") {
    assertSameOrigin(request, url, env);
    const body = await readJson(request);
    if (!body || typeof body !== "object" || Array.isArray(body) ||
        typeof body.query !== "string" || body.query.trim().length < 2 || body.query.trim().length > 100) {
      throw new HttpError(400, "invalid_fragrance_reference", "Indicá el nombre de una fragancia válido.");
    }
    if (!env?.JBAE_FRAGRANCE || typeof env.JBAE_FRAGRANCE.fetch !== "function") {
      throw new HttpError(503, "jbae_fragrance_unavailable", "El motor olfativo no está disponible para comparar esta fragancia en este momento.");
    }
    const query = body.query.trim();
    let upstream;
    try {
      upstream = await env.JBAE_FRAGRANCE.fetch(new Request("https://jbae.internal/v1/fragrance/search", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Accept": "application/json" },
        body: JSON.stringify({ query, limit: 6 }),
      }));
    } catch {
      throw new HttpError(503, "jbae_fragrance_unavailable", "No se pudo consultar la ficha olfativa de referencia.");
    }
    if (!upstream.ok) throw new HttpError(503, "jbae_fragrance_unavailable", "No se pudo consultar la ficha olfativa de referencia.");
    const result = await upstream.json().catch(() => null);
    if (!result || result.engine !== "JBAE" || !Array.isArray(result.matches)) {
      throw new HttpError(502, "invalid_jbae_response", "El motor olfativo devolvió una respuesta no reconocida.");
    }
    const normalizeIdentity = value => String(value ?? "").normalize("NFD")
      .replace(/[\u0300-\u036f]/gu, "").toLocaleLowerCase("es")
      .replace(/[^a-z0-9]+/gu, " ").trim();
    const queryKey = normalizeIdentity(query);
    const identity = match => {
      if (!match || typeof match !== "object" || Array.isArray(match)) return null;
      const nested = match.product ?? match.perfume ?? match.fragrance ?? match;
      const value = match.value && typeof match.value === "object" && !Array.isArray(match.value) ? match.value : {};
      const attributes = nested.attributes ?? nested.profile ?? match.attributes ?? value.attributes ?? value;
      const pyramid = attributes.pyramid ?? value.pyramid ?? {};
      const name = String(nested.name ?? match.name ?? value.name ?? value.identity ?? "").trim();
      const brand = String(nested.brand ?? nested.house ?? match.brand ?? match.house ?? value.brand ?? value.house ?? "").trim();
      if (!name || !brand) return null;
      const nameKey = normalizeIdentity(name);
      const aliases = [name, brand + " " + name, name + " " + brand].map(normalizeIdentity);
      // Accept a distinctive product-name query without requiring the customer
      // to type its brand (for example, "Sauvage" -> "Dior Sauvage").
      if (!aliases.includes(queryKey) && !nameKey.endsWith(" " + queryKey)) return null;
      const noteList = input => Array.isArray(input) ? input.filter(item => typeof item === "string" && item.trim()).slice(0, 24)
        : typeof input === "string" ? input.split(/[,;|\n/]+/u).map(item => item.trim()).filter(Boolean).slice(0, 24) : [];
      const source = match.evidence?.source ?? match.source ?? value.source ?? {};
      return {
        name,
        brand,
        olfactoryFamily: attributes.olfactoryFamily ?? attributes.scentFamily ?? attributes.family ?? nested.family ?? value.family ?? "",
        accords: noteList(attributes.accords ?? value.accords),
        aromaticProfiles: noteList(attributes.aromaticProfiles ?? value.aromaticProfiles),
        topNotes: noteList(attributes.topNotes ?? attributes.top_notes ?? pyramid.top ?? value.topNotes),
        heartNotes: noteList(attributes.heartNotes ?? attributes.middleNotes ?? attributes.heart_notes ?? attributes.middle_notes ?? pyramid.heart ?? value.heartNotes),
        baseNotes: noteList(attributes.baseNotes ?? attributes.base_notes ?? pyramid.base ?? value.baseNotes),
        evidenceStatus: String(match.evidence?.status ?? match.status ?? "unconfirmed").slice(0, 40),
        source: {
          name: String(source.name ?? source.label ?? "").slice(0, 120),
          url: String(source.url ?? "").slice(0, 500),
        },
      };
    };
    const reference = result.matches.map(identity).find(Boolean);
    if (!reference) {
      return json({
        success: true,
        referenceFound: false,
        query,
        minimumSimilarity: 60,
        referenceDataSufficient: false,
        alternatives: [],
      });
    }
    const database = requireDatabase(env);
    const application = createCatalogApplication({ repository: new PostgresCatalogRepository(database) });
    const recommendations = await application.recommendSimilarFragrances(reference);
    return json({
      success: true,
      referenceFound: true,
      reference: { name: reference.name, brand: reference.brand, sourceStatus: reference.evidenceStatus, sourceName: reference.source.name },
      query,
      ...recommendations,
    });
  }

  if (url.pathname === "/api/advisor/fragrance" && request.method === "POST") {
    assertSameOrigin(request, url, env);
    const body = await readJson(request);
    const database = requireDatabase(env);
    const application = createCatalogApplication({ repository: new PostgresCatalogRepository(database) });
    const advice = await application.adviseFragrance(body);
    return json({ success: true, ...advice });
  }
  if (url.pathname === "/api/catalog" && request.method === "GET") {
    const database = requireDatabase(env);
    const application = createCatalogApplication({ repository: new PostgresCatalogRepository(database) });
    return handlePublicCatalog(url, application);
  }
  if (url.pathname.startsWith("/api/catalog/") && request.method === "GET") {
    const database = requireDatabase(env);
    const slug = decodeURIComponent(url.pathname.slice("/api/catalog/".length));
    if (!slug || slug.includes("/")) throw new HttpError(400, "invalid_product_slug", "A valid product slug is required");
    const application = createCatalogApplication({ repository: new PostgresCatalogRepository(database) });
    const product = await application.getPublicProduct(slug, {
      locale: url.searchParams.get("locale") === "en" ? "en" : "es",
    });
    if (!product) throw new HttpError(404, "product_not_found", "Published product was not found");
    return json({ success: true, product });
  }
  if (url.pathname.startsWith("/api/admin/")) {
    const database = requireDatabase(env);
    const application = createCatalogApplication({ repository: new PostgresCatalogRepository(database) });
    return handleAdmin(request, url, application, database, now, env);
  }
  throw new HttpError(404, "api_route_not_found", "API route was not found");
}

export async function dispatchScheduledAutomationAlerts(env, { clock } = {}) {
  const now = nowFrom(clock);
  let requestEnv = env || {};
  let client = null;
  try {
    if (!requestEnv.DB && requestEnv.DATABASE_URL) {
      const { Client } = await import("@neondatabase/serverless");
      client = new Client(requestEnv.DATABASE_URL);
      await client.connect();
      requestEnv = { ...requestEnv, DB: new NeonDatabase(client) };
    }
    const database = requireDatabase(requestEnv);
    return await dispatchPendingAutomationAdminAlerts({
      automationRepository: new PostgresAutomationRepository(database, { clock: () => now }),
      notificationsRepository: new PostgresAdminNotificationsRepository(database, { clock: () => now }),
      env: requestEnv,
      clock: () => now,
      limit: 25,
      maxAttempts: 10,
    });
  } finally {
    if (client) {
      try { await client.end(); } catch {}
    }
  }
}

export default {
  async scheduled(controller, env) {
    try {
      const result = await dispatchScheduledAutomationAlerts(env);
      console.log(JSON.stringify({
        level: "info",
        event: "automation_admin_alert_dispatch",
        scheduledTime: Number.isFinite(Number(controller?.scheduledTime)) ? Number(controller.scheduledTime) : null,
        ...result,
      }));
    } catch (error) {
      console.error(JSON.stringify({
        level: "error",
        event: "automation_admin_alert_dispatch_failed",
        message: error instanceof Error ? error.message : "Unknown alert dispatch error",
      }));
      throw error;
    }
  },
  async fetch(request, env) {
    const requestStartedAt = performance.now();
    const url = new URL(request.url);
    let client = null;
    try {
      if ((url.pathname.startsWith("/api/") || url.pathname.startsWith("/media/")) && request.method === "OPTIONS") {
        if (!isAllowedOrigin(request, env)) {
          return secureResponse(json({ success:false, error:"origin_rejected", message:"Request origin is not allowed" },403), request, env || {}, requestStartedAt);
        }
        return secureResponse(new Response(null, { status:204 }), request, env, requestStartedAt);
      }
      if (!url.pathname.startsWith("/api/") && !url.pathname.startsWith("/media/")) {
        if (env?.ASSETS?.fetch) return secureResponse(await env.ASSETS.fetch(request), request, env, requestStartedAt);
        return secureResponse(json({ success:false, error:"static_assets_not_configured" },404), request, env || {}, requestStartedAt);
      }
      if (request.method === "POST" &&
          (url.pathname === "/api/auth/login" || url.pathname === "/api/auth/setup" ||
           url.pathname === "/api/auth/passkeys/login/options" ||
           url.pathname === "/api/auth/passkeys/login/verify")) {
        const rateLimitPath = url.pathname.startsWith("/api/auth/passkeys/login/") ? "/api/auth/login" : url.pathname;
        const rateLimitResponse = await checkOwnerAuthRateLimit(request, env || {}, rateLimitPath);
        if (rateLimitResponse) return secureResponse(rateLimitResponse, request, env || {}, requestStartedAt);
      }

      if (request.method === "GET" && (url.pathname === "/api/catalog" || url.pathname.startsWith("/api/catalog/"))) {
        const rateLimitResponse = await checkPublicCatalogRateLimit(request, env || {});
        if (rateLimitResponse) return secureResponse(rateLimitResponse, request, env || {}, requestStartedAt);
      }

      if (request.method === "GET" && url.pathname.startsWith("/api/public/deliveries/track/")) {
        const rateLimitResponse = await checkPublicOrderRateLimit(request, env || {});
        if (rateLimitResponse) return secureResponse(rateLimitResponse, request, env || {}, requestStartedAt);
      }

      if (request.method === "POST" && url.pathname === "/api/public/orders") {
        const rateLimitResponse = await checkPublicOrderRateLimit(request, env || {});
        if (rateLimitResponse) return secureResponse(rateLimitResponse, request, env || {}, requestStartedAt);
      }

      if (request.method === "POST" &&
          (url.pathname === "/api/customer/auth/login" || url.pathname === "/api/customer/auth/register")) {
        const rateLimitResponse = await checkPublicCustomerAuthRateLimit(request, env || {});
        if (rateLimitResponse) return secureResponse(rateLimitResponse, request, env || {}, requestStartedAt);
      }

      if (request.method === "POST" && url.pathname === "/api/analytics/events") {
        const rateLimitResponse = await checkPublicAnalyticsRateLimit(request, env || {});
        if (rateLimitResponse) return secureResponse(rateLimitResponse, request, env || {}, requestStartedAt);
      }

      if (request.method === "POST" && ["/api/advisor/fragrance", "/api/advisor/similar-fragrance"].includes(url.pathname)) {
        const rateLimitResponse = await checkPublicAdvisorRateLimit(request, env || {});
        if (rateLimitResponse) return secureResponse(rateLimitResponse, request, env || {}, requestStartedAt);
      }

      if (request.method === "GET" && url.pathname.startsWith("/media/") &&
          !/image-resizing/iu.test(request.headers.get("Via") || "")) {
        const rateLimitResponse = await checkPublicMediaRateLimit(request, env || {});
        if (rateLimitResponse) return secureResponse(rateLimitResponse, request, env || {}, requestStartedAt);
      }
      let requestEnv = env || {};
      if (!requestEnv.DB && requestEnv.DATABASE_URL) {
        const { Client } = await import("@neondatabase/serverless");
        client = new Client(requestEnv.DATABASE_URL);
        await client.connect();
        requestEnv = { ...requestEnv, DB:new NeonDatabase(client) };
      }
      const response = await handleRequest(request, requestEnv);
      const isAdminMutation = url.pathname.startsWith("/api/admin/") &&
        ["POST", "PUT", "PATCH", "DELETE"].includes(request.method);
      const hasDedicatedAudit = url.pathname.startsWith("/api/admin/security/") ||
        url.pathname.startsWith("/api/admin/staff") ||
        url.pathname === "/api/admin/audit";
      if (response.ok && isAdminMutation && !hasDedicatedAudit) {
        try {
          const database = requireDatabase(requestEnv);
          const actorSession = await requireAdmin(request, database, new Date());
          await new PostgresAdminSecurityRepository(database).recordSecurityEvent({
            action: "admin.mutation_succeeded",
            resourceType: "admin_route",
            resourceId: url.pathname,
            outcome: "success",
            metadata: { method: request.method, status: response.status },
          }, {
            id: actorSession.user?.id ?? actorSession.id ?? null,
            displayName: actorSession.user?.displayName ?? "",
          });
        } catch (auditError) {
          console.error(JSON.stringify({
            level: "error",
            event: "admin_mutation_audit_failed",
            path: url.pathname,
            method: request.method,
            message: auditError instanceof Error ? auditError.message : "Unknown audit error",
          }));
        }
      }
      return secureResponse(response, request, requestEnv, requestStartedAt);
    } catch(error) {
      let response;
      if (error instanceof HttpError) response = json({success:false,error:error.code,message:error.message},error.status);
      else if (error instanceof PhotoUploadError) response = json({success:false,error:error.code,message:error.message},error.status);
      else if (error instanceof TypeError) response = json({success:false,error:"validation_failed",message:error.message},400);
      else {
        console.error(JSON.stringify({level:"error",event:"perfumeria_api_error",message:error instanceof Error?error.message:"Unknown error",path:url.pathname,method:request.method}));
        response = json({success:false,error:"internal_error",message:"The request could not be completed"},500);
      }
      return secureResponse(response, request, env || {}, requestStartedAt);
    } finally {
      if(client) { try { await client.end(); } catch {} }
    }
  },
};
