/**
 * MAISON JB local studio-background composer.
 *
 * This is a deterministic, browser-local composition tool, not generative AI.
 * It keeps the extracted bottle pixels unchanged and paints a premium studio
 * backdrop behind them. The user reviews and approves every result.
 */
export const PRODUCT_IMAGE_STUDIO_PRESETS = Object.freeze([
  {
    id: "burgundy-luxury",
    label: "Borgoña Luxury",
    description: "Negro carbón, resplandor borgoña y piedra oscura.",
    colors: ["#09080B", "#280914", "#100B10"],
    glow: "rgba(119, 15, 42, 0.42)",
    stone: ["#171116", "#08090C"],
    accent: "rgba(212, 175, 55, 0.24)",
  },
  {
    id: "blue-night",
    label: "Azul Nocturno",
    description: "Azul profundo, luz fría controlada y acentos dorados.",
    colors: ["#080B12", "#14243A", "#100D14"],
    glow: "rgba(47, 104, 166, 0.38)",
    stone: ["#151923", "#08090D"],
    accent: "rgba(190, 164, 106, 0.22)",
  },
  {
    id: "champagne-luxury",
    label: "Champagne Luxury",
    description: "Carbón cálido, luz champán y reflejos suaves.",
    colors: ["#0C0A09", "#302318", "#100D0C"],
    glow: "rgba(173, 122, 57, 0.34)",
    stone: ["#1C1713", "#09090A"],
    accent: "rgba(222, 190, 126, 0.26)",
  },
  {
    id: "charcoal-gold",
    label: "Carbón Premium",
    description: "Negro grafito, iluminación neutra y oro envejecido.",
    colors: ["#08090B", "#242126", "#0D0D10"],
    glow: "rgba(133, 111, 83, 0.28)",
    stone: ["#19181A", "#08090B"],
    accent: "rgba(168, 137, 58, 0.24)",
  },
]);

const PRESET_BY_ID = new Map(PRODUCT_IMAGE_STUDIO_PRESETS.map(preset => [preset.id, preset]));
const MAX_INPUT_BYTES = 5 * 1024 * 1024;
const MAX_OUTPUT_BYTES = 5 * 1024 * 1024;

export function getProductImageStudioPreset(presetId) {
  return PRESET_BY_ID.get(String(presetId || "")) || null;
}

/**
 * Recommends a backdrop from the bottle's visible, central pixels.
 * The transparent cutout is sampled so its old background is not included.
 */
export function recommendProductImageStudioPreset(imageData, width, height) {
  const data = imageData?.data;
  if (!data || !Number.isInteger(width) || !Number.isInteger(height) ||
      width < 3 || height < 3 || data.length !== width * height * 4) {
    return { preset: "charcoal-gold", reason: "analysis-unavailable", sampleCount: 0 };
  }

  let left = width, top = height, right = -1, bottom = -1;
  const boundsStride = Math.max(1, Math.floor(Math.min(width, height) / 360));
  for (let y = 0; y < height; y += boundsStride) {
    for (let x = 0; x < width; x += boundsStride) {
      if (data[(y * width + x) * 4 + 3] < 96) continue;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
  }
  if (right < left || bottom < top) {
    return { preset: "charcoal-gold", reason: "subject-not-detected", sampleCount: 0 };
  }

  const spanX = right - left + 1;
  const spanY = bottom - top + 1;
  const sampleLeft = left + spanX * 0.28;
  const sampleRight = left + spanX * 0.72;
  const sampleTop = top + spanY * 0.28;
  const sampleBottom = top + spanY * 0.82;
  const stride = Math.max(1, Math.floor(Math.min(width, height) / 180));
  let red = 0, green = 0, blue = 0, count = 0;

  for (let y = sampleTop; y <= sampleBottom; y += stride) {
    for (let x = sampleLeft; x <= sampleRight; x += stride) {
      const offset = (Math.floor(y) * width + Math.floor(x)) * 4;
      if (data[offset + 3] < 150) continue;
      const r = data[offset], g = data[offset + 1], b = data[offset + 2];
      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      // Discard very bright specular pixels so the cap/glass reflections do
      // not dominate the recommendation for a darker bottle.
      if (max > 248 && max - min < 16) continue;
      red += r; green += g; blue += b; count += 1;
    }
  }

  if (!count) {
    return { preset: "charcoal-gold", reason: "insufficient-subject-color", sampleCount: 0 };
  }

  const r = red / count, g = green / count, b = blue / count;
  const brightness = r * 0.2126 + g * 0.7152 + b * 0.0722;
  const saturation = (Math.max(r, g, b) - Math.min(r, g, b)) / Math.max(1, Math.max(r, g, b));
  let preset = "charcoal-gold";
  let reason = "balanced-contrast";

  if (b > r * 1.13 && b > g * 1.07) {
    preset = "blue-night";
    reason = "cool-blue-bottle";
  } else if (brightness > 174 && saturation < 0.28) {
    preset = "champagne-luxury";
    reason = "light-or-neutral-bottle";
  } else if (brightness < 92 || (r > g * 1.16 && b > g * 1.08)) {
    preset = "burgundy-luxury";
    reason = "dark-or-warm-bottle";
  }

  return {
    preset,
    reason,
    sampleCount: count,
    averageColor: [Math.round(r), Math.round(g), Math.round(b)],
    brightness: Math.round(brightness),
    saturation: Number(saturation.toFixed(3)),
  };
}

function createCanvas(width, height) {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

function makeRandom(seed) {
  let state = (Number(seed) >>> 0) || 1;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function drawStudioBackdrop(context, width, height, preset, variation) {
  const random = makeRandom((variation + 1) * 2654435761 ^ preset.id.length * 2246822519);
  const base = context.createLinearGradient(0, 0, 0, height);
  base.addColorStop(0, preset.colors[0]);
  base.addColorStop(0.48, preset.colors[1]);
  base.addColorStop(1, preset.colors[2]);
  context.fillStyle = base;
  context.fillRect(0, 0, width, height);

  const glow = context.createRadialGradient(
    width * (0.46 + (random() - 0.5) * 0.08),
    height * 0.42,
    width * 0.04,
    width * 0.5,
    height * 0.43,
    width * 0.7,
  );
  glow.addColorStop(0, preset.glow);
  glow.addColorStop(0.56, preset.accent);
  glow.addColorStop(1, "rgba(0,0,0,0)");
  context.fillStyle = glow;
  context.fillRect(0, 0, width, height * 0.86);

  // Quiet vertical studio light gives the bottle a clean silhouette without
  // painting over, tinting, or otherwise changing the bottle itself.
  const beam = context.createLinearGradient(width * 0.22, 0, width * 0.78, 0);
  beam.addColorStop(0, "rgba(255,255,255,0)");
  beam.addColorStop(0.5, "rgba(255,239,205,0.055)");
  beam.addColorStop(1, "rgba(255,255,255,0)");
  context.fillStyle = beam;
  context.fillRect(0, 0, width, height * 0.84);

  const floorTop = Math.round(height * 0.835);
  const floor = context.createLinearGradient(0, floorTop, 0, height);
  floor.addColorStop(0, preset.stone[0]);
  floor.addColorStop(1, preset.stone[1]);
  context.fillStyle = floor;
  context.fillRect(0, floorTop, width, height - floorTop);

  context.save();
  context.globalAlpha = 0.56;
  for (let line = 0; line < 12; line += 1) {
    const startX = random() * width;
    const startY = floorTop + random() * (height - floorTop);
    context.beginPath();
    context.moveTo(startX, startY);
    let x = startX, y = startY;
    const segments = 3 + Math.floor(random() * 4);
    for (let segment = 0; segment < segments; segment += 1) {
      x += (random() - 0.5) * width * 0.22;
      y += (random() - 0.2) * (height - floorTop) * 0.22;
      context.lineTo(x, Math.max(floorTop, Math.min(height, y)));
    }
    context.strokeStyle = line % 3 === 0 ? "rgba(210,190,150,0.22)" : "rgba(0,0,0,0.28)";
    context.lineWidth = line % 3 === 0 ? 1.4 : 2.2;
    context.stroke();
  }
  context.restore();

  context.fillStyle = "rgba(0,0,0,0.28)";
  context.fillRect(0, floorTop, width, 3);
  const ledge = context.createLinearGradient(0, floorTop, 0, floorTop + 30);
  ledge.addColorStop(0, "rgba(212,175,55,0.13)");
  ledge.addColorStop(1, "rgba(0,0,0,0)");
  context.fillStyle = ledge;
  context.fillRect(0, floorTop, width, 30);

  // A restrained vignette keeps the eye on the perfume.
  const vignette = context.createRadialGradient(width / 2, height * 0.46, width * 0.28, width / 2, height * 0.46, width * 0.78);
  vignette.addColorStop(0, "rgba(0,0,0,0)");
  vignette.addColorStop(1, "rgba(0,0,0,0.48)");
  context.fillStyle = vignette;
  context.fillRect(0, 0, width, height);
  return { floorTop, random };
}

function canvasToBlob(canvas, quality) {
  if (typeof canvas.convertToBlob === "function") return canvas.convertToBlob({ type: "image/webp", quality });
  return new Promise(resolve => {
    try { canvas.toBlob(blob => resolve(blob || null), "image/webp", quality); }
    catch { resolve(null); }
  });
}

function studioFileName(name) {
  const base = String(name || "producto").replace(/\.[^.]+$/u, "").replace(/[^a-z0-9._-]+/giu, "-");
  return (base || "producto") + "-maison-jb-studio.webp";
}

export async function recommendProductImageStudioFile(file, {
  createBitmap = globalThis.createImageBitmap,
  canvasFactory = createCanvas,
} = {}) {
  if (!file || typeof file !== "object" || !/^image\/(?:jpeg|png|webp|avif)$/u.test(String(file.type || "")) ||
      !Number.isFinite(file.size) || file.size < 1 || file.size > MAX_INPUT_BYTES) {
    return { preset: "charcoal-gold", reason: "unsupported-image", sampleCount: 0 };
  }
  if (typeof createBitmap !== "function") {
    return { preset: "charcoal-gold", reason: "image-processing-unavailable", sampleCount: 0 };
  }
  let bitmap;
  try {
    bitmap = await createBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, 420 / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(3, Math.round(bitmap.width * scale));
    const height = Math.max(3, Math.round(bitmap.height * scale));
    const canvas = canvasFactory(width, height);
    const context = canvas?.getContext?.("2d", { willReadFrequently: true });
    if (!context) return { preset: "charcoal-gold", reason: "canvas-unavailable", sampleCount: 0 };
    context.drawImage(bitmap, 0, 0, width, height);
    return recommendProductImageStudioPreset(context.getImageData(0, 0, width, height), width, height);
  } catch {
    return { preset: "charcoal-gold", reason: "analysis-failed", sampleCount: 0 };
  } finally {
    try { bitmap?.close?.(); } catch { /* best-effort bitmap cleanup */ }
  }
}

export async function renderProductImageStudio(file, {
  preset: presetId = "charcoal-gold",
  variation = 0,
  width: outputWidth = 900,
  height: outputHeight = 1200,
  createBitmap = globalThis.createImageBitmap,
  canvasFactory = createCanvas,
  FileConstructor = globalThis.File,
} = {}) {
  const preset = getProductImageStudioPreset(presetId);
  if (!preset) throw new TypeError("Seleccioná un fondo de estudio MAISON JB válido.");
  if (!file || typeof file !== "object" || !/^image\/(?:jpeg|png|webp|avif)$/u.test(String(file.type || "")) ||
      !Number.isFinite(file.size) || file.size < 1 || file.size > MAX_INPUT_BYTES) {
    throw new TypeError("La fotografía del frasco no es válida o supera 5 MB.");
  }
  if (typeof createBitmap !== "function" || typeof FileConstructor !== "function") {
    throw new Error("Este navegador no permite preparar fotografías de estudio localmente.");
  }

  let bitmap;
  try {
    bitmap = await createBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, 1200 / Math.max(bitmap.width, bitmap.height));
    const sourceWidth = Math.max(3, Math.round(bitmap.width * scale));
    const sourceHeight = Math.max(3, Math.round(bitmap.height * scale));
    const sourceCanvas = canvasFactory(sourceWidth, sourceHeight);
    const sourceContext = sourceCanvas?.getContext?.("2d", { willReadFrequently: true });
    if (!sourceContext) throw new Error("No se pudo leer la fotografía del frasco.");
    sourceContext.imageSmoothingEnabled = true;
    sourceContext.imageSmoothingQuality = "high";
    sourceContext.drawImage(bitmap, 0, 0, sourceWidth, sourceHeight);
    const pixels = sourceContext.getImageData(0, 0, sourceWidth, sourceHeight).data;

    let left = sourceWidth, top = sourceHeight, right = -1, bottom = -1;
    for (let y = 0; y < sourceHeight; y += 1) {
      for (let x = 0; x < sourceWidth; x += 1) {
        if (pixels[(y * sourceWidth + x) * 4 + 3] < 24) continue;
        left = Math.min(left, x); right = Math.max(right, x);
        top = Math.min(top, y); bottom = Math.max(bottom, y);
      }
    }
    if (right < left || bottom < top) throw new Error("No se detectó el frasco en la fotografía.");
    const boxWidth = right - left + 1;
    const boxHeight = bottom - top + 1;
    const paddingX = Math.round(boxWidth * 0.025);
    const paddingY = Math.round(boxHeight * 0.018);
    left = Math.max(0, left - paddingX);
    top = Math.max(0, top - paddingY);
    right = Math.min(sourceWidth - 1, right + paddingX);
    bottom = Math.min(sourceHeight - 1, bottom + paddingY);

    const canvas = canvasFactory(outputWidth, outputHeight);
    const context = canvas?.getContext?.("2d", { alpha: false });
    if (!context) throw new Error("No se pudo crear la composición de estudio.");
    const { floorTop } = drawStudioBackdrop(context, outputWidth, outputHeight, preset, variation);
    const cropWidth = right - left + 1;
    const cropHeight = bottom - top + 1;
    const maxBottleWidth = outputWidth * 0.75;
    const maxBottleHeight = outputHeight * 0.78;
    const fit = Math.min(maxBottleWidth / cropWidth, maxBottleHeight / cropHeight);
    const drawWidth = cropWidth * fit;
    const drawHeight = cropHeight * fit;
    const drawX = (outputWidth - drawWidth) / 2;
    const drawY = Math.max(28, floorTop - drawHeight - outputHeight * 0.018);

    context.save();
    context.fillStyle = "rgba(0,0,0,0.52)";
    context.shadowColor = "rgba(0,0,0,0.75)";
    context.shadowBlur = outputWidth * 0.055;
    context.beginPath();
    context.ellipse(outputWidth / 2, floorTop + outputHeight * 0.012, drawWidth * 0.36, outputHeight * 0.018, 0, 0, Math.PI * 2);
    context.fill();
    context.restore();

    context.save();
    context.shadowColor = "rgba(0,0,0,0.48)";
    context.shadowBlur = outputWidth * 0.018;
    context.shadowOffsetY = outputHeight * 0.006;
    context.drawImage(sourceCanvas, left, top, cropWidth, cropHeight, drawX, drawY, drawWidth, drawHeight);
    context.restore();

    // The background is composited only behind the isolated subject. Its RGB
    // and alpha values are never color-filtered or retouched.
    const blob = await canvasToBlob(canvas, 0.91);
    if (!blob || blob.type !== "image/webp" || blob.size < 1 || blob.size > MAX_OUTPUT_BYTES) {
      throw new Error("No se pudo exportar la fotografía WebP dentro del límite de 5 MB.");
    }
    const output = new FileConstructor([blob], studioFileName(file.name), {
      type: "image/webp",
      lastModified: Date.now(),
    });
    return {
      file: output,
      preset: preset.id,
      presetLabel: preset.label,
      variation: Math.max(0, Number(variation) || 0),
      width: outputWidth,
      height: outputHeight,
      size: output.size,
    };
  } finally {
    try { bitmap?.close?.(); } catch { /* best-effort bitmap cleanup */ }
  }
}
