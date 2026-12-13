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
    description: "Arco borgoña, pedestal cilíndrico de mármol negro con tapa visible y veta dorada.",
    colors: ["#07070A", "#32101D", "#0C090E"],
    glow: "rgba(139, 25, 58, 0.56)",
    stone: ["#28212A", "#09090D"],
    accent: "rgba(224, 177, 78, 0.34)",
    scene: {
      architecture: "arched",
      pedestal: "cylinder",
      top: ["#51414C", "#2B2330"],
      front: ["#332833", "#17131C"],
      floor: ["#24141F", "#08090C"],
      floorEdge: "rgba(212,175,55,0.28)",
      edge: "rgba(244,205,108,0.96)",
      texture: "rgba(229,187,94,0.50)",
      light: "rgba(187,38,78,0.34)",
    },
  },
  {
    id: "blue-night",
    label: "Azul Nocturno",
    description: "Paneles azul noche y pedestal escalonado de piedra azul con cantos plateados.",
    colors: ["#07111C", "#294865", "#0A1420"],
    glow: "rgba(92, 158, 216, 0.68)",
    stone: ["#304357", "#101B28"],
    accent: "rgba(192, 220, 244, 0.40)",
    scene: {
      architecture: "blue-panels",
      pedestal: "tiered",
      top: ["#536F89", "#30465D"],
      front: ["#2C4055", "#162637"],
      floor: ["#142334", "#060D16"],
      floorEdge: "rgba(190,218,238,0.18)",
      edge: "rgba(198,225,248,0.76)",
      texture: "rgba(181,213,242,0.34)",
      light: "rgba(145,193,231,0.27)",
    },
  },
  {
    id: "champagne-luxury",
    label: "Champagne Luxury",
    description: "Galería cálida con pedestal macizo de travertino, veta mineral y luz champagne.",
    colors: ["#241B12", "#695137", "#17120D"],
    glow: "rgba(225, 177, 109, 0.62)",
    stone: ["#CCB791", "#8B7452"],
    accent: "rgba(251, 224, 176, 0.48)",
    scene: {
      architecture: "warm-gallery",
      pedestal: "travertine",
      top: ["#D4C2A2", "#A98F68"],
      front: ["#A68E6C", "#6F5B41"],
      floor: ["#514332", "#21180F"],
      floorEdge: "rgba(249,226,186,0.18)",
      edge: "rgba(231,211,174,0.78)",
      texture: "rgba(111,84,52,0.36)",
      light: "rgba(255,230,185,0.25)",
    },
  },
  {
    id: "charcoal-gold",
    label: "Carbón Premium",
    description: "Galería grafito con pedestal hexagonal de basalto, superficie marcada y filo dorado.",
    colors: ["#08090B", "#303136", "#101114"],
    glow: "rgba(151, 151, 161, 0.36)",
    stone: ["#29292D", "#0B0C0F"],
    accent: "rgba(190, 159, 101, 0.30)",
    scene: {
      architecture: "gallery",
      pedestal: "hexagonal",
      top: ["#4B4C53", "#25272E"],
      front: ["#31333A", "#14161B"],
      floor: ["#202127", "#08090C"],
      floorEdge: "rgba(212,175,55,0.18)",
      edge: "rgba(225,190,108,0.76)",
      texture: "rgba(218,207,174,0.28)",
      light: "rgba(185,177,158,0.20)",
    },
  },
]);

const PRESET_BY_ID = new Map(PRODUCT_IMAGE_STUDIO_PRESETS.map(preset => [preset.id, preset]));
const MAX_INPUT_BYTES = 5 * 1024 * 1024;
const MAX_OUTPUT_BYTES = 5 * 1024 * 1024;

/**
 * Shared composition geometry. The platform deliberately occupies enough
 * vertical space to remain recognizable in the small mobile comparison card.
 */
export const PRODUCT_IMAGE_STUDIO_LAYOUT = Object.freeze({
  surfaceYRatio: 0.91,
  topDepthRatio: 0.038,
  faceHeightRatio: 0.108,
  footHeightRatio: 0.022,
  minPlatformWidthRatio: 0.80,
  platformBottleWidthRatio: 1.62,
  maxBottleHeightRatio: 0.86,
  maxBottleWidthRatio: 0.82,
});

export function getProductImageStudioLayout(width, height, bottleWidth, { presetId = "burgundy-luxury" } = {}) {
  const w = Math.max(1, Number(width) || 1);
  const h = Math.max(1, Number(height) || 1);
  const bottleW = Math.max(1, Number(bottleWidth) || 1);
  const preserveReferenceFinish = presetId === "burgundy-luxury";
  const platformWidth = preserveReferenceFinish
    ? Math.min(
      w * 0.94,
      Math.max(w * PRODUCT_IMAGE_STUDIO_LAYOUT.minPlatformWidthRatio,
        bottleW * PRODUCT_IMAGE_STUDIO_LAYOUT.platformBottleWidthRatio),
    )
    : Math.min(w * 0.88, Math.max(w * 0.76, bottleW * 1.85));
  const surfaceY = h * PRODUCT_IMAGE_STUDIO_LAYOUT.surfaceYRatio;
  const radiusY = h * (preserveReferenceFinish ? PRODUCT_IMAGE_STUDIO_LAYOUT.topDepthRatio : 0.03);
  const faceHeight = h * (preserveReferenceFinish ? PRODUCT_IMAGE_STUDIO_LAYOUT.faceHeightRatio : 0.082);
  const footHeight = h * (preserveReferenceFinish ? PRODUCT_IMAGE_STUDIO_LAYOUT.footHeightRatio : 0.016);
  return {
    platformWidth,
    radiusX: platformWidth / 2,
    radiusY,
    surfaceY,
    faceHeight,
    footHeight,
    bottomY: surfaceY + faceHeight + footHeight,
  };
}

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
  const base = context.createLinearGradient(0, 0, 0, height);
  base.addColorStop(0, preset.colors[0]);
  base.addColorStop(0.48, preset.colors[1]);
  base.addColorStop(1, preset.colors[2]);
  context.fillStyle = base;
  context.fillRect(0, 0, width, height);

  const random = drawArchitecturalBackdrop(context, width, height, preset, variation);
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

function drawStudioFloor(context, width, height, preset) {
  const horizonY = height * 0.895;
  const floor = context.createLinearGradient(0, horizonY, 0, height);
  floor.addColorStop(0, preset.scene.floor[0]);
  floor.addColorStop(1, preset.scene.floor[1]);
  context.fillStyle = floor;
  context.fillRect(0, horizonY, width, height - horizonY);

  const floorLight = context.createLinearGradient(width * 0.08, 0, width * 0.92, 0);
  floorLight.addColorStop(0, "rgba(255,255,255,0)");
  floorLight.addColorStop(0.5, preset.scene.floorEdge);
  floorLight.addColorStop(1, "rgba(255,255,255,0)");
  context.fillStyle = floorLight;
  context.fillRect(0, horizonY, width, Math.max(2, height * 0.003));
}

function drawPedestalGroundShadow(context, width, height, layout) {
  const cx = width / 2;
  const groundY = layout.bottomY - layout.footHeight * 0.12;
  const shadow = context.createRadialGradient(
    cx, groundY, layout.radiusX * 0.08,
    cx, groundY, layout.radiusX * 0.94,
  );
  shadow.addColorStop(0, "rgba(0,0,0,0.58)");
  shadow.addColorStop(0.52, "rgba(0,0,0,0.26)");
  shadow.addColorStop(1, "rgba(0,0,0,0)");
  context.save();
  context.beginPath();
  context.ellipse(cx, groundY, layout.radiusX * 0.94, height * 0.055, 0, 0, Math.PI * 2);
  context.fillStyle = shadow;
  context.fill();
  context.restore();
}

function drawPlatformTopTexture(context, shape, cx, surfaceY, rx, ry, color) {
  context.save();
  if (shape === "cylinder") {
    context.beginPath();
    context.ellipse(cx, surfaceY, rx, ry, 0, 0, Math.PI * 2);
  } else {
    tracePolygon(context, [
      [cx - rx, surfaceY],
      [cx - rx * 0.78, surfaceY - ry],
      [cx + rx * 0.78, surfaceY - ry],
      [cx + rx, surfaceY],
      [cx + rx * 0.78, surfaceY + ry],
      [cx - rx * 0.78, surfaceY + ry],
    ]);
  }
  context.clip();
  context.globalAlpha = 0.96;
  for (let line = 0; line < 7; line += 1) {
    const y = surfaceY - ry * 0.72 + line * ry * 0.24;
    context.beginPath();
    context.moveTo(cx - rx * 0.88, y + (line % 2 ? ry * 0.11 : 0));
    context.bezierCurveTo(
      cx - rx * 0.36, y - ry * 0.30,
      cx + rx * 0.18, y + ry * 0.28,
      cx + rx * 0.86, y - ry * 0.05,
    );
    context.strokeStyle = line % 2 ? color : "rgba(255,255,255,0.24)";
    context.lineWidth = line % 2 ? 1.7 : 1.2;
    context.stroke();
  }
  context.restore();
}

function drawStudioPedestal(context, width, height, preset, bottleWidth) {
  const scene = preset.scene;
  const cx = width / 2;
  const layout = getProductImageStudioLayout(width, height, bottleWidth, { presetId: preset.id });
  const { radiusX: rx, radiusY: ry, surfaceY, faceHeight, footHeight } = layout;
  const baseY = surfaceY + faceHeight;
  const bottomY = layout.bottomY;
  const topGradient = context.createLinearGradient(0, surfaceY - ry, 0, surfaceY + ry);
  topGradient.addColorStop(0, scene.top[0]);
  topGradient.addColorStop(1, scene.top[1]);
  const frontGradient = context.createLinearGradient(0, surfaceY, 0, bottomY);
  frontGradient.addColorStop(0, scene.front[0]);
  frontGradient.addColorStop(1, scene.front[1]);

  drawPedestalGroundShadow(context, width, height, layout);

  if (scene.pedestal === "cylinder") {
    context.beginPath();
    context.moveTo(cx - rx, surfaceY);
    context.bezierCurveTo(cx - rx * 0.98, surfaceY + ry * 1.85,
      cx + rx * 0.98, surfaceY + ry * 1.85, cx + rx, surfaceY);
    context.lineTo(cx + rx * 0.91, baseY);
    context.bezierCurveTo(cx + rx * 0.78, baseY + footHeight * 0.38,
      cx - rx * 0.78, baseY + footHeight * 0.38, cx - rx * 0.91, baseY);
    context.closePath();
    context.fillStyle = frontGradient;
    context.fill();
    context.strokeStyle = scene.edge;
    context.lineWidth = Math.max(2.2, width * 0.003);
    context.stroke();

    context.beginPath();
    context.ellipse(cx, surfaceY, rx, ry, 0, 0, Math.PI * 2);
    context.fillStyle = topGradient;
    context.fill();
    context.strokeStyle = scene.edge;
    context.lineWidth = Math.max(2.2, width * 0.003);
    context.stroke();

    context.beginPath();
    context.moveTo(cx - rx * 0.86, surfaceY + faceHeight * 0.80);
    context.bezierCurveTo(cx - rx * 0.44, surfaceY + faceHeight * 0.88,
      cx + rx * 0.44, surfaceY + faceHeight * 0.88, cx + rx * 0.86, surfaceY + faceHeight * 0.80);
    context.strokeStyle = "rgba(255,224,165,0.44)";
    context.lineWidth = Math.max(1.5, width * 0.002);
    context.stroke();
  } else if (scene.pedestal === "travertine") {
    // Solid travertine block with bevelled shoulders and two visible side facets.
    tracePolygon(context, [
      [cx - rx * 0.84, surfaceY + ry * 0.58],
      [cx + rx * 0.84, surfaceY + ry * 0.58],
      [cx + rx * 0.75, baseY],
      [cx - rx * 0.75, baseY],
    ]);
    context.fillStyle = frontGradient;
    context.fill();
    tracePolygon(context, [
      [cx - rx * 0.84, surfaceY + ry * 0.58],
      [cx - rx, surfaceY],
      [cx - rx * 0.75, baseY],
      [cx - rx * 0.70, baseY - footHeight * 0.08],
    ]);
    context.fillStyle = "rgba(255,240,211,0.19)";
    context.fill();
    tracePolygon(context, [
      [cx + rx * 0.84, surfaceY + ry * 0.58],
      [cx + rx, surfaceY],
      [cx + rx * 0.75, baseY],
      [cx + rx * 0.70, baseY - footHeight * 0.08],
    ]);
    context.fillStyle = "rgba(65,48,30,0.24)";
    context.fill();
    tracePolygon(context, [
      [cx - rx, surfaceY],
      [cx - rx * 0.82, surfaceY - ry],
      [cx + rx * 0.82, surfaceY - ry],
      [cx + rx, surfaceY],
      [cx + rx * 0.82, surfaceY + ry],
      [cx - rx * 0.82, surfaceY + ry],
    ]);
    context.fillStyle = topGradient;
    context.fill();
    context.strokeStyle = scene.edge;
    context.lineWidth = Math.max(2, width * 0.0028);
    context.stroke();

    for (let vein = 0; vein < 3; vein += 1) {
      const x = cx - rx * 0.46 + vein * rx * 0.44;
      context.beginPath();
      context.moveTo(x, surfaceY + ry * 1.1);
      context.bezierCurveTo(x - rx * 0.08, surfaceY + faceHeight * 0.36,
        x + rx * 0.05, surfaceY + faceHeight * 0.64, x - rx * 0.02, baseY - footHeight * 0.18);
      context.strokeStyle = "rgba(255,239,207,0.26)";
      context.lineWidth = 1.6;
      context.stroke();
    }
  } else {
    const topPoints = [
      [cx - rx, surfaceY],
      [cx - rx * 0.72, surfaceY - ry],
      [cx + rx * 0.72, surfaceY - ry],
      [cx + rx, surfaceY],
      [cx + rx * 0.72, surfaceY + ry],
      [cx - rx * 0.72, surfaceY + ry],
    ];
    tracePolygon(context, [
      [cx - rx * 0.72, surfaceY + ry],
      [cx + rx * 0.72, surfaceY + ry],
      [cx + rx * 0.65, baseY],
      [cx - rx * 0.65, baseY],
    ]);
    context.fillStyle = frontGradient;
    context.fill();
    tracePolygon(context, [
      [cx - rx * 0.72, surfaceY + ry], [cx - rx, surfaceY],
      [cx - rx * 0.65, baseY], [cx - rx * 0.60, baseY - footHeight * 0.08],
    ]);
    context.fillStyle = "rgba(255,255,255,0.10)";
    context.fill();
    tracePolygon(context, [
      [cx + rx * 0.72, surfaceY + ry], [cx + rx, surfaceY],
      [cx + rx * 0.65, baseY], [cx + rx * 0.60, baseY - footHeight * 0.08],
    ]);
    context.fillStyle = "rgba(0,0,0,0.22)";
    context.fill();
    tracePolygon(context, topPoints);
    context.fillStyle = topGradient;
    context.fill();
    context.strokeStyle = scene.edge;
    context.lineWidth = Math.max(2, width * 0.0028);
    context.stroke();

    if (scene.pedestal === "tiered") {
      // A broad lower step makes the support read as a real architectural plinth.
      tracePolygon(context, [
        [cx - rx * 0.65, baseY - footHeight * 0.20],
        [cx + rx * 0.65, baseY - footHeight * 0.20],
        [cx + rx * 0.82, bottomY],
        [cx - rx * 0.82, bottomY],
      ]);
      context.fillStyle = scene.front[1];
      context.fill();
      context.strokeStyle = scene.edge;
      context.lineWidth = Math.max(1.7, width * 0.0022);
      context.stroke();
    }
  }

  // A visible lower plinth/foot is shared by every finish so no pedestal ends
  // as a thin line or disappears into the studio floor.
  const footHalfWidth = rx * (scene.pedestal === "tiered" ? 0.82 :
    scene.pedestal === "cylinder" ? 0.88 : 0.72);
  const footTopHalfWidth = rx * (scene.pedestal === "tiered" ? 0.70 :
    scene.pedestal === "cylinder" ? 0.91 : 0.66);
  const footGradient = context.createLinearGradient(0, baseY, 0, bottomY);
  footGradient.addColorStop(0, scene.front[0]);
  footGradient.addColorStop(1, scene.front[1]);
  tracePolygon(context, [
    [cx - footTopHalfWidth, baseY - footHeight * 0.08],
    [cx + footTopHalfWidth, baseY - footHeight * 0.08],
    [cx + footHalfWidth, bottomY],
    [cx - footHalfWidth, bottomY],
  ]);
  context.fillStyle = footGradient;
  context.fill();
  context.strokeStyle = scene.edge;
  context.lineWidth = Math.max(1.8, width * 0.0024);
  context.stroke();

  // Every style gets a clearly visible lower reveal and a highlighted front edge.
  context.beginPath();
  context.moveTo(cx - rx * 0.72, baseY - footHeight * 0.10);
  context.lineTo(cx + rx * 0.72, baseY - footHeight * 0.10);
  context.strokeStyle = scene.edge;
  context.globalAlpha = 0.76;
  context.lineWidth = Math.max(2, width * 0.0026);
  context.stroke();
  context.globalAlpha = 1;

  drawPlatformTopTexture(context, scene.pedestal, cx, surfaceY, rx * 0.93, ry * 0.83, scene.texture);
  const reflection = context.createRadialGradient(cx, surfaceY + ry * 0.05, 1,
    cx, surfaceY + ry * 0.15, rx * 0.84);
  reflection.addColorStop(0, "rgba(255,255,255,0.24)");
  reflection.addColorStop(0.42, scene.light);
  reflection.addColorStop(1, "rgba(255,255,255,0)");
  context.save();
  context.globalAlpha = 0.82;
  context.fillStyle = reflection;
  context.fillRect(cx - rx, surfaceY - ry, rx * 2, ry * 2.1);
  context.restore();

  return { ...layout };
}

function drawBottleSurfaceReflection(context, sourceCanvas, sourceRect, destination, platform, opacity = 0.075) {
  context.save();
  context.beginPath();
  context.ellipse(destination.centerX, platform.surfaceY, platform.radiusX * 0.88, platform.radiusY * 0.92, 0, 0, Math.PI * 2);
  context.clip();
  context.globalAlpha = opacity;
  context.translate(0, platform.surfaceY * 2);
  context.scale(1, -1);
  context.drawImage(
    sourceCanvas,
    sourceRect.left, sourceRect.top, sourceRect.width, sourceRect.height,
    destination.x, destination.y, destination.width, destination.height,
  );
  context.restore();
}

function drawBottleContactShadow(context, width, platform, bottleWidth, { tight = false } = {}) {
  const shadowY = platform.surfaceY + platform.radiusY * (tight ? 0.035 : 0.12);
  const shadowRadiusX = bottleWidth * (tight ? 0.34 : 0.48);
  const shadowRadiusY = platform.radiusY * (tight ? 0.24 : 0.58);
  const shadow = context.createRadialGradient(
    width / 2, shadowY, Math.max(2, bottleWidth * (tight ? 0.018 : 0.025)),
    width / 2, shadowY, shadowRadiusX,
  );
  shadow.addColorStop(0, tight ? "rgba(0,0,0,0.56)" : "rgba(0,0,0,0.76)");
  shadow.addColorStop(0.38, tight ? "rgba(0,0,0,0.28)" : "rgba(0,0,0,0.46)");
  shadow.addColorStop(0.78, tight ? "rgba(0,0,0,0.07)" : "rgba(0,0,0,0.12)");
  shadow.addColorStop(1, "rgba(0,0,0,0)");
  context.save();
  context.beginPath();
  context.ellipse(width / 2, shadowY, bottleWidth * (tight ? 0.28 : 0.46), shadowRadiusY, 0, 0, Math.PI * 2);
  context.fillStyle = shadow;
  context.fill();
  context.restore();
}

/**
 * Finds the physical support row of the bottle and ignores a soft, detached
 * cutout shadow below it. The central scan avoids isolated side reflections.
 */
export function findProductImageStudioSupportBaseline(imageData, width, height, bounds) {
  const data = imageData?.data;
  if (!data || data.length !== width * height * 4 || !bounds) return bounds?.bottom ?? 0;
  const left = Math.max(0, Math.min(width - 1, Math.floor(bounds.left)));
  const right = Math.max(left, Math.min(width - 1, Math.ceil(bounds.right)));
  const top = Math.max(0, Math.min(height - 1, Math.floor(bounds.top)));
  const bottom = Math.max(top, Math.min(height - 1, Math.ceil(bounds.bottom)));
  const spanWidth = right - left + 1;
  const scanLeft = Math.min(right, left + Math.round(spanWidth * 0.20));
  const scanRight = Math.max(scanLeft, right - Math.round(spanWidth * 0.20));
  const requiredCoverage = Math.max(3, Math.round(spanWidth * 0.08));

  for (let y = bottom; y >= top; y -= 1) {
    let coverage = 0;
    for (let x = scanLeft; x <= scanRight; x += 1) {
      if (data[(y * width + x) * 4 + 3] >= 64) coverage += 1;
    }
    if (coverage >= requiredCoverage) return y;
  }
  return bottom;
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

    const preserveReferenceFinish = preset.id === "burgundy-luxury";
    const alphaBoundsThreshold = preserveReferenceFinish ? 24 : 72;
    let left = sourceWidth, top = sourceHeight, right = -1, bottom = -1;
    for (let y = 0; y < sourceHeight; y += 1) {
      for (let x = 0; x < sourceWidth; x += 1) {
        if (pixels[(y * sourceWidth + x) * 4 + 3] < alphaBoundsThreshold) continue;
        left = Math.min(left, x); right = Math.max(right, x);
        top = Math.min(top, y); bottom = Math.max(bottom, y);
      }
    }
    if (right < left || bottom < top) throw new Error("No se detectó el frasco en la fotografía.");
    const boxWidth = right - left + 1;
    const boxHeight = bottom - top + 1;
    const paddingX = Math.round(boxWidth * 0.025);
    const paddingY = Math.round(boxHeight * 0.018);
    const supportBaseline = preserveReferenceFinish
      ? bottom
      : findProductImageStudioSupportBaseline(
        { data: pixels }, sourceWidth, sourceHeight, { left, top, right, bottom },
      );
    left = Math.max(0, left - paddingX);
    top = Math.max(0, top - paddingY);
    right = Math.min(sourceWidth - 1, right + paddingX);
    // The reference finish retains its proven crop. Other finishes anchor the
    // strongest continuous bottle base directly to the pedestal surface.
    bottom = Math.min(sourceHeight - 1, supportBaseline + (preserveReferenceFinish ? paddingY : 0));

    const canvas = canvasFactory(outputWidth, outputHeight);
    const context = canvas?.getContext?.("2d", { alpha: false });
    if (!context) throw new Error("No se pudo crear la composición de estudio.");
    const { random } = drawStudioBackdrop(context, outputWidth, outputHeight, preset, variation);
    const cropWidth = right - left + 1;
    const cropHeight = bottom - top + 1;
    const maxBottleWidth = outputWidth * PRODUCT_IMAGE_STUDIO_LAYOUT.maxBottleWidthRatio;
    const maxBottleHeight = outputHeight * PRODUCT_IMAGE_STUDIO_LAYOUT.maxBottleHeightRatio;
    const fit = Math.min(maxBottleWidth / cropWidth, maxBottleHeight / cropHeight);
    const drawWidth = cropWidth * fit;
    const drawHeight = cropHeight * fit;
    const drawX = (outputWidth - drawWidth) / 2;
    drawStudioFloor(context, outputWidth, outputHeight, preset);
    // All finishes share one close product framing. No visible pedestal or
    // display furniture: only a seamless studio floor and a soft contact shadow.
    const platform = {
      surfaceY: outputHeight * PRODUCT_IMAGE_STUDIO_LAYOUT.surfaceYRatio,
      radiusX: drawWidth * 0.58,
      radiusY: Math.max(5, outputHeight * 0.009),
      faceHeight: 0,
      footHeight: 0,
      bottomY: outputHeight * PRODUCT_IMAGE_STUDIO_LAYOUT.surfaceYRatio,
    };
    const drawY = platform.surfaceY - drawHeight;

    // A restrained mirrored detail and tight contact shadow visually anchor
    // the bottle to the platform without tinting or retouching its pixels.
    drawBottleSurfaceReflection(
      context,
      sourceCanvas,
      { left, top, width: cropWidth, height: cropHeight },
      { centerX: outputWidth / 2, x: drawX, y: drawY, width: drawWidth, height: drawHeight },
      platform,
      preserveReferenceFinish ? 0.075 : 0.032,
    );
    drawBottleContactShadow(context, outputWidth, platform, drawWidth, {
      tight: !preserveReferenceFinish,
    });

    context.save();
    context.shadowColor = preserveReferenceFinish ? "rgba(0,0,0,0.62)" : "rgba(0,0,0,0.38)";
    context.shadowBlur = outputWidth * (preserveReferenceFinish ? 0.022 : 0.008);
    context.shadowOffsetY = outputHeight * (preserveReferenceFinish ? 0.004 : 0.001);
    context.drawImage(sourceCanvas, left, top, cropWidth, cropHeight, drawX, drawY, drawWidth, drawHeight);
    context.restore();

    // A faint floor glint may vary with the studio lighting, without creating
    // a visible platform or competing with the bottle.
    if (random() > 0.5) {
      const edgeGlow = context.createLinearGradient(drawX, 0, drawX + drawWidth, 0);
      edgeGlow.addColorStop(0, "rgba(255,255,255,0)");
      edgeGlow.addColorStop(0.5, preset.scene.light);
      edgeGlow.addColorStop(1, "rgba(255,255,255,0)");
      context.save();
      context.globalAlpha = 0.13;
      context.fillStyle = edgeGlow;
      context.fillRect(drawX, platform.surfaceY + platform.radiusY, drawWidth, outputHeight * 0.002);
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
