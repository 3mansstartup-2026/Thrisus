import { describe, expect, it } from "vitest";
import {
  buildGallerySlides,
  clampHoverCoords,
  clampPinchScale,
  clampZoomPan,
  computeFocalZoomPan,
  extractTransparentJewelryCutoutFromPixels,
} from "../../src/lib/catalog/jewelry-cutout";

describe("PDP draggable zoom, pinch, swipeable video & jewelry cutout", () => {
  it("clamps zoomed pan offsets to image bounds and pinch scale between 1x and 4x", () => {
    expect(clampPinchScale(0.5)).toBe(1);
    expect(clampPinchScale(2.47)).toBe(2.47);
    expect(clampPinchScale(7.2)).toBe(4);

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

    // Focal double-tap zoom at 2.5x centers around tap point within clamped bounds
    const focal = computeFocalZoomPan({
      targetScale: 2.5,
      tapX: 280,
      tapY: 100,
      rect: { left: 0, top: 0, width: 360, height: 450 },
    });
    expect(focal.scale).toBe(2.5);
    expect(focal.x).toBeLessThan(0);
    expect(focal.y).toBeGreaterThan(0);
  });

  it("places Sparkle Video as Slide 1 right after Primary Studio Photo in unified gallery slides", () => {
    const slides = buildGallerySlides({
      title: "Royal Bridal Choker",
      sparkleVideoUrl: "https://cdn.example.com/reel.mp4",
      photoSlides: [
        { id: "p1", url: "/p1.jpg", alt: "Front", caption: "Front" },
        { id: "p2", url: "/p2.jpg", alt: "Detail", caption: "Detail" },
      ],
    });
    expect(slides.map((s) => s.kind)).toEqual(["image", "video", "image"]);
    expect(slides[1]?.videoUrl).toBe("https://cdn.example.com/reel.mp4");
  });

  it("clamps desktop hover lens coordinates cleanly between 0% and 100%", () => {
    expect(clampHoverCoords(-12.4, 108.9)).toEqual({ xPct: 0, yPct: 100 });
    expect(clampHoverCoords(42.36, 61.84)).toEqual({ xPct: 42.4, yPct: 61.8 });
  });

  it("keys edge-connected studio backdrop pixels to transparent while preserving interior gold jewelry", () => {
    const width = 5;
    const height = 5;
    const rgba = new Uint8ClampedArray(width * height * 4);

    for (let i = 0; i < width * height; i++) {
      rgba[i * 4] = 242;
      rgba[i * 4 + 1] = 234;
      rgba[i * 4 + 2] = 223;
      rgba[i * 4 + 3] = 255;
    }

    const centerIdx = (2 * width + 2) * 4;
    rgba[centerIdx] = 184;
    rgba[centerIdx + 1] = 134;
    rgba[centerIdx + 2] = 11;
    rgba[centerIdx + 3] = 255;

    const keyed = extractTransparentJewelryCutoutFromPixels(rgba, width, height);
    expect(keyed[3]).toBe(0);
    expect(keyed[centerIdx + 3]).toBe(255);
  });
});
