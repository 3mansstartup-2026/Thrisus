import { describe, expect, it } from "vitest";
import {
  computeCategoryAnchorTransform,
  getDefaultAnchorForCategory,
  smoothPoseTransform,
  type NormalizedLandmarkPoint,
} from "../../src/lib/pdp/tryon-landmarks";

function makeLandmarkArray(
  overrides: Record<number, NormalizedLandmarkPoint>
): NormalizedLandmarkPoint[] {
  const arr: NormalizedLandmarkPoint[] = Array.from({ length: 478 }, () => ({
    x: 0.5,
    y: 0.5,
    z: 0,
  }));
  for (const [idx, pt] of Object.entries(overrides)) {
    arr[Number(idx)] = pt;
  }
  return arr;
}

describe("Stage B MediaPipe anatomical landmark math & smoothing", () => {
  it("anchors bridal/necklaces to collarbone midpoint below chin and mirrors cleanly", () => {
    const face = makeLandmarkArray({ 152: { x: 0.44, y: 0.42 } });
    const pose = makeLandmarkArray({
      11: { x: 0.6, y: 0.64 },
      12: { x: 0.28, y: 0.6 },
    });

    const unmirrored = computeCategoryAnchorTransform({
      categorySlug: "bridal",
      faceLandmarks: face,
      poseLandmarks: pose,
      isMirrored: false,
    });
    expect(unmirrored.xPercent).toBeCloseTo(44, 1);
    expect(unmirrored.yPercent).toBeGreaterThan(48);
    expect(unmirrored.rotationDeg).toBeGreaterThan(0);

    const mirrored = computeCategoryAnchorTransform({
      categorySlug: "bridal",
      faceLandmarks: face,
      poseLandmarks: pose,
      isMirrored: true,
    });
    expect(mirrored.xPercent).toBeCloseTo(56, 1);
    expect(mirrored.rotationDeg).toBeCloseTo(-unmirrored.rotationDeg, 2);
  });

  it("computes dual earring anchors and fades far ear opacity on strong head yaw", () => {
    const face = makeLandmarkArray({
      33: { x: 0.42, y: 0.36 },
      263: { x: 0.58, y: 0.36 },
      177: { x: 0.35, y: 0.46 },
      401: { x: 0.65, y: 0.46 },
      1: { x: 0.62, y: 0.42 }, // strong yaw toward right
    });

    const result = computeCategoryAnchorTransform({
      categorySlug: "earrings",
      faceLandmarks: face,
      poseLandmarks: null,
      isMirrored: false,
    });
    expect(result.leftEar).not.toBeNull();
    expect(result.rightEar).not.toBeNull();
    expect(result.farEarOpacity).toBeLessThan(1);
    expect(result.rightEar!.opacity).toBeLessThan(result.leftEar!.opacity);
  });

  it("anchors maang-tikka to forehead hairline scaled by inter-ocular distance and smooths frames", () => {
    const face = makeLandmarkArray({
      10: { x: 0.5, y: 0.22 },
      9: { x: 0.5, y: 0.3 },
      33: { x: 0.42, y: 0.34 },
      263: { x: 0.58, y: 0.34 },
    });

    const tikka = computeCategoryAnchorTransform({
      categorySlug: "maang-tikka",
      faceLandmarks: face,
      poseLandmarks: null,
      isMirrored: false,
    });
    expect(tikka.xPercent).toBeCloseTo(50, 1);
    expect(tikka.yPercent).toBeCloseTo(24.24, 1);
    expect(tikka.scaleMultiplier).toBeGreaterThan(1);

    const smoothed = smoothPoseTransform(
      { ...tikka, xPercent: 40, yPercent: 20 },
      tikka,
      0.25
    );
    expect(smoothed.xPercent).toBeCloseTo(42.5, 1);
    expect(smoothed.yPercent).toBeCloseTo(21.06, 1);

    // Calibrated collarbone default anchor for bridal and necklaces
    expect(getDefaultAnchorForCategory("bridal").yPercent).toBe(78);
    expect(getDefaultAnchorForCategory("necklaces").yPercent).toBe(78);
  });
});
