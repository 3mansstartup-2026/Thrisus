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
import { resolveProductFallbackImage } from "@/lib/catalog/fallback-media";
import type { PublicProductCardDTO } from "@/lib/catalog/types";

export interface CatalogProductCardProps {
  product: PublicProductCardDTO;
  priorityImage?: boolean;
}

/**
 * Mobile-first 4:5 portrait product card for THRISUS PLP and search results.
 * Displays soft lavender badge tags (#E9DDF4), curated jewelry fallback media,
 * color swatch dot, server-authoritative INR paise pricing, and >= 44x44 CSS px controls.
 */
export function CatalogProductCard({
  product,
  priorityImage = false,
}: CatalogProductCardProps) {
  const [imageFailed, setImageFailed] = useState(false);

  const badgeText = formatProductBadgeLabel(product.badgeLabel);
  const discountPct = computeDiscountPercent(product.mrpPaise, product.pricePaise);
  const productHref = `/products/${encodeURIComponent(product.slug)}`;
  const swatchHex = getSwatchHex(product.primaryColor);
  const fallbackMedia = resolveProductFallbackImage(product);

  const activeUrl =
    !imageFailed && product.heroImage?.url
      ? product.heroImage.url
      : fallbackMedia.url;
  const activeAlt =
    !imageFailed && product.heroImage?.altText
      ? product.heroImage.altText
      : fallbackMedia.altText;
  const isLocalAsset = activeUrl.startsWith("/images/thrisus/");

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
        <Image
          src={activeUrl}
          alt={activeAlt}
          fill
          priority={priorityImage}
          loading={priorityImage ? undefined : "eager"}
          unoptimized={isLocalAsset}
          sizes="(max-width: 767px) 46vw, (max-width: 1279px) 30vw, 23vw"
          className="thrisus-product-card__img"
          onError={() => setImageFailed(true)}
        />

        {badgeText ? (
          <span className="thrisus-product-card__tag">{badgeText}</span>
        ) : null}
      </Link>

      <div className="thrisus-product-card__body">
        <div className="thrisus-product-card__meta-row">
          {product.categoryName ? (
            <p className="thrisus-product-card__category">{product.categoryName}</p>
          ) : null}
          <span className="thrisus-product-card__rating" aria-label="4.9 out of 5 editorial rating">
            <span className="thrisus-product-card__rating-star" aria-hidden="true">★</span> 4.9
          </span>
        </div>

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
            variant={product.inStock ? "primary" : "ghost"}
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
