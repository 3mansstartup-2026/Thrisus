import { describe, expect, it } from "vitest";
import {
  clampZoomPan,
  extractTransparentJewelryCutoutFromPixels,
} from "../../src/lib/catalog/jewelry-cutout";

describe("PDP draggable zoom & jewelry cutout", () => {
  it("clamps zoomed pan offsets to image bounds and resets at 1x", () => {
    expect(clampZoomPan({ x: 120, y: -90, scale: 1 }, { width: 300, height: 375 })).toEqual({
      x: 0,
      y: 0,
      scale: 1,
    });

    // At 2x on a 300x375 stage: maxX = 150, maxY = 187.5
    expect(clampZoomPan({ x: 400, y: -400, scale: 2 }, { width: 300, height: 375 })).toEqual({
      x: 150,
      y: -187.5,
      scale: 2,
    });

    // Scale clamps at 3.5x
    expect(clampZoomPan({ x: 0, y: 0, scale: 6 }, { width: 300, height: 375 }).scale).toBe(3.5);
  });

  it("keys edge-connected studio backdrop pixels to transparent while preserving interior gold jewelry", () => {
    const width = 5;
    const height = 5;
    const rgba = new Uint8ClampedArray(width * height * 4);

    // Fill 5x5 with warm ivory studio backdrop (#F2EADF)
    for (let i = 0; i < width * height; i++) {
      rgba[i * 4] = 242;
      rgba[i * 4 + 1] = 234;
      rgba[i * 4 + 2] = 223;
      rgba[i * 4 + 3] = 255;
    }

    // Center pixel (2, 2) is rich antique gold (#B8860B)
    const centerIdx = (2 * width + 2) * 4;
    rgba[centerIdx] = 184;
    rgba[centerIdx + 1] = 134;
    rgba[centerIdx + 2] = 11;
    rgba[centerIdx + 3] = 255;

    const keyed = extractTransparentJewelryCutoutFromPixels(rgba, width, height);
    // Corner border pixel should be transparent
    expect(keyed[3]).toBe(0);
    // Center gold pixel should remain opaque
    expect(keyed[centerIdx + 3]).toBe(255);
  });
});
