"use client";

import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { useDialogFocusTrap } from "@/components/layout/useDialogFocusTrap";
import { IconButton } from "@/components/ui/IconButton";
import { CloseIcon } from "@/components/ui/icons";
import { resolveTryOnCutoutSource } from "@/lib/catalog/cutout-contract";
import { getTransparentJewelryCutout } from "@/lib/catalog/jewelry-cutout";
import { clampTryOnOverlay } from "@/lib/catalog/tryon-overlay";

export type TryOnLightingMode = "daylight" | "candlelight" | "mandap";
export type TryOnBackdropMode = "model" | "camera" | "selfie";

const BRIDAL_MODEL_PORTRAIT = "/images/thrisus/hero-bridal-editorial.jpg";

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
}

export function VirtualTryOnModal({
  open,
  onClose,
  productTitle,
  productImageUrl,
  cutoutImageUrl = null,
}: VirtualTryOnModalProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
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
  const [scalePct, setScalePct] = useState<number>(92);
  const [offsetX, setOffsetX] = useState<number>(0);
  const [offsetY, setOffsetY] = useState<number>(8);
  const [capturedUrl, setCapturedUrl] = useState<string | null>(null);

  useDialogFocusTrap(open, dialogRef, closeBtnRef, onClose);

  // Use pre-extracted admin cutout when available; otherwise fall back to client keying
  useEffect(() => {
    if (!open) return;
    if (resolvedCutoutSource.isPreExtracted) {
      return;
    }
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

  const activeCutoutUrl = resolvedCutoutSource.isPreExtracted
    ? resolvedCutoutSource.sourceUrl
    : cutoutUrl;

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

  const handleOverlayPointerDown = (event: ReactPointerEvent<HTMLImageElement>) => {
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      originX: offsetX,
      originY: offsetY,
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
    setOffsetX(Math.max(-35, Math.min(35, Math.round(drag.originX + dxPct))));
    const clamped = clampTryOnOverlay({
      scalePct,
      offsetY: drag.originY + dyPct,
      tiltDeg: 0,
    });
    setOffsetY(clamped.offsetY);
  };

  const handleOverlayPointerUp = (event: ReactPointerEvent<HTMLImageElement>) => {
    if (dragRef.current?.pointerId === event.pointerId) {
      dragRef.current = null;
    }
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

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
      ctx.drawImage(videoRef.current, 0, 0, width, height);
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
      const drawW = width * 0.44 * (scalePct / 100);
      const drawH = drawW * (jewelryImg.height / Math.max(1, jewelryImg.width));
      const cx = width * (0.5 + offsetX / 100);
      const cy = height * (0.5 + offsetY / 100);
      ctx.drawImage(jewelryImg, cx - drawW / 2, cy - drawH / 2, drawW, drawH);
    }

    try {
      setCapturedUrl(canvas.toDataURL("image/png"));
    } catch {
      setCapturedUrl(activeCutoutUrl);
    }
  };

  const activeLighting = LIGHTING_FILTERS[lighting];
  const whatsappText = encodeURIComponent(
    `Look how ${productTitle} looks on me from THRISUS Royal Adornments!`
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
              Drag jewellery directly to position • {productTitle}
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
              className="thrisus-tryon-stage__media"
              style={{ filter: activeLighting.cssFilter }}
            />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={backdropMode === "selfie" && selfieUrl ? selfieUrl : BRIDAL_MODEL_PORTRAIT}
              alt={
                backdropMode === "selfie" && selfieUrl
                  ? "Uploaded selfie preview"
                  : "Bridal model try-on preview"
              }
              className="thrisus-tryon-stage__media thrisus-tryon-stage__media--portrait"
              style={{ filter: activeLighting.cssFilter }}
              draggable={false}
            />
          )}

          <div
            className="thrisus-tryon-stage__tint"
            style={{ backgroundColor: activeLighting.tint }}
            aria-hidden="true"
          />

          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={activeCutoutUrl}
            alt={`${productTitle} transparent cutout`}
            className="thrisus-tryon-overlay-piece thrisus-tryon-overlay-piece--draggable"
            style={{
              left: `${50 + offsetX}%`,
              top: `${50 + offsetY}%`,
              transform: `translate(-50%, -50%) scale(${scalePct / 100})`,
            }}
            draggable={false}
            onPointerDown={handleOverlayPointerDown}
            onPointerMove={handleOverlayPointerMove}
            onPointerUp={handleOverlayPointerUp}
            onPointerCancel={handleOverlayPointerUp}
            data-testid="virtual-tryon-cutout"
          />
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
                  offsetY,
                  tiltDeg: 0,
                });
                setScalePct(clamped.scalePct);
              }}
            />
          </label>

          <div className="thrisus-tryon-actions">
            <button
              type="button"
              className="thrisus-tryon-upload-btn"
              onClick={() => {
                setOffsetX(0);
                setOffsetY(8);
                setScalePct(92);
              }}
            >
              Reset Position
            </button>
            <button
              type="button"
              className="thrisus-tryon-capture-btn"
              onClick={handleCaptureLook}
              data-testid="virtual-tryon-capture"
            >
              Capture &amp; Share Look
            </button>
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
