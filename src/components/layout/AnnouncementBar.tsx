"use client";

import { Container } from "@/components/ui/Container";
import { useLanguage } from "@/components/layout/LanguageContext";

export interface AnnouncementBarProps {
  message?: string;
}

/**
 * Top announcement bar in Royal Plum (#3B1A5A) with centered uppercase copy
 * and interactive language selector pill matching the reference storefront.
 */
export function AnnouncementBar({ message }: AnnouncementBarProps) {
  const { languageOption, t, isModalOpen, openModal } = useLanguage();
  const displayMessage = message ?? t.announcement.text;

  return (
    <div className="thrisus-announcement" role="region" aria-label="Store announcements">
      <Container className="thrisus-announcement__inner">
        <p className="thrisus-announcement__text">
          <span>{displayMessage}</span>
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
