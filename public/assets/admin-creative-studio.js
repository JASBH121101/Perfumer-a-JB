import { readAdminSessionToken } from "./admin-session.js?v=20261122-remember-me-v2";

(() => {
  const dashboard = document.querySelector("#dashboard");
  const panel = document.querySelector("#admin-panel-creative");
  if (!dashboard || !panel || panel.dataset.initialized === "true") return;
  panel.dataset.initialized = "true";
  const $ = selector => panel.querySelector(selector);
  const apiBaseUrl = String(globalThis.PERFUMERIA_CONFIG?.apiBaseUrl ?? "").trim();
  const apiRoot = apiBaseUrl
    ? new URL(apiBaseUrl.endsWith("/") ? apiBaseUrl : apiBaseUrl + "/")
    : new URL("../api/", import.meta.url);

  const BRAND = "MAISON JB";
  const MAX_PRODUCTS = 5;
  const DESIGNS_KEY = "maison_jb_creative_studio_designs_v1";
  const DB_NAME = "maison-jb-creative-studio";
  const DB_STORE = "assets";
  const FORMATS = {
    square: { width: 1080, height: 1080, label: "Facebook · Cuadrado" },
    portrait: { width: 1080, height: 1350, label: "Instagram · Vertical" },
    story: { width: 1080, height: 1920, label: "Stories / TikTok · 9:16" }
  };
  const PRESETS = {
    "dark-amber": { label: "Dark Amber", colors: ["#0c0908", "#261810", "#68402a"], accent: "#d2aa68", text: "#fff8ed", muted: "#dfc8a7" },
    midnight: { label: "Midnight Glamour", colors: ["#07070c", "#1b101b", "#482035"], accent: "#c9a078", text: "#fff8f4", muted: "#dfc6c8" },
    champagne: { label: "Golden Elegance", colors: ["#f4ecdf", "#e4d4bd", "#bea17b"], accent: "#967044", text: "#241d17", muted: "#625449" },
    fresh: { label: "Fresh Energy", colors: ["#071c2b", "#0e485c", "#39889b"], accent: "#c4e2e8", text: "#f4fcff", muted: "#d0eaf0" },
    burgundy: { label: "Burgundy Luxury", colors: ["#1a070e", "#4b1728", "#792d42"], accent: "#d3ae79", text: "#fff7f0", muted: "#e6c9c0" }
  };
  const LAYER_LABELS = {
    brand: "Marca MAISON JB", product: "Fotografía / colección", title: "Nombre del perfume",
    inspiration: "Inspiración", profile: "Perfil olfativo", details: "Concentración y ml",
    price: "Precio", cta: "Llamada a la acción"
  };
  const BASE_LAYERS = {
    brand: { x: .5, y: .085, scale: 1, rotation: 0, visible: true, locked: false },
    product: { x: .5, y: .405, scale: 1, rotation: 0, visible: true, locked: false },
    title: { x: .5, y: .70, scale: 1, rotation: 0, visible: true, locked: false },
    inspiration: { x: .5, y: .755, scale: 1, rotation: 0, visible: true, locked: false },
    profile: { x: .5, y: .815, scale: 1, rotation: 0, visible: true, locked: false },
    details: { x: .5, y: .875, scale: 1, rotation: 0, visible: true, locked: false },
    price: { x: .5, y: .93, scale: 1, rotation: 0, visible: true, locked: false },
    cta: { x: .5, y: .985, scale: 1, rotation: 0, visible: true, locked: false }
  };
  const state = {
    products: [], selectedIds: [], preset: "dark-amber", format: "square", accent: "",
    fields: { name: "", inspiredBy: "", inspiredBrand: "", concentration: "", volume: "", profile: "", price: "", cta: "ENCONTRÁ TU ESENCIA" },
    font: "classic", layers: structuredClone(BASE_LAYERS), order: Object.keys(BASE_LAYERS),
    selectedLayer: "brand", customPhoto: null, customPhotoUrl: "",
    customBackground: null, customBackgroundUrl: "", imageCache: new Map(),
    hitboxes: [], productsLoaded: false, loading: false
  };
  const canvas = $("#creative-canvas");
  const ctx = canvas?.getContext("2d");
  const status = $("#creative-status");
  let drag = null;
  let activeDesignId = null;
  let dbPromise = null;

  function announce(message, tone = "") {
    if (!status) return;
    status.textContent = String(message || "");
    status.dataset.tone = tone;
  }
  function cleanText(value) { return String(value ?? "").trim(); }
  function selectedProducts() {
    return state.selectedIds.map(id => state.products.find(p => String(p.id) === String(id))).filter(Boolean);
  }
  function attributes(product) {
    return product?.attributes && typeof product.attributes === "object" ? product.attributes : {};
  }
  function money(value, currency = "NIO") {
    const n = Number(value);
    if (!Number.isFinite(n)) return "";
    if (currency === "NIO" || currency === "C$") return "C$ " + new Intl.NumberFormat("es-NI", { maximumFractionDigits: 2 }).format(n);
    try { return new Intl.NumberFormat("es-NI", { style: "currency", currency }).format(n); }
    catch { return currency + " " + n.toFixed(2); }
  }
  function productPrice(product) {
    const prices = product?.prices && typeof product.prices === "object" ? product.prices : {};
    if (prices.NIO !== undefined && Number.isFinite(Number(prices.NIO))) return prices.NIO;
    if (product?.price && Number.isFinite(Number(product.price.amount))) return product.price.amount;
    const first = Object.values(prices).find(v => Number.isFinite(Number(v)));
    return first === undefined ? "" : first;
  }
  function productCurrency(product) {
    const prices = product?.prices && typeof product.prices === "object" ? product.prices : {};
    if (prices.NIO !== undefined) return "NIO";
    return String(product?.price?.currency || Object.keys(prices)[0] || "NIO");
  }
  function productImagePath(product) {
    for (const image of Array.isArray(product?.images) ? product.images : []) {
      const path = typeof image === "string" ? image : image?.transparentPath || image?.path || image?.url;
      if (typeof path === "string" && path.trim()) return path.trim();
    }
    return "";
  }
  function imageUrl(path) {
    try { return path ? new URL(path, apiRoot.origin).href : ""; }
    catch { return ""; }
  }
  function productProfile(product) {
    const a = attributes(product);
    const profile = Array.isArray(a.aromaticProfiles) ? a.aromaticProfiles.filter(Boolean).slice(0, 4) : [];
    return profile.join(" · ") || cleanText(a.olfactoryFamily || a.characterTraits || "");
  }
  function recommendPreset(product) {
    const name = cleanText(product?.name).toLowerCase();
    const a = attributes(product);
    const scent = (productProfile(product) + " " + String(a.timesOfDay || "") + " " + name).toLowerCase();
    if (name.includes("black opium")) return "midnight";
    if (name.includes("asad bourbon")) return "dark-amber";
    if (name.includes("libre intense")) return "champagne";
    if (/cítric|citrus|fresc|fresh|acuátic|aquatic|sport|marin/u.test(scent)) return "fresh";
    if (/floral|suave|light|dulce|vainill|vanill/u.test(scent)) return "champagne";
    if (/nocturn|night|intens|amader|wood|especiad|spicy/u.test(scent)) return "dark-amber";
    return "dark-amber";
  }
  function preset() {
    const value = PRESETS[state.preset] || PRESETS["dark-amber"];
    return state.accent ? { ...value, accent: state.accent } : value;
  }
  function setInput(id, value) {
    const input = $("#" + id);
    if (input && input.value !== String(value ?? "")) input.value = String(value ?? "");
  }
  function syncFields() {
    setInput("creative-name", state.fields.name);
    setInput("creative-inspired-by", state.fields.inspiredBy);
    setInput("creative-inspired-brand", state.fields.inspiredBrand);
    setInput("creative-concentration", state.fields.concentration);
    setInput("creative-volume", state.fields.volume);
    setInput("creative-profile", state.fields.profile);
    setInput("creative-price", state.fields.price);
    setInput("creative-cta", state.fields.cta);
    setInput("creative-accent", state.accent || preset().accent);
    setInput("creative-font", state.font);
  }
  function fillFromProduct(product) {
    if (!product) return;
    const a = attributes(product);
    state.fields = {
      ...state.fields,
      name: cleanText(product.name),
      inspiredBy: cleanText(a.inspiredBy),
      inspiredBrand: cleanText(a.inspiredBrand || a.brand),
      concentration: cleanText(a.concentration),
      volume: a.volumeMl == null ? "" : String(a.volumeMl),
      profile: productProfile(product),
      price: productPrice(product) === "" ? "" : String(productPrice(product))
    };
    state.accent = "";
    state.preset = recommendPreset(product);
    setInput("creative-template-select", state.preset);
    syncFields();
    renderCanvas();
  }
  function renderProductOptions() {
    const select = $("#creative-product-select");
    if (!select) return;
    const current = select.value;
    select.replaceChildren(new Option("Elegí un producto del inventario…", ""));
    state.products.forEach(product => {
      const option = new Option(cleanText(product.name) || "Producto sin nombre", String(product.id));
      if (product.status && !["active", "published"].includes(String(product.status).toLowerCase())) option.textContent += " · No publicado";
      select.add(option);
    });
    if (state.products.some(p => String(p.id) === current)) select.value = current;
  }
  function renderSelectedProducts() {
    const host = $("#creative-selected-products");
    if (!host) return;
    host.replaceChildren();
    const products = selectedProducts();
    if (!products.length) {
      const empty = document.createElement("span");
      empty.className = "creative-muted";
      empty.textContent = "Agregá hasta cinco fragancias para crear una colección.";
      host.append(empty);
      return;
    }
    products.forEach(product => {
      const chip = document.createElement("span");
      chip.className = "creative-product-chip";
      const label = document.createElement("span");
      label.textContent = product.name;
      const remove = document.createElement("button");
      remove.type = "button";
      remove.textContent = "×";
      remove.setAttribute("aria-label", "Quitar " + product.name);
      remove.addEventListener("click", () => {
        const lead = state.selectedIds[0];
        state.selectedIds = state.selectedIds.filter(id => String(id) !== String(product.id));
        if (lead !== state.selectedIds[0]) fillFromProduct(selectedProducts()[0]);
        renderSelectedProducts();
        renderCanvas();
      });
      chip.append(label, remove);
      host.append(chip);
    });
  }
  async function loadProducts() {
    if (state.loading || state.productsLoaded) return;
    state.loading = true;
    announce("Consultando el inventario…");
    try {
      const token = readAdminSessionToken();
      if (!token) throw new Error("Iniciá sesión para cargar productos del inventario.");
      const response = await fetch(new URL("admin/products", apiRoot), {
        method: "GET", cache: "no-store", credentials: "omit",
        headers: { Authorization: "Bearer " + token, Accept: "application/json" }
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok || payload.success !== true) throw new Error(payload.message || "No se pudo cargar el inventario (HTTP " + response.status + ").");
      state.products = Array.isArray(payload.products) ? payload.products : [];
      state.productsLoaded = true;
      renderProductOptions();
      renderSavedDesigns();
      announce(state.products.length + " productos disponibles. Los datos del anuncio no modifican las fichas del inventario.");
    } catch (error) {
      announce(error instanceof Error ? error.message : "No se pudo consultar el inventario.", "error");
    } finally { state.loading = false; }
  }

  function drawBackground() {
    const p = preset();
    const w = canvas.width, h = canvas.height;
    const gradient = ctx.createLinearGradient(0, 0, w, h);
    gradient.addColorStop(0, p.colors[0]);
    gradient.addColorStop(.52, p.colors[1]);
    gradient.addColorStop(1, p.colors[2]);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, w, h);
    const glow = ctx.createRadialGradient(w * .5, h * .38, 5, w * .5, h * .38, w * .72);
    glow.addColorStop(0, p.accent + "36");
    glow.addColorStop(1, p.accent + "00");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);
    ctx.save();
    ctx.globalAlpha = .22;
    ctx.strokeStyle = p.accent;
    ctx.lineWidth = 2;
    ctx.strokeRect(w * .055, h * .045, w * .89, h * .91);
    ctx.beginPath();
    ctx.moveTo(w * .13, h * .13); ctx.lineTo(w * .34, h * .13);
    ctx.moveTo(w * .66, h * .13); ctx.lineTo(w * .87, h * .13);
    ctx.stroke();
    ctx.restore();
    if (state.customBackgroundUrl) {
      const image = getImage(state.customBackgroundUrl);
      if (image) {
        const scale = Math.max(w / image.naturalWidth, h / image.naturalHeight);
        const iw = image.naturalWidth * scale, ih = image.naturalHeight * scale;
        ctx.save(); ctx.globalAlpha = .5;
        ctx.drawImage(image, (w - iw) / 2, (h - ih) / 2, iw, ih);
        ctx.restore();
      }
    }
  }
  function getImage(url) {
    if (!url) return null;
    const entry = state.imageCache.get(url);
    if (entry) return entry.image.complete && entry.image.naturalWidth > 0 ? entry.image : null;
    const image = new Image();
    image.crossOrigin = "anonymous";
    state.imageCache.set(url, { image });
    image.onload = renderCanvas;
    image.onerror = renderCanvas;
    image.src = url;
    return null;
  }
  function layer(id) {
    return state.layers[id] || (state.layers[id] = { ...BASE_LAYERS[id] });
  }
  function box(id, x, y, width, height) {
    state.hitboxes.push({ id, x: x - width / 2, y: y - height / 2, width, height });
  }
  function transformLayer(id) {
    const item = layer(id);
    const x = item.x * canvas.width, y = item.y * canvas.height;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(item.rotation * Math.PI / 180);
    return { item, x, y };
  }
  function drawCrown(x, y, size, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = Math.max(2, size * .045);
    ctx.beginPath();
    ctx.moveTo(-size * .45, size * .18);
    ctx.lineTo(-size * .5, -size * .27);
    ctx.lineTo(-size * .2, -size * .02);
    ctx.lineTo(0, -size * .43);
    ctx.lineTo(size * .2, -size * .02);
    ctx.lineTo(size * .5, -size * .27);
    ctx.lineTo(size * .45, size * .18);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-size * .48, size * .3);
    ctx.lineTo(size * .48, size * .3);
    ctx.stroke();
    ctx.restore();
  }
  function hitOutline(id, bounds, showSelection) {
    if (!showSelection || state.selectedLayer !== id) return;
    ctx.save();
    ctx.strokeStyle = "#e3be70";
    ctx.lineWidth = 3;
    ctx.setLineDash([12, 9]);
    ctx.strokeRect(bounds.x, bounds.y, bounds.width, bounds.height);
    ctx.restore();
  }
  function drawTextLayer(id, value, settings, showSelection) {
    const item = layer(id);
    if (!item.visible || !cleanText(value)) return;
    const point = transformLayer(id);
    const p = preset();
    const size = settings.size * item.scale * (canvas.width / 1080);
    const families = { classic: "Georgia, serif", modern: "Arial, sans-serif", editorial: "Times New Roman, serif" };
    ctx.font = settings.weight + " " + size + "px " + (families[state.font] || families.classic);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = settings.color || p.text;
    ctx.shadowColor = settings.shadow ? "rgba(0,0,0,.42)" : "transparent";
    ctx.shadowBlur = settings.shadow ? 13 : 0;
    ctx.fillText(String(value), 0, 0, canvas.width * .86);
    const width = Math.min(canvas.width * .88, Math.max(size * 2.4, ctx.measureText(String(value)).width + 24));
    const height = size * 1.55 + 18;
    ctx.restore();
    const bounds = { x: point.x - width / 2, y: point.y - height / 2, width, height };
    state.hitboxes.push({ id, ...bounds });
    hitOutline(id, bounds, showSelection);
  }
  function drawBrand(showSelection) {
    const item = layer("brand");
    if (!item.visible) return;
    const point = transformLayer("brand");
    const p = preset();
    const size = 35 * item.scale * (canvas.width / 1080);
    drawCrown(0, -size * .58, size * .8, p.accent);
    ctx.fillStyle = p.accent;
    ctx.font = "600 " + size + "px Georgia, serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(BRAND, 0, size * .35);
    ctx.restore();
    const bounds = { x: point.x - size * 5.2, y: point.y - size * 1.65, width: size * 10.4, height: size * 3.2 };
    state.hitboxes.push({ id: "brand", ...bounds });
    hitOutline("brand", bounds, showSelection);
  }
  function drawPillGroup(values, x, y, size, color, textColor) {
    const labels = values.filter(Boolean).slice(0, 4);
    if (!labels.length) return null;
    ctx.save();
    ctx.font = "600 " + size + "px Arial, sans-serif";
    const gap = size * .45;
    const widths = labels.map(label => ctx.measureText(label).width + size * 1.55);
    const total = widths.reduce((sum, item) => sum + item, 0) + gap * (labels.length - 1);
    let left = x - total / 2;
    labels.forEach((label, index) => {
      const pw = widths[index], ph = size * 2.05;
      ctx.fillStyle = color + "30";
      ctx.strokeStyle = color + "b0";
      ctx.lineWidth = 1.5;
      if (ctx.roundRect) {
        ctx.beginPath(); ctx.roundRect(left, y - ph / 2, pw, ph, ph / 2); ctx.fill(); ctx.stroke();
      } else { ctx.fillRect(left, y - ph / 2, pw, ph); ctx.strokeRect(left, y - ph / 2, pw, ph); }
      ctx.fillStyle = textColor;
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(label, left + pw / 2, y);
      left += pw + gap;
    });
    ctx.restore();
    return { x: x - total / 2, y: y - size * 1.2, width: total, height: size * 2.4 };
  }
  function containImage(image, cx, cy, maxW, maxH) {
    if (!image || !image.naturalWidth || !image.naturalHeight) return null;
    const scale = Math.min(maxW / image.naturalWidth, maxH / image.naturalHeight);
    const w = image.naturalWidth * scale, h = image.naturalHeight * scale;
    ctx.drawImage(image, cx - w / 2, cy - h / 2, w, h);
    return { x: cx - w / 2, y: cy - h / 2, width: w, height: h };
  }
  function drawProductGroup(showSelection) {
    const item = layer("product");
    if (!item.visible) return;
    const point = transformLayer("product");
    const products = selectedProducts();
    const p = preset();
    let bounds;
    if (products.length > 1) {
      const columns = products.length <= 3 ? products.length : 3;
      const rows = Math.ceil(products.length / columns);
      const groupWidth = canvas.width * .84 * item.scale;
      const cellWidth = groupWidth / columns;
      const rowHeight = Math.min(canvas.height * .29, canvas.height * .5 / rows);
      const startX = -groupWidth / 2 + cellWidth / 2;
      products.forEach((product, index) => {
        const col = index % columns, row = Math.floor(index / columns);
        const x = startX + col * cellWidth;
        const y = -(rows - 1) * rowHeight / 2 + row * rowHeight;
        const path = productImagePath(product);
        const custom = index === 0 && state.customPhotoUrl;
        const image = getImage(custom ? state.customPhotoUrl : imageUrl(path));
        if (image) containImage(image, x, y - rowHeight * .1, cellWidth * .67, rowHeight * .62);
        else {
          ctx.strokeStyle = p.accent + "88"; ctx.setLineDash([8, 7]);
          ctx.strokeRect(x - cellWidth * .28, y - rowHeight * .3, cellWidth * .56, rowHeight * .58);
          ctx.setLineDash([]);
        }
        ctx.fillStyle = p.text;
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.font = "600 " + Math.max(17, canvas.width * .019) + "px Arial, sans-serif";
        ctx.fillText(cleanText(product.name), x, y + rowHeight * .35, cellWidth * .92);
        const price = productPrice(product);
        if (price !== "") {
          ctx.fillStyle = p.accent;
          ctx.font = "700 " + Math.max(17, canvas.width * .021) + "px Arial, sans-serif";
          ctx.fillText(money(price, productCurrency(product)), x, y + rowHeight * .49, cellWidth * .92);
        }
      });
      bounds = { x: point.x - groupWidth / 2, y: point.y - rows * rowHeight / 2, width: groupWidth, height: rows * rowHeight };
    } else {
      const product = products[0];
      const path = state.customPhotoUrl || imageUrl(productImagePath(product));
      const image = getImage(path);
      const drawn = image ? containImage(image, 0, 0, canvas.width * .58 * item.scale, canvas.height * .43 * item.scale) : null;
      if (drawn) bounds = { x: point.x + drawn.x - 12, y: point.y + drawn.y - 12, width: drawn.width + 24, height: drawn.height + 24 };
      else {
        const w = canvas.width * .58 * item.scale, h = canvas.height * .36 * item.scale;
        ctx.strokeStyle = p.accent + "aa"; ctx.setLineDash([12, 9]); ctx.strokeRect(-w / 2, -h / 2, w, h); ctx.setLineDash([]);
        ctx.fillStyle = p.muted; ctx.font = "600 25px Arial, sans-serif"; ctx.textAlign = "center";
        ctx.fillText("Cargá la foto del perfume", 0, 0, w - 24);
        bounds = { x: point.x - w / 2, y: point.y - h / 2, width: w, height: h };
      }
    }
    ctx.restore();
    state.hitboxes.push({ id: "product", ...bounds });
    hitOutline("product", bounds, showSelection);
  }
  function drawPrice(showSelection) {
    const item = layer("price");
    if (!item.visible || selectedProducts().length > 1) return;
    const point = transformLayer("price");
    const p = preset();
    const value = cleanText(state.fields.price);
    const selected = selectedProducts()[0];
    const label = value ? money(value, selected ? productCurrency(selected) : "NIO") : "CONSULTAR PRECIO";
    const size = 52 * item.scale * (canvas.width / 1080);
    ctx.font = "700 " + size + "px Arial, sans-serif";
    const width = Math.max(size * 3.2, ctx.measureText(label).width + size * 1.35);
    const height = size * 1.85;
    ctx.fillStyle = p.accent;
    if (ctx.roundRect) { ctx.beginPath(); ctx.roundRect(-width / 2, -height / 2, width, height, height / 2); ctx.fill(); }
    else ctx.fillRect(-width / 2, -height / 2, width, height);
    ctx.fillStyle = "#1c1510";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(label, 0, 1, width - size * .45);
    ctx.restore();
    const bounds = { x: point.x - width / 2, y: point.y - height / 2, width, height };
    state.hitboxes.push({ id: "price", ...bounds });
    hitOutline("price", bounds, showSelection);
  }
  function drawCanvas(showSelection = true) {
    if (!ctx || !canvas) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawBackground();
    state.hitboxes = [];
    const p = preset();
    state.order.forEach(id => {
      if (!layer(id).visible) return;
      if (id === "brand") drawBrand(showSelection);
      if (id === "product") drawProductGroup(showSelection);
      if (id === "title") {
        const title = selectedProducts().length > 1 ? "SELECCIÓN MAISON JB" : state.fields.name || "NOMBRE DEL PERFUME";
        drawTextLayer(id, title.toUpperCase(), { size: 51, weight: "700", color: p.text, shadow: true }, showSelection);
      }
      if (id === "inspiration" && selectedProducts().length <= 1) {
        const parts = [state.fields.inspiredBrand, state.fields.inspiredBy].filter(Boolean);
        const text = parts.length ? "Inspirado en " + parts.join(" · ") : "Inspirado en…";
        drawTextLayer(id, text, { size: 23, weight: "500", color: p.muted }, showSelection);
      }
      if (id === "profile" && selectedProducts().length <= 1) {
        const point = transformLayer("profile");
        const values = cleanText(state.fields.profile).split(/[,;|·]+/u).map(x => x.trim()).filter(Boolean);
        const b = drawPillGroup(values, 0, 0, 22 * layer(id).scale, p.accent, p.text);
        ctx.restore();
        if (b) {
          const bounds = { x: point.x + b.x - 10, y: point.y + b.y - 10, width: b.width + 20, height: b.height + 20 };
          state.hitboxes.push({ id, ...bounds }); hitOutline(id, bounds, showSelection);
        }
      }
      if (id === "details" && selectedProducts().length <= 1) {
        const parts = [state.fields.concentration, state.fields.volume ? state.fields.volume + " ml" : ""].filter(Boolean);
        drawTextLayer(id, parts.join("  •  ") || "EDP  •  100 ml", { size: 24, weight: "600", color: p.muted }, showSelection);
      }
      if (id === "price") drawPrice(showSelection);
      if (id === "cta") drawTextLayer(id, String(state.fields.cta || "ENCONTRÁ TU ESENCIA").toUpperCase(), { size: 20, weight: "700", color: p.accent }, showSelection);
    });
  }
  function renderCanvas() { drawCanvas(true); }
  function setFormat() {
    const size = FORMATS[state.format] || FORMATS.square;
    canvas.width = size.width; canvas.height = size.height;
    canvas.setAttribute("aria-label", "Vista previa del anuncio " + size.label);
    renderCanvas();
  }
  function renderLayers() {
    const host = $("#creative-layer-list");
    if (!host) return;
    host.replaceChildren();
    [...state.order].reverse().forEach((id, index) => {
      const item = layer(id);
      const row = document.createElement("div");
      row.className = "creative-layer-row" + (state.selectedLayer === id ? " is-active" : "");
      const pick = document.createElement("button");
      pick.type = "button"; pick.className = "creative-layer-select";
      pick.textContent = LAYER_LABELS[id]; pick.setAttribute("aria-pressed", String(state.selectedLayer === id));
      pick.addEventListener("click", () => { state.selectedLayer = id; syncLayerTools(); renderCanvas(); });
      const visibility = document.createElement("button");
      visibility.type = "button"; visibility.textContent = item.visible ? "◉" : "○";
      visibility.setAttribute("aria-label", (item.visible ? "Ocultar " : "Mostrar ") + LAYER_LABELS[id]);
      visibility.addEventListener("click", () => { item.visible = !item.visible; renderLayers(); renderCanvas(); });
      const lock = document.createElement("button");
      lock.type = "button"; lock.textContent = item.locked ? "Fijo" : "Mover";
      lock.setAttribute("aria-pressed", String(item.locked));
      lock.addEventListener("click", () => { item.locked = !item.locked; renderLayers(); });
      const up = document.createElement("button");
      up.type = "button"; up.textContent = "↑"; up.setAttribute("aria-label", "Subir capa");
      up.disabled = index === 0;
      up.addEventListener("click", () => moveLayer(id, 1));
      const down = document.createElement("button");
      down.type = "button"; down.textContent = "↓"; down.setAttribute("aria-label", "Bajar capa");
      down.disabled = index === state.order.length - 1;
      down.addEventListener("click", () => moveLayer(id, -1));
      row.append(pick, visibility, lock, up, down); host.append(row);
    });
  }
  function moveLayer(id, direction) {
    const index = state.order.indexOf(id);
    const next = index + direction;
    if (index < 0 || next < 0 || next >= state.order.length) return;
    [state.order[index], state.order[next]] = [state.order[next], state.order[index]];
    renderLayers(); renderCanvas();
  }
  function syncLayerTools() {
    const item = layer(state.selectedLayer);
    setInput("creative-layer-name", LAYER_LABELS[state.selectedLayer]);
    setInput("creative-layer-size", String(Math.round(item.scale * 100)));
    setInput("creative-layer-rotation", String(item.rotation));
    renderLayers();
  }
  function pointerPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return { x: (event.clientX - rect.left) * canvas.width / rect.width, y: (event.clientY - rect.top) * canvas.height / rect.height };
  }
  canvas?.addEventListener("pointerdown", event => {
    const point = pointerPoint(event);
    const hit = state.hitboxes.slice().reverse().find(item =>
      point.x >= item.x && point.x <= item.x + item.width && point.y >= item.y && point.y <= item.y + item.height
    );
    if (!hit) return;
    state.selectedLayer = hit.id;
    const item = layer(hit.id);
    syncLayerTools();
    if (!item.locked) {
      drag = { id: hit.id, x: point.x, y: point.y, startX: item.x, startY: item.y };
      canvas.setPointerCapture?.(event.pointerId);
    }
    renderCanvas();
  });
  canvas?.addEventListener("pointermove", event => {
    if (!drag) return;
    const point = pointerPoint(event), item = layer(drag.id);
    item.x = Math.max(.035, Math.min(.965, drag.startX + (point.x - drag.x) / canvas.width));
    item.y = Math.max(.025, Math.min(.98, drag.startY + (point.y - drag.y) / canvas.height));
    renderCanvas();
  });
  ["pointerup", "pointercancel", "lostpointercapture"].forEach(type => canvas?.addEventListener(type, () => { drag = null; }));
  $("#creative-layer-size")?.addEventListener("input", event => {
    layer(state.selectedLayer).scale = Math.max(.35, Math.min(2.2, Number(event.target.value) / 100));
    renderCanvas();
  });
  $("#creative-layer-rotation")?.addEventListener("input", event => {
    layer(state.selectedLayer).rotation = Math.max(-180, Math.min(180, Number(event.target.value) || 0));
    renderCanvas();
  });
  $("#creative-layer-reset")?.addEventListener("click", () => {
    state.layers = structuredClone(BASE_LAYERS); state.order = Object.keys(BASE_LAYERS);
    syncLayerTools(); renderCanvas(); announce("Se restablecieron las posiciones de las capas.");
  });
  $("#creative-unlock-all")?.addEventListener("click", () => {
    Object.values(state.layers).forEach(item => { item.locked = false; });
    renderLayers(); announce("Todas las capas están desbloqueadas.");
  });

  $("#creative-product-select")?.addEventListener("change", event => {
    const product = state.products.find(p => String(p.id) === event.target.value);
    if (product && !state.selectedIds.length) fillFromProduct(product);
  });
  $("#creative-add-product")?.addEventListener("click", () => {
    const id = $("#creative-product-select")?.value;
    const product = state.products.find(p => String(p.id) === id);
    if (!product) return announce("Elegí un perfume del inventario primero.", "error");
    if (state.selectedIds.some(value => String(value) === String(id))) return announce("Ese perfume ya está en la composición.");
    if (state.selectedIds.length >= MAX_PRODUCTS) return announce("Podés agregar hasta cinco perfumes por anuncio.", "error");
    state.selectedIds.push(String(id));
    if (state.selectedIds.length === 1) fillFromProduct(product);
    renderSelectedProducts(); renderCanvas(); announce("Perfume agregado a la composición.");
  });
  $("#creative-clear-products")?.addEventListener("click", () => {
    state.selectedIds = []; renderSelectedProducts(); renderCanvas();
    announce("Se retiraron los perfumes del lienzo.");
  });

  const fieldMap = {
    "creative-name": "name", "creative-inspired-by": "inspiredBy", "creative-inspired-brand": "inspiredBrand",
    "creative-concentration": "concentration", "creative-volume": "volume", "creative-profile": "profile",
    "creative-price": "price", "creative-cta": "cta"
  };
  Object.entries(fieldMap).forEach(([id, key]) => $("#" + id)?.addEventListener("input", event => {
    state.fields[key] = event.target.value; renderCanvas();
  }));
  $("#creative-template-select")?.addEventListener("change", event => {
    state.preset = PRESETS[event.target.value] ? event.target.value : "dark-amber";
    state.accent = ""; setInput("creative-accent", preset().accent); renderCanvas();
  });
  $("#creative-format-select")?.addEventListener("change", event => {
    state.format = FORMATS[event.target.value] ? event.target.value : "square"; setFormat();
  });
  $("#creative-accent")?.addEventListener("input", event => {
    state.accent = /^#[0-9a-f]{6}$/iu.test(event.target.value) ? event.target.value : "";
    renderCanvas();
  });
  $("#creative-font")?.addEventListener("change", event => { state.font = event.target.value; renderCanvas(); });

  function validImage(file, maxBytes) {
    return file && ["image/jpeg", "image/png", "image/webp", "image/avif"].includes(file.type) && file.size > 0 && file.size <= maxBytes;
  }
  $("#creative-product-photo")?.addEventListener("change", event => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!validImage(file, 12 * 1024 * 1024)) return announce("La fotografía debe ser JPG, PNG, WebP o AVIF y pesar hasta 12 MB.", "error");
    if (state.customPhotoUrl) URL.revokeObjectURL(state.customPhotoUrl);
    state.customPhoto = file; state.customPhotoUrl = URL.createObjectURL(file);
    state.imageCache.delete(state.customPhotoUrl); renderCanvas();
    announce("Fotografía personalizada aplicada al anuncio.");
  });
  $("#creative-background-photo")?.addEventListener("change", event => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!validImage(file, 15 * 1024 * 1024)) return announce("El fondo debe ser JPG, PNG, WebP o AVIF y pesar hasta 15 MB.", "error");
    if (state.customBackgroundUrl) URL.revokeObjectURL(state.customBackgroundUrl);
    state.customBackground = file; state.customBackgroundUrl = URL.createObjectURL(file);
    renderCanvas(); announce("Fondo personalizado cargado.");
  });

  function designs() {
    try {
      const value = JSON.parse(localStorage.getItem(DESIGNS_KEY) || "[]");
      return Array.isArray(value) ? value.slice(0, 30) : [];
    } catch { return []; }
  }
  function saveDesignList(items) {
    try { localStorage.setItem(DESIGNS_KEY, JSON.stringify(items.slice(0, 30))); return true; }
    catch { announce("No se pudo guardar en el almacenamiento local del navegador.", "error"); return false; }
  }
  function openDb() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      if (!("indexedDB" in window)) return reject(new Error("IndexedDB no está disponible en este navegador."));
      const request = indexedDB.open(DB_NAME, 1);
      request.onupgradeneeded = () => {
        if (!request.result.objectStoreNames.contains(DB_STORE)) request.result.createObjectStore(DB_STORE);
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error("No se pudo abrir IndexedDB."));
    }).catch(error => { dbPromise = null; throw error; });
    return dbPromise;
  }
  async function writeAsset(key, blob) {
    if (!key || !blob) return;
    const db = await openDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(DB_STORE, "readwrite");
      tx.objectStore(DB_STORE).put(blob, key);
      tx.oncomplete = resolve; tx.onerror = () => reject(tx.error);
    });
  }
  async function readAsset(key) {
    if (!key) return null;
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const request = db.transaction(DB_STORE, "readonly").objectStore(DB_STORE).get(key);
      request.onsuccess = () => resolve(request.result || null);
      request.onerror = () => reject(request.error);
    });
  }
  async function deleteAsset(key) {
    if (!key) return;
    try {
      const db = await openDb();
      await new Promise(resolve => {
        const tx = db.transaction(DB_STORE, "readwrite");
        tx.objectStore(DB_STORE).delete(key);
        tx.oncomplete = resolve; tx.onerror = resolve;
      });
    } catch {}
  }
  function renderSavedDesigns() {
    const host = $("#creative-designs");
    if (!host) return;
    host.replaceChildren();
    const entries = designs();
    if (!entries.length) {
      const note = document.createElement("p"); note.className = "creative-muted";
      note.textContent = "Todavía no guardaste anuncios en este dispositivo."; host.append(note); return;
    }
    entries.forEach(entry => {
      const row = document.createElement("div"); row.className = "creative-saved-row";
      const load = document.createElement("button"); load.type = "button"; load.className = "creative-saved-load";
      load.textContent = entry.title + " · " + new Date(entry.updatedAt).toLocaleDateString("es-NI");
      load.addEventListener("click", () => void loadDesign(entry));
      const remove = document.createElement("button"); remove.type = "button"; remove.textContent = "Eliminar";
      remove.addEventListener("click", () => void removeDesign(entry.id));
      row.append(load, remove); host.append(row);
    });
  }
  async function saveDesign() {
    const id = activeDesignId || (crypto.randomUUID ? crypto.randomUUID() : "design-" + Date.now());
    const old = designs().find(entry => entry.id === id);
    const photoKey = state.customPhoto ? id + "-photo" : old?.photoKey || "";
    const backgroundKey = state.customBackground ? id + "-background" : old?.backgroundKey || "";
    try {
      if (state.customPhoto) await writeAsset(photoKey, state.customPhoto);
      if (state.customBackground) await writeAsset(backgroundKey, state.customBackground);
    } catch (error) { announce(error.message || "No se pudo almacenar la imagen personalizada.", "error"); return; }
    const entry = {
      id, title: state.fields.name || (state.selectedIds.length > 1 ? "Colección MAISON JB" : "Anuncio MAISON JB"),
      updatedAt: new Date().toISOString(), selectedIds: [...state.selectedIds],
      preset: state.preset, format: state.format, accent: state.accent,
      font: state.font, fields: { ...state.fields }, layers: structuredClone(state.layers),
      order: [...state.order], photoKey, backgroundKey
    };
    if (!saveDesignList([entry, ...designs().filter(item => item.id !== id)])) return;
    activeDesignId = id; renderSavedDesigns(); announce("Diseño guardado en este dispositivo.");
  }
  async function loadDesign(entry) {
    state.selectedIds = entry.selectedIds.filter(id => state.products.some(p => String(p.id) === String(id))).slice(0, MAX_PRODUCTS);
    state.preset = PRESETS[entry.preset] ? entry.preset : "dark-amber";
    state.format = FORMATS[entry.format] ? entry.format : "square";
    state.accent = entry.accent || ""; state.font = entry.font || "classic";
    state.fields = { ...state.fields, ...(entry.fields || {}) };
    state.layers = { ...structuredClone(BASE_LAYERS), ...(entry.layers || {}) };
    state.order = Array.isArray(entry.order) && entry.order.length ? entry.order.filter(id => LAYER_LABELS[id]) : Object.keys(BASE_LAYERS);
    activeDesignId = entry.id;
    if (state.customPhotoUrl) URL.revokeObjectURL(state.customPhotoUrl);
    if (state.customBackgroundUrl) URL.revokeObjectURL(state.customBackgroundUrl);
    state.customPhoto = await readAsset(entry.photoKey).catch(() => null);
    state.customBackground = await readAsset(entry.backgroundKey).catch(() => null);
    state.customPhotoUrl = state.customPhoto ? URL.createObjectURL(state.customPhoto) : "";
    state.customBackgroundUrl = state.customBackground ? URL.createObjectURL(state.customBackground) : "";
    setInput("creative-product-select", state.selectedIds[0] || "");
    setInput("creative-template-select", state.preset); setInput("creative-format-select", state.format);
    syncFields(); renderSelectedProducts(); setFormat(); syncLayerTools();
    announce("Diseño recuperado para seguir editándolo.");
  }
  async function removeDesign(id) {
    const entry = designs().find(item => item.id === id);
    if (!entry) return;
    saveDesignList(designs().filter(item => item.id !== id));
    await deleteAsset(entry.photoKey); await deleteAsset(entry.backgroundKey);
    if (activeDesignId === id) activeDesignId = null;
    renderSavedDesigns(); announce("Diseño eliminado.");
  }
  function startNewDesign() {
    activeDesignId = null; state.selectedIds = []; state.preset = "dark-amber"; state.format = "square"; state.accent = ""; state.font = "classic";
    state.fields = { name: "", inspiredBy: "", inspiredBrand: "", concentration: "", volume: "", profile: "", price: "", cta: "ENCONTRÁ TU ESENCIA" };
    state.layers = structuredClone(BASE_LAYERS); state.order = Object.keys(BASE_LAYERS); state.selectedLayer = "brand";
    if (state.customPhotoUrl) URL.revokeObjectURL(state.customPhotoUrl);
    if (state.customBackgroundUrl) URL.revokeObjectURL(state.customBackgroundUrl);
    state.customPhoto = null; state.customPhotoUrl = ""; state.customBackground = null; state.customBackgroundUrl = "";
    state.imageCache.clear();
    setInput("creative-product-select", ""); setInput("creative-template-select", state.preset); setInput("creative-format-select", state.format);
    setInput("creative-product-photo", ""); setInput("creative-background-photo", "");
    syncFields(); renderSelectedProducts(); setFormat(); syncLayerTools();
    announce("Nuevo lienzo listo. Seleccioná una fragancia o cargá una fotografía.");
  }
  async function exportImage(kind) {
    try {
      drawCanvas(false);
      const mime = kind === "jpg" ? "image/jpeg" : "image/png";
      const blob = await new Promise((resolve, reject) => {
        canvas.toBlob(file => file ? resolve(file) : reject(new Error("No se pudo generar el archivo de imagen.")), mime, .94);
      });
      const slug = (state.fields.name || "maison-jb-anuncio").normalize("NFD").replace(/[\u0300-\u036f]/gu, "").toLowerCase().replace(/[^a-z0-9]+/gu, "-").replace(/^-|-$/gu, "") || "maison-jb-anuncio";
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url; anchor.download = slug + "-" + state.format + "." + (kind === "jpg" ? "jpg" : "png");
      document.body.append(anchor); anchor.click(); anchor.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
      announce("Anuncio descargado en " + FORMATS[state.format].width + " × " + FORMATS[state.format].height + ".", "success");
    } catch (error) {
      announce((error instanceof Error ? error.message : "No se pudo exportar.") + " Si la foto del inventario está protegida por CORS, cargá su archivo desde el dispositivo.", "error");
    } finally { renderCanvas(); }
  }

  $("#creative-save")?.addEventListener("click", () => void saveDesign());
  $("#creative-export-png")?.addEventListener("click", () => void exportImage("png"));
  $("#creative-export-jpg")?.addEventListener("click", () => void exportImage("jpg"));
  $("#creative-new-design")?.addEventListener("click", startNewDesign);
  dashboard.addEventListener("jb:admin-module-change", event => {
    if (event.detail?.module === "creative") void loadProducts();
  });
  dashboard.addEventListener("jb:admin-session-ready", () => {
    if (dashboard.dataset.activeModule === "creative") void loadProducts();
  });

  setFormat();
  syncLayerTools();
  renderSelectedProducts();
  renderSavedDesigns();
})();