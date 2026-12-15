"use client";

import { useState } from "react";
import { formatInrFromPaise } from "@/components/home/formatters";
import { SectionHeading } from "@/components/ui/SectionHeading";
import type { PublicOfferDTO } from "@/lib/catalog/types";

export interface OffersShowcaseStripProps {
  offers: readonly PublicOfferDTO[];
  compact?: boolean;
}

export function OffersShowcaseStrip({
  offers,
  compact = false,
}: OffersShowcaseStripProps) {
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  if (offers.length === 0) return null;

  async function handleCopy(code: string) {
    try {
      await navigator.clipboard.writeText(code);
    } catch {
      // Clipboard fallback in restricted contexts
    }
    setCopiedCode(code);
    window.setTimeout(() => {
      setCopiedCode((prev) => (prev === code ? null : prev));
    }, 1800);
  }

  return (
    <section
      className={
        compact
          ? "thrisus-home-section thrisus-home-section--compact"
          : "thrisus-home-section"
      }
      aria-labelledby="royal-offers-heading"
      data-testid="home-offers-showcase"
    >
      <SectionHeading
        id="royal-offers-heading"
        title="Royal Privileges & Active Offers"
        subtitle="Tap a code to copy and apply at Cart or Checkout"
      />

      <div className="thrisus-offers-grid">
        {offers.map((offer) => {
          const savingsLabel =
            offer.discountType === "percent"
              ? `${offer.discountValue}% OFF${
                  offer.maxDiscountPaise > 0
                    ? ` (Up to ${formatInrFromPaise(offer.maxDiscountPaise)})`
                    : ""
                }`
              : `FLAT ${formatInrFromPaise(offer.discountValue)} OFF`;

          const minOrderLabel =
            offer.minOrderPaise > 0
              ? `Min. order ${formatInrFromPaise(offer.minOrderPaise)}`
              : "No minimum order";

          const scopeLabel =
            offer.paymentScope === "PREPAID_ONLY"
              ? "Prepaid UPI / Cards"
              : offer.firstOrderOnly
              ? "First Order Only"
              : "All Payment Methods";

          const isCopied = copiedCode === offer.code;

          return (
            <article
              key={offer.code}
              className="thrisus-offer-card"
              data-testid={`offer-card-${offer.code}`}
            >
              <div className="thrisus-offer-card__top">
                <span className="thrisus-offer-card__badge">{savingsLabel}</span>
                <span className="thrisus-offer-card__scope">{scopeLabel}</span>
              </div>
              <h3 className="thrisus-offer-card__title">{offer.title}</h3>
              <p className="thrisus-offer-card__meta">{minOrderLabel}</p>
              <div className="thrisus-offer-card__footer">
                <code className="thrisus-offer-card__code">{offer.code}</code>
                <button
                  type="button"
                  className="thrisus-offer-card__copy"
                  onClick={() => void handleCopy(offer.code)}
                  aria-label={`Copy promo code ${offer.code}`}
                  data-testid={`copy-offer-${offer.code}`}
                >
                  {isCopied ? "Copied!" : "Copy Code"}
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
