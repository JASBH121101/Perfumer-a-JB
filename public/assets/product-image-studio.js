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
    description: "Fondo borgoña profundo, halo cálido y luz lateral suave; sin mesas ni objetos.",
    colors: ["#080609", "#2A0B18", "#08070A"],
    glow: "rgba(137, 24, 55, 0.46)",
    stone: ["#35202A", "#10090F"],
    accent: "rgba(196, 129, 105, 0.22)",
    scene: {
      architecture: "minimal",
      template: "./studio-scenes/burgundy-marble-black.svg?v=20261213-shared-surface-v4",
      surfaceYRatio: 0.94,
      maxBottleHeightRatio: 0.90,
      maxBottleWidthRatio: 0.78,
      light: "rgba(187,38,78,0.34)",
    },
  },
  {
    id: "blue-night",
    label: "Azul Nocturno",
    description: "Fondo azul noche con halo frío y reflejos laterales discretos; sin mesas ni objetos.",
    colors: ["#06101C", "#102A45", "#070D16"],
    glow: "rgba(72, 133, 195, 0.48)",
    stone: ["#304357", "#101B28"],
    accent: "rgba(160, 198, 229, 0.24)",
    scene: {
      architecture: "minimal",
      template: "./studio-scenes/blue-night-marble.svg?v=20261213-shared-surface-v4",
      surfaceYRatio: 0.94,
      maxBottleHeightRatio: 0.90,
      maxBottleWidthRatio: 0.78,
      light: "rgba(103,162,218,0.28)",
    },
  },
  {
    id: "champagne-luxury",
    label: "Borgoña Luxury · frascos claros",
    description: "Fondo borgoña suave con halo rosado y luz champagne; sin mesas ni objetos.",
    colors: ["#25030E", "#50091F", "#100308"],
    glow: "rgba(174, 22, 59, 0.48)",
    stone: ["#F0E5DC", "#B9A49A"],
    accent: "rgba(202, 123, 132, 0.23)",
    scene: {
      architecture: "minimal",
      template: "./studio-scenes/burgundy-marble-light.svg?v=20261213-shared-surface-v4",
      surfaceYRatio: 0.94,
      maxBottleHeightRatio: 0.90,
      maxBottleWidthRatio: 0.78,
      light: "rgba(255,224,176,0.24)",
    },
  },
  {
    id: "charcoal-gold",
    label: "Carbón Premium · original",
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

export const PRODUCT_IMAGE_STUDIO_QUALITY = Object.freeze({
  maxSourceDimension: 2400,
  maxSourcePixels: 5_000_000,
  outputWidth: 1800,
  outputHeight: 2400,
  maxOutputBytes: MAX_OUTPUT_BYTES,
  webpFallbackQualities: Object.freeze([0.98, 0.95]),
});

/**
 * Shared composition geometry. The platform deliberately occupies enough
 * vertical space to remain recognizable in the small mobile comparison card.
 */
export const PRODUCT_IMAGE_STUDIO_LAYOUT = Object.freeze({
  surfaceYRatio: 0.97,
  topDepthRatio: 0.038,
  faceHeightRatio: 0.108,
  footHeightRatio: 0.022,
  minPlatformWidthRatio: 0.80,
  platformBottleWidthRatio: 1.62,
  // Original defaults are reserved for Carbón Premium. The new flat
  // studio scenes provide their own framing limits on a per-preset basis.
  maxBottleHeightRatio: 0.82,
  maxBottleWidthRatio: 0.62,
  minScalePercent: 70,
  maxScalePercent: 120,
  maxHorizontalOffsetRatio: 0.10,
  maxVerticalOffsetRatio: 0.025,
});

export function getProductImageStudioLayout(width, height, bottleWidth, { presetId = "burgundy-luxury" } = {}) {
  const w = Math.max(1, Number(width) || 1);
  const h = Math.max(1, Number(height) || 1);
  const bottleW = Math.max(1, Number(bottleWidth) || 1);
  const platformWidth = Math.min(w * 0.88, Math.max(w * 0.76, bottleW * 1.85));
  const preset = getProductImageStudioPreset(presetId);
  const surfaceYRatio = Number(preset?.scene?.surfaceYRatio) || PRODUCT_IMAGE_STUDIO_LAYOUT.surfaceYRatio;
  const maxBottleHeightRatio = Number(preset?.scene?.maxBottleHeightRatio) || PRODUCT_IMAGE_STUDIO_LAYOUT.maxBottleHeightRatio;
  const maxBottleWidthRatio = Number(preset?.scene?.maxBottleWidthRatio) || PRODUCT_IMAGE_STUDIO_LAYOUT.maxBottleWidthRatio;
  const surfaceY = h * surfaceYRatio;
  const radiusY = h * 0.009;
  // Legacy scene dimensions remain in preset metadata only. The rendered
  // composition uses a seamless floor, never a visible pedestal or plinth.
  const faceHeight = 0;
  const footHeight = 0;
  return {
    platformWidth,
    radiusX: platformWidth / 2,
    radiusY,
    surfaceY,
    surfaceYRatio,
    maxBottleHeightRatio,
    maxBottleWidthRatio,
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
  } else if (brightness > 174 && r > g * 1.02 && r > b * 1.04 && saturation > 0.18) {
    preset = "champagne-luxury";
    reason = "light-warm-or-pink-bottle";
  } else if (brightness > 174 && saturation < 0.32) {
    preset = "champagne-luxury";
    reason = "light-or-neutral-bottle";
  } else if (brightness < 160 && r > g * 1.18 && r > b * 1.06 && saturation > 0.28) {
    preset = "burgundy-luxury";
    reason = "warm-red-or-wine-bottle";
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
  } else if (scene.architecture === "minimal") {
    // The product remains the only visual focal point; the glow does the work.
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

function drawMarbleStudioFloor(context, width, height, preset, variation = 0) {
  const marble = preset.scene.marble;
  const horizonY = height * 0.895;
  const surfaceY = height * PRODUCT_IMAGE_STUDIO_LAYOUT.surfaceYRatio;
  const random = makeRandom((variation + 19) * 3266489917 ^ preset.id.length * 2246822519);

  context.save();
  context.beginPath();
  context.rect(0, horizonY, width, height - horizonY);
  context.clip();

  const surface = context.createLinearGradient(0, horizonY, 0, surfaceY);
  surface.addColorStop(0, marble.base[0]);
  surface.addColorStop(1, marble.base[1]);
  context.fillStyle = surface;
  context.fillRect(0, horizonY, width, surfaceY - horizonY);

  // Soft mineral clouds keep the stone from looking like a flat color block.
  for (let cloudIndex = 0; cloudIndex < 9; cloudIndex += 1) {
    const x = width * (0.04 + random() * 0.92);
    const y = horizonY + (surfaceY - horizonY) * (0.12 + random() * 0.78);
    const radius = width * (0.08 + random() * 0.18);
    const cloud = context.createRadialGradient(x, y, 1, x, y, radius);
    cloud.addColorStop(0, marble.cloud);
    cloud.addColorStop(1, "rgba(0,0,0,0)");
    context.fillStyle = cloud;
    context.fillRect(x - radius, horizonY, radius * 2, surfaceY - horizonY);
  }

  // Natural-looking diagonal mineral veins, restrained so the slab never
  // competes with the bottle. Each vein gets a soft body and a fine highlight.
  for (let veinIndex = 0; veinIndex < 7; veinIndex += 1) {
    const startX = width * (0.02 + random() * 0.96);
    const endX = Math.max(width * -0.06, Math.min(width * 1.06,
      startX + (random() - 0.5) * width * 0.62));
    const startY = horizonY + (surfaceY - horizonY) * (0.05 + random() * 0.18);
    const endY = horizonY + (surfaceY - horizonY) * (0.74 + random() * 0.24);
    const bend = (random() - 0.5) * width * 0.12;
    const middleY = startY + (endY - startY) * (0.44 + random() * 0.12);

    const drawVein = (stroke, lineWidth, offset = 0) => {
      context.beginPath();
      context.moveTo(startX + offset, startY);
      context.bezierCurveTo(
        startX + bend + offset, middleY - (surfaceY - horizonY) * 0.16,
        endX - bend * 0.48 + offset, middleY + (surfaceY - horizonY) * 0.18,
        endX + offset, endY,
      );
      context.strokeStyle = stroke;
      context.lineWidth = lineWidth;
      context.lineCap = "round";
      context.stroke();
    };

    drawVein(marble.veins[veinIndex % marble.veins.length], 1.4 + random() * 1.15);
    drawVein(marble.veinHighlight, 0.55 + random() * 0.45, 1.1);

    // A few fine branches give the marble a natural, irregular mineral grain.
    if (veinIndex % 2 === 0) {
      const branchX = startX * 0.46 + endX * 0.54;
      const branchY = startY * 0.46 + endY * 0.54;
      context.beginPath();
      context.moveTo(branchX, branchY);
      context.quadraticCurveTo(
        branchX + bend * 0.9,
        branchY + (surfaceY - horizonY) * 0.09,
        Math.max(0, Math.min(width, branchX + bend * 1.8)),
        Math.min(surfaceY, branchY + (surfaceY - horizonY) * 0.30),
      );
      context.strokeStyle = marble.veins[(veinIndex + 1) % marble.veins.length];
      context.lineWidth = 0.85;
      context.stroke();
    }
  }

  context.restore();

  // A narrow front edge makes the surface read as a real, low stone slab.
  const face = context.createLinearGradient(0, surfaceY, 0, height);
  face.addColorStop(0, marble.face[0]);
  face.addColorStop(1, marble.face[1]);
  context.fillStyle = face;
  context.fillRect(0, surfaceY, width, height - surfaceY);

  context.beginPath();
  context.moveTo(0, surfaceY);
  context.lineTo(width, surfaceY);
  context.strokeStyle = preset.scene.edge;
  context.globalAlpha = 0.62;
  context.lineWidth = Math.max(1, width * 0.0018);
  context.stroke();
  context.globalAlpha = 1;

  const frontVein = context.createLinearGradient(0, surfaceY, width, height);
  frontVein.addColorStop(0, "rgba(255,255,255,0)");
  frontVein.addColorStop(0.46, marble.veins[0]);
  frontVein.addColorStop(1, "rgba(255,255,255,0)");
  context.beginPath();
  context.moveTo(width * 0.08, surfaceY + (height - surfaceY) * 0.62);
  context.bezierCurveTo(
    width * 0.34, surfaceY + (height - surfaceY) * 0.10,
    width * 0.60, surfaceY + (height - surfaceY) * 0.92,
    width * 0.92, surfaceY + (height - surfaceY) * 0.34,
  );
  context.strokeStyle = frontVein;
  context.lineWidth = Math.max(1, width * 0.002);
  context.stroke();

  const topEdge = context.createLinearGradient(0, 0, width, 0);
  topEdge.addColorStop(0, "rgba(255,255,255,0)");
  topEdge.addColorStop(0.5, preset.scene.floorEdge);
  topEdge.addColorStop(1, "rgba(255,255,255,0)");
  context.fillStyle = topEdge;
  context.fillRect(0, horizonY, width, Math.max(1, height * 0.002));
}

function drawStudioFloor(context, width, height, preset, variation = 0) {
  // Carbón Premium intentionally keeps its approved original floor untouched.
  if (preset.scene.marble) {
    drawMarbleStudioFloor(context, width, height, preset, variation);
    return;
  }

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
  const centerX = Number(platform.centerX) || width / 2;
  const shadowY = platform.surfaceY + platform.radiusY * (tight ? 0.035 : 0.12);
  const shadowRadiusX = bottleWidth * (tight ? 0.34 : 0.48);
  const shadowRadiusY = platform.radiusY * (tight ? 0.24 : 0.58);
  const shadow = context.createRadialGradient(
    centerX, shadowY, Math.max(2, bottleWidth * (tight ? 0.018 : 0.025)),
    centerX, shadowY, shadowRadiusX,
  );
  shadow.addColorStop(0, tight ? "rgba(0,0,0,0.56)" : "rgba(0,0,0,0.76)");
  shadow.addColorStop(0.38, tight ? "rgba(0,0,0,0.28)" : "rgba(0,0,0,0.46)");
  shadow.addColorStop(0.78, tight ? "rgba(0,0,0,0.07)" : "rgba(0,0,0,0.12)");
  shadow.addColorStop(1, "rgba(0,0,0,0)");
  context.save();
  context.beginPath();
  context.ellipse(centerX, shadowY, bottleWidth * (tight ? 0.28 : 0.46), shadowRadiusY, 0, 0, Math.PI * 2);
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

function canvasToBlob(canvas, type, quality) {
  if (typeof canvas.convertToBlob === "function") return canvas.convertToBlob({ type, ...(quality === undefined ? {} : { quality }) });
  return new Promise(resolve => {
    try { canvas.toBlob(blob => resolve(blob || null), type, quality); }
    catch { resolve(null); }
  });
}

function studioFileName(name, extension) {
  const base = String(name || "producto").replace(/\.[^.]+$/u, "").replace(/[^a-z0-9._-]+/giu, "-");
  return (base || "producto") + "-maison-jb-studio." + extension;
}

export async function exportProductImageStudioCanvas(canvas) {
  const png = await canvasToBlob(canvas, "image/png");
  if (png && png.type === "image/png" && png.size > 0 &&
      png.size <= PRODUCT_IMAGE_STUDIO_QUALITY.maxOutputBytes) {
    return { blob: png, extension: "png", quality: null };
  }

  for (const quality of PRODUCT_IMAGE_STUDIO_QUALITY.webpFallbackQualities) {
    const webp = await canvasToBlob(canvas, "image/webp", quality);
    if (webp && webp.type === "image/webp" && webp.size > 0 &&
        webp.size <= PRODUCT_IMAGE_STUDIO_QUALITY.maxOutputBytes) {
      return { blob: webp, extension: "webp", quality };
    }
  }
  return null;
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

const STUDIO_TEMPLATE_BLOBS = new Map();

async function loadStudioTemplateBitmap(preset, createBitmap) {
  const path = preset?.scene?.template;
  if (!path) return null;
  let blobPromise = STUDIO_TEMPLATE_BLOBS.get(path);
  if (!blobPromise) {
    blobPromise = fetch(new URL(path, import.meta.url), { cache: "force-cache" })
      .then(response => {
        if (!response.ok) throw new Error("No se pudo cargar el escenario fotográfico seleccionado.");
        return response.blob();
      });
    STUDIO_TEMPLATE_BLOBS.set(path, blobPromise);
  }
  const blob = await blobPromise;
  if (typeof createBitmap === "function") {
    try { return await createBitmap(blob); } catch { /* use the HTMLImageElement fallback for SVG decoders */ }
  }
  if (typeof Image === "undefined") throw new Error("Este navegador no permite cargar la plantilla fotográfica.");
  const url = URL.createObjectURL(blob);
  try {
    const image = new Image();
    image.src = url;
    if (typeof image.decode === "function") await image.decode();
    else await new Promise((resolve, reject) => { image.onload = resolve; image.onerror = reject; });
    return { image, close() { URL.revokeObjectURL(url); } };
  } catch (error) {
    URL.revokeObjectURL(url);
    throw error;
  }
}

function drawStudioTemplate(context, template, preset, width, height, offsetY = 0) {
  const image = template?.image || template;
  if (!image) throw new Error("La plantilla fotográfica no está disponible.");
  context.fillStyle = preset.colors[0];
  context.fillRect(0, 0, width, height);
  context.drawImage(image, 0, offsetY, width, height);
}

function clampNumber(value, minimum, maximum, fallback) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.min(maximum, Math.max(minimum, number)) : fallback;
}

export async function renderProductImageStudio(file, {
  preset: presetId = "charcoal-gold",
  variation = 0,
  width: outputWidth = PRODUCT_IMAGE_STUDIO_QUALITY.outputWidth,
  height: outputHeight = PRODUCT_IMAGE_STUDIO_QUALITY.outputHeight,
  scalePercent = 100,
  offsetX = 0,
  offsetY = 0,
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
  let templateBitmap = null;
  try {
    bitmap = await createBitmap(file, { imageOrientation: "from-image" });
    const dimensionScale = PRODUCT_IMAGE_STUDIO_QUALITY.maxSourceDimension /
      Math.max(bitmap.width, bitmap.height);
    const pixelScale = Math.sqrt(
      PRODUCT_IMAGE_STUDIO_QUALITY.maxSourcePixels / (bitmap.width * bitmap.height),
    );
    const scale = Math.min(1, dimensionScale, pixelScale);
    const sourceWidth = Math.max(3, Math.round(bitmap.width * scale));
    const sourceHeight = Math.max(3, Math.round(bitmap.height * scale));
    const sourceCanvas = canvasFactory(sourceWidth, sourceHeight);
    const sourceContext = sourceCanvas?.getContext?.("2d", { willReadFrequently: true });
    if (!sourceContext) throw new Error("No se pudo leer la fotografía del frasco.");
    sourceContext.imageSmoothingEnabled = true;
    sourceContext.imageSmoothingQuality = "high";
    sourceContext.drawImage(bitmap, 0, 0, sourceWidth, sourceHeight);
    const pixels = sourceContext.getImageData(0, 0, sourceWidth, sourceHeight).data;

    const alphaBoundsThreshold = 72;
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
    const supportBaseline = findProductImageStudioSupportBaseline(
      { data: pixels }, sourceWidth, sourceHeight, { left, top, right, bottom },
    );
    left = Math.max(0, left - paddingX);
    top = Math.max(0, top - paddingY);
    right = Math.min(sourceWidth - 1, right + paddingX);
    // Every finish crops to the same physical bottle baseline. No finish gets
    // extra transparent padding beneath the glass, which would make it look smaller.
    bottom = Math.min(sourceHeight - 1, supportBaseline);

    const canvas = canvasFactory(outputWidth, outputHeight);
    const context = canvas?.getContext?.("2d", { alpha: false });
    if (!context) throw new Error("No se pudo crear la composición de estudio.");
    let random = () => 0.5;
    if (preset.scene.template) {
      templateBitmap = await loadStudioTemplateBitmap(preset, createBitmap);
      const templateOffset = clampNumber(offsetY, -outputHeight * PRODUCT_IMAGE_STUDIO_LAYOUT.maxVerticalOffsetRatio,
        outputHeight * PRODUCT_IMAGE_STUDIO_LAYOUT.maxVerticalOffsetRatio, 0);
      drawStudioTemplate(context, templateBitmap, preset, outputWidth, outputHeight, templateOffset);
    } else {
      ({ random } = drawStudioBackdrop(context, outputWidth, outputHeight, preset, variation));
    }
    const cropWidth = right - left + 1;
    const cropHeight = bottom - top + 1;
    const bottleLayout = getProductImageStudioLayout(outputWidth, outputHeight, cropWidth, { presetId: preset.id });
    const baseBottleWidth = outputWidth * bottleLayout.maxBottleWidthRatio;
    const baseBottleHeight = outputHeight * bottleLayout.maxBottleHeightRatio;
    const requestedScale = clampNumber(scalePercent, PRODUCT_IMAGE_STUDIO_LAYOUT.minScalePercent,
      PRODUCT_IMAGE_STUDIO_LAYOUT.maxScalePercent, 100) / 100;
    const surfaceRatio = Number(preset.scene.surfaceYRatio) || PRODUCT_IMAGE_STUDIO_LAYOUT.surfaceYRatio;
    const surfaceBase = outputHeight * surfaceRatio;
    const verticalLimit = outputHeight * PRODUCT_IMAGE_STUDIO_LAYOUT.maxVerticalOffsetRatio;
    const horizontalLimit = outputWidth * PRODUCT_IMAGE_STUDIO_LAYOUT.maxHorizontalOffsetRatio;
    const verticalOffset = preset.scene.template ? clampNumber(offsetY, -verticalLimit, verticalLimit, 0) : 0;
    const horizontalOffset = clampNumber(offsetX, -horizontalLimit, horizontalLimit, 0);
    const surfaceY = preset.scene.template
      ? clampNumber(surfaceBase + verticalOffset, outputHeight * 0.92, outputHeight * 0.96, surfaceBase)
      : Math.min(outputHeight * 0.95, Math.max(outputHeight * 0.84, surfaceBase));
    const baseFit = Math.min(baseBottleWidth / cropWidth, baseBottleHeight / cropHeight);
    const fitCeiling = Math.min(outputWidth * 0.86 / cropWidth, (surfaceY - outputHeight * 0.035) / cropHeight);
    const fit = Math.min(baseFit * requestedScale, fitCeiling);
    const drawWidth = cropWidth * fit;
    const drawHeight = cropHeight * fit;
    const drawX = Math.min(outputWidth - drawWidth, Math.max(0, (outputWidth - drawWidth) / 2 + horizontalOffset));
    if (!preset.scene.template) drawStudioFloor(context, outputWidth, outputHeight, preset, variation);
    const platform = {
      centerX: drawX + drawWidth / 2,
      surfaceY,
      radiusX: preset.scene.template ? Math.max(drawWidth * 0.58, outputWidth * 0.20) : drawWidth * 0.58,
      radiusY: preset.scene.template ? Math.max(5, outputHeight * 0.006) : Math.max(5, outputHeight * 0.009),
      faceHeight: 0,
      footHeight: 0,
      bottomY: surfaceY,
    };
    const drawY = platform.surfaceY - drawHeight;

    // A restrained mirrored detail and tight contact shadow visually anchor
    // the bottle to the seamless floor without tinting or retouching its pixels.
    drawBottleSurfaceReflection(
      context,
      sourceCanvas,
      { left, top, width: cropWidth, height: cropHeight },
      { centerX: platform.centerX, x: drawX, y: drawY, width: drawWidth, height: drawHeight },
      platform,
      preset.scene.template ? 0.018 : 0.032,
    );
    drawBottleContactShadow(context, outputWidth, platform, drawWidth, {
      tight: true,
    });

    context.save();
    context.shadowColor = "rgba(0,0,0,0.38)";
    context.shadowBlur = outputWidth * 0.008;
    context.shadowOffsetY = outputHeight * 0.001;
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = "high";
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
    const exported = await exportProductImageStudioCanvas(canvas);
    if (!exported) {
      throw new Error("No se pudo exportar la fotografía de estudio dentro del límite de 5 MB.");
    }
    const output = new FileConstructor([exported.blob], studioFileName(file.name, exported.extension), {
      type: exported.blob.type,
      lastModified: Date.now(),
    });
    return {
      file: output,
      preset: preset.id,
      presetLabel: preset.label,
      variation: Math.max(0, Number(variation) || 0),
      scalePercent: clampNumber(scalePercent, 70, 120, 100),
      offsetX: clampNumber(offsetX, -outputWidth * 0.10, outputWidth * 0.10, 0),
      offsetY: clampNumber(offsetY, -outputHeight * 0.025, outputHeight * 0.025, 0),
      width: outputWidth,
      height: outputHeight,
      size: output.size,
      outputFormat: exported.extension,
      outputQuality: exported.quality,
    };
  } finally {
    try { bitmap?.close?.(); } catch { /* best-effort bitmap cleanup */ }
    try { templateBitmap?.close?.(); } catch { /* best-effort template cleanup */ }
  }
}
