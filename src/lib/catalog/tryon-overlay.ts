export interface TryOnOverlayState {
  scalePct: number;
  offsetY: number;
  tiltDeg: number;
}

export function clampTryOnOverlay(next: TryOnOverlayState): TryOnOverlayState {
  return {
    scalePct: Math.max(60, Math.min(150, Math.round(next.scalePct))),
    offsetY: Math.max(-30, Math.min(40, Math.round(next.offsetY))),
    tiltDeg: Math.max(-25, Math.min(25, Math.round(next.tiltDeg))),
  };
}
