import { PhotoUploadError } from "../security/jb-security-guard/cloudflare-worker-upload-inspector.js";

export class HttpError extends Error {
  constructor(status, code, message) {
    super(message);
    this.name = "HttpError";
    this.status = status;
    this.code = code;
  }
}

export function json(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "same-origin",
      ...extraHeaders,
    },
  });
}

/** Decode one path component and reject malformed or ambiguous separators. */
export function decodePathSegment(value, { allowSlash = false, maxLength = 256 } = {}) {
  let decoded;
  try {
    decoded = decodeURIComponent(String(value ?? ""));
  } catch {
    throw new HttpError(400, "invalid_path_parameter", "La ruta solicitada contiene un parámetro inválido.");
  }

  const hasControlCharacter = /[\u0000-\u001f\u007f]/u.test(decoded);
  if (
    !decoded ||
    decoded.length > maxLength ||
    hasControlCharacter ||
    decoded.includes("\\") ||
    (!allowSlash && decoded.includes("/"))
  ) {
    throw new HttpError(400, "invalid_path_parameter", "La ruta solicitada contiene un parámetro inválido.");
  }

  return decoded;
}

export function resolveRequestId(request) {
  const cloudflareRay = request.headers.get("CF-Ray")?.trim() ?? "";
  if (/^[a-f0-9]{16,32}(?:-[a-z]{3,8})?$/iu.test(cloudflareRay)) return cloudflareRay;
  return crypto.randomUUID();
}

/** Convert known operational errors into stable client responses. */
export function createErrorResponse(error) {
  if (error instanceof HttpError) {
    return { response: json({ success: false, error: error.code, message: error.message }, error.status), shouldLog: false };
  }
  if (error instanceof PhotoUploadError) {
    return { response: json({ success: false, error: error.code, message: error.message }, error.status), shouldLog: false };
  }
  if (error instanceof TypeError) {
    return { response: json({ success: false, error: "validation_failed", message: error.message }, 400), shouldLog: false };
  }

  return {
    response: json({ success: false, error: "internal_error", message: "The request could not be completed" }, 500),
    shouldLog: true,
  };
}

/** Log only safe diagnostic metadata; never include request bodies or SQL parameters. */
export function logUnexpectedError(error, { requestId, path, method } = {}, logger = console.error) {
  logger(JSON.stringify({
    level: "error",
    event: "perfumeria_api_error",
    requestId,
    errorName: error instanceof Error ? error.name : "UnknownError",
    path,
    method,
  }));
}

/** Cleanup errors must remain visible without replacing the primary response. */
export function logCleanupFailure(error, { requestId, path, method } = {}, logger = console.warn) {
  logger(JSON.stringify({
    level: "warn",
    event: "database_client_cleanup_failed",
    requestId,
    errorName: error instanceof Error ? error.name : "UnknownError",
    path,
    method,
  }));
}
