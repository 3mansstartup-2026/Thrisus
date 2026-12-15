"use client";

import {
  computeDiscountPercent,
  formatInrFromPaise,
} from "@/components/catalog/formatters";

export interface StickyBuyBarProps {
  productTitle: string;
  pricePaise: number;
  mrpPaise: number;
  inStock: boolean;
  justAdded: boolean;
  buyingNow?: boolean;
  onAddToBag: () => void;
  onBuyNow?: () => void;
}

/**
 * Elevated sticky bottom buy bar on mobile (< 768px) transitioning seamlessly
 * to an inline buy panel on tablet/desktop (>= 768px).
 * Displays integer paise price + "inclusive of all taxes" and a >= 44px CTA.
 */
export function StickyBuyBar({
  productTitle,
  pricePaise,
  mrpPaise,
  inStock,
  justAdded,
  buyingNow = false,
  onAddToBag,
  onBuyNow,
}: StickyBuyBarProps) {
  const discountPct = computeDiscountPercent(mrpPaise, pricePaise);

  return (
    <div
      className="thrisus-pdp-buybar"
      role="region"
      aria-label="Purchase actions"
      data-testid="pdp-sticky-buy-bar"
    >
      <div className="thrisus-pdp-buybar__pricing">
        <div className="thrisus-pdp-buybar__price-row">
          <span
            className="thrisus-pdp-buybar__price thrisus-tabular"
            data-testid="pdp-live-price"
          >
            {formatInrFromPaise(pricePaise)}
          </span>
          {discountPct ? (
            <span className="thrisus-product-card__mrp thrisus-tabular">
              {formatInrFromPaise(mrpPaise)}
            </span>
          ) : null}
        </div>
        <span className="thrisus-pdp-buybar__tax">inclusive of all taxes</span>
      </div>

      <div className="thrisus-pdp-buybar__actions">
        <button
          type="button"
          disabled={!inStock}
          onClick={onAddToBag}
          aria-label={
            inStock
              ? `Add ${productTitle} to bag`
              : `${productTitle} is currently out of stock`
          }
          className="thrisus-pdp-buybar__cta thrisus-pdp-buybar__cta--outline"
          data-testid="pdp-add-to-bag"
        >
          {!inStock ? "OUT OF STOCK" : justAdded ? "ADDED ✓" : "ADD TO BAG"}
        </button>

        {inStock && onBuyNow ? (
          <button
            type="button"
            disabled={buyingNow}
            onClick={onBuyNow}
            aria-label={`Buy ${productTitle} now`}
            className="thrisus-pdp-buybar__cta"
            data-testid="pdp-buy-now"
          >
            {buyingNow ? "OPENING..." : "BUY NOW"}
          </button>
        ) : null}
      </div>
    </div>
  );
}
