"use client";

import { useEffect, useRef, useState } from "react";
import { CloseIcon } from "@/components/ui/icons";
import { useDialogFocusTrap } from "@/components/layout/useDialogFocusTrap";
import {
  getTranslation,
  LANGUAGE_OPTIONS,
  type SupportedLanguage,
} from "@/lib/i18n/translations";

export interface LanguageSelectorModalProps {
  open: boolean;
  currentLanguage: SupportedLanguage;
  onClose: () => void;
  onApply: (language: SupportedLanguage) => void;
}

/**
 * Bottom-sheet modal matching the reference "Choose your language" UI,
 * offering English, Tamil, Hindi, Telugu, Malayalam, and Kannada display options.
 */
export function LanguageSelectorModal({
  open,
  currentLanguage,
  onClose,
  onApply,
}: LanguageSelectorModalProps) {
  const [draftLanguage, setDraftLanguage] =
    useState<SupportedLanguage>(currentLanguage);
  const sheetRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (open) {
      // Sync pending selection each time modal opens.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setDraftLanguage(currentLanguage);
    }
  }, [open, currentLanguage]);

  useDialogFocusTrap(open, sheetRef, closeBtnRef, onClose);

  if (!open) {
    return null;
  }

  const modalCopy = getTranslation(draftLanguage).modal;

  return (
    <div
      className="thrisus-lang-backdrop"
      data-testid="language-selector-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        ref={sheetRef}
        className="thrisus-lang-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="thrisus-lang-modal-title"
        data-testid="language-selector-modal"
      >
        <div className="thrisus-lang-sheet__handle" aria-hidden="true" />

        <div className="thrisus-lang-sheet__header">
          <div>
            <h3 id="thrisus-lang-modal-title" className="thrisus-lang-sheet__title">
              {modalCopy.title}
            </h3>
            <p className="thrisus-lang-sheet__subtitle">{modalCopy.subtitle}</p>
          </div>

          <button
            ref={closeBtnRef}
            type="button"
            className="thrisus-lang-sheet__close"
            aria-label={modalCopy.closeLabel}
            onClick={onClose}
            data-testid="language-selector-close"
          >
            <CloseIcon width={18} height={18} />
          </button>
        </div>

        <div
          className="thrisus-lang-sheet__options"
          role="radiogroup"
          aria-label={modalCopy.title}
        >
          {LANGUAGE_OPTIONS.map((option) => {
            const isSelected = draftLanguage === option.code;
            return (
              <button
                key={option.code}
                type="button"
                role="radio"
                aria-checked={isSelected}
                onClick={() => setDraftLanguage(option.code)}
                className={`thrisus-lang-option${
                  isSelected ? " thrisus-lang-option--active" : ""
                }`}
                data-testid={`language-option-${option.code}`}
              >
                <span className="thrisus-lang-option__left">
                  <span className="thrisus-lang-option__badge" aria-hidden="true">
                    {option.shortCode}
                  </span>
                  <span className="thrisus-lang-option__labels">
                    <span className="thrisus-lang-option__native">
                      {option.nativeLabel}
                    </span>
                    <span className="thrisus-lang-option__english">
                      {option.englishLabel}
                    </span>
                  </span>
                </span>

                <span
                  className={`thrisus-lang-option__radio${
                    isSelected ? " thrisus-lang-option__radio--checked" : ""
                  }`}
                  aria-hidden="true"
                >
                  {isSelected ? (
                    <svg
                      width="13"
                      height="13"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="3"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M20 6 9 17l-5-5" />
                    </svg>
                  ) : null}
                </span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          className="thrisus-lang-sheet__apply"
          onClick={() => onApply(draftLanguage)}
          data-testid="language-selector-apply"
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M20 6 9 17l-5-5" />
          </svg>
          <span>{modalCopy.apply}</span>
        </button>
      </div>
    </div>
  );
}
