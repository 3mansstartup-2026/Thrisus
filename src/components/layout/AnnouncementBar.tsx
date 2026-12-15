"use client";

import { useState } from "react";
import { Container } from "@/components/ui/Container";
import { useLanguage } from "@/components/layout/LanguageContext";

export interface AnnouncementBarProps {
  message?: string;
}

function extractCouponCode(text: string): string | null {
  const match = text.match(/USE CODE\s+([A-Z0-9_-]{3,20})/i);
  return match?.[1]?.toUpperCase() ?? null;
}

/**
 * Top announcement bar in Royal Plum (#3B1A5A) with clean mobile wrapping,
 * tap-to-copy active promo code pill, and language selector trigger.
 */
export function AnnouncementBar({ message }: AnnouncementBarProps) {
  const { languageOption, t, isModalOpen, openModal } = useLanguage();
  const [copied, setCopied] = useState(false);

  const displayMessage = message ?? t.announcement.text;
  const promoCode = extractCouponCode(displayMessage);

  async function handleCopyCode(code: string) {
    try {
      await navigator.clipboard.writeText(code);
    } catch {
      // Ignore clipboard permission denials in headless contexts
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  }

  return (
    <div className="thrisus-announcement" role="region" aria-label="Store announcements">
      <Container className="thrisus-announcement__inner">
        <p className="thrisus-announcement__text">
          <span>{displayMessage}</span>
          {promoCode ? (
            <button
              type="button"
              className="thrisus-announcement__code-pill"
              onClick={() => void handleCopyCode(promoCode)}
              aria-label={`Copy promo code ${promoCode}`}
              data-testid="announcement-copy-code"
            >
              {copied ? "Copied!" : `Copy ${promoCode}`}
            </button>
          ) : null}
        </p>
        <button
          type="button"
          className="thrisus-announcement__locale thrisus-announcement__locale-btn"
          title={t.announcement.changeLanguageLabel}
          aria-label={`${t.announcement.changeLanguageLabel} (${languageOption.nativeLabel})`}
          aria-expanded={isModalOpen}
          aria-haspopup="dialog"
          onClick={openModal}
          data-testid="announcement-language-trigger"
        >
          <span>{languageOption.shortCode}</span>
          <svg
            width="13"
            height="13"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="m6 9 6 6 6-6" />
          </svg>
        </button>
      </Container>
    </div>
  );
}
