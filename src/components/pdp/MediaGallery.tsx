"use client";

import Image from "next/image";
import { useRef, useState, type MouseEvent as ReactMouseEvent } from "react";
import {
  TransformComponent,
  TransformWrapper,
  type ReactZoomPanPinchRef,
} from "react-zoom-pan-pinch";
import { useDialogFocusTrap } from "@/components/layout/useDialogFocusTrap";
import { VirtualTryOnModal } from "@/components/pdp/VirtualTryOnModal";
import { IconButton } from "@/components/ui/IconButton";
import { CloseIcon } from "@/components/ui/icons";
import { resolvePdpFallbackSlides } from "@/lib/catalog/fallback-media";
import {
  buildGallerySlides,
  clampHoverCoords,
  type UnifiedGallerySlide,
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
  cutoutImageUrl?: string | null;
  pricePaise?: number | null;
  inStock?: boolean;
  onAddToBag?: () => void;
}

/**
 * Swipeable 4:5 media gallery powered by react-zoom-pan-pinch:
 * - Inline 1x–3.5x pinch/double-tap zoom on photo slides (with 1x horizontal swipe)
 * - Slide 2 inline Sparkle Video lookbook player
 * - Desktop (>= 1024px) Amazon-style hover lens & 2.8x side flyout
 * - Full-screen 1x–4x physics zoom lightbox with bottom thumbnail strip
 */
export function MediaGallery({
  title,
  slug,
  categorySlug,
  categoryName,
  images,
  badgeText,
  sparkleVideoUrl = null,
  cutoutImageUrl = null,
  pricePaise = null,
  inStock = true,
  onAddToBag,
}: MediaGalleryProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const zoomDialogRef = useRef<HTMLDivElement>(null);
  const zoomCloseBtnRef = useRef<HTMLButtonElement>(null);
  const returnTriggerRef = useRef<HTMLElement | null>(null);
  const inlineZoomRefs = useRef<Record<number, ReactZoomPanPinchRef | null>>({});
  const modalZoomRef = useRef<ReactZoomPanPinchRef | null>(null);

  const [activeIndex, setActiveIndex] = useState(0);
  const [failedIds, setFailedIds] = useState<Record<string, boolean>>({});
  const [isZoomOpen, setIsZoomOpen] = useState(false);
  const [tryOnOpen, setTryOnOpen] = useState(false);
  const [reelPlaying, setReelPlaying] = useState(true);
  const [inlineScales, setInlineScales] = useState<Record<number, number>>({});
  const [modalScale, setModalScale] = useState(1);
  const [hoverLens, setHoverLens] = useState<{
    xPct: number;
    yPct: number;
    active: boolean;
  }>({ xPct: 50, yPct: 50, active: false });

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
    setModalScale(1);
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
    setModalScale(1);
    setHoverLens((prev) => ({ ...prev, active: false }));
    setIsZoomOpen(true);
  };

  const scrollToSlide = (index: number) => {
    const safeIdx = Math.max(0, Math.min(slides.length - 1, index));
    setActiveIndex(safeIdx);
    setModalScale(1);
    modalZoomRef.current?.resetTransform(0);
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

  const activeSlide = slides[activeIndex] ?? slides[0]!;
  const activeInlineScale = inlineScales[activeIndex] ?? 1;

  const resolveSlideUrl = (slide: UnifiedGallerySlide, index: number): string => {
    if (!failedIds[slide.id] && slide.url) {
      return slide.url;
    }
    return fallbackSlides[index % fallbackSlides.length]!.url;
  };

  const primaryPhotoUrl = resolveSlideUrl(slides[0]!, 0);
  const activeModalUrl = resolveSlideUrl(activeSlide, activeIndex);

  const handleViewportMouseMove = (event: ReactMouseEvent<HTMLDivElement>) => {
    if (activeSlide.kind === "video" || activeInlineScale > 1.02) {
      if (hoverLens.active) setHoverLens((prev) => ({ ...prev, active: false }));
      return;
    }
    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const coords = clampHoverCoords(
      ((event.clientX - rect.left) / rect.width) * 100,
      ((event.clientY - rect.top) / rect.height) * 100
    );
    setHoverLens({ ...coords, active: true });
  };

  const handleViewportMouseLeave = () => {
    if (hoverLens.active) {
      setHoverLens((prev) => ({ ...prev, active: false }));
    }
  };

  return (
    <section
      className="thrisus-pdp-gallery"
      aria-label="Product media gallery"
      data-testid="pdp-media-gallery"
    >
      <div
        className="thrisus-pdp-gallery__viewport"
        onMouseMove={handleViewportMouseMove}
        onMouseLeave={handleViewportMouseLeave}
      >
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
            const slideScale = inlineScales[index] ?? 1;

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
                <TransformWrapper
                  ref={(instance) => {
                    inlineZoomRefs.current[index] = instance;
                  }}
                  minScale={1}
                  maxScale={3.5}
                  initialScale={1}
                  centerOnInit
                  doubleClick={{ mode: "toggle", step: 2.2 }}
                  panning={{
                    disabled: slideScale <= 1.02,
                    velocityDisabled: false,
                  }}
                  wheel={{ disabled: true }}
                  onTransform={(_ref, state) => {
                    setInlineScales((prev) =>
                      prev[index] === state.scale
                        ? prev
                        : { ...prev, [index]: state.scale }
                    );
                  }}
                >
                  <TransformComponent
                    wrapperClass="thrisus-pdp-inline-zoom-wrap"
                    contentClass="thrisus-pdp-inline-zoom-content"
                  >
                    <Image
                      src={displayUrl}
                      alt={slide.alt}
                      fill
                      priority={index === 0}
                      loading={index === 0 ? undefined : "eager"}
                      unoptimized={isLocal}
                      sizes="(max-width: 767px) 100vw, 52vw"
                      className="thrisus-product-card__img"
                      draggable={false}
                      onError={() =>
                        setFailedIds((prev) => ({ ...prev, [slide.id]: true }))
                      }
                    />
                  </TransformComponent>
                </TransformWrapper>
              </div>
            );
          })}
        </div>

        {badgeText && activeSlide.kind !== "video" ? (
          <span className="thrisus-product-card__tag">{badgeText}</span>
        ) : null}

        {activeInlineScale > 1.05 ? (
          <button
            type="button"
            className="thrisus-pdp-gallery__pill-btn thrisus-pdp-gallery__reset-pill"
            onClick={() => inlineZoomRefs.current[activeIndex]?.resetTransform(220)}
            data-testid="pdp-inline-zoom-reset"
          >
            Reset 1×
          </button>
        ) : null}

        {hoverLens.active && activeSlide.kind !== "video" && activeInlineScale <= 1.02 ? (
          <div
            className="thrisus-pdp-hover-lens"
            aria-hidden="true"
            data-testid="pdp-hover-lens"
            style={{
              left: `${hoverLens.xPct}%`,
              top: `${hoverLens.yPct}%`,
            }}
          />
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

        {hoverLens.active && activeSlide.kind !== "video" && activeInlineScale <= 1.02 ? (
          <div
            className="thrisus-pdp-hover-flyout"
            aria-hidden="true"
            data-testid="pdp-hover-flyout"
            style={{
              backgroundImage: `url("${activeModalUrl}")`,
              backgroundPosition: `${hoverLens.xPct}% ${hoverLens.yPct}%`,
            }}
          >
            <span className="thrisus-pdp-hover-flyout__badge">2.8× Craft View</span>
          </div>
        ) : null}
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
                Pinch or double-tap to zoom ({modalScale.toFixed(1)}×)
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
            className={`thrisus-amazon-zoom-modal__stage${
              modalScale > 1.02 ? " thrisus-amazon-zoom-modal__stage--pannable" : ""
            }`}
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
              <TransformWrapper
                ref={modalZoomRef}
                key={activeSlide.id}
                minScale={1}
                maxScale={4}
                initialScale={1}
                centerOnInit
                doubleClick={{ mode: "toggle", step: 2.5 }}
                wheel={{ step: 0.25 }}
                panning={{ velocityDisabled: false }}
                onTransform={(_ref, state) => setModalScale(state.scale)}
              >
                <TransformComponent
                  wrapperClass="thrisus-amazon-zoom-wrapper"
                  contentClass="thrisus-amazon-zoom-content"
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
                </TransformComponent>
              </TransformWrapper>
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
                      Math.abs(modalScale - lvl) < 0.25
                        ? " thrisus-pdp-zoom-btn--active"
                        : ""
                    }`}
                    onClick={() => {
                      if (lvl <= 1) {
                        modalZoomRef.current?.resetTransform(220);
                      } else {
                        modalZoomRef.current?.centerView(lvl, 220);
                      }
                    }}
                    data-testid={`pdp-zoom-level-${String(lvl).replace(".", "_")}x`}
                  >
                    {lvl}×
                  </button>
                ))}
                <button
                  type="button"
                  className="thrisus-pdp-zoom-btn"
                  onClick={() => modalZoomRef.current?.resetTransform(220)}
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
        cutoutImageUrl={cutoutImageUrl}
        categorySlug={categorySlug}
        pricePaise={pricePaise}
        inStock={inStock}
        onAddToBag={onAddToBag}
      />
    </section>
  );
}
