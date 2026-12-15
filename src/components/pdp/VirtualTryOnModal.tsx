"use client";

import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { useDialogFocusTrap } from "@/components/layout/useDialogFocusTrap";
import { IconButton } from "@/components/ui/IconButton";
import { CloseIcon } from "@/components/ui/icons";
import {
  clampTryOnOverlay,
  type TryOnOverlayState,
} from "@/lib/catalog/tryon-overlay";

export type TryOnLightingMode = "daylight" | "candlelight" | "mandap";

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
}

export function VirtualTryOnModal({
  open,
  onClose,
  productTitle,
  productImageUrl,
}: VirtualTryOnModalProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [cameraState, setCameraState] = useState<
    "requesting" | "live" | "fallback"
  >("requesting");
  const [selfieUrl, setSelfieUrl] = useState<string | null>(null);
  const [lighting, setLighting] = useState<TryOnLightingMode>("daylight");
  const [overlay, setOverlay] = useState<TryOnOverlayState>(() =>
    clampTryOnOverlay({ scalePct: 100, offsetY: 12, tiltDeg: 0 })
  );
  const [capturedUrl, setCapturedUrl] = useState<string | null>(null);

  useDialogFocusTrap(open, dialogRef, closeBtnRef, onClose);

  const hasGetUserMedia =
    typeof navigator !== "undefined" &&
    Boolean(navigator.mediaDevices?.getUserMedia);

  useEffect(() => {
    if (!open) {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
      return;
    }

    if (!hasGetUserMedia) {
      return;
    }

    let cancelled = false;
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: "user" }, audio: false })
      .then((stream) => {
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play().catch(() => {});
        }
        setCameraState("live");
      })
      .catch(() => {
        if (!cancelled) {
          setCameraState("fallback");
        }
      });

    return () => {
      cancelled = true;
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };
  }, [open, hasGetUserMedia]);

  const effectiveCameraState = hasGetUserMedia ? cameraState : "fallback";

  useEffect(() => {
    return () => {
      if (selfieUrl) {
        URL.revokeObjectURL(selfieUrl);
      }
    };
  }, [selfieUrl]);

  if (!open) {
    return null;
  }

  const handleSelfieUpload = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (selfieUrl) {
      URL.revokeObjectURL(selfieUrl);
    }
    const nextUrl = URL.createObjectURL(file);
    setSelfieUrl(nextUrl);
    setCapturedUrl(null);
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
    if (effectiveCameraState === "live" && videoRef.current && videoRef.current.readyState >= 2) {
      ctx.drawImage(videoRef.current, 0, 0, width, height);
    } else if (selfieUrl) {
      const selfieImg = await new Promise<HTMLImageElement | null>((resolve) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => resolve(null);
        img.src = selfieUrl;
      });
      if (selfieImg) {
        ctx.drawImage(selfieImg, 0, 0, width, height);
      }
    }

    ctx.filter = "none";
    const jewelryImg = await new Promise<HTMLImageElement | null>((resolve) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = productImageUrl;
    });

    if (jewelryImg) {
      const drawW = width * 0.44 * (overlay.scalePct / 100);
      const drawH = drawW * (jewelryImg.height / Math.max(1, jewelryImg.width));
      const cx = width / 2;
      const cy = height * (0.55 + overlay.offsetY / 100);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate((overlay.tiltDeg * Math.PI) / 180);
      ctx.drawImage(jewelryImg, -drawW / 2, -drawH / 2, drawW, drawH);
      ctx.restore();
    }

    try {
      setCapturedUrl(canvas.toDataURL("image/png"));
    } catch {
      setCapturedUrl(productImageUrl);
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
            <p className="thrisus-tryon-subtitle">{productTitle}</p>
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

        <div className="thrisus-tryon-stage">
          {effectiveCameraState === "live" && !selfieUrl ? (
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="thrisus-tryon-stage__media"
              style={{ filter: activeLighting.cssFilter }}
            />
          ) : selfieUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={selfieUrl}
              alt="Uploaded selfie preview"
              className="thrisus-tryon-stage__media"
              style={{ filter: activeLighting.cssFilter }}
            />
          ) : (
            <div className="thrisus-tryon-stage__fallback" data-testid="virtual-tryon-fallback">
              <p className="thrisus-tryon-stage__fallback-title">
                {effectiveCameraState === "requesting"
                  ? "Connecting front camera..."
                  : "Camera unavailable — upload a selfie to try on"}
              </p>
              <button
                type="button"
                className="thrisus-tryon-upload-btn"
                onClick={() => fileInputRef.current?.click()}
                data-testid="virtual-tryon-upload-btn"
              >
                Upload Selfie Photo
              </button>
            </div>
          )}

          <div
            className="thrisus-tryon-stage__tint"
            style={{ backgroundColor: activeLighting.tint }}
            aria-hidden="true"
          />

          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={productImageUrl}
            alt={`${productTitle} virtual overlay`}
            className="thrisus-tryon-overlay-piece"
            style={{
              transform: `translate(-50%, calc(-50% + ${overlay.offsetY}%)) scale(${
                overlay.scalePct / 100
              }) rotate(${overlay.tiltDeg}deg)`,
            }}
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
            <span>Size ({overlay.scalePct}%)</span>
            <input
              type="range"
              min={60}
              max={150}
              value={overlay.scalePct}
              onChange={(e) =>
                setOverlay((prev) =>
                  clampTryOnOverlay({ ...prev, scalePct: Number(e.target.value) })
                )
              }
            />
          </label>

          <label className="thrisus-tryon-slider">
            <span>Drape Position</span>
            <input
              type="range"
              min={-30}
              max={40}
              value={overlay.offsetY}
              onChange={(e) =>
                setOverlay((prev) =>
                  clampTryOnOverlay({ ...prev, offsetY: Number(e.target.value) })
                )
              }
            />
          </label>

          <div className="thrisus-tryon-actions">
            <button
              type="button"
              className="thrisus-tryon-upload-btn"
              onClick={() => fileInputRef.current?.click()}
            >
              {selfieUrl ? "Change Selfie" : "Upload Selfie"}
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
