export interface NormalizedLandmarkPoint {
  x: number;
  y: number;
  z?: number;
}

export interface EarAnchorPoint {
  xPercent: number;
  yPercent: number;
  opacity: number;
}

export interface CategoryAnchorTransform {
  xPercent: number;
  yPercent: number;
  scaleMultiplier: number;
  rotationDeg: number;
  leftEar: EarAnchorPoint | null;
  rightEar: EarAnchorPoint | null;
  farEarOpacity: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function radToDeg(rad: number): number {
  return (rad * 180) / Math.PI;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function normalizeSlopeDeg(dx: number, dy: number): number {
  if (Math.abs(dx) < 1e-4 && Math.abs(dy) < 1e-4) return 0;
  // Ensure angle stays within [-45, 45] regardless of left/right point ordering
  const raw = radToDeg(Math.atan2(dy, dx));
  const wrapped = ((raw + 180) % 180) - 90;
  const centered = raw > 90 ? raw - 180 : raw < -90 ? raw + 180 : raw;
  void wrapped;
  return clamp(centered, -35, 35);
}

export function getDefaultAnchorForCategory(
  categorySlug?: string | null
): CategoryAnchorTransform {
  const slug = (categorySlug ?? "").toLowerCase();
  if (slug === "maang-tikka") {
    return {
      xPercent: 50,
      yPercent: 28,
      scaleMultiplier: 0.72,
      rotationDeg: 0,
      leftEar: null,
      rightEar: null,
      farEarOpacity: 1,
    };
  }
  if (slug === "earrings") {
    return {
      xPercent: 50,
      yPercent: 48,
      scaleMultiplier: 0.55,
      rotationDeg: 0,
      leftEar: { xPercent: 34, yPercent: 49, opacity: 1 },
      rightEar: { xPercent: 66, yPercent: 49, opacity: 1 },
      farEarOpacity: 1,
    };
  }
  if (slug === "bridal" || slug === "necklaces") {
    return {
      xPercent: 50,
      yPercent: 78,
      scaleMultiplier: 0.86,
      rotationDeg: 0,
      leftEar: null,
      rightEar: null,
      farEarOpacity: 1,
    };
  }
  return {
    xPercent: 50,
    yPercent: 58,
    scaleMultiplier: 1,
    rotationDeg: 0,
    leftEar: null,
    rightEar: null,
    farEarOpacity: 1,
  };
}

/**
 * Pure anatomical landmark-to-jewelry transform calculator.
 * When `isMirrored` is true (Live Camera selfie mirror), mirrors horizontal
 * coordinates (`100 - x`) and negates tilt angle (`-rotationDeg`).
 */
export function computeCategoryAnchorTransform(params: {
  categorySlug?: string | null;
  faceLandmarks?: readonly NormalizedLandmarkPoint[] | null;
  poseLandmarks?: readonly NormalizedLandmarkPoint[] | null;
  isMirrored?: boolean;
}): CategoryAnchorTransform {
  const slug = (params.categorySlug ?? "").toLowerCase();
  const face = params.faceLandmarks ?? null;
  const pose = params.poseLandmarks ?? null;
  const isMirrored = Boolean(params.isMirrored);

  const applyMirror = (t: CategoryAnchorTransform): CategoryAnchorTransform => {
    if (!isMirrored) return t;
    const mirroredLeft = t.rightEar
      ? { ...t.rightEar, xPercent: 100 - t.rightEar.xPercent }
      : null;
    const mirroredRight = t.leftEar
      ? { ...t.leftEar, xPercent: 100 - t.leftEar.xPercent }
      : null;
    return {
      ...t,
      xPercent: 100 - t.xPercent,
      rotationDeg: t.rotationDeg === 0 ? 0 : -t.rotationDeg,
      leftEar: mirroredLeft,
      rightEar: mirroredRight,
    };
  };

  if (slug === "bridal" || slug === "necklaces") {
    const chin = face?.[152];
    const forehead = face?.[10];
    const leftCheek = face?.[234];
    const rightCheek = face?.[454];
    const leftEye = face?.[33];
    const rightEye = face?.[263];
    const leftShoulder = pose?.[11];
    const rightShoulder = pose?.[12];

    if (chin) {
      const faceHeight = forehead ? Math.max(0.14, chin.y - forehead.y) : 0.28;
      const jawSpan =
        leftCheek && rightCheek
          ? Math.hypot(rightCheek.x - leftCheek.x, rightCheek.y - leftCheek.y)
          : leftShoulder && rightShoulder
          ? Math.hypot(leftShoulder.x - rightShoulder.x, leftShoulder.y - rightShoulder.y) * 0.6
          : 0.24;
      const rawTilt =
        leftEye && rightEye
          ? normalizeSlopeDeg(rightEye.x - leftEye.x, rightEye.y - leftEye.y)
          : leftShoulder && rightShoulder
          ? normalizeSlopeDeg(leftShoulder.x - rightShoulder.x, leftShoulder.y - rightShoulder.y)
          : 0;
      const dampedTilt = clamp(Number((rawTilt * 0.35).toFixed(2)), -8, 8);

      return applyMirror({
        xPercent: clamp(chin.x * 100, 15, 85),
        yPercent: clamp((chin.y + faceHeight * 0.48) * 100, 70, 84),
        scaleMultiplier: clamp(jawSpan / 0.24, 0.78, 1.35),
        rotationDeg: dampedTilt,
        leftEar: null,
        rightEar: null,
        farEarOpacity: 1,
      });
    }

    if (leftShoulder && rightShoulder) {
      const midX = (leftShoulder.x + rightShoulder.x) / 2;
      const shoulderY = (leftShoulder.y + rightShoulder.y) / 2;
      const dx = leftShoulder.x - rightShoulder.x;
      const dy = leftShoulder.y - rightShoulder.y;
      const shoulderSpan = Math.hypot(dx, dy);

      return applyMirror({
        xPercent: clamp(midX * 100, 15, 85),
        yPercent: clamp(shoulderY * 100, 70, 84),
        scaleMultiplier: clamp(shoulderSpan / 0.36, 0.78, 1.35),
        rotationDeg: clamp(Number((normalizeSlopeDeg(dx, dy) * 0.35).toFixed(2)), -8, 8),
        leftEar: null,
        rightEar: null,
        farEarOpacity: 1,
      });
    }

    return getDefaultAnchorForCategory(slug);
  }

  if (slug === "earrings") {
    const leftEye = face?.[33];
    const rightEye = face?.[263];
    const nose = face?.[1];
    const leftEarLm = face?.[177] ?? face?.[132];
    const rightEarLm = face?.[401] ?? face?.[361];

    if (leftEarLm && rightEarLm) {
      const rollDeg =
        leftEye && rightEye
          ? normalizeSlopeDeg(rightEye.x - leftEye.x, rightEye.y - leftEye.y)
          : 0;
      const earSpan = Math.hypot(
        rightEarLm.x - leftEarLm.x,
        rightEarLm.y - leftEarLm.y
      );
      const midEarX = (leftEarLm.x + rightEarLm.x) / 2;
      const yawRatio =
        nose && earSpan > 0.02
          ? clamp(((nose.x - midEarX) / (earSpan * 0.5)), -1, 1)
          : 0;

      const absYaw = Math.abs(yawRatio);
      const farOpacity =
        absYaw > 0.25 ? clamp(1 - (absYaw - 0.25) * 1.15, 0.2, 1) : 1;

      const leftOpacity = yawRatio < -0.25 ? farOpacity : 1;
      const rightOpacity = yawRatio > 0.25 ? farOpacity : 1;

      return applyMirror({
        xPercent: clamp(midEarX * 100, 15, 85),
        yPercent: clamp(((leftEarLm.y + rightEarLm.y) / 2) * 100, 15, 85),
        scaleMultiplier: clamp(earSpan / 0.28, 0.4, 1.15),
        rotationDeg: rollDeg,
        leftEar: {
          xPercent: clamp(leftEarLm.x * 100, 8, 92),
          yPercent: clamp((leftEarLm.y + 0.015) * 100, 12, 90),
          opacity: Number(leftOpacity.toFixed(2)),
        },
        rightEar: {
          xPercent: clamp(rightEarLm.x * 100, 8, 92),
          yPercent: clamp((rightEarLm.y + 0.015) * 100, 12, 90),
          opacity: Number(rightOpacity.toFixed(2)),
        },
        farEarOpacity: Number(farOpacity.toFixed(2)),
      });
    }

    return getDefaultAnchorForCategory(slug);
  }

  if (slug === "maang-tikka") {
    const forehead = face?.[10];
    const glabella = face?.[9];
    const leftEye = face?.[33];
    const rightEye = face?.[263];

    if (forehead && leftEye && rightEye) {
      const eyeDist = Math.hypot(rightEye.x - leftEye.x, rightEye.y - leftEye.y);
      const anchorY = glabella ? lerp(forehead.y, glabella.y, 0.28) : forehead.y;
      return applyMirror({
        xPercent: clamp(forehead.x * 100, 15, 85),
        yPercent: clamp(anchorY * 100, 10, 75),
        scaleMultiplier: clamp(eyeDist / 0.14, 0.45, 1.25),
        rotationDeg: normalizeSlopeDeg(
          rightEye.x - leftEye.x,
          rightEye.y - leftEye.y
        ),
        leftEar: null,
        rightEar: null,
        farEarOpacity: 1,
      });
    }

    return getDefaultAnchorForCategory(slug);
  }

  return getDefaultAnchorForCategory(slug);
}

/**
 * Exponential moving average (EMA) filter for jitter-free 30-60 FPS tracking.
 */
export function smoothPoseTransform(
  prev: CategoryAnchorTransform | null,
  next: CategoryAnchorTransform,
  alpha = 0.28
): CategoryAnchorTransform {
  if (!prev) return next;
  const t = clamp(alpha, 0.05, 1);

  const smoothEar = (
    pEar: EarAnchorPoint | null,
    nEar: EarAnchorPoint | null
  ): EarAnchorPoint | null => {
    if (!nEar) return null;
    if (!pEar) return nEar;
    return {
      xPercent: Number(lerp(pEar.xPercent, nEar.xPercent, t).toFixed(2)),
      yPercent: Number(lerp(pEar.yPercent, nEar.yPercent, t).toFixed(2)),
      opacity: Number(lerp(pEar.opacity, nEar.opacity, t).toFixed(2)),
    };
  };

  return {
    xPercent: Number(lerp(prev.xPercent, next.xPercent, t).toFixed(2)),
    yPercent: Number(lerp(prev.yPercent, next.yPercent, t).toFixed(2)),
    scaleMultiplier: Number(
      lerp(prev.scaleMultiplier, next.scaleMultiplier, t).toFixed(3)
    ),
    rotationDeg: Number(lerp(prev.rotationDeg, next.rotationDeg, t).toFixed(2)),
    leftEar: smoothEar(prev.leftEar, next.leftEar),
    rightEar: smoothEar(prev.rightEar, next.rightEar),
    farEarOpacity: Number(lerp(prev.farEarOpacity, next.farEarOpacity, t).toFixed(2)),
  };
}
