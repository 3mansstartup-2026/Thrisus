"use client";

import Link from "next/link";
import { useState } from "react";
import { IconButton } from "@/components/ui/IconButton";
import { CrownCrestIcon, HeartIcon } from "@/components/ui/icons";

export interface PdpTopBarProps {
  backHref: string;
  productTitle: string;
}

/**
 * Minimal sticky PDP top bar: Back link (←), centered THRISUS Champagne Gold
 * crest wordmark, Wishlist toggle, and Share action (>= 44x44 CSS px targets).
 */
export function PdpTopBar({ backHref, productTitle }: PdpTopBarProps) {
  const [wishlisted, setWishlisted] = useState(false);
  const [shareMessage, setShareMessage] = useState("");

  const handleShare = async () => {
    const shareUrl = window.location.href;
    try {
      if (typeof navigator.share === "function") {
        await navigator.share({ title: productTitle, url: shareUrl });
        setShareMessage("Product link shared.");
        return;
      }
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
        setShareMessage("Link copied to clipboard.");
        return;
      }
    } catch {
      // User cancelled or clipboard unavailable; fall back silently
    }
    setShareMessage("Share ready from your browser address bar.");
  };

  return (
    <header className="thrisus-header thrisus-pdp-topbar" data-testid="pdp-top-bar">
      <div className="thrisus-container thrisus-pdp-topbar__row">
        <IconButton
          href={backHref}
          aria-label="Back to collection"
          data-testid="pdp-back-link"
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M19 12H5" />
            <path d="m12 19-7-7 7-7" />
          </svg>
        </IconButton>

        <Link
          href="/"
          className="thrisus-brand-link"
          aria-label="THRISUS Royal Adornments — Home"
        >
          <span className="thrisus-brand-crest" aria-hidden="true">
            <CrownCrestIcon />
          </span>
          <span className="thrisus-brand-text">
            <span className="thrisus-brand-wordmark">THRISUS</span>
            <span className="thrisus-brand-submark">Royal Adornments</span>
          </span>
        </Link>

        <div className="thrisus-header__group thrisus-header__group--right">
          <IconButton
            aria-label={wishlisted ? "Remove from wishlist" : "Save to wishlist"}
            aria-pressed={wishlisted}
            onClick={() => setWishlisted((prev) => !prev)}
            data-testid="pdp-wishlist-toggle"
          >
            <HeartIcon
              style={
                wishlisted
                  ? { fill: "var(--thrisus-brand-plum)", color: "var(--thrisus-brand-plum)" }
                  : undefined
              }
            />
          </IconButton>

          <IconButton
            aria-label="Share product link"
            onClick={handleShare}
            data-testid="pdp-share-button"
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <circle cx="18" cy="5" r="3" />
              <circle cx="6" cy="12" r="3" />
              <circle cx="18" cy="19" r="3" />
              <path d="m8.6 13.5 6.8 4" />
              <path d="m15.4 6.5-6.8 4" />
            </svg>
          </IconButton>
        </div>
      </div>
      <div className="thrisus-sr-only" aria-live="polite" role="status">
        {shareMessage}
      </div>
    </header>
  );
}
