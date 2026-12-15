"use client";

import Image from "next/image";
import { useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { useDialogFocusTrap } from "@/components/layout/useDialogFocusTrap";
import { VirtualTryOnModal } from "@/components/pdp/VirtualTryOnModal";
import { IconButton } from "@/components/ui/IconButton";
import { CloseIcon } from "@/components/ui/icons";
import { resolvePdpFallbackSlides } from "@/lib/catalog/fallback-media";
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
 * Full-width 4:5 swipeable media gallery with pagination dots,
 * "Sparkle Video" lookbook pill, and accessible keyboard zoom modal.
 * Falls back cleanly to curated THRISUS studio photography when DB images are empty.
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
  const returnTriggerRef = useRef<HTMLElement | null>(null);

  const [activeIndex, setActiveIndex] = useState(0);
  const [failedIds, setFailedIds] = useState<Record<string, boolean>>({});
  const [modalMode, setModalMode] = useState<"zoom" | "video" | null>(null);
  const [tryOnOpen, setTryOnOpen] = useState(false);
  const [loupeActive, setLoupeActive] = useState(false);
  const [loupeCoords, setLoupeCoords] = useState<{
    xPct: number;
    yPct: number;
    visible: boolean;
  }>({ xPct: 50, yPct: 50, visible: true });

  const updateLoupeFromPointer = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!loupeActive) return;
    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const xPct = Math.max(0, Math.min(100, ((event.clientX - rect.left) / rect.width) * 100));
    const yPct = Math.max(0, Math.min(100, ((event.clientY - rect.top) / rect.height) * 100));
    setLoupeCoords({ xPct, yPct, visible: true });
  };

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
    setModalMode(mode);
  };

  const scrollToSlide = (index: number) => {
    setActiveIndex(index);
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
      <div
        className="thrisus-pdp-gallery__viewport"
        onPointerEnter={updateLoupeFromPointer}
        onPointerMove={updateLoupeFromPointer}
        onPointerDown={updateLoupeFromPointer}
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

        {loupeActive && loupeCoords.visible ? (
          <div
            className="thrisus-pdp-loupe-lens"
            aria-hidden="true"
            data-testid="pdp-macro-loupe"
            style={{
              left: `${loupeCoords.xPct}%`,
              top: `${loupeCoords.yPct}%`,
              backgroundImage: `url("${activeModalUrl}")`,
              backgroundPosition: `${loupeCoords.xPct}% ${loupeCoords.yPct}%`,
            }}
          >
            <span className="thrisus-pdp-loupe-lens__badge">2.5×</span>
          </div>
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
            ✨ Try On Live
          </button>

          <button
            type="button"
            className={`thrisus-pdp-gallery__pill-btn${
              loupeActive ? " thrisus-pdp-gallery__pill-btn--active" : ""
            }`}
            aria-pressed={loupeActive}
            onClick={() => setLoupeActive((prev) => !prev)}
            data-testid="pdp-loupe-toggle"
          >
            🔍 2.5× Loupe
          </button>

          <button
            type="button"
            className="thrisus-pdp-gallery__pill-btn"
            onClick={() => openModal("video")}
            data-testid="pdp-sparkle-video-trigger"
          >
            ▶ 0:08 Sparkle Video
          </button>

          <button
            type="button"
            className="thrisus-pdp-gallery__pill-btn"
            aria-label="Zoom product image"
            onClick={() => openModal("zoom")}
            data-testid="pdp-zoom-trigger"
          >
            Zoom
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
                <div className="thrisus-pdp-modal__zoom-frame">
                  <Image
                    src={activeModalUrl}
                    alt={activeSlide.alt}
                    fill
                    unoptimized={activeModalUrl.startsWith("/images/thrisus/")}
                    sizes="92vw"
                    className="thrisus-product-card__img"
                  />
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
