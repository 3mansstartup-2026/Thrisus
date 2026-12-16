export interface ZoomPanState {
  x: number;
  y: number;
  scale: number;
}

export function clampHoverCoords(
  xPct: number,
  yPct: number
): { xPct: number; yPct: number } {
  return {
    xPct: Math.max(0, Math.min(100, Math.round(xPct * 10) / 10)),
    yPct: Math.max(0, Math.min(100, Math.round(yPct * 10) / 10)),
  };
}

export function clampPinchScale(scale: number): number {
  return Math.max(1, Math.min(4, Number(scale.toFixed(2))));
}

export function clampZoomPan(
  next: ZoomPanState,
  bounds: { width: number; height: number }
): ZoomPanState {
  const scale = clampPinchScale(next.scale);
  if (scale <= 1.01) {
    return { x: 0, y: 0, scale: 1 };
  }
  const maxX = Math.max(0, ((scale - 1) * bounds.width) / 2);
  const maxY = Math.max(0, ((scale - 1) * bounds.height) / 2);
  return {
    scale,
    x: Math.max(-maxX, Math.min(maxX, Math.round(next.x))),
    y: Math.max(-maxY, Math.min(maxY, Math.round(next.y))),
  };
}

export function computeFocalZoomPan(params: {
  targetScale: number;
  tapX: number;
  tapY: number;
  rect: { left: number; top: number; width: number; height: number };
}): ZoomPanState {
  const scale = clampPinchScale(params.targetScale);
  if (scale <= 1.01) {
    return { x: 0, y: 0, scale: 1 };
  }
  const offsetX =
    (params.rect.left + params.rect.width / 2 - params.tapX) * (scale - 1);
  const offsetY =
    (params.rect.top + params.rect.height / 2 - params.tapY) * (scale - 1);
  return clampZoomPan(
    { x: offsetX, y: offsetY, scale },
    { width: params.rect.width, height: params.rect.height }
  );
}

export interface UnifiedGallerySlide {
  id: string;
  kind: "image" | "video";
  url: string;
  videoUrl: string | null;
  alt: string;
  caption: string;
}

export function buildGallerySlides(params: {
  title: string;
  photoSlides: readonly { id: string; url: string; alt: string; caption: string }[];
  sparkleVideoUrl?: string | null;
}): UnifiedGallerySlide[] {
  const firstPhoto = params.photoSlides[0];
  if (!firstPhoto) return [];

  const videoSlide: UnifiedGallerySlide = {
    id: "sparkle-video-slide",
    kind: "video",
    url: firstPhoto.url,
    videoUrl: params.sparkleVideoUrl ?? null,
    alt: `${params.title} sparkle lookbook video`,
    caption: `${params.title} — Sparkle Reel`,
  };

  const primarySlide: UnifiedGallerySlide = {
    ...firstPhoto,
    kind: "image",
    videoUrl: null,
  };

  const restSlides: UnifiedGallerySlide[] = params.photoSlides
    .slice(1)
    .map((slide) => ({
      ...slide,
      kind: "image" as const,
      videoUrl: null,
    }));

  return [primarySlide, videoSlide, ...restSlides];
}

function colorDistanceSq(
  r1: number,
  g1: number,
  b1: number,
  r2: number,
  g2: number,
  b2: number
): number {
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  return dr * dr + dg * dg + db * db;
}

function rgbToHslSatLum(r: number, g: number, b: number): { sat: number; lum: number } {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const lum = (max + min) / 2;
  if (max === min) {
    return { sat: 0, lum };
  }
  const d = max - min;
  const sat = lum > 0.5 ? d / (2 - max - min) : d / (max + min);
  return { sat, lum };
}

function isStudioBackdropOrPlaster(
  r: number,
  g: number,
  b: number,
  bgR: number,
  bgG: number,
  bgB: number,
  hardThresholdSq: number
): boolean {
  if (colorDistanceSq(r, g, b, bgR, bgG, bgB) <= hardThresholdSq) {
    return true;
  }
  const { sat, lum } = rgbToHslSatLum(r, g, b);
  // Strip low-saturation white/ivory plaster busts and beige studio silk
  return sat < 0.2 && lum > 0.52;
}

/**
 * Pure BFS edge-connected background keying for studio jewelry photos.
 * Samples the outer border average color, flood-fills connected backdrop and
 * low-saturation plaster/silk pixels to alpha = 0, and applies a 1-step soft feather.
 */
export function extractTransparentJewelryCutoutFromPixels(
  rgbaPixels: Uint8ClampedArray,
  width: number,
  height: number,
  tolerance = 46
): Uint8ClampedArray {
  const out = new Uint8ClampedArray(rgbaPixels);
  if (width <= 2 || height <= 2) return out;

  // Sample outer border pixels to estimate studio backdrop color
  let sumR = 0;
  let sumG = 0;
  let sumB = 0;
  let borderCount = 0;

  const sampleIdx = (x: number, y: number) => {
    const idx = (y * width + x) * 4;
    sumR += out[idx] ?? 0;
    sumG += out[idx + 1] ?? 0;
    sumB += out[idx + 2] ?? 0;
    borderCount += 1;
  };

  for (let x = 0; x < width; x++) {
    sampleIdx(x, 0);
    sampleIdx(x, height - 1);
  }
  for (let y = 1; y < height - 1; y++) {
    sampleIdx(0, y);
    sampleIdx(width - 1, y);
  }

  const bgR = sumR / Math.max(1, borderCount);
  const bgG = sumG / Math.max(1, borderCount);
  const bgB = sumB / Math.max(1, borderCount);

  const hardThresholdSq = tolerance * tolerance;
  const featherThresholdSq = (tolerance + 18) * (tolerance + 18);

  const visited = new Uint8Array(width * height);
  const queue = new Int32Array(width * height);
  let head = 0;
  let tail = 0;

  const tryEnqueue = (x: number, y: number) => {
    if (x < 0 || x >= width || y < 0 || y >= height) return;
    const pos = y * width + x;
    if (visited[pos]) return;
    const idx = pos * 4;
    if (
      isStudioBackdropOrPlaster(
        out[idx] ?? 0,
        out[idx + 1] ?? 0,
        out[idx + 2] ?? 0,
        bgR,
        bgG,
        bgB,
        hardThresholdSq
      )
    ) {
      visited[pos] = 1;
      queue[tail++] = pos;
    }
  };

  for (let x = 0; x < width; x++) {
    tryEnqueue(x, 0);
    tryEnqueue(x, height - 1);
  }
  for (let y = 1; y < height - 1; y++) {
    tryEnqueue(0, y);
    tryEnqueue(width - 1, y);
  }

  while (head < tail) {
    const pos = queue[head++]!;
    const idx = pos * 4;
    out[idx + 3] = 0;

    const x = pos % width;
    const y = (pos - x) / width;
    tryEnqueue(x - 1, y);
    tryEnqueue(x + 1, y);
    tryEnqueue(x, y - 1);
    tryEnqueue(x, y + 1);
  }

  // Soft 1px edge feathering on non-keyed pixels adjacent to transparent pixels
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const pos = y * width + x;
      if (visited[pos]) continue;
      const hasTransparentNeighbor =
        visited[pos - 1] ||
        visited[pos + 1] ||
        visited[pos - width] ||
        visited[pos + width];
      if (!hasTransparentNeighbor) continue;

      const idx = pos * 4;
      const distSq = colorDistanceSq(
        out[idx] ?? 0,
        out[idx + 1] ?? 0,
        out[idx + 2] ?? 0,
        bgR,
        bgG,
        bgB
      );
      if (distSq <= featherThresholdSq) {
        out[idx + 3] = Math.round((out[idx + 3] ?? 255) * 0.45);
      }
    }
  }

  return out;
}

const cutoutCache = new Map<string, string>();

/**
 * Generates and caches a transparent PNG dataURL for a jewelry studio photo.
 * Falls back cleanly to the original URL if CORS or Canvas 2D is unavailable.
 */
export async function getTransparentJewelryCutout(imageUrl: string): Promise<string> {
  const cached = cutoutCache.get(imageUrl);
  if (cached) return cached;
  if (typeof document === "undefined") return imageUrl;

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      if (!imageUrl.startsWith("/") && !imageUrl.startsWith("data:")) {
        el.crossOrigin = "anonymous";
      }
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Image load failed"));
      el.src = imageUrl;
    });

    const maxDim = 420;
    const scale = Math.min(1, maxDim / Math.max(img.width, img.height, 1));
    const width = Math.max(4, Math.round(img.width * scale));
    const height = Math.max(4, Math.round(img.height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return imageUrl;

    ctx.drawImage(img, 0, 0, width, height);
    const imageData = ctx.getImageData(0, 0, width, height);
    const keyed = extractTransparentJewelryCutoutFromPixels(
      imageData.data,
      width,
      height
    );
    imageData.data.set(keyed);
    ctx.putImageData(imageData, 0, 0);

    const dataUrl = canvas.toDataURL("image/png");
    cutoutCache.set(imageUrl, dataUrl);
    return dataUrl;
  } catch {
    return imageUrl;
  }
}
