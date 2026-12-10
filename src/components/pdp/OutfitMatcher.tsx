"use client";

import { useState } from "react";

export interface FabricTone {
  id: string;
  label: string;
  hex: string;
  inkColor: string;
}

const FABRIC_TONES: readonly FabricTone[] = [
  { id: "emerald", label: "Emerald Green", hex: "#0F5132", inkColor: "#FCFBF9" },
  { id: "rani", label: "Rani Pink", hex: "#B81D65", inkColor: "#FCFBF9" },
  { id: "ivory", label: "Ivory", hex: "#F7F1E3", inkColor: "#2D0E45" },
  { id: "black", label: "Black", hex: "#1B191E", inkColor: "#FCFBF9" },
  { id: "navy", label: "Navy", hex: "#162447", inkColor: "#FCFBF9" },
  { id: "wine", label: "Wine", hex: "#5C162E", inkColor: "#FCFBF9" },
] as const;

export interface OutfitMatcherProps {
  productTitle: string;
}

/**
 * Interactive 6-tone fabric color matcher allowing shoppers to preview how
 * the jewelry silhouette contrasts against traditional bridal/festive palettes.
 */
export function OutfitMatcher({ productTitle }: OutfitMatcherProps) {
  const [selectedId, setSelectedId] = useState<string>(FABRIC_TONES[0]!.id);
  const activeTone =
    FABRIC_TONES.find((tone) => tone.id === selectedId) ?? FABRIC_TONES[0]!;

  return (
    <section
      className="thrisus-pdp-section thrisus-pdp-card"
      aria-labelledby="pdp-outfit-matcher-heading"
      data-testid="pdp-outfit-matcher"
    >
      <div className="thrisus-pdp-variant__header">
        <h2 id="pdp-outfit-matcher-heading" className="thrisus-pdp-section__label">
          Outfit Color Matcher
        </h2>
        <span
          className="thrisus-pdp-variant__selected-label"
          data-testid="outfit-selected-label"
        >
          {activeTone.label}
        </span>
      </div>

      <div
        className="thrisus-pdp-matcher__stage"
        style={{
          backgroundColor: activeTone.hex,
          color: activeTone.inkColor,
        }}
        data-testid="outfit-matcher-stage"
      >
        <svg
          width="54"
          height="54"
          viewBox="0 0 80 80"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M18 22C26 44 33 52 40 52C47 52 54 44 62 22"
            stroke="#C6A365"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <circle cx="40" cy="58" r="6.5" stroke="#C6A365" strokeWidth="2.5" />
          <circle cx="40" cy="58" r="2.5" fill="#C6A365" />
        </svg>
        <p className="thrisus-pdp-matcher__caption">
          Previewing {productTitle} over{" "}
          <strong>{activeTone.label}</strong> silk drape
        </p>
      </div>

      <div className="thrisus-pdp-matcher__swatches" role="group" aria-label="Select outfit fabric tone">
        {FABRIC_TONES.map((tone) => {
          const isSelected = tone.id === activeTone.id;
          return (
            <button
              key={tone.id}
              type="button"
              aria-label={`Match with ${tone.label}`}
              aria-pressed={isSelected}
              onClick={() => setSelectedId(tone.id)}
              className={`thrisus-pdp-tone-btn${
                isSelected ? " thrisus-pdp-tone-btn--selected" : ""
              }`}
              data-testid={`outfit-tone-${tone.id}`}
            >
              <span
                className="thrisus-pdp-tone-btn__circle"
                style={{ backgroundColor: tone.hex }}
                aria-hidden="true"
              />
            </button>
          );
        })}
      </div>
    </section>
  );
}
