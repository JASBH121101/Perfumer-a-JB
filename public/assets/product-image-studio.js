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
    description: "Arco borgoña, pedestal cilíndrico de mármol negro y veta dorada.",
    colors: ["#07070A", "#32101D", "#0C090E"],
    glow: "rgba(139, 25, 58, 0.56)",
    stone: ["#28212A", "#09090D"],
    accent: "rgba(224, 177, 78, 0.34)",
    scene: {
      architecture: "arched",
      pedestal: "cylinder",
      top: ["#302732", "#111016"],
      front: ["#201B23", "#09090D"],
      edge: "rgba(212,175,55,0.68)",
      texture: "rgba(212,175,55,0.24)",
      light: "rgba(187,38,78,0.26)",
    },
  },
  {
    id: "blue-night",
    label: "Azul Nocturno",
    description: "Paneles arquitectónicos azul noche y pedestal geométrico escalonado.",
    colors: ["#070B13", "#142B46", "#080D16"],
    glow: "rgba(51, 112, 177, 0.54)",
    stone: ["#1B2636", "#080C13"],
    accent: "rgba(163, 197, 225, 0.34)",
    scene: {
      architecture: "blue-panels",
      pedestal: "tiered",
      top: ["#263B54", "#111D2D"],
      front: ["#14243A", "#080E18"],
      edge: "rgba(171,203,229,0.62)",
      texture: "rgba(154,190,218,0.22)",
      light: "rgba(87,146,203,0.24)",
    },
  },
  {
    id: "champagne-luxury",
    label: "Champagne Luxury",
    description: "Galería cálida, piedra travertino y luz champagne envolvente.",
    colors: ["#211A13", "#59452E", "#17130F"],
    glow: "rgba(218, 174, 111, 0.54)",
    stone: ["#B9A17B", "#756047"],
    accent: "rgba(246, 219, 168, 0.42)",
    scene: {
      architecture: "warm-gallery",
      pedestal: "travertine",
      top: ["#D4C19D", "#A58D68"],
      front: ["#A38A65", "#69543D"],
      edge: "rgba(247,220,173,0.78)",
      texture: "rgba(105,79,48,0.22)",
      light: "rgba(255,225,174,0.28)",
    },
  },
  {
    id: "charcoal-gold",
    label: "Carbón Premium",
    description: "Galería grafito, pedestal hexagonal de basalto y filo oro envejecido.",
    colors: ["#08090B", "#303136", "#101114"],
    glow: "rgba(151, 151, 161, 0.36)",
    stone: ["#29292D", "#0B0C0F"],
    accent: "rgba(190, 159, 101, 0.30)",
    scene: {
      architecture: "gallery",
      pedestal: "hexagonal",
      top: ["#38383D", "#191A1F"],
      front: ["#25262B", "#0C0D11"],
      edge: "rgba(168,137,58,0.74)",
      texture: "rgba(203,184,139,0.18)",
      light: "rgba(185,177,158,0.18)",
    },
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

function drawArchitecturalBackdrop(context, width, height, preset, variation) {
  const random = makeRandom((variation + 11) * 2246822519 ^ preset.id.length * 3266489917);
  const scene = preset.scene;
  context.save();
  context.globalAlpha = 0.9;
  if (scene.architecture === "arched") {
    for (let layer = 0; layer < 3; layer += 1) {
      const inset = width * (0.11 + layer * 0.055);
      const top = height * (0.16 + layer * 0.035);
      context.beginPath();
      context.moveTo(inset, height * 0.80);
      context.lineTo(inset, top + height * 0.19);
      context.bezierCurveTo(inset, top - height * 0.09, width - inset, top - height * 0.09, width - inset, top + height * 0.19);
      context.lineTo(width - inset, height * 0.80);
      context.strokeStyle = layer === 0 ? "rgba(212,175,55,0.20)" : "rgba(255,225,205,0.055)";
      context.lineWidth = layer === 0 ? 2.2 : 1.2;
      context.stroke();
    }
  } else if (scene.architecture === "blue-panels") {
    for (let panel = 0; panel < 7; panel += 1) {
      const x = width * (0.10 + panel * 0.133);
      context.beginPath();
      context.moveTo(x, height * 0.12);
      context.lineTo(x, height * 0.79);
      context.strokeStyle = panel % 2 ? "rgba(153,190,224,0.10)" : "rgba(77,132,190,0.20)";
      context.lineWidth = panel % 2 ? 1 : 2;
      context.stroke();
    }
    context.beginPath();
    context.moveTo(width * 0.08, height * 0.24);
    context.lineTo(width * 0.92, height * 0.24);
    context.strokeStyle = "rgba(164,196,223,0.12)";
    context.lineWidth = 1.4;
    context.stroke();
  } else if (scene.architecture === "warm-gallery") {
    const x = width * 0.12, archTop = height * 0.16, archBottom = height * 0.80;
    context.beginPath();
    context.moveTo(x, archBottom);
    context.lineTo(x, archTop + height * 0.16);
    context.quadraticCurveTo(width * 0.5, archTop - height * 0.15, width - x, archTop + height * 0.16);
    context.lineTo(width - x, archBottom);
    context.strokeStyle = "rgba(244,218,177,0.28)";
    context.lineWidth = 2;
    context.stroke();
    context.beginPath();
    context.moveTo(width * 0.18, height * 0.31);
    context.lineTo(width * 0.18, height * 0.77);
    context.moveTo(width * 0.82, height * 0.31);
    context.lineTo(width * 0.82, height * 0.77);
    context.strokeStyle = "rgba(255,232,190,0.12)";
    context.lineWidth = 1;
    context.stroke();
  } else {
    for (let line = 0; line < 5; line += 1) {
      const offset = width * (0.13 + line * 0.16);
      context.beginPath();
      context.moveTo(offset, height * 0.10);
      context.lineTo(Math.min(width, offset + width * 0.25), height * 0.78);
      context.strokeStyle = line % 2 ? "rgba(196,186,165,0.07)" : "rgba(168,137,58,0.12)";
      context.lineWidth = 1.2;
      context.stroke();
    }
    context.beginPath();
    context.ellipse(width * 0.5, height * 0.37, width * 0.36, height * 0.28, 0, 0, Math.PI * 2);
    context.strokeStyle = "rgba(218,213,200,0.07)";
    context.lineWidth = 1;
    context.stroke();
  }
  context.restore();
  return random;
}

function drawStudioBackdrop(context, width, height, preset, variation) {
  const random = drawArchitecturalBackdrop(context, width, height, preset, variation);
  const base = context.createLinearGradient(0, 0, 0, height);
  base.addColorStop(0, preset.colors[0]);
  base.addColorStop(0.48, preset.colors[1]);
  base.addColorStop(1, preset.colors[2]);
  context.fillStyle = base;
  context.fillRect(0, 0, width, height);

  const glowX = 0.46 + (random() - 0.5) * 0.06;
  const glow = context.createRadialGradient(
    width * glowX, height * 0.43, width * 0.035,
    width * 0.5, height * 0.43, width * 0.72,
  );
  glow.addColorStop(0, preset.glow);
  glow.addColorStop(0.54, preset.accent);
  glow.addColorStop(1, "rgba(0,0,0,0)");
  context.fillStyle = glow;
  context.fillRect(0, 0, width, height * 0.86);

  const beam = context.createLinearGradient(width * 0.12, 0, width * 0.88, 0);
  beam.addColorStop(0, "rgba(255,255,255,0)");
  beam.addColorStop(0.5, preset.scene.light);
  beam.addColorStop(1, "rgba(255,255,255,0)");
  context.fillStyle = beam;
  context.fillRect(0, 0, width, height * 0.84);

  const vignette = context.createRadialGradient(width / 2, height * 0.44, width * 0.22, width / 2, height * 0.44, width * 0.82);
  vignette.addColorStop(0, "rgba(0,0,0,0)");
  vignette.addColorStop(1, "rgba(0,0,0,0.42)");
  context.fillStyle = vignette;
  context.fillRect(0, 0, width, height);
  return { random };
}

function tracePolygon(context, points) {
  context.beginPath();
  context.moveTo(points[0][0], points[0][1]);
  for (let index = 1; index < points.length; index += 1) {
    context.lineTo(points[index][0], points[index][1]);
  }
  context.closePath();
}

function drawPlatformTopTexture(context, shape, cx, surfaceY, rx, ry, color) {
  context.save();
  if (shape === "cylinder") {
    context.beginPath();
    context.ellipse(cx, surfaceY, rx, ry, 0, 0, Math.PI * 2);
  } else if (shape === "hexagonal") {
    tracePolygon(context, [
      [cx - rx, surfaceY], [cx - rx * 0.72, surfaceY - ry],
      [cx + rx * 0.72, surfaceY - ry], [cx + rx, surfaceY],
      [cx + rx * 0.72, surfaceY + ry], [cx - rx * 0.72, surfaceY + ry],
    ]);
  } else {
    tracePolygon(context, [
      [cx - rx, surfaceY], [cx - rx * 0.82, surfaceY - ry],
      [cx + rx * 0.82, surfaceY - ry], [cx + rx, surfaceY],
      [cx + rx * 0.82, surfaceY + ry], [cx - rx * 0.82, surfaceY + ry],
    ]);
  }
  context.clip();
  context.globalAlpha = 0.82;
  for (let line = 0; line < 5; line += 1) {
    const y = surfaceY - ry * 0.60 + line * ry * 0.31;
    context.beginPath();
    context.moveTo(cx - rx * 0.88, y + (line % 2 ? ry * 0.13 : 0));
    context.bezierCurveTo(cx - rx * 0.36, y - ry * 0.30, cx + rx * 0.18, y + ry * 0.28, cx + rx * 0.86, y - ry * 0.05);
    context.strokeStyle = line % 2 ? color : "rgba(255,255,255,0.10)";
    context.lineWidth = line % 2 ? 1.1 : 0.8;
    context.stroke();
  }
  context.restore();
}

function drawStudioPedestal(context, width, height, preset, bottleWidth) {
  const scene = preset.scene;
  const cx = width / 2;
  const platformWidth = Math.min(width * 0.94, Math.max(width * 0.62, bottleWidth * 1.34));
  const rx = platformWidth / 2;
  const ry = height * 0.026;
  const surfaceY = height * 0.835;
  const faceHeight = height * 0.052;
  const topGradient = context.createLinearGradient(0, surfaceY - ry, 0, surfaceY + ry);
  topGradient.addColorStop(0, scene.top[0]);
  topGradient.addColorStop(1, scene.top[1]);
  const frontGradient = context.createLinearGradient(0, surfaceY, 0, surfaceY + faceHeight);
  frontGradient.addColorStop(0, scene.front[0]);
  frontGradient.addColorStop(1, scene.front[1]);

  if (scene.pedestal === "cylinder") {
    context.beginPath();
    context.moveTo(cx - rx, surfaceY);
    context.bezierCurveTo(cx - rx * 0.96, surfaceY + ry * 1.9, cx + rx * 0.96, surfaceY + ry * 1.9, cx + rx, surfaceY);
    context.lineTo(cx + rx * 0.91, surfaceY + faceHeight);
    context.bezierCurveTo(cx + rx * 0.76, surfaceY + faceHeight + ry * 0.35, cx - rx * 0.76, surfaceY + faceHeight + ry * 0.35, cx - rx * 0.91, surfaceY + faceHeight);
    context.closePath();
    context.fillStyle = frontGradient;
    context.fill();
    context.beginPath();
    context.ellipse(cx, surfaceY, rx, ry, 0, 0, Math.PI * 2);
    context.fillStyle = topGradient;
    context.fill();
    context.strokeStyle = scene.edge;
    context.lineWidth = Math.max(1.4, width * 0.002);
    context.stroke();
  } else if (scene.pedestal === "travertine") {
    tracePolygon(context, [
      [cx - rx, surfaceY], [cx - rx * 0.82, surfaceY - ry],
      [cx + rx * 0.82, surfaceY - ry], [cx + rx, surfaceY],
      [cx + rx * 0.82, surfaceY + ry], [cx - rx * 0.82, surfaceY + ry],
    ]);
    context.fillStyle = frontGradient;
    context.fill();
    context.beginPath();
    context.moveTo(cx - rx, surfaceY);
    context.lineTo(cx - rx * 0.82, surfaceY - ry);
    context.lineTo(cx + rx * 0.82, surfaceY - ry);
    context.lineTo(cx + rx, surfaceY);
    context.lineTo(cx + rx * 0.82, surfaceY + ry);
    context.lineTo(cx - rx * 0.82, surfaceY + ry);
    context.closePath();
    context.fillStyle = topGradient;
    context.fill();
    context.strokeStyle = scene.edge;
    context.lineWidth = Math.max(1.3, width * 0.0017);
    context.stroke();
    context.beginPath();
    context.moveTo(cx - rx * 0.82, surfaceY + ry);
    context.lineTo(cx - rx * 0.76, surfaceY + faceHeight);
    context.lineTo(cx + rx * 0.76, surfaceY + faceHeight);
    context.lineTo(cx + rx * 0.82, surfaceY + ry);
    context.strokeStyle = "rgba(255,235,195,0.28)";
    context.lineWidth = 1.2;
    context.stroke();
  } else {
    const topPoints = [
      [cx - rx, surfaceY], [cx - rx * 0.72, surfaceY - ry],
      [cx + rx * 0.72, surfaceY - ry], [cx + rx, surfaceY],
      [cx + rx * 0.72, surfaceY + ry], [cx - rx * 0.72, surfaceY + ry],
    ];
    const frontPoints = [
      [cx - rx * 0.72, surfaceY + ry], [cx + rx * 0.72, surfaceY + ry],
      [cx + rx * 0.65, surfaceY + faceHeight], [cx - rx * 0.65, surfaceY + faceHeight],
    ];
    tracePolygon(context, frontPoints);
    context.fillStyle = frontGradient;
    context.fill();
    tracePolygon(context, topPoints);
    context.fillStyle = topGradient;
    context.fill();
    context.strokeStyle = scene.edge;
    context.lineWidth = Math.max(1.3, width * 0.0018);
    context.stroke();
    if (scene.pedestal === "tiered") {
      const lower = [
        [cx - rx * 0.65, surfaceY + faceHeight * 0.78],
        [cx + rx * 0.65, surfaceY + faceHeight * 0.78],
        [cx + rx * 0.60, surfaceY + faceHeight * 1.12],
        [cx - rx * 0.60, surfaceY + faceHeight * 1.12],
      ];
      tracePolygon(context, lower);
      context.fillStyle = scene.front[1];
      context.fill();
      context.strokeStyle = "rgba(171,203,229,0.45)";
      context.lineWidth = 1.3;
      context.stroke();
    }
  }

  drawPlatformTopTexture(context, scene.pedestal === "cylinder" ? "cylinder" : scene.pedestal === "hexagonal" ? "hexagonal" : "block", cx, surfaceY, rx * 0.94, ry * 0.84, scene.texture);
  const reflection = context.createRadialGradient(cx, surfaceY + ry * 0.18, 1, cx, surfaceY + ry * 0.22, rx * 0.84);
  reflection.addColorStop(0, "rgba(255,255,255,0.17)");
  reflection.addColorStop(0.42, scene.light);
  reflection.addColorStop(1, "rgba(255,255,255,0)");
  context.save();
  context.globalAlpha = 0.68;
  context.fillStyle = reflection;
  context.fillRect(cx - rx, surfaceY - ry, rx * 2, ry * 2);
  context.restore();

  return { surfaceY, radiusX: rx, radiusY: ry };
}

function drawBottleSurfaceReflection(context, sourceCanvas, sourceRect, destination, platform) {
  context.save();
  context.beginPath();
  context.ellipse(destination.centerX, platform.surfaceY, platform.radiusX * 0.88, platform.radiusY * 0.92, 0, 0, Math.PI * 2);
  context.clip();
  context.globalAlpha = 0.075;
  context.translate(0, platform.surfaceY * 2);
  context.scale(1, -1);
  context.drawImage(
    sourceCanvas,
    sourceRect.left, sourceRect.top, sourceRect.width, sourceRect.height,
    destination.x, destination.y, destination.width, destination.height,
  );
  context.restore();
}

function drawBottleContactShadow(context, width, platform, bottleWidth) {
  const shadow = context.createRadialGradient(
    width / 2, platform.surfaceY + platform.radiusY * 0.20, bottleWidth * 0.035,
    width / 2, platform.surfaceY + platform.radiusY * 0.20, bottleWidth * 0.58,
  );
  shadow.addColorStop(0, "rgba(0,0,0,0.60)");
  shadow.addColorStop(0.48, "rgba(0,0,0,0.24)");
  shadow.addColorStop(1, "rgba(0,0,0,0)");
  context.save();
  context.fillStyle = shadow;
  context.fillRect(0, platform.surfaceY - platform.radiusY, width, platform.radiusY * 2.2);
  context.restore();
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
    const { random } = drawStudioBackdrop(context, outputWidth, outputHeight, preset, variation);
    const cropWidth = right - left + 1;
    const cropHeight = bottom - top + 1;
    const maxBottleWidth = outputWidth * 0.72;
    const maxBottleHeight = outputHeight * 0.72;
    const fit = Math.min(maxBottleWidth / cropWidth, maxBottleHeight / cropHeight);
    const drawWidth = cropWidth * fit;
    const drawHeight = cropHeight * fit;
    const drawX = (outputWidth - drawWidth) / 2;
    const platform = drawStudioPedestal(context, outputWidth, outputHeight, preset, drawWidth);
    const drawY = platform.surfaceY - drawHeight;

    // A restrained mirrored detail and tight contact shadow visually anchor
    // the bottle to the platform without tinting or retouching its pixels.
    drawBottleSurfaceReflection(
      context,
      sourceCanvas,
      { left, top, width: cropWidth, height: cropHeight },
      { centerX: outputWidth / 2, x: drawX, y: drawY, width: drawWidth, height: drawHeight },
      platform,
    );
    drawBottleContactShadow(context, outputWidth, platform, drawWidth);

    context.save();
    context.shadowColor = "rgba(0,0,0,0.62)";
    context.shadowBlur = outputWidth * 0.022;
    context.shadowOffsetY = outputHeight * 0.004;
    context.drawImage(sourceCanvas, left, top, cropWidth, cropHeight, drawX, drawY, drawWidth, drawHeight);
    context.restore();

    // Keep the studio's practical prop visually attached to the bottle while
    // varying the lighting position slightly for each requested variation.
    if (random() > 0.5) {
      const edgeGlow = context.createLinearGradient(drawX, 0, drawX + drawWidth, 0);
      edgeGlow.addColorStop(0, "rgba(255,255,255,0)");
      edgeGlow.addColorStop(0.5, preset.scene.light);
      edgeGlow.addColorStop(1, "rgba(255,255,255,0)");
      context.save();
      context.globalAlpha = 0.13;
      context.fillStyle = edgeGlow;
      context.fillRect(drawX, platform.surfaceY + platform.radiusY, drawWidth, outputHeight * 0.006);
      context.restore();
    }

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
