import { createCloudflareWorkerRateLimit } from "../security/jb-security-guard/cloudflare-worker-rate-limit.js";

const RATE_LIMIT_SECRET_NAME = "JB_RATE_LIMIT_IDENTITY_SECRET";
const RATE_LIMIT_REQUIRED_NAME = "JB_SECURITY_GUARD_RATE_LIMIT_REQUIRED";
const TRUSTED_CLIENT_IP_PATTERN = /^[0-9a-fA-F:.]{3,64}$/u;

function unavailableResponse() {
  return new Response(JSON.stringify({
    success: false,
    error: "security_rate_limit_unavailable",
    message: "The authentication security control is temporarily unavailable.",
  }), {
    status: 503,
    headers: {
      "Cache-Control": "no-store",
      "Content-Type": "application/json; charset=utf-8",
      "Retry-After": "5",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

/**
 * Protect public owner-authentication endpoints with the Worker-native
 * JB Security Guard rate-limit adapter. The identity is supplied by
 * Cloudflare's CF-Connecting-IP header, never by a browser-controlled
 * account, body, cookie, or X-Forwarded-For value.
 */
export async function checkOwnerAuthRateLimit(request, env, pathname) {
  const required = env?.[RATE_LIMIT_REQUIRED_NAME] === "true";
  const binding = env?.AUTH_RATE_LIMIT;

  if (!binding) return required ? unavailableResponse() : null;

  const identitySecret = env?.[RATE_LIMIT_SECRET_NAME];
  if (typeof identitySecret !== "string" ||
      new TextEncoder().encode(identitySecret).byteLength < 32) {
    return unavailableResponse();
  }

  const clientIp = request.headers.get("CF-Connecting-IP")?.trim() ?? "";
  if (!TRUSTED_CLIENT_IP_PATTERN.test(clientIp)) {
    return unavailableResponse();
  }

  try {
    const limiter = createCloudflareWorkerRateLimit({
      binding,
      namespace: "perfumeria-jb-auth",
      identitySecret,
      mode: "enforce",
      periodSeconds: 60,
      failureMode: "closed",
    });
    const scope = pathname === "/api/auth/setup" ? "owner-setup" : "owner-login";
    const decision = await limiter.check({ identity: clientIp, scope });
    return decision.response ?? null;
  } catch {
    // Fail closed: never continue a login/setup attempt when the configured
    // security control cannot be initialized or evaluated.
    return unavailableResponse();
  }
}


const PUBLIC_RATE_LIMIT_SECRET_NAME = "JB_RATE_LIMIT_IDENTITY_SECRET";
const PUBLIC_RATE_LIMIT_REQUIRED_NAME = "JB_SECURITY_GUARD_PUBLIC_RATE_LIMIT_REQUIRED";

function publicRateLimitUnavailableResponse() {
  return new Response(JSON.stringify({
    success: false,
    error: "security_rate_limit_unavailable",
    message: "The public security control is temporarily unavailable.",
  }), {
    status: 503,
    headers: {
      "Cache-Control": "no-store",
      "Content-Type": "application/json; charset=utf-8",
      "Retry-After": "5",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

async function checkPublicRateLimit(request, env, { bindingName, namespace, scope }) {
  const required = env?.[PUBLIC_RATE_LIMIT_REQUIRED_NAME] === "true";
  const binding = env?.[bindingName];
  if (!binding) return required ? publicRateLimitUnavailableResponse() : null;

  const identitySecret = env?.[PUBLIC_RATE_LIMIT_SECRET_NAME];
  if (typeof identitySecret !== "string" ||
      new TextEncoder().encode(identitySecret).byteLength < 32) {
    return publicRateLimitUnavailableResponse();
  }

  const clientIp = request.headers.get("CF-Connecting-IP")?.trim() ?? "";
  if (!TRUSTED_CLIENT_IP_PATTERN.test(clientIp)) {
    return publicRateLimitUnavailableResponse();
  }

  try {
    const limiter = createCloudflareWorkerRateLimit({
      binding,
      namespace,
      identitySecret,
      mode: "enforce",
      periodSeconds: 60,
      failureMode: "closed",
      onEvent(event) {
        console.warn(JSON.stringify({
          level: event.severity === "critical" ? "error" : "warn",
          event: "security_rate_limit",
          action: event.action,
          policy: event.policy,
          scope: event.scope,
          path: new URL(request.url).pathname,
          cfRay: request.headers.get("CF-Ray") || undefined,
        }));
      },
    });
    const decision = await limiter.check({ identity: clientIp, scope });
    return decision.response ?? null;
  } catch {
    return publicRateLimitUnavailableResponse();
  }
}

/** Shared budget across the public catalogue and product-detail endpoints. */
export function checkPublicCatalogRateLimit(request, env) {
  return checkPublicRateLimit(request, env, {
    bindingName: "CATALOG_RATE_LIMIT",
    namespace: "perfumeria-jb-public",
    scope: "catalog-read",
  });
}

/** Separate lower budget for the database-backed fragrance advisor. */
export function checkPublicAdvisorRateLimit(request, env) {
  return checkPublicRateLimit(request, env, {
    bindingName: "ADVISOR_RATE_LIMIT",
    namespace: "perfumeria-jb-public",
    scope: "fragrance-advisor",
  });
}

/** A higher threshold supports normal product galleries while limiting abuse. */
export function checkPublicMediaRateLimit(request, env) {
  return checkPublicRateLimit(request, env, {
    bindingName: "MEDIA_RATE_LIMIT",
    namespace: "perfumeria-jb-public",
    scope: "public-media",
  });
}


/** Reuse the existing public catalogue limiter with a separate analytics-ingest scope. */
export function checkPublicAnalyticsRateLimit(request, env) {
  return checkPublicRateLimit(request, env, {
    bindingName: "CATALOG_RATE_LIMIT",
    namespace: "perfumeria-jb-public",
    scope: "analytics-ingest",
  });
}


/** Separate low-volume budget for persisted storefront order requests. */
export function checkPublicOrderRateLimit(request, env) {
  return checkPublicRateLimit(request, env, {
    bindingName: "CATALOG_RATE_LIMIT",
    namespace: "perfumeria-jb-public",
    scope: "public-order-create",
  });
}


/** Separate low-volume budget for customer account creation and login. */
export function checkPublicCustomerAuthRateLimit(request, env) {
  return checkPublicRateLimit(request, env, {
    bindingName: "CATALOG_RATE_LIMIT",
    namespace: "perfumeria-jb-public",
    scope: "customer-auth",
  });
}
