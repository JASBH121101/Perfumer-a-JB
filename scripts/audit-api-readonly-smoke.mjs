import { readFile } from "node:fs/promises";

const CONFIG_PATH = "public/assets/runtime-config.js";
const EXPECTED_ORIGINS = [
  "https://jasbh121101.github.io",
  "https://feature-maison-jb-featured-p.perfumeria-jb.pages.dev",
];
const ALLOWED_AVAILABILITY = new Set(["available", "on_order", "out_of_stock", "unknown"]);
const failures = [];
let checks = 0;

function verify(condition, message) {
  checks += 1;
  if (!condition) {
    failures.push(message);
    console.error("FAIL:", message);
  }
}

function owns(value, key) {
  return value !== null && typeof value === "object" && Object.prototype.hasOwnProperty.call(value, key);
}

const runtimeConfig = await readFile(CONFIG_PATH, "utf8");
const apiMatch = runtimeConfig.match(/apiBaseUrl\s*:\s*["']([^"']+)["']/u);
if (!apiMatch) throw new Error("No se encontró apiBaseUrl en " + CONFIG_PATH);

const apiBase = new URL(apiMatch[1]);
if (apiBase.protocol !== "https:" || !apiBase.hostname.endsWith(".workers.dev")) {
  throw new Error("La auditoría remota solo admite un API HTTPS workers.dev configurado explícitamente.");
}
if (!apiBase.pathname.endsWith("/api/")) {
  throw new Error("apiBaseUrl debe terminar en /api/ para mantener las rutas bajo el prefijo API.");
}

console.log("Read-only API smoke target:", apiBase.origin + apiBase.pathname);
console.log("Allowed storefront origins:", EXPECTED_ORIGINS.join(", "));
console.log("Mutation methods enabled: none (GET/OPTIONS only).");

async function request(path, origin, method = "GET") {
  if (!["GET", "OPTIONS"].includes(method)) {
    throw new Error("Read-only smoke audit blocked unsupported method: " + method);
  }
  const headers = {
    Origin: origin,
    Accept: "application/json",
  };
  if (method === "OPTIONS") {
    headers["Access-Control-Request-Method"] = "POST";
    headers["Access-Control-Request-Headers"] = "authorization,content-type";
  }

  const response = await fetch(new URL(path.replace(/^\/+/, ""), apiBase), {
    method,
    headers,
    redirect: "manual",
    signal: AbortSignal.timeout(15000),
  });
  const raw = await response.text();
  let json = null;
  try { json = raw ? JSON.parse(raw) : null; } catch {}
  console.log(JSON.stringify({
    origin,
    method,
    path: "/" + path.replace(/^\/+/, ""),
    status: response.status,
    contentType: response.headers.get("content-type"),
    allowOrigin: response.headers.get("access-control-allow-origin"),
    allowCredentials: response.headers.get("access-control-allow-credentials"),
  }));
  return { response, json, raw };
}

function verifyCors(result, origin, label) {
  verify(result.response.headers.get("access-control-allow-origin") === origin,
    label + " must echo the requesting allowed origin.");
}

function verifyNoPrivateCatalogFields(product, label) {
  for (const field of ["stockQuantity", "purchaseCost", "availabilityMode", "stock_quantity"]) {
    verify(!owns(product, field), label + " must not expose " + field + ".");
  }
  if (product?.attributes && typeof product.attributes === "object") {
    for (const field of ["availability", "availabilityMode", "purchaseCost"]) {
      verify(!owns(product.attributes, field), label + ".attributes must not expose " + field + ".");
    }
  }
}

async function auditOrigin(origin) {
  const preflight = await request("auth/setup", origin, "OPTIONS");
  verify(preflight.response.status === 204, "CORS preflight must return 204 for " + origin + ".");
  verifyCors(preflight, origin, "CORS preflight");
  verify((preflight.response.headers.get("access-control-allow-headers") || "").toLowerCase().includes("authorization"),
    "CORS must allow Authorization for " + origin + ".");
  verify(preflight.response.headers.get("access-control-allow-credentials") === "true",
    "CORS must allow credentials for " + origin + ".");

  const health = await request("health", origin);
  verify(health.response.status === 200 && health.json?.success === true && health.json?.database === "connected",
    "Health check must confirm a connected database for " + origin + ".");
  verifyCors(health, origin, "Health response");

  const setup = await request("auth/setup-status", origin);
  verify(setup.response.status === 200 && typeof setup.json?.setupRequired === "boolean",
    "Setup status must return a boolean setupRequired value for " + origin + ".");
  verify(setup.json?.setupRequired === false, "The owner account must already be initialized for " + origin + ".");
  verifyCors(setup, origin, "Setup-status response");

  const catalog = await request("catalog", origin);
  verify(catalog.response.status === 200 && catalog.json?.success === true && Array.isArray(catalog.json?.products),
    "Public catalog must return a successful products array for " + origin + ".");
  verify((catalog.json?.products?.length || 0) > 0, "Public catalog must contain at least one product for " + origin + ".");
  verifyCors(catalog, origin, "Catalog response");

  const products = Array.isArray(catalog.json?.products) ? catalog.json.products : [];
  for (const product of products) {
    verify(product && typeof product.slug === "string" && product.slug.length > 0 && typeof product.name === "string",
      "Catalog products must include a valid slug and name for " + origin + ".");
    verify(ALLOWED_AVAILABILITY.has(product?.availability),
      "Catalog availability must use an approved value for " + String(product?.slug || "(unknown)") + ".");
    verify(Number.isSafeInteger(product?.maxOrderQuantity) &&
      product.maxOrderQuantity >= 0 && product.maxOrderQuantity <= 20,
      "Catalog order limit must be an integer from 0 to 20 for " + String(product?.slug || "(unknown)") + ".");
    if (product?.availability === "available") {
      verify(product.maxOrderQuantity >= 1, "Available products must allow at least one unit.");
    }
    if (product?.availability === "on_order") {
      verify(product.maxOrderQuantity === 20, "On-order products must use the configured cap of 20.");
    }
    if (["out_of_stock", "unknown"].includes(product?.availability)) {
      verify(product.maxOrderQuantity === 0, "Unavailable products must expose a zero order limit.");
    }
    verifyNoPrivateCatalogFields(product, "Public catalog product " + String(product?.slug || "(unknown)"));
  }

  const sample = products.find(product => typeof product?.slug === "string" && product.slug);
  if (sample) {
    const detail = await request("catalog/" + encodeURIComponent(sample.slug), origin);
    verify(detail.response.status === 200 && detail.json?.success === true &&
      detail.json?.product?.slug === sample.slug,
      "Public product detail must resolve the selected catalog product for " + origin + ".");
    verify(detail.json?.product?.availability === sample.availability &&
      detail.json?.product?.maxOrderQuantity === sample.maxOrderQuantity,
      "Catalog and product-detail availability projections must agree for " + sample.slug + ".");
    verifyNoPrivateCatalogFields(detail.json?.product, "Public product detail " + sample.slug);
    verifyCors(detail, origin, "Product-detail response");
  }

  // No cookie or Authorization header is sent. resolveAdminSession returns before
  // querying or updating a session when the request has no session cookie.
  const protectedPaths = [
    "auth/me",
    "admin/sales/orders",
    "admin/bootstrap-data",
    "admin/cash-register/session",
    "admin/bank-accounts",
  ];
  for (const path of protectedPaths) {
    const result = await request(path, origin);
    verify(result.response.status === 401 && result.json?.error === "authentication_required",
      "Unauthenticated " + path + " must return application JSON 401 for " + origin + ".");
    verify(!(result.response.headers.get("content-type") || "").toLowerCase().includes("text/html"),
      "Unauthenticated " + path + " must not be intercepted by an HTML access page.");
    verifyCors(result, origin, "Protected route " + path);
  }
}

for (const origin of EXPECTED_ORIGINS) {
  console.log("\nAuditing origin:", origin);
  await auditOrigin(origin);
}

console.log("\nRead-only remote API smoke summary:", JSON.stringify({
  checks,
  failures: failures.length,
  methodsUsed: ["GET", "OPTIONS"],
  writesAttempted: 0,
  failuresList: failures,
}));
if (failures.length) process.exitCode = 1;
