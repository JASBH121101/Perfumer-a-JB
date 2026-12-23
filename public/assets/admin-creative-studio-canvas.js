export function createCreativeCanvasRenderer({
  state, canvas, ctx, BRAND, BASE_LAYERS, PRESETS, cleanText, selectedProducts,
  money, productPrice, productCurrency, productImagePath, imageUrl, preset
}) {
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
  return { drawCanvas, renderCanvas, layer };
}
