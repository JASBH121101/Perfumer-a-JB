export const API_JSON_HEADERS = Object.freeze({
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "same-origin",
});

export const API_MAX_BODY_BYTES = 128 * 1024;
export const AUTH_DUMMY_PASSWORD_HASH = "pbkdf2-sha256-peppered$100000$MDEyMzQ1Njc4OWFiY2RlZg$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";
export const AUTH_LOGIN_MAX_FAILURES = 6;
export const AUTH_LOGIN_LOCK_MINUTES = 15;
export const OWNER_USERNAME_PATTERN = /^[a-z0-9._-]{3,32}$/u;

export const DEFAULT_ALLOWED_ORIGINS = Object.freeze([
  "https://jasbh121101.github.io",
  "http://localhost:8788",
  "http://127.0.0.1:8788",
]);
