"use client";

import Image from "next/image";
import { useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { useDialogFocusTrap } from "@/components/layout/useDialogFocusTrap";
import { VirtualTryOnModal } from "@/components/pdp/VirtualTryOnModal";
import { IconButton } from "@/components/ui/IconButton";
import { CloseIcon } from "@/components/ui/icons";
import { resolvePdpFallbackSlides } from "@/lib/catalog/fallback-media";
import { clampZoomPan, type ZoomPanState } from "@/lib/catalog/jewelry-cutout";
import type { PublicProductImageDTO } from "@/lib/catalog/types";

export interface MediaGalleryProps {
  title: string;
  slug?: string;
  categorySlug?: string | null;
  categoryName: string | null;
  images: readonly PublicProductImageDTO[];
  badgeText: string | null;
}

interface GallerySlide {
  id: string;
  url: string;
  alt: string;
  caption: string;
}

/**
 * Clean 4:5 swipeable media gallery with unobstructed jewellery photography,
 * 2 compact bottom pills ("Try On" & "Zoom") + top-right "Sparkle" pill,
 * and a GPU-accelerated pointer-draggable zoom lightbox.
 */
export function MediaGallery({
  title,
  slug,
  categorySlug,
  categoryName,
  images,
  badgeText,
}: MediaGalleryProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const zoomDialogRef = useRef<HTMLDivElement>(null);
  const zoomCloseBtnRef = useRef<HTMLButtonElement>(null);
  const zoomStageRef = useRef<HTMLDivElement>(null);
  const returnTriggerRef = useRef<HTMLElement | null>(null);
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    moved: boolean;
  } | null>(null);
  const lastTapRef = useRef<number>(0);

  const [activeIndex, setActiveIndex] = useState(0);
  const [failedIds, setFailedIds] = useState<Record<string, boolean>>({});
  const [modalMode, setModalMode] = useState<"zoom" | "video" | null>(null);
  const [tryOnOpen, setTryOnOpen] = useState(false);
  const [zoomPan, setZoomPan] = useState<ZoomPanState>({ x: 0, y: 0, scale: 1 });
  const [isDraggingZoom, setIsDraggingZoom] = useState(false);

  const fallbackSlides = resolvePdpFallbackSlides({
    slug,
    categorySlug,
    categoryName,
    title,
  });

  const slides: readonly GallerySlide[] =
    images.length > 0
      ? images.map((img, idx) => ({
          id: img.id,
          url: img.url,
          alt: img.altText,
          caption: `${title} — View ${idx + 1}`,
        }))
      : fallbackSlides;

  const handleCloseModal = () => {
    setModalMode(null);
    setZoomPan({ x: 0, y: 0, scale: 1 });
    setIsDraggingZoom(false);
    const trigger = returnTriggerRef.current;
    returnTriggerRef.current = null;
    if (trigger && trigger.isConnected) {
      requestAnimationFrame(() => trigger.focus());
    }
  };

  useDialogFocusTrap(
    modalMode !== null,
    zoomDialogRef,
    zoomCloseBtnRef,
    handleCloseModal
  );

  const openModal = (mode: "zoom" | "video") => {
    if (document.activeElement instanceof HTMLElement) {
      returnTriggerRef.current = document.activeElement;
    }
    setZoomPan({ x: 0, y: 0, scale: 1 });
    setModalMode(mode);
  };

  const scrollToSlide = (index: number) => {
    setActiveIndex(index);
    setZoomPan({ x: 0, y: 0, scale: 1 });
    const track = trackRef.current;
    if (!track) return;
    track.scrollTo({ left: track.clientWidth * index, behavior: "smooth" });
  };

  const handleTrackScroll = () => {
    const track = trackRef.current;
    if (!track || track.clientWidth === 0) return;
    const nextIdx = Math.round(track.scrollLeft / track.clientWidth);
    if (nextIdx !== activeIndex && nextIdx >= 0 && nextIdx < slides.length) {
      setActiveIndex(nextIdx);
    }
  };

  const getStageBounds = () => {
    const rect = zoomStageRef.current?.getBoundingClientRect();
    return {
      width: rect?.width || 320,
      height: rect?.height || 400,
    };
  };

  const setZoomLevel = (scale: number) => {
    setZoomPan((prev) =>
      clampZoomPan(
        scale <= 1 ? { x: 0, y: 0, scale: 1 } : { x: prev.x, y: prev.y, scale },
        getStageBounds()
      )
    );
  };

  const toggleDoubleTapZoom = (clientX: number, clientY: number) => {
    const rect = zoomStageRef.current?.getBoundingClientRect();
    if (!rect) return;
    setZoomPan((prev) => {
      if (prev.scale > 1.1) {
        return { x: 0, y: 0, scale: 1 };
      }
      const nextScale = 2.2;
      const offsetX = (rect.left + rect.width / 2 - clientX) * (nextScale - 1);
      const offsetY = (rect.top + rect.height / 2 - clientY) * (nextScale - 1);
      return clampZoomPan(
        { x: offsetX, y: offsetY, scale: nextScale },
        { width: rect.width, height: rect.height }
      );
    });
  };

  const handleZoomPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 && event.pointerType === "mouse") return;
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      originX: zoomPan.x,
      originY: zoomPan.y,
      moved: false,
    };
    if (zoomPan.scale > 1) {
      setIsDraggingZoom(true);
    }
  };

  const handleZoomPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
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
        getStageBounds()
      )
    );
  };

  const handleZoomPointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (drag && drag.pointerId === event.pointerId) {
      if (!drag.moved) {
        const now = Date.now();
        if (now - lastTapRef.current < 300) {
          toggleDoubleTapZoom(event.clientX, event.clientY);
          lastTapRef.current = 0;
        } else {
          lastTapRef.current = now;
        }
      }
      dragRef.current = null;
    }
    setIsDraggingZoom(false);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const activeSlide = slides[activeIndex] ?? slides[0]!;
  const resolveSlideUrl = (slide: GallerySlide, index: number): string => {
    if (!failedIds[slide.id] && slide.url) {
      return slide.url;
    }
    return fallbackSlides[index % fallbackSlides.length]!.url;
  };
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

        {badgeText ? (
          <span className="thrisus-product-card__tag">{badgeText}</span>
        ) : null}

        <button
          type="button"
          className="thrisus-pdp-gallery__pill-btn thrisus-pdp-gallery__sparkle-top"
          onClick={() => openModal("video")}
          data-testid="pdp-sparkle-video-trigger"
        >
          ▶ Sparkle
        </button>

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

          <button
            type="button"
            className="thrisus-pdp-gallery__pill-btn"
            aria-label="Zoom product image"
            onClick={() => openModal("zoom")}
            data-testid="pdp-zoom-trigger"
          >
            🔍 Zoom
          </button>
        </div>
      </div>

      <div className="thrisus-pdp-gallery__dots" role="tablist" aria-label="Gallery slides">
        {slides.map((slide, index) => (
          <button
            key={slide.id}
            type="button"
            role="tab"
            aria-selected={index === activeIndex}
            aria-label={`View slide ${index + 1} of ${slides.length}`}
            className={`thrisus-pdp-gallery__dot-btn${
              index === activeIndex ? " thrisus-pdp-gallery__dot-btn--active" : ""
            }`}
            onClick={() => scrollToSlide(index)}
            data-testid={`gallery-dot-${index}`}
          >
            <span className="thrisus-pdp-gallery__dot" aria-hidden="true" />
          </button>
        ))}
      </div>

      {modalMode !== null ? (
        <>
          <div
            className="thrisus-backdrop"
            aria-hidden="true"
            onClick={handleCloseModal}
          />
          <div
            ref={zoomDialogRef}
            className="thrisus-pdp-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="pdp-media-modal-title"
            data-testid="pdp-media-modal"
          >
            <div className="thrisus-pdp-modal__header">
              <h2 id="pdp-media-modal-title" className="thrisus-pdp-modal__title">
                {modalMode === "video"
                  ? "0:08 Sparkle Motion Preview"
                  : activeSlide.caption}
              </h2>
              <IconButton
                ref={zoomCloseBtnRef}
                aria-label="Close media preview"
                onClick={handleCloseModal}
                data-testid="pdp-media-modal-close"
              >
                <CloseIcon />
              </IconButton>
            </div>
            <div className="thrisus-pdp-modal__body">
              {modalMode === "video" ? (
                <div className="thrisus-pdp-modal__video-preview">
                  <p className="thrisus-pdp-modal__video-kicker">
                    Lookbook Light Reflection Preview
                  </p>
                  <p className="thrisus-pdp-modal__video-copy">
                    Short-form 9:16 sparkle lookbook preview for {title}. Motion
                    highlights showcase facet shimmer under warm ceremony lighting.
                  </p>
                </div>
              ) : (
                <div className="thrisus-pdp-zoom-wrap">
                  <div
                    ref={zoomStageRef}
                    className={`thrisus-pdp-modal__zoom-frame${
                      zoomPan.scale > 1 ? " thrisus-pdp-modal__zoom-frame--pannable" : ""
                    }`}
                    onPointerDown={handleZoomPointerDown}
                    onPointerMove={handleZoomPointerMove}
                    onPointerUp={handleZoomPointerUp}
                    onPointerCancel={handleZoomPointerUp}
                    onDoubleClick={(e) => toggleDoubleTapZoom(e.clientX, e.clientY)}
                    data-testid="pdp-zoom-stage"
                  >
                    <div
                      className="thrisus-pdp-zoom-canvas"
                      style={{
                        transform: `translate3d(${zoomPan.x}px, ${zoomPan.y}px, 0) scale(${zoomPan.scale})`,
                        transition: isDraggingZoom
                          ? "none"
                          : "transform 180ms cubic-bezier(0.22, 1, 0.36, 1)",
                      }}
                    >
                      <Image
                        src={activeModalUrl}
                        alt={activeSlide.alt}
                        fill
                        unoptimized={activeModalUrl.startsWith("/images/thrisus/")}
                        sizes="92vw"
                        draggable={false}
                        className="thrisus-product-card__img"
                      />
                    </div>
                  </div>

                  <div className="thrisus-pdp-zoom-controls" aria-label="Zoom controls">
                    {[1, 2, 3].map((lvl) => (
                      <button
                        key={lvl}
                        type="button"
                        className={`thrisus-pdp-zoom-btn${
                          Math.abs(zoomPan.scale - lvl) < 0.25
                            ? " thrisus-pdp-zoom-btn--active"
                            : ""
                        }`}
                        onClick={() => setZoomLevel(lvl)}
                        data-testid={`pdp-zoom-level-${lvl}x`}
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
                    {slides.length > 1 ? (
                      <button
                        type="button"
                        className="thrisus-pdp-zoom-btn"
                        aria-label="Next image"
                        onClick={() =>
                          scrollToSlide((activeIndex + 1) % slides.length)
                        }
                      >
                        Next →
                      </button>
                    ) : null}
                  </div>
                </div>
              )}
            </div>
          </div>
        </>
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
        productImageUrl={activeModalUrl}
      />
    </section>
  );
}
