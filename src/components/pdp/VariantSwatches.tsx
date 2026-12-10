"use client";

import { getSwatchHex } from "@/components/catalog/formatters";
import type { PublicProductVariantDTO } from "@/lib/catalog/types";

export interface VariantSwatchesProps {
  variants: readonly PublicProductVariantDTO[];
  selectedVariantId: string | null;
  onSelectVariant: (variantId: string) => void;
}

/**
 * Tap-friendly circular finish & size variant swatches bound directly to
 * published `PublicProductVariantDTO[]` entries from T1.1.
 */
export function VariantSwatches({
  variants,
  selectedVariantId,
  onSelectVariant,
}: VariantSwatchesProps) {
  if (variants.length === 0) {
    return null;
  }

  const selected =
    variants.find((v) => v.id === selectedVariantId) ?? variants[0]!;

  return (
    <section
      className="thrisus-pdp-section thrisus-pdp-card"
      aria-labelledby="pdp-variant-heading"
      data-testid="pdp-variant-swatches"
    >
      <div className="thrisus-pdp-variant__header">
        <h2 id="pdp-variant-heading" className="thrisus-pdp-section__label">
          Finish &amp; Size
        </h2>
        <span className="thrisus-pdp-variant__selected-label">
          {[selected.colorLabel, selected.sizeLabel].filter(Boolean).join(" • ")}
        </span>
      </div>

      <div className="thrisus-pdp-variant__list">
        {variants.map((variant) => {
          const isSelected = variant.id === selected.id;
          const swatchColor = getSwatchHex(variant.colorLabel);
          const optionLabel = [variant.colorLabel, variant.sizeLabel]
            .filter(Boolean)
            .join(" — ");

          return (
            <button
              key={variant.id}
              type="button"
              aria-pressed={isSelected}
              onClick={() => onSelectVariant(variant.id)}
              className={`thrisus-pdp-swatch-btn${
                isSelected ? " thrisus-pdp-swatch-btn--selected" : ""
              }${!variant.inStock ? " thrisus-pdp-swatch-btn--oos" : ""}`}
              data-testid={`variant-swatch-${variant.sku}`}
            >
              <span
                className="thrisus-pdp-swatch-btn__dot"
                style={{ backgroundColor: swatchColor }}
                aria-hidden="true"
              />
              <span className="thrisus-pdp-swatch-btn__text">
                {optionLabel || variant.sku}
              </span>
              {!variant.inStock ? (
                <span className="thrisus-pdp-swatch-btn__tag">Out</span>
              ) : null}
            </button>
          );
        })}
      </div>
    </section>
  );
}
