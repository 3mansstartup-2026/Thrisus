"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import {
  computeDiscountPercent,
  formatInrFromPaise,
  formatProductBadgeLabel,
  getSwatchHex,
} from "@/components/catalog/formatters";
import type { PublicProductCardDTO } from "@/lib/catalog/types";

export interface CatalogProductCardProps {
  product: PublicProductCardDTO;
  priorityImage?: boolean;
}

/**
 * Mobile-first 4:5 portrait product card for THRISUS PLP and search results.
 * Displays soft lavender badge tags (#E9DDF4), color swatch dot, server-authoritative
 * INR paise pricing, and >= 44x44 CSS px action controls.
 */
export function CatalogProductCard({
  product,
  priorityImage = false,
}: CatalogProductCardProps) {
  const [imageFailed, setImageFailed] = useState(false);

  const badgeText = formatProductBadgeLabel(product.badgeLabel);
  const discountPct = computeDiscountPercent(product.mrpPaise, product.pricePaise);
  const productHref = `/products/${encodeURIComponent(product.slug)}`;
  const showImage = Boolean(product.heroImage?.url) && !imageFailed;
  const swatchHex = getSwatchHex(product.primaryColor);

  return (
    <article
      className="thrisus-product-card"
      data-testid={`catalog-card-${product.slug}`}
    >
      <Link
        href={productHref}
        className="thrisus-product-card__media"
        aria-label={`View ${product.title}`}
      >
        {showImage && product.heroImage ? (
          <Image
            src={product.heroImage.url}
            alt={product.heroImage.altText}
            fill
            priority={priorityImage}
            sizes="(max-width: 767px) 46vw, (max-width: 1279px) 30vw, 23vw"
            className="thrisus-product-card__img"
            onError={() => setImageFailed(true)}
          />
        ) : (
          <div className="thrisus-product-card__placeholder" aria-hidden="true">
            <svg
              viewBox="0 0 160 200"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              className="thrisus-product-card__placeholder-svg"
            >
              <path
                d="M20 180V80C20 46.863 46.863 20 80 20C113.137 20 140 46.863 140 80V180H20Z"
                stroke="#C6A365"
                strokeWidth="1.5"
                strokeOpacity="0.65"
              />
              <path
                d="M52 78C60 104 70 116 80 116C90 116 100 104 108 78"
                stroke="#2D0E45"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
              <circle cx="80" cy="126" r="8" stroke="#C6A365" strokeWidth="2" />
              <circle cx="80" cy="126" r="3" fill="#2D0E45" />
            </svg>
            <span className="thrisus-product-card__placeholder-caption">
              {product.categoryName ?? "Royal Adornment"}
            </span>
          </div>
        )}

        {badgeText ? (
          <span className="thrisus-product-card__tag">{badgeText}</span>
        ) : null}
      </Link>

      <div className="thrisus-product-card__body">
        {product.categoryName ? (
          <p className="thrisus-product-card__category">{product.categoryName}</p>
        ) : null}

        <h2 className="thrisus-product-card__title">
          <Link href={productHref} className="thrisus-product-card__title-link">
            {product.title}
          </Link>
        </h2>

        {product.primaryColor ? (
          <div className="thrisus-plp-card__swatch-row">
            <span
              className="thrisus-swatch-dot"
              style={{ backgroundColor: swatchHex }}
              aria-hidden="true"
            />
            <span className="thrisus-plp-card__swatch-label">
              {product.primaryColor}
            </span>
          </div>
        ) : null}

        <div className="thrisus-product-card__pricing">
          <span
            className="thrisus-product-card__price thrisus-tabular"
            data-testid={`catalog-price-${product.slug}`}
          >
            {formatInrFromPaise(product.pricePaise)}
          </span>
          {discountPct ? (
            <>
              <span className="thrisus-product-card__mrp thrisus-tabular">
                {formatInrFromPaise(product.mrpPaise)}
              </span>
              <span className="thrisus-product-card__discount">
                {discountPct}% OFF
              </span>
            </>
          ) : null}
        </div>

        <div className="thrisus-product-card__footer">
          <Button
            href={productHref}
            variant={product.inStock ? "primary" : "secondary"}
            size="sm"
            fullWidth
            data-testid={`catalog-view-${product.slug}`}
          >
            {product.inStock ? "View Piece" : "Out of Stock"}
          </Button>
        </div>
      </div>
    </article>
  );
}
