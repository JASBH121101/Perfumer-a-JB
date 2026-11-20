import { createServer } from "node:http";
import { createReadStream } from "node:fs";
import { realpath, stat } from "node:fs/promises";
import { extname, join, resolve, sep } from "node:path";
import {
  DEFAULT_STOREFRONT_SETTINGS,
  normalizeStorefrontSettings,
  resolvePublicStorefrontSettings
} from "../src/domain/storefront-settings.mjs";

const root = await realpath(resolve(process.env.PREVIEW_ROOT || "public"));
const axeFile = process.env.AXE_SCRIPT ? await realpath(resolve(process.env.AXE_SCRIPT)) : null;
const port = Number(process.env.PREVIEW_PORT || 8788);
const host = "127.0.0.1";
const mime = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".avif": "image/avif",
  ".webp": "image/webp",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".ico": "image/x-icon",
  ".json": "application/json; charset=utf-8",
  ".woff": "font/woff",
  ".woff2": "font/woff2"
};

const sleep = (ms) => new Promise((resolveSleep) => setTimeout(resolveSleep, ms));
const sendJson = (response, status, payload) => {
  const body = JSON.stringify(payload);
  response.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "content-length": Buffer.byteLength(body),
    "cache-control": "no-store",
    "x-content-type-options": "nosniff"
  });
  response.end(body);
};

const sampleProducts = [
  {
    id: "qa-product-1",
    slug: "aroma-muestra-a",
    name: "Aroma de muestra A",
    description: "Producto ficticio para medir la presentación del catálogo.",
    categoryName: "Perfumes",
    productType: "perfume",
    prices: [{ amount: 650, currency: "NIO" }],
    attributes: {
      brand: "JB QA",
      classification: "Inspiración",
      commercialFamily: "Diseñador",
      olfactoryFamily: "Amaderada",
      topNotes: "Cítricos",
      heartNotes: "Especias",
      baseNotes: "Maderas"
    },
    images: []
  },
  {
    id: "qa-product-2",
    slug: "aroma-muestra-b",
    name: "Aroma de muestra B",
    description: "Segundo producto ficticio para la prueba de carga.",
    categoryName: "Perfumes",
    productType: "perfume",
    prices: [{ amount: 720, currency: "NIO" }],
    attributes: {
      brand: "JB QA",
      classification: "Inspiración",
      commercialFamily: "Árabe",
      olfactoryFamily: "Oriental"
    },
    images: []
  }
];

const adminBootstrap = {
  products: [],
  categories: [],
  currencies: [{ code: "NIO", name: "Córdoba nicaragüense", symbol: "C$" }],
  contacts: [],
  settings: {}
};
// This state exists only for the lifetime of the local QA preview process.
let storefrontSettings = { ...DEFAULT_STOREFRONT_SETTINGS };

async function readJsonBody(request, maxBytes = 8192) {
  const chunks = [];
  let total = 0;
  for await (const chunk of request) {
    total += chunk.length;
    if (total > maxBytes) throw new Error("El cuerpo supera el límite del laboratorio.");
    chunks.push(chunk);
  }
  const raw = Buffer.concat(chunks).toString("utf8");
  const payload = JSON.parse(raw || "{}");
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw new TypeError("La configuración debe ser un objeto JSON.");
  }
  return payload;
}

function isSyntheticAdminRequest(request) {
  return request.headers.authorization === "Bearer synthetic-qa-session";
}

function apiResponse(pathname) {
  if (pathname === "/api/catalog") {
    return {
      page: 1,
      pages: 1,
      total: sampleProducts.length,
      products: sampleProducts,
      categories: [
        { id: "qa-category-1", slug: "perfumes", name: "Perfumes" },
        { id: "qa-category-2", slug: "sets", name: "Sets" }
      ],
      segments: [{ id: "perfumes", label: "Perfumes", count: sampleProducts.length }],
      contacts: [],
      storefront: resolvePublicStorefrontSettings(storefrontSettings)
    };
  }
  if (pathname === "/api/auth/me") {
    return { user: { id: "qa-owner", username: "qa-owner", displayName: "Cuenta de prueba" } };
  }
  if (pathname === "/api/auth/setup-status") return { setupRequired: false };
  if (pathname === "/api/admin/bootstrap-data") {
    return { ...adminBootstrap, settings: { storefront: { ...storefrontSettings } } };
  }
  if (pathname === "/api/admin/sales") return { sales: [] };
  if (pathname === "/api/admin/sales/summary") return { summary: [] };
  if (pathname === "/api/auth/logout") return { success: true };
  return null;
}

const server = createServer(async (request, response) => {
  try {
    const url = new URL(request.url || "/", "http://" + host + ":" + port);
    const pathname = decodeURIComponent(url.pathname);

    if (pathname === "/__qa/axe-core.js" && axeFile) {
      const info = await stat(axeFile);
      response.writeHead(200, {
        "content-type": "text/javascript; charset=utf-8",
        "content-length": info.size,
        "cache-control": "no-store",
        "x-content-type-options": "nosniff"
      });
      createReadStream(axeFile).pipe(response);
      return;
    }
    if (pathname === "/assets/runtime-config.js") {
      const apiBase = "http://" + host + ":" + port + "/api/";
      // QA-only synthetic session: this file is served exclusively by the isolated local preview.
      // The preview API accepts GET/HEAD only and returns synthetic Admin/catalog fixtures.
      const body = "window.PERFUMERIA_CONFIG = Object.freeze({ apiBaseUrl: " +
        JSON.stringify(apiBase) + " });" +
        "try { sessionStorage.setItem('jb_session_token', 'synthetic-qa-session'); } catch {}" +
        String.fromCharCode(10);
      response.writeHead(200, {
        "content-type": "text/javascript; charset=utf-8",
        "content-length": Buffer.byteLength(body),
        "cache-control": "no-store",
        "x-content-type-options": "nosniff"
      });
      response.end(body);
      return;
    }

    if (pathname.startsWith("/api/")) {
      if (request.method === "OPTIONS") {
        response.writeHead(204, {
          "access-control-allow-origin": "http://" + host + ":" + port,
          "access-control-allow-methods": "GET,HEAD,PUT,OPTIONS",
          "access-control-allow-headers": "Authorization,Content-Type,Accept",
          "access-control-allow-credentials": "true",
          "access-control-max-age": "600"
        });
        response.end();
        return;
      }

      // The only simulated write permitted in this lab is the storefront settings PUT.
      // It is held in process memory, requires the synthetic session, and never reaches Neon/R2.
      if (request.method === "PUT" && pathname === "/api/admin/storefront-settings") {
        if (!isSyntheticAdminRequest(request)) {
          sendJson(response, 401, { message: "Sesión sintética requerida." });
          return;
        }
        try {
          const payload = await readJsonBody(request);
          storefrontSettings = normalizeStorefrontSettings(payload);
          sendJson(response, 200, { success: true, settings: { ...storefrontSettings } });
        } catch (error) {
          sendJson(response, 400, {
            message: error instanceof Error ? error.message : "Configuración inválida."
          });
        }
        return;
      }

      if (request.method !== "GET" && request.method !== "HEAD") {
        sendJson(response, 405, { message: "Método no disponible en el laboratorio." });
        return;
      }
      if (pathname.startsWith("/api/admin/") && !isSyntheticAdminRequest(request)) {
        sendJson(response, 401, { message: "Sesión sintética requerida." });
        return;
      }
      if (pathname === "/api/catalog") await sleep(65);
      if (pathname.startsWith("/api/admin/sales")) await sleep(55);
      const payload = apiResponse(pathname);
      if (payload) {
        sendJson(response, 200, payload);
        return;
      }
      sendJson(response, 404, { message: "Ruta no simulada en el laboratorio." });
      return;
    }

    let relative = pathname.startsWith("/") ? pathname.slice(1) : pathname;
    if (!relative || pathname.endsWith("/")) relative = join(relative, "index.html");
    const candidate = resolve(root, relative);
    if (!(candidate === root || candidate.startsWith(root + sep))) {
      sendJson(response, 403, { message: "Ruta fuera de la vista previa." });
      return;
    }
    const file = await realpath(candidate);
    if (!(file === root || file.startsWith(root + sep))) {
      sendJson(response, 403, { message: "Ruta fuera de la vista previa." });
      return;
    }
    const info = await stat(file);
    if (!info.isFile()) {
      sendJson(response, 404, { message: "Archivo no encontrado." });
      return;
    }
    response.writeHead(200, {
      "content-type": mime[extname(file).toLowerCase()] || "application/octet-stream",
      "content-length": info.size,
      "cache-control": "no-store",
      "x-content-type-options": "nosniff"
    });
    if (request.method === "HEAD") response.end();
    else createReadStream(file).pipe(response);
  } catch {
    if (!response.headersSent) sendJson(response, 404, { message: "Recurso no encontrado." });
    else response.destroy();
  }
});

server.listen(port, host, () => {
  process.stdout.write("Performance preview ready at http://" + host + ":" + port + " (root: " + root + ")" + String.fromCharCode(10));
});
