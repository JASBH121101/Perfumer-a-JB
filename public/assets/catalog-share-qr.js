import { buildCatalogWhatsAppShareUrl } from "./catalog-sharing.mjs?v=20261203-treinta-catalog-v1";

const $ = selector => document.querySelector(selector);
const catalogUrl = new URL("../", import.meta.url).href;
const urlField = $("#public-catalog-url");
const whatsappLink = $("#share-public-catalog-whatsapp");
const generateButton = $("#generate-public-catalog-qr");
const panel = $("#public-catalog-qr-panel");
const output = $("#public-catalog-qr-output");
const status = $("#public-catalog-qr-status");
const downloadButton = $("#download-public-catalog-qr");

if (urlField && !urlField.value) urlField.value = catalogUrl;
if (whatsappLink) {
  whatsappLink.href = buildCatalogWhatsAppShareUrl(catalogUrl);
}

let qrLibraryPromise = null;
function loadQrLibrary() {
  if (typeof window.qrcode === "function") return Promise.resolve(window.qrcode);
  qrLibraryPromise ||= new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = new URL("./qrcode-generator.js", import.meta.url).href;
    script.async = true;
    script.onload = () => {
      if (typeof window.qrcode !== "function") {
        qrLibraryPromise = null;
        reject(new Error("No se pudo inicializar el generador QR."));
        return;
      }
      resolve(window.qrcode);
    };
    script.onerror = () => {
      qrLibraryPromise = null;
      reject(new Error("No se pudo cargar el generador QR local."));
    };
    document.head.append(script);
  });
  return qrLibraryPromise;
}

let generatedSvg = "";
async function generateCatalogQr() {
  if (!generateButton || !panel || !output) return;
  generateButton.disabled = true;
  if (status) status.textContent = "Generando código QR…";
  try {
    const createQrCode = await loadQrLibrary();
    const qr = createQrCode(0, "M");
    qr.addData(catalogUrl);
    qr.make();
    generatedSvg = qr.createSvgTag({ cellSize: 8, margin: 4, scalable: true });

    const parsed = new DOMParser().parseFromString(generatedSvg, "image/svg+xml");
    const svg = parsed.documentElement;
    if (svg.localName !== "svg" || parsed.querySelector("parsererror")) {
      throw new Error("El generador devolvió un código QR no válido.");
    }
    svg.setAttribute("focusable", "false");
    svg.setAttribute("aria-hidden", "true");
    output.replaceChildren(document.importNode(svg, true));
    panel.hidden = false;
    if (status) status.textContent = "Código QR listo. Descargalo para imprimirlo o colocarlo en tu mostrador.";
  } catch (error) {
    if (status) status.textContent = error.message || "No se pudo generar el código QR.";
    generatedSvg = "";
  } finally {
    generateButton.disabled = false;
  }
}

generateButton?.addEventListener("click", () => {
  void generateCatalogQr();
});
downloadButton?.addEventListener("click", () => {
  if (!generatedSvg) {
    if (status) status.textContent = "Primero generá el código QR.";
    return;
  }
  const blob = new Blob([generatedSvg], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "perfumeria-jb-catalogo-qr.svg";
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
});
