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
