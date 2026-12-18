"use client";

import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { formatInrFromPaise } from "@/components/catalog/formatters";
import { useDialogFocusTrap } from "@/components/layout/useDialogFocusTrap";
import { IconButton } from "@/components/ui/IconButton";
import { CloseIcon } from "@/components/ui/icons";
import { resolveTryOnCutoutSource } from "@/lib/catalog/cutout-contract";
import { getTransparentJewelryCutout } from "@/lib/catalog/jewelry-cutout";
import { clampTryOnOverlay } from "@/lib/catalog/tryon-overlay";
import {
  detectImageAnatomicalLandmarks,
  detectVideoAnatomicalLandmarks,
} from "@/lib/pdp/mediapipe-tracker";
import {
  computeCategoryAnchorTransform,
  getDefaultAnchorForCategory,
  smoothPoseTransform,
  type CategoryAnchorTransform,
} from "@/lib/pdp/tryon-landmarks";

export type TryOnLightingMode = "daylight" | "candlelight" | "mandap";
export type TryOnBackdropMode = "model" | "camera" | "selfie";

const BRIDAL_MODEL_PORTRAIT = "/images/thrisus/tryon-model-portrait.jpg";

const LIGHTING_FILTERS: Record<
  TryOnLightingMode,
  { label: string; cssFilter: string; tint: string }
> = {
  daylight: {
    label: "Daylight",
    cssFilter: "brightness(1.04) contrast(1.02)",
    tint: "transparent",
  },
  candlelight: {
    label: "Candlelight",
    cssFilter: "sepia(0.18) saturate(1.12) brightness(0.98)",
    tint: "rgba(253, 209, 119, 0.14)",
  },
  mandap: {
    label: "Mandap Gold",
    cssFilter: "sepia(0.28) saturate(1.22) contrast(1.05)",
    tint: "rgba(198, 163, 101, 0.22)",
  },
};

export interface VirtualTryOnModalProps {
  open: boolean;
  onClose: () => void;
  productTitle: string;
  productImageUrl: string;
  cutoutImageUrl?: string | null;
  categorySlug?: string | null;
  pricePaise?: number | null;
  inStock?: boolean;
  onAddToBag?: () => void;
}

export function VirtualTryOnModal({
  open,
  onClose,
  productTitle,
  productImageUrl,
  cutoutImageUrl = null,
  categorySlug = null,
  pricePaise = null,
  inStock = true,
  onAddToBag,
}: VirtualTryOnModalProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const portraitImgRef = useRef<HTMLImageElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const anchorRef = useRef<CategoryAnchorTransform>(
    getDefaultAnchorForCategory(categorySlug)
  );
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  } | null>(null);

  const [backdropMode, setBackdropMode] = useState<TryOnBackdropMode>("model");
  const [cameraNotice, setCameraNotice] = useState<string | null>(null);
  const [selfieUrl, setSelfieUrl] = useState<string | null>(null);
  const resolvedCutoutSource = resolveTryOnCutoutSource({
    cutoutImageUrl,
    productImageUrl,
  });
  const [cutoutUrl, setCutoutUrl] = useState<string>(resolvedCutoutSource.sourceUrl);
  const [lighting, setLighting] = useState<TryOnLightingMode>("daylight");
  const [anchorTransform, setAnchorTransform] = useState<CategoryAnchorTransform>(() =>
    getDefaultAnchorForCategory(categorySlug)
  );
  const [aiTrackingState, setAiTrackingState] = useState<
    "ready" | "tracking" | "fallback"
  >("ready");
  const [scalePct, setScalePct] = useState<number>(100);
  const [manualOffsetX, setManualOffsetX] = useState<number>(0);
  const [manualOffsetY, setManualOffsetY] = useState<number>(0);
  const [isDraggingOverlay, setIsDraggingOverlay] = useState(false);
  const [addedFeedback, setAddedFeedback] = useState(false);
  const [capturedUrl, setCapturedUrl] = useState<string | null>(null);

  useDialogFocusTrap(open, dialogRef, closeBtnRef, onClose);

  // Use pre-extracted admin cutout when available; otherwise fall back to client keying
  useEffect(() => {
    if (!open || resolvedCutoutSource.isPreExtracted) return;
    let cancelled = false;
    void getTransparentJewelryCutout(productImageUrl).then((resolved) => {
      if (!cancelled) {
        setCutoutUrl(resolved);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [open, productImageUrl, resolvedCutoutSource.isPreExtracted]);

  // Real-time MediaPipe tracking in Live Camera mode
  useEffect(() => {
    if (!open || backdropMode !== "camera") return;
    let cancelled = false;
    let rafId = 0;
    let lastDetectTs = 0;

    const tick = (now: number) => {
      if (cancelled) return;
      const video = videoRef.current;
      if (video && video.readyState >= 2 && now - lastDetectTs >= 85) {
        lastDetectTs = now;
        void detectVideoAnatomicalLandmarks(video, now).then((landmarks) => {
          if (cancelled) return;
          if (landmarks) {
            const rawTransform = computeCategoryAnchorTransform({
              categorySlug,
              faceLandmarks: landmarks.faceLandmarks,
              poseLandmarks: landmarks.poseLandmarks,
              isMirrored: true,
            });
            const smoothed = smoothPoseTransform(anchorRef.current, rawTransform, 0.28);
            anchorRef.current = smoothed;
            setAnchorTransform(smoothed);
            setAiTrackingState("tracking");
          }
        });
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
    };
  }, [open, backdropMode, categorySlug]);

  // Stop any live camera tracks when modal closes or switches away from camera
  useEffect(() => {
    if (open && backdropMode === "camera") return;
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  }, [open, backdropMode]);

  useEffect(() => {
    return () => {
      if (selfieUrl) {
        URL.revokeObjectURL(selfieUrl);
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };
  }, [selfieUrl]);

  if (!open) {
    return null;
  }

  const activeCutoutUrl = resolvedCutoutSource.isPreExtracted
    ? resolvedCutoutSource.sourceUrl
    : cutoutUrl;

  const runSingleImageTracking = (imgEl: HTMLImageElement) => {
    void detectImageAnatomicalLandmarks(imgEl).then((landmarks) => {
      if (landmarks) {
        const nextTransform = computeCategoryAnchorTransform({
          categorySlug,
          faceLandmarks: landmarks.faceLandmarks,
          poseLandmarks: landmarks.poseLandmarks,
          isMirrored: false,
        });
        anchorRef.current = nextTransform;
        setAnchorTransform(nextTransform);
        setAiTrackingState("tracking");
      } else {
        setAiTrackingState("fallback");
      }
    });
  };

  const handleEnableCamera = () => {
    setCameraNotice(null);
    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia
    ) {
      setCameraNotice("Live camera is unavailable here — showing Bridal Model Preview.");
      setBackdropMode("model");
      return;
    }

    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: "user" }, audio: false })
      .then((stream) => {
        streamRef.current = stream;
        setBackdropMode("camera");
        requestAnimationFrame(() => {
          if (videoRef.current) {
            videoRef.current.srcObject = stream;
            void videoRef.current.play().catch(() => {});
          }
        });
      })
      .catch(() => {
        setCameraNotice("Camera permission declined — showing Bridal Model Preview.");
        setBackdropMode("model");
      });
  };

  const handleSelfieUpload = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (selfieUrl) {
      URL.revokeObjectURL(selfieUrl);
    }
    const nextUrl = URL.createObjectURL(file);
    setSelfieUrl(nextUrl);
    setBackdropMode("selfie");
    setCameraNotice(null);
    setCapturedUrl(null);
  };

  const handleResetFit = () => {
    setManualOffsetX(0);
    setManualOffsetY(0);
    setScalePct(100);
    if (backdropMode !== "camera" && portraitImgRef.current?.complete) {
      runSingleImageTracking(portraitImgRef.current);
    } else {
      const def = getDefaultAnchorForCategory(categorySlug);
      anchorRef.current = def;
      setAnchorTransform(def);
    }
  };

  const handleOverlayPointerDown = (event: ReactPointerEvent<HTMLImageElement>) => {
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    setIsDraggingOverlay(true);
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      originX: manualOffsetX,
      originY: manualOffsetY,
    };
  };

  const handleOverlayPointerMove = (event: ReactPointerEvent<HTMLImageElement>) => {
    const drag = dragRef.current;
    const stage = stageRef.current;
    if (!drag || drag.pointerId !== event.pointerId || !stage) return;
    const rect = stage.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const dxPct = ((event.clientX - drag.startX) / rect.width) * 100;
    const dyPct = ((event.clientY - drag.startY) / rect.height) * 100;
    setManualOffsetX(Math.max(-35, Math.min(35, Math.round(drag.originX + dxPct))));
    const clamped = clampTryOnOverlay({
      scalePct,
      offsetY: drag.originY + dyPct,
      tiltDeg: 0,
    });
    setManualOffsetY(clamped.offsetY);
  };

  const handleOverlayPointerUp = (event: ReactPointerEvent<HTMLImageElement>) => {
    if (dragRef.current?.pointerId === event.pointerId) {
      dragRef.current = null;
      setIsDraggingOverlay(false);
    }
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const effectiveScale = (anchorTransform.scaleMultiplier * scalePct) / 100;
  const isEarringsMode =
    (categorySlug ?? "").toLowerCase() === "earrings" &&
    anchorTransform.leftEar !== null &&
    anchorTransform.rightEar !== null;

  const handleCaptureLook = async () => {
    const canvas = document.createElement("canvas");
    const width = 540;
    const height = 675;
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.fillStyle = "#2D0E45";
    ctx.fillRect(0, 0, width, height);

    ctx.filter = LIGHTING_FILTERS[lighting].cssFilter;
    if (backdropMode === "camera" && videoRef.current && videoRef.current.readyState >= 2) {
      ctx.save();
      ctx.translate(width, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(videoRef.current, 0, 0, width, height);
      ctx.restore();
    } else {
      const bgSrc =
        backdropMode === "selfie" && selfieUrl ? selfieUrl : BRIDAL_MODEL_PORTRAIT;
      const bgImg = await new Promise<HTMLImageElement | null>((resolve) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => resolve(null);
        img.src = bgSrc;
      });
      if (bgImg) {
        ctx.drawImage(bgImg, 0, 0, width, height);
      }
    }

    ctx.filter = "none";
    const jewelryImg = await new Promise<HTMLImageElement | null>((resolve) => {
      const img = new Image();
      if (!activeCutoutUrl.startsWith("/") && !activeCutoutUrl.startsWith("data:")) {
        img.crossOrigin = "anonymous";
      }
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = activeCutoutUrl;
    });

    if (jewelryImg) {
      ctx.shadowColor = "rgba(28, 12, 8, 0.34)";
      ctx.shadowBlur = 14;
      ctx.shadowOffsetY = 10;

      if (isEarringsMode && anchorTransform.leftEar && anchorTransform.rightEar) {
        const drawEar = (
          ear: { xPercent: number; yPercent: number; opacity: number },
          flipX: boolean
        ) => {
          const drawW = width * 0.16 * effectiveScale;
          const drawH = drawW * (jewelryImg.height / Math.max(1, jewelryImg.width));
          const cx = width * ((ear.xPercent + manualOffsetX) / 100);
          const cy = height * ((ear.yPercent + manualOffsetY) / 100);
          ctx.save();
          ctx.globalAlpha = ear.opacity;
          ctx.translate(cx, cy);
          ctx.rotate((anchorTransform.rotationDeg * Math.PI) / 180);
          if (flipX) ctx.scale(-1, 1);
          ctx.drawImage(jewelryImg, -drawW / 2, -drawH / 2, drawW, drawH);
          ctx.restore();
        };
        drawEar(anchorTransform.leftEar, false);
        drawEar(anchorTransform.rightEar, true);
      } else {
        const drawW = width * 0.44 * effectiveScale;
        const drawH = drawW * (jewelryImg.height / Math.max(1, jewelryImg.width));
        const cx = width * ((anchorTransform.xPercent + manualOffsetX) / 100);
        const cy = height * ((anchorTransform.yPercent + manualOffsetY) / 100);
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate((anchorTransform.rotationDeg * Math.PI) / 180);
        ctx.drawImage(jewelryImg, -drawW / 2, -drawH / 2, drawW, drawH);
        ctx.restore();
      }
    }

    // Subtle official THRISHU’S ORNAMENTS medallion crest watermark
    const crestImg = await new Promise<HTMLImageElement | null>((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = "/images/brand/thrishus-monogram-mark.png";
    });
    if (crestImg) {
      ctx.save();
      ctx.shadowColor = "transparent";
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
      const badgeRadius = 24;
      const cx = width - badgeRadius - 18;
      const cy = height - badgeRadius - 18;
      ctx.globalAlpha = 0.9;
      ctx.fillStyle = "#250045";
      ctx.beginPath();
      ctx.arc(cx, cy, badgeRadius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(253, 209, 119, 0.72)";
      ctx.lineWidth = 1.5;
      ctx.stroke();
      const iconSize = badgeRadius * 1.48;
      ctx.drawImage(crestImg, cx - iconSize / 2, cy - iconSize / 2, iconSize, iconSize);
      ctx.restore();
    }

    try {
      setCapturedUrl(canvas.toDataURL("image/png"));
    } catch {
      setCapturedUrl(activeCutoutUrl);
    }
  };

  const activeLighting = LIGHTING_FILTERS[lighting];
  const whatsappText = encodeURIComponent(
    `Look how ${productTitle} looks on me from THRISHU’S ORNAMENTS!`
  );

  return (
    <>
      <div
        className="thrisus-backdrop"
        aria-hidden="true"
        onClick={onClose}
        data-testid="virtual-tryon-backdrop"
      />
      <div
        ref={dialogRef}
        className="thrisus-pdp-modal thrisus-tryon-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="thrisus-tryon-title"
        data-testid="virtual-tryon-modal"
      >
        <div className="thrisus-pdp-modal__header">
          <div>
            <h2 id="thrisus-tryon-title" className="thrisus-pdp-modal__title">
              ✨ Virtual Try-On Mirror
            </h2>
            <p className="thrisus-tryon-subtitle">
              Drag jewellery directly to fine-tune • {productTitle}
            </p>
          </div>
          <IconButton
            ref={closeBtnRef}
            aria-label="Close virtual try-on mirror"
            onClick={onClose}
            data-testid="virtual-tryon-close"
          >
            <CloseIcon />
          </IconButton>
        </div>

        <div className="thrisus-tryon-mode-bar" role="group" aria-label="Try-on mode">
          <button
            type="button"
            className={`thrisus-tryon-lighting__btn${
              backdropMode === "model" ? " thrisus-tryon-lighting__btn--active" : ""
            }`}
            onClick={() => {
              setCameraNotice(null);
              setBackdropMode("model");
            }}
            data-testid="virtual-tryon-mode-model"
          >
            Model Preview
          </button>
          <button
            type="button"
            className={`thrisus-tryon-lighting__btn${
              backdropMode === "camera" ? " thrisus-tryon-lighting__btn--active" : ""
            }`}
            onClick={handleEnableCamera}
            data-testid="virtual-tryon-mode-camera"
          >
            Live Camera
          </button>
          <button
            type="button"
            className={`thrisus-tryon-lighting__btn${
              backdropMode === "selfie" ? " thrisus-tryon-lighting__btn--active" : ""
            }`}
            onClick={() => fileInputRef.current?.click()}
            data-testid="virtual-tryon-upload-btn"
          >
            Upload Selfie
          </button>
        </div>

        <div className="thrisus-tryon-status-row">
          <span className="thrisus-tryon-ai-pill" data-testid="virtual-tryon-ai-status">
            {aiTrackingState === "tracking"
              ? "✨ AI Auto-Fit Active"
              : "✨ Studio Smart Anchor"}
          </span>
          <button
            type="button"
            className="thrisus-tryon-reset-link"
            onClick={handleResetFit}
            data-testid="virtual-tryon-reset-fit"
          >
            Reset Fit
          </button>
        </div>

        {cameraNotice ? (
          <p className="thrisus-tryon-notice" role="status">
            {cameraNotice}
          </p>
        ) : null}

        <div ref={stageRef} className="thrisus-tryon-stage">
          {backdropMode === "camera" ? (
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="thrisus-tryon-stage__media thrisus-tryon-stage__media--mirrored"
              style={{ filter: activeLighting.cssFilter }}
            />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              ref={portraitImgRef}
              src={backdropMode === "selfie" && selfieUrl ? selfieUrl : BRIDAL_MODEL_PORTRAIT}
              alt={
                backdropMode === "selfie" && selfieUrl
                  ? "Uploaded selfie preview"
                  : "Bridal model try-on preview"
              }
              className="thrisus-tryon-stage__media thrisus-tryon-stage__media--portrait"
              style={{ filter: activeLighting.cssFilter }}
              draggable={false}
              onLoad={(e) => runSingleImageTracking(e.currentTarget)}
            />
          )}

          <div
            className="thrisus-tryon-stage__tint"
            style={{ backgroundColor: activeLighting.tint }}
            aria-hidden="true"
          />

          {isEarringsMode && anchorTransform.leftEar && anchorTransform.rightEar ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={activeCutoutUrl}
                alt={`${productTitle} left earring cutout`}
                className="thrisus-tryon-overlay-piece thrisus-tryon-overlay-piece--ear thrisus-tryon-overlay-piece--skin-shadow thrisus-tryon-overlay-piece--draggable"
                style={{
                  left: `${anchorTransform.leftEar.xPercent + manualOffsetX}%`,
                  top: `${anchorTransform.leftEar.yPercent + manualOffsetY}%`,
                  opacity: anchorTransform.leftEar.opacity,
                  transform: `translate(-50%, -50%) scale(${effectiveScale}) rotate(${anchorTransform.rotationDeg}deg)`,
                  transition: isDraggingOverlay
                    ? "none"
                    : "transform 90ms linear, left 90ms linear, top 90ms linear",
                }}
                draggable={false}
                onPointerDown={handleOverlayPointerDown}
                onPointerMove={handleOverlayPointerMove}
                onPointerUp={handleOverlayPointerUp}
                onPointerCancel={handleOverlayPointerUp}
                data-testid="virtual-tryon-cutout-left"
              />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={activeCutoutUrl}
                alt={`${productTitle} right earring cutout`}
                className="thrisus-tryon-overlay-piece thrisus-tryon-overlay-piece--ear thrisus-tryon-overlay-piece--skin-shadow thrisus-tryon-overlay-piece--draggable"
                style={{
                  left: `${anchorTransform.rightEar.xPercent + manualOffsetX}%`,
                  top: `${anchorTransform.rightEar.yPercent + manualOffsetY}%`,
                  opacity: anchorTransform.rightEar.opacity,
                  transform: `translate(-50%, -50%) scale(${effectiveScale}) scaleX(-1) rotate(${-anchorTransform.rotationDeg}deg)`,
                  transition: isDraggingOverlay
                    ? "none"
                    : "transform 90ms linear, left 90ms linear, top 90ms linear",
                }}
                draggable={false}
                onPointerDown={handleOverlayPointerDown}
                onPointerMove={handleOverlayPointerMove}
                onPointerUp={handleOverlayPointerUp}
                onPointerCancel={handleOverlayPointerUp}
                data-testid="virtual-tryon-cutout-right"
              />
            </>
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={activeCutoutUrl}
              alt={`${productTitle} transparent cutout`}
              className="thrisus-tryon-overlay-piece thrisus-tryon-overlay-piece--skin-shadow thrisus-tryon-overlay-piece--draggable"
              style={{
                left: `${anchorTransform.xPercent + manualOffsetX}%`,
                top: `${anchorTransform.yPercent + manualOffsetY}%`,
                transform: `translate(-50%, -50%) scale(${effectiveScale}) rotate(${anchorTransform.rotationDeg}deg)`,
                transition: isDraggingOverlay
                  ? "none"
                  : "transform 90ms linear, left 90ms linear, top 90ms linear",
              }}
              draggable={false}
              onPointerDown={handleOverlayPointerDown}
              onPointerMove={handleOverlayPointerMove}
              onPointerUp={handleOverlayPointerUp}
              onPointerCancel={handleOverlayPointerUp}
              data-testid="virtual-tryon-cutout"
            />
          )}
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="thrisus-sr-only"
          onChange={handleSelfieUpload}
          data-testid="virtual-tryon-file-input"
        />

        <div className="thrisus-tryon-controls">
          <div className="thrisus-tryon-lighting" role="group" aria-label="Studio lighting warmth">
            {(Object.keys(LIGHTING_FILTERS) as TryOnLightingMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                className={`thrisus-tryon-lighting__btn${
                  lighting === mode ? " thrisus-tryon-lighting__btn--active" : ""
                }`}
                onClick={() => setLighting(mode)}
              >
                {LIGHTING_FILTERS[mode].label}
              </button>
            ))}
          </div>

          <label className="thrisus-tryon-slider">
            <span>Size ({scalePct}%)</span>
            <input
              type="range"
              min={60}
              max={150}
              value={scalePct}
              onChange={(e) => {
                const clamped = clampTryOnOverlay({
                  scalePct: Number(e.target.value),
                  offsetY: manualOffsetY,
                  tiltDeg: 0,
                });
                setScalePct(clamped.scalePct);
              }}
            />
          </label>

          <div className="thrisus-tryon-bottom-bar">
            <button
              type="button"
              className="thrisus-tryon-upload-btn"
              onClick={handleCaptureLook}
              data-testid="virtual-tryon-capture"
            >
              Capture &amp; Share Look
            </button>
            {onAddToBag ? (
              <button
                type="button"
                disabled={!inStock}
                className="thrisus-tryon-capture-btn"
                onClick={() => {
                  onAddToBag();
                  setAddedFeedback(true);
                  window.setTimeout(() => setAddedFeedback(false), 1800);
                }}
                data-testid="virtual-tryon-add-to-bag"
              >
                {!inStock
                  ? "Out of Stock"
                  : addedFeedback
                  ? "Added to Bag ✓"
                  : pricePaise != null
                  ? `Add to Bag • ${formatInrFromPaise(pricePaise)}`
                  : "Add to Bag"}
              </button>
            ) : null}
          </div>

          {capturedUrl ? (
            <div className="thrisus-tryon-share-row" data-testid="virtual-tryon-share-row">
              <a
                href={capturedUrl}
                download="thrisus-tryon-look.png"
                className="thrisus-tryon-upload-btn"
              >
                Download Look
              </a>
              <a
                href={`https://wa.me/?text=${whatsappText}`}
                target="_blank"
                rel="noopener noreferrer"
                className="thrisus-tryon-capture-btn"
              >
                Share on WhatsApp
              </a>
            </div>
          ) : null}
        </div>
      </div>
    </>
  );
}
