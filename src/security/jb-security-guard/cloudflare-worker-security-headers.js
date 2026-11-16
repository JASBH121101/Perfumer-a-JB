/**
 * Worker-native adaptation of JB Security Guard security-headers.js.
 * Upstream source: JASBH121101/JB-Expert-QA/packages/security-guard/src/security-headers.js
 * Upstream commit: b13034868bb50eb4cc4c024212713936406a7ce6
 *
 * The upstream module is Node response middleware. This adapter applies the
 * corresponding headers to Fetch API Responses without Node response objects.
 * CSP is intentionally not emitted until the storefront's script/style policy
 * has been audited; the Worker serves API and media responses, not the site HTML.
 */

const DEFAULT_REFERRER_POLICY = "same-origin";
const DEFAULT_PERMISSIONS_POLICY = "camera=(), microphone=(), geolocation=()";
const HSTS_MAX_AGE_SECONDS = 31_536_000;

function setDefault(headers, name, value) {
  if (!headers.has(name)) headers.set(name, value);
}

/**
 * Apply security headers to every response emitted by the Perfumería JB Worker.
 *
 * HSTS is emitted only for HTTPS requests and intentionally omits
 * includeSubDomains/preload because this Worker does not control every
 * subdomain of the workers.dev zone or a future custom domain.
 */
export function applyCloudflareWorkerSecurityHeaders(response, request) {
  if (!(response instanceof Response)) {
    throw new TypeError("A Fetch API Response is required");
  }
  if (!request || typeof request.url !== "string") {
    throw new TypeError("A request URL is required");
  }

  const url = new URL(request.url);
  const headers = new Headers(response.headers);

  headers.set("X-Content-Type-Options", "nosniff");
  setDefault(headers, "X-Frame-Options", "SAMEORIGIN");
  setDefault(headers, "Referrer-Policy", DEFAULT_REFERRER_POLICY);
  setDefault(headers, "Permissions-Policy", DEFAULT_PERMISSIONS_POLICY);
  headers.delete("X-Powered-By");

  if (url.protocol === "https:" && !headers.has("Strict-Transport-Security")) {
    headers.set("Strict-Transport-Security", "max-age=" + HSTS_MAX_AGE_SECONDS);
  }

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}
