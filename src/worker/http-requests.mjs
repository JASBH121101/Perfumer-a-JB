import { applyCloudflareWorkerSecurityHeaders } from "../security/jb-security-guard/cloudflare-worker-security-headers.js";
import { HttpError, json } from "./http-errors.mjs";

const MAX_BODY_BYTES = 128 * 1024;
const DEFAULT_ALLOWED_ORIGINS = ["https://jasbh121101.github.io","http://localhost:8788","http://127.0.0.1:8788"];
function allowedOrigins(env = {}) {
  const values = Array.isArray(env.ALLOWED_ORIGINS) ? env.ALLOWED_ORIGINS :
    typeof env.ALLOWED_ORIGINS === "string" ? env.ALLOWED_ORIGINS.split(",") : [];
  return new Set([...DEFAULT_ALLOWED_ORIGINS, ...values].map(value => String(value).trim()).filter(Boolean));
}
export function isAllowedOrigin(request, env = {}) {
  const origin = request.headers.get("Origin");
  return Boolean(origin) && (origin === new URL(request.url).origin || allowedOrigins(env).has(origin));
}
function corsHeaders(request, env = {}) {
  const origin = request.headers.get("Origin");
  if (!origin || !isAllowedOrigin(request, env)) return {};
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Accept, Authorization, Content-Type",
    "Access-Control-Allow-Credentials": "true",
    "Access-Control-Expose-Headers": "Server-Timing, CF-Ray, X-Request-Id",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin",
  };
}
function withCors(response, request, env = {}) {
  const headers = new Headers(response.headers);
  for (const [key, value] of Object.entries(corsHeaders(request, env))) headers.set(key, value);
  return new Response(response.body, {status:response.status,statusText:response.statusText,headers});
}

export function secureResponse(response, request, env = {}, startedAt = null, requestId = null) {
  const secured = applyCloudflareWorkerSecurityHeaders(withCors(response, request, env), request);
  const headers = new Headers(secured.headers);
  if (requestId) headers.set("X-Request-Id", requestId);
  if (startedAt !== null) {
    const duration = Math.max(0, performance.now() - startedAt);
    headers.set("Server-Timing", "app;dur=" + duration.toFixed(1));
  }
  return new Response(secured.body, {
    status: secured.status,
    statusText: secured.statusText,
    headers,
  });
}

export function assertOrigin(request, url, env = {}) {
  const origin = request.headers.get("Origin");
  if (!origin || (origin !== url.origin && !allowedOrigins(env).has(origin))) {
    throw new HttpError(403, "origin_rejected", "Request origin is not allowed");
  }
}
export function assertSameOrigin(request, url, env = {}) {
  assertOrigin(request, url, env);
  const contentType = request.headers.get("Content-Type") || "";
  if (!contentType.toLowerCase().startsWith("application/json")) throw new HttpError(415, "json_required", "Content-Type application/json is required");
}

export async function readJson(request) {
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

