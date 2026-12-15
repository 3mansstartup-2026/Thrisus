import { describe, expect, it } from "vitest";
import {
  classifyFabricUndertone,
  computeContrastInk,
  extractDominantFabricTone,
  rgbToHex,
} from "../../src/lib/catalog/fabric-color-extractor";
import { clampTryOnOverlay } from "../../src/lib/catalog/tryon-overlay";

describe("Futuristic PDP tools", () => {
  it("extracts dominant hex color, contrast ink, and undertone from silk fabric pixels", () => {
    // Rich Rani Pink / Crimson silk pixels
    const raniPixels = new Uint8ClampedArray([
      184, 29, 101, 255,
      184, 29, 101, 255,
      255, 255, 255, 255, // white studio border ignored in favor of saturated silk
      184, 29, 101, 255,
    ]);
    const extracted = extractDominantFabricTone(raniPixels);
    expect(extracted.hex).toBe("#B81D65");
    expect(extracted.inkColor).toBe("#FCFBF9");
    expect(extracted.undertone).toBe("warm");

    // Light ivory silk should switch ink to Royal Velvet Plum
    expect(computeContrastInk(247, 241, 227)).toBe("#2D0E45");
    expect(rgbToHex(15, 81, 50)).toBe("#0F5132");
    expect(classifyFabricUndertone(22, 36, 71).undertone).toBe("cool");
  });

  it("clamps virtual try-on scale, vertical drape, and tilt within safe bounds", () => {
    expect(
      clampTryOnOverlay({ scalePct: 20, offsetY: -80, tiltDeg: -90 })
    ).toEqual({
      scalePct: 60,
      offsetY: -30,
      tiltDeg: -25,
    });

    expect(
      clampTryOnOverlay({ scalePct: 220, offsetY: 95, tiltDeg: 60 })
    ).toEqual({
      scalePct: 150,
      offsetY: 40,
      tiltDeg: 25,
    });
  });
});
