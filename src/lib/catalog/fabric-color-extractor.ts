export interface ExtractedFabricTone {
  hex: string;
  rgb: readonly [number, number, number];
  inkColor: string;
  undertone: "warm" | "cool" | "neutral";
  label: string;
  tip: string;
}

function clampByte(value: number): number {
  return Math.max(0, Math.min(255, Math.round(value)));
}

export function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (n: number) => clampByte(n).toString(16).padStart(2, "0").toUpperCase();
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export function computeContrastInk(r: number, g: number, b: number): string {
  // Relative luminance heuristic for Royal Velvet Plum vs Warm Alabaster ink
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.62 ? "#2D0E45" : "#FCFBF9";
}

export function classifyFabricUndertone(
  r: number,
  g: number,
  b: number
): { undertone: "warm" | "cool" | "neutral"; label: string; tip: string } {
  const warmDiff = r - b;
  if (warmDiff >= 22) {
    return {
      undertone: "warm",
      label: "Warm Silk / Bridal Gold",
      tip: "Pairs effortlessly with 22K antique gold plating & uncut Kundan.",
    };
  }
  if (warmDiff <= -22) {
    return {
      undertone: "cool",
      label: "Cool Jewel / Pastel Drape",
      tip: "Champagne gold & pearl drops add luminous contrast to cool tones.",
    };
  }
  return {
    undertone: "neutral",
    label: "Neutral Royal Silk",
    tip: "Balanced neutral undertone suits layered chokers and Jhumka drops.",
  };
}

/**
 * Computes the dominant luxury fabric color from an RGBA pixel buffer.
 * Prefers mid-tone saturated pixels to ignore studio backgrounds, falling back
 * to the full-frame average when pixels are uniformly light or dark.
 */
export function extractDominantFabricTone(
  rgbaPixels: Uint8ClampedArray | readonly number[]
): ExtractedFabricTone {
  let satR = 0;
  let satG = 0;
  let satB = 0;
  let satCount = 0;

  let allR = 0;
  let allG = 0;
  let allB = 0;
  let allCount = 0;

  for (let i = 0; i + 3 < rgbaPixels.length; i += 4) {
    const a = rgbaPixels[i + 3] ?? 255;
    if (a < 128) continue;

    const r = rgbaPixels[i] ?? 0;
    const g = rgbaPixels[i + 1] ?? 0;
    const b = rgbaPixels[i + 2] ?? 0;

    allR += r;
    allG += g;
    allB += b;
    allCount += 1;

    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    if (max - min >= 18 && max > 20 && min < 240) {
      satR += r;
      satG += g;
      satB += b;
      satCount += 1;
    }
  }

  const count = satCount > 0 ? satCount : allCount;
  const r = count > 0 ? clampByte((satCount > 0 ? satR : allR) / count) : 92;
  const g = count > 0 ? clampByte((satCount > 0 ? satG : allG) / count) : 22;
  const b = count > 0 ? clampByte((satCount > 0 ? satB : allB) / count) : 46;

  const hex = rgbToHex(r, g, b);
  const inkColor = computeContrastInk(r, g, b);
  const { undertone, label, tip } = classifyFabricUndertone(r, g, b);

  return {
    hex,
    rgb: [r, g, b],
    inkColor,
    undertone,
    label,
    tip,
  };
}

export async function extractFabricToneFromFile(file: File): Promise<ExtractedFabricTone> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Unable to decode outfit image."));
      el.src = objectUrl;
    });

    const canvas = document.createElement("canvas");
    const size = 48;
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Canvas 2D context unavailable.");
    }
    ctx.drawImage(img, 0, 0, size, size);
    const imageData = ctx.getImageData(0, 0, size, size);
    return extractDominantFabricTone(imageData.data);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
