"use client";

import Image from "next/image";
import { useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { useDialogFocusTrap } from "@/components/layout/useDialogFocusTrap";
import { VirtualTryOnModal } from "@/components/pdp/VirtualTryOnModal";
import { IconButton } from "@/components/ui/IconButton";
import { CloseIcon } from "@/components/ui/icons";
import { resolvePdpFallbackSlides } from "@/lib/catalog/fallback-media";
import {
  buildGallerySlides,
  clampPinchScale,
  clampZoomPan,
  computeFocalZoomPan,
  type UnifiedGallerySlide,
  type ZoomPanState,
} from "@/lib/catalog/jewelry-cutout";
import type { PublicProductImageDTO } from "@/lib/catalog/types";

export interface MediaGalleryProps {
  title: string;
  slug?: string;
  categorySlug?: string | null;
  categoryName: string | null;
  images: readonly PublicProductImageDTO[];
  badgeText: string | null;
  sparkleVideoUrl?: string | null;
}

/**
 * Swipeable 4:5 media gallery with inline Sparkle Video as Slide 2,
 * clean bottom corner pills ("Try On" & "Zoom"), and an Amazon-style
 * full-screen pinch, double-tap, and drag zoom lightbox.
 */
export function MediaGallery({
  title,
  slug,
  categorySlug,
  categoryName,
  images,
  badgeText,
  sparkleVideoUrl = null,
}: MediaGalleryProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const zoomDialogRef = useRef<HTMLDivElement>(null);
  const zoomCloseBtnRef = useRef<HTMLButtonElement>(null);
  const zoomStageRef = useRef<HTMLDivElement>(null);
  const returnTriggerRef = useRef<HTMLElement | null>(null);

  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    moved: boolean;
  } | null>(null);
  const pinchRef = useRef<{
    startDist: number;
    startScale: number;
    originX: number;
    originY: number;
  } | null>(null);
  const lastTapRef = useRef<number>(0);

  const [activeIndex, setActiveIndex] = useState(0);
  const [failedIds, setFailedIds] = useState<Record<string, boolean>>({});
  const [isZoomOpen, setIsZoomOpen] = useState(false);
  const [tryOnOpen, setTryOnOpen] = useState(false);
  const [reelPlaying, setReelPlaying] = useState(true);
  const [zoomPan, setZoomPan] = useState<ZoomPanState>({ x: 0, y: 0, scale: 1 });
  const [isGestureActive, setIsGestureActive] = useState(false);

  const fallbackSlides = resolvePdpFallbackSlides({
    slug,
    categorySlug,
    categoryName,
    title,
  });

  const photoSlides =
    images.length > 0
      ? images.map((img, idx) => ({
          id: img.id,
          url: img.url,
          alt: img.altText,
          caption: `${title} — View ${idx + 1}`,
        }))
      : fallbackSlides;

  const slides: readonly UnifiedGallerySlide[] = buildGallerySlides({
    title,
    photoSlides,
    sparkleVideoUrl,
  });

  const handleCloseModal = () => {
    setIsZoomOpen(false);
    setZoomPan({ x: 0, y: 0, scale: 1 });
    setIsGestureActive(false);
    pointersRef.current.clear();
    dragRef.current = null;
    pinchRef.current = null;
    const trigger = returnTriggerRef.current;
    returnTriggerRef.current = null;
    if (trigger && trigger.isConnected) {
      requestAnimationFrame(() => trigger.focus());
    }
  };

  useDialogFocusTrap(isZoomOpen, zoomDialogRef, zoomCloseBtnRef, handleCloseModal);

  const openZoomModal = () => {
    if (document.activeElement instanceof HTMLElement) {
      returnTriggerRef.current = document.activeElement;
    }
    setZoomPan({ x: 0, y: 0, scale: 1 });
    setIsZoomOpen(true);
  };

  const scrollToSlide = (index: number) => {
    const safeIdx = Math.max(0, Math.min(slides.length - 1, index));
    setActiveIndex(safeIdx);
    setZoomPan({ x: 0, y: 0, scale: 1 });
    const track = trackRef.current;
    if (track) {
      track.scrollTo({ left: track.clientWidth * safeIdx, behavior: "smooth" });
    }
  };

  const handleTrackScroll = () => {
    const track = trackRef.current;
    if (!track || track.clientWidth === 0) return;
    const nextIdx = Math.round(track.scrollLeft / track.clientWidth);
    if (nextIdx !== activeIndex && nextIdx >= 0 && nextIdx < slides.length) {
      setActiveIndex(nextIdx);
    }
  };

  const getStageRect = () => {
    const rect = zoomStageRef.current?.getBoundingClientRect();
    return {
      left: rect?.left ?? 0,
      top: rect?.top ?? 0,
      width: rect?.width || 360,
      height: rect?.height || 450,
    };
  };

  const setZoomLevel = (scale: number) => {
    const rect = getStageRect();
    setIsGestureActive(false);
    setZoomPan((prev) =>
      clampZoomPan(
        scale <= 1 ? { x: 0, y: 0, scale: 1 } : { x: prev.x, y: prev.y, scale },
        { width: rect.width, height: rect.height }
      )
    );
  };

  const toggleDoubleTapZoom = (clientX: number, clientY: number) => {
    const rect = getStageRect();
    setIsGestureActive(false);
    setZoomPan((prev) => {
      if (prev.scale > 1.15) {
        return { x: 0, y: 0, scale: 1 };
      }
      return computeFocalZoomPan({
        targetScale: 2.5,
        tapX: clientX,
        tapY: clientY,
        rect,
      });
    });
  };

  const handleZoomPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 && event.pointerType === "mouse") return;
    event.currentTarget.setPointerCapture(event.pointerId);
    pointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY });

    if (pointersRef.current.size === 2) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[1]!.x - pts[0]!.x, pts[1]!.y - pts[0]!.y);
      pinchRef.current = {
        startDist: Math.max(10, dist),
        startScale: zoomPan.scale,
        originX: zoomPan.x,
        originY: zoomPan.y,
      };
      dragRef.current = null;
      setIsGestureActive(true);
      return;
    }

    if (pointersRef.current.size === 1) {
      dragRef.current = {
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        originX: zoomPan.x,
        originY: zoomPan.y,
        moved: false,
      };
      if (zoomPan.scale > 1) {
        setIsGestureActive(true);
      }
    }
  };

  const handleZoomPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (pointersRef.current.has(event.pointerId)) {
      pointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    }

    const rect = getStageRect();

    // 2-finger pinch zoom
    if (pointersRef.current.size === 2 && pinchRef.current) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[1]!.x - pts[0]!.x, pts[1]!.y - pts[0]!.y);
      const nextScale = clampPinchScale(
        pinchRef.current.startScale * (dist / pinchRef.current.startDist)
      );
      setZoomPan(
        clampZoomPan(
          {
            x: pinchRef.current.originX,
            y: pinchRef.current.originY,
            scale: nextScale,
          },
          { width: rect.width, height: rect.height }
        )
      );
      return;
    }

    // 1-finger / mouse drag pan
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    if (Math.hypot(dx, dy) > 4) {
      drag.moved = true;
    }
    if (zoomPan.scale <= 1) return;
    setZoomPan((prev) =>
      clampZoomPan(
        {
          x: drag.originX + dx,
          y: drag.originY + dy,
          scale: prev.scale,
        },
        { width: rect.width, height: rect.height }
      )
    );
  };

  const handleZoomPointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    pointersRef.current.delete(event.pointerId);
    if (pointersRef.current.size < 2) {
      pinchRef.current = null;
    }

    const drag = dragRef.current;
    if (drag && drag.pointerId === event.pointerId) {
      if (!drag.moved) {
        const now = event.timeStamp;
        if (now - lastTapRef.current < 300) {
          toggleDoubleTapZoom(event.clientX, event.clientY);
          lastTapRef.current = 0;
        } else {
          lastTapRef.current = now;
        }
      }
      dragRef.current = null;
    }

    if (pointersRef.current.size === 0) {
      setIsGestureActive(false);
    }
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const activeSlide = slides[activeIndex] ?? slides[0]!;
  const resolveSlideUrl = (slide: UnifiedGallerySlide, index: number): string => {
    if (!failedIds[slide.id] && slide.url) {
      return slide.url;
    }
    return fallbackSlides[index % fallbackSlides.length]!.url;
  };
  const primaryPhotoUrl = resolveSlideUrl(slides[0]!, 0);
  const activeModalUrl = resolveSlideUrl(activeSlide, activeIndex);

  return (
    <section
      className="thrisus-pdp-gallery"
      aria-label="Product media gallery"
      data-testid="pdp-media-gallery"
    >
      <div className="thrisus-pdp-gallery__viewport">
        <div
          ref={trackRef}
          className="thrisus-pdp-gallery__track"
          onScroll={handleTrackScroll}
          tabIndex={0}
          aria-roledescription="carousel"
          aria-label={`${title} images`}
        >
          {slides.map((slide, index) => {
            const displayUrl = resolveSlideUrl(slide, index);
            const isLocal = displayUrl.startsWith("/images/thrisus/");
            if (slide.kind === "video") {
              return (
                <div
                  key={slide.id}
                  className="thrisus-pdp-gallery__slide thrisus-pdp-gallery__video-slide"
                  data-testid="pdp-sparkle-video-slide"
                >
                  {slide.videoUrl ? (
                    <video
                      src={slide.videoUrl}
                      poster={displayUrl}
                      controls
                      autoPlay
                      muted
                      loop
                      playsInline
                      className="thrisus-pdp-gallery__video-el"
                    />
                  ) : (
                    <div className="thrisus-pdp-reel-player">
                      <Image
                        src={displayUrl}
                        alt={slide.alt}
                        fill
                        unoptimized={isLocal}
                        sizes="(max-width: 767px) 100vw, 52vw"
                        className={`thrisus-product-card__img thrisus-pdp-reel-player__img${
                          reelPlaying ? " thrisus-pdp-reel-player__img--playing" : ""
                        }`}
                      />
                      <div className="thrisus-pdp-reel-player__scrim" />
                      <div className="thrisus-pdp-reel-player__badge">
                        <span>▶ 0:08 Sparkle Lookbook</span>
                        <button
                          type="button"
                          className="thrisus-pdp-reel-player__toggle"
                          onClick={() => setReelPlaying((p) => !p)}
                        >
                          {reelPlaying ? "Pause" : "Play"}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            }

            return (
              <div key={slide.id} className="thrisus-pdp-gallery__slide">
                <Image
                  src={displayUrl}
                  alt={slide.alt}
                  fill
                  priority={index === 0}
                  loading={index === 0 ? undefined : "eager"}
                  unoptimized={isLocal}
                  sizes="(max-width: 767px) 100vw, 52vw"
                  className="thrisus-product-card__img"
                  onError={() =>
                    setFailedIds((prev) => ({ ...prev, [slide.id]: true }))
                  }
                />
              </div>
            );
          })}
        </div>

        {badgeText && activeSlide.kind !== "video" ? (
          <span className="thrisus-product-card__tag">{badgeText}</span>
        ) : null}

        <div className="thrisus-pdp-gallery__overlays">
          <button
            type="button"
            className="thrisus-pdp-gallery__pill-btn thrisus-pdp-gallery__pill-btn--tryon"
            onClick={() => {
              if (document.activeElement instanceof HTMLElement) {
                returnTriggerRef.current = document.activeElement;
              }
              setTryOnOpen(true);
            }}
            data-testid="pdp-virtual-tryon-trigger"
          >
            ✨ Try On
          </button>

          {activeSlide.kind !== "video" ? (
            <button
              type="button"
              className="thrisus-pdp-gallery__pill-btn"
              aria-label="Zoom product image"
              onClick={openZoomModal}
              data-testid="pdp-zoom-trigger"
            >
              🔍 Zoom
            </button>
          ) : null}
        </div>
      </div>

      <div className="thrisus-pdp-gallery__dots" role="tablist" aria-label="Gallery slides">
        {slides.map((slide, index) => (
          <button
            key={slide.id}
            type="button"
            role="tab"
            aria-selected={index === activeIndex}
            aria-label={
              slide.kind === "video"
                ? "View Sparkle Video slide"
                : `View slide ${index + 1} of ${slides.length}`
            }
            className={`thrisus-pdp-gallery__dot-btn${
              index === activeIndex ? " thrisus-pdp-gallery__dot-btn--active" : ""
            }`}
            onClick={() => scrollToSlide(index)}
            data-testid={
              slide.kind === "video"
                ? "pdp-sparkle-video-trigger"
                : `gallery-dot-${index}`
            }
          >
            {slide.kind === "video" ? (
              <span className="thrisus-pdp-gallery__video-dot" aria-hidden="true">
                ▶
              </span>
            ) : (
              <span className="thrisus-pdp-gallery__dot" aria-hidden="true" />
            )}
          </button>
        ))}
      </div>

      {isZoomOpen ? (
        <div
          ref={zoomDialogRef}
          className="thrisus-amazon-zoom-modal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pdp-media-modal-title"
          data-testid="pdp-media-modal"
        >
          <div className="thrisus-amazon-zoom-modal__topbar">
            <div className="thrisus-amazon-zoom-modal__meta">
              <span id="pdp-media-modal-title" className="thrisus-amazon-zoom-modal__count">
                {activeIndex + 1} / {slides.length}
              </span>
              <span className="thrisus-amazon-zoom-modal__hint">
                Pinch or double-tap to zoom ({zoomPan.scale.toFixed(1)}×)
              </span>
            </div>
            <IconButton
              ref={zoomCloseBtnRef}
              aria-label="Close media preview"
              onClick={handleCloseModal}
              data-testid="pdp-media-modal-close"
            >
              <CloseIcon />
            </IconButton>
          </div>

          <div
            ref={zoomStageRef}
            className={`thrisus-amazon-zoom-modal__stage${
              zoomPan.scale > 1 ? " thrisus-amazon-zoom-modal__stage--pannable" : ""
            }`}
            onPointerDown={handleZoomPointerDown}
            onPointerMove={handleZoomPointerMove}
            onPointerUp={handleZoomPointerUp}
            onPointerCancel={handleZoomPointerUp}
            onDoubleClick={(e) => toggleDoubleTapZoom(e.clientX, e.clientY)}
            data-testid="pdp-zoom-stage"
          >
            {activeSlide.kind === "video" ? (
              <div className="thrisus-pdp-modal__video-preview">
                {activeSlide.videoUrl ? (
                  <video
                    src={activeSlide.videoUrl}
                    poster={activeModalUrl}
                    controls
                    autoPlay
                    muted
                    loop
                    playsInline
                    className="thrisus-pdp-gallery__video-el"
                  />
                ) : (
                  <>
                    <p className="thrisus-pdp-modal__video-kicker">
                      0:08 Sparkle Lookbook Preview
                    </p>
                    <p className="thrisus-pdp-modal__video-copy">
                      Motion shimmer preview for {title} under warm ceremony lighting.
                    </p>
                  </>
                )}
              </div>
            ) : (
              <div
                className="thrisus-pdp-zoom-canvas"
                style={{
                  transform: `translate3d(${zoomPan.x}px, ${zoomPan.y}px, 0) scale(${zoomPan.scale})`,
                  transition: isGestureActive
                    ? "none"
                    : "transform 260ms cubic-bezier(0.22, 1, 0.36, 1)",
                }}
              >
                <Image
                  src={activeModalUrl}
                  alt={activeSlide.alt}
                  fill
                  unoptimized={activeModalUrl.startsWith("/images/thrisus/")}
                  sizes="100vw"
                  draggable={false}
                  className="thrisus-amazon-zoom-modal__img"
                />
              </div>
            )}
          </div>

          <div className="thrisus-amazon-zoom-modal__footer">
            {activeSlide.kind !== "video" ? (
              <div className="thrisus-pdp-zoom-controls" aria-label="Zoom controls">
                {[1, 2.5, 4].map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    className={`thrisus-pdp-zoom-btn${
                      Math.abs(zoomPan.scale - lvl) < 0.25
                        ? " thrisus-pdp-zoom-btn--active"
                        : ""
                    }`}
                    onClick={() => setZoomLevel(lvl)}
                    data-testid={`pdp-zoom-level-${String(lvl).replace(".", "_")}x`}
                  >
                    {lvl}×
                  </button>
                ))}
                <button
                  type="button"
                  className="thrisus-pdp-zoom-btn"
                  onClick={() => setZoomLevel(1)}
                >
                  Reset
                </button>
              </div>
            ) : null}

            <div className="thrisus-amazon-zoom-modal__thumbs" role="list" aria-label="Gallery thumbnails">
              {slides.map((slide, index) => {
                const thumbUrl = resolveSlideUrl(slide, index);
                return (
                  <button
                    key={slide.id}
                    type="button"
                    className={`thrisus-amazon-zoom-thumb${
                      index === activeIndex ? " thrisus-amazon-zoom-thumb--active" : ""
                    }`}
                    aria-label={
                      slide.kind === "video"
                        ? "Open Sparkle Video"
                        : `View thumbnail ${index + 1}`
                    }
                    onClick={() => scrollToSlide(index)}
                  >
                    <Image
                      src={thumbUrl}
                      alt=""
                      width={52}
                      height={64}
                      unoptimized={thumbUrl.startsWith("/images/thrisus/")}
                      className="thrisus-amazon-zoom-thumb__img"
                    />
                    {slide.kind === "video" ? (
                      <span className="thrisus-amazon-zoom-thumb__play" aria-hidden="true">
                        ▶
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      ) : null}

      <VirtualTryOnModal
        open={tryOnOpen}
        onClose={() => {
          setTryOnOpen(false);
          const trigger = returnTriggerRef.current;
          returnTriggerRef.current = null;
          if (trigger && trigger.isConnected) {
            requestAnimationFrame(() => trigger.focus());
          }
        }}
        productTitle={title}
        productImageUrl={primaryPhotoUrl}
      />
    </section>
  );
}
