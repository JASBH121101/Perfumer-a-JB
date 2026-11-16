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
