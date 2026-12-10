"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { useDialogFocusTrap } from "@/components/layout/useDialogFocusTrap";
import { IconButton } from "@/components/ui/IconButton";
import { CloseIcon } from "@/components/ui/icons";
import type { PublicProductImageDTO } from "@/lib/catalog/types";

export interface MediaGalleryProps {
  title: string;
  categoryName: string | null;
  images: readonly PublicProductImageDTO[];
  badgeText: string | null;
}

interface GallerySlide {
  id: string;
  url: string | null;
  alt: string;
  caption: string;
}

/**
 * Full-width 4:5 swipeable media gallery with pagination dots,
 * "Sparkle Video" lookbook pill, and accessible keyboard zoom modal.
 */
export function MediaGallery({
  title,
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

  const slides: readonly GallerySlide[] =
    images.length > 0
      ? images.map((img, idx) => ({
          id: img.id,
          url: img.url,
          alt: img.altText,
          caption: `${title} — View ${idx + 1}`,
        }))
      : [
          {
            id: "slide-hero",
            url: null,
            alt: `${title} front silhouette`,
            caption: `${categoryName ?? "Heritage"} • Front Silhouette`,
          },
          {
            id: "slide-detail",
            url: null,
            alt: `${title} close-up craft detail`,
            caption: "Antique Finish & Stone Setting Detail",
          },
          {
            id: "slide-drape",
            url: null,
            alt: `${title} ceremony styling drape`,
            caption: "Ceremony Drape & Proportion Preview",
          },
        ];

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
            const showPhoto = Boolean(slide.url) && !failedIds[slide.id];
            return (
              <div key={slide.id} className="thrisus-pdp-gallery__slide">
                {showPhoto && slide.url ? (
                  <Image
                    src={slide.url}
                    alt={slide.alt}
                    fill
                    priority={index === 0}
                    sizes="(max-width: 767px) 100vw, 52vw"
                    className="thrisus-product-card__img"
                    onError={() =>
                      setFailedIds((prev) => ({ ...prev, [slide.id]: true }))
                    }
                  />
                ) : (
                  <div className="thrisus-pdp-gallery__placeholder">
                    <svg
                      viewBox="0 0 240 300"
                      fill="none"
                      xmlns="http://www.w3.org/2000/svg"
                      className="thrisus-pdp-gallery__svg"
                      aria-hidden="true"
                    >
                      <path
                        d="M28 272V120C28 69.19 69.19 28 120 28C170.81 28 212 69.19 212 120V272H28Z"
                        stroke="#C6A365"
                        strokeWidth="1.75"
                        strokeOpacity="0.65"
                      />
                      <path
                        d={
                          index === 1
                            ? "M76 116C90 156 106 172 120 172C134 172 150 156 164 116"
                            : "M64 106C84 158 104 182 120 182C136 182 156 158 176 106"
                        }
                        stroke="#2D0E45"
                        strokeWidth="3.5"
                        strokeLinecap="round"
                      />
                      <circle cx="120" cy="196" r="14" stroke="#C6A365" strokeWidth="2.5" />
                      <circle cx="120" cy="196" r="5" fill="#2D0E45" />
                    </svg>
                    <p className="thrisus-pdp-gallery__caption">{slide.caption}</p>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {badgeText ? (
          <span className="thrisus-product-card__tag">{badgeText}</span>
        ) : null}

        <div className="thrisus-pdp-gallery__overlays">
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
                    Short-form 9:16 sparkle clip placeholder for {title}. Motion
                    highlights showcase facet shimmer under warm ceremony lighting.
                  </p>
                </div>
              ) : (
                <div className="thrisus-pdp-modal__zoom-frame">
                  {activeSlide.url && !failedIds[activeSlide.id] ? (
                    <Image
                      src={activeSlide.url}
                      alt={activeSlide.alt}
                      fill
                      sizes="92vw"
                      className="thrisus-product-card__img"
                    />
                  ) : (
                    <p className="thrisus-pdp-gallery__caption">
                      High-resolution studio frame: {activeSlide.caption}
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>
        </>
      ) : null}
    </section>
  );
}
