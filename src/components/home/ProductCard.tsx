"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { useStorefrontPreview } from "@/components/layout/StorefrontShell";
import { Button } from "@/components/ui/Button";
import { BagIcon, HeartIcon } from "@/components/ui/icons";
import {
  computeDiscountPercent,
  formatInrFromPaise,
  formatProductBadgeLabel,
} from "@/components/home/formatters";
import type { PublicProductCardDTO } from "@/lib/catalog/types";

export interface ProductCardProps {
  product: PublicProductCardDTO;
  priorityImage?: boolean;
  /** Optional prefix overriding `product-card-`/`quick-add-`/`product-price-` when reused in secondary homepage grids. */
  testIdPrefix?: string;
}

/**
 * Reference-aligned 4:5 portrait product card featuring circular top-right wishlist shortcut,
 * dark badge chip, INR pricing with gold % OFF pill, and full-width plum "Add to Bag" CTA.
 */
export function ProductCard({
  product,
  priorityImage = false,
  testIdPrefix = "",
}: ProductCardProps) {
  const { addPreviewItem } = useStorefrontPreview();
  const [imageFailed, setImageFailed] = useState(false);
  const [justAdded, setJustAdded] = useState(false);

  const badgeText = formatProductBadgeLabel(product.badgeLabel);
  const discountPct = computeDiscountPercent(product.mrpPaise, product.pricePaise);
  const productHref = `/products/${encodeURIComponent(product.slug)}`;
  const showImage = Boolean(product.heroImage?.url) && !imageFailed;

  const cardTestId = testIdPrefix
    ? `${testIdPrefix}card-${product.slug}`
    : `product-card-${product.slug}`;
  const priceTestId = testIdPrefix
    ? `${testIdPrefix}price-${product.slug}`
    : `product-price-${product.slug}`;
  const addTestId = testIdPrefix
    ? `${testIdPrefix}quick-add-${product.slug}`
    : `quick-add-${product.slug}`;

  const handleQuickAdd = () => {
    if (!product.inStock) {
      return;
    }
    addPreviewItem(product.title, product.id);
    setJustAdded(true);
    window.setTimeout(() => setJustAdded(false), 1600);
  };

  return (
    <article className="thrisus-product-card" data-testid={cardTestId}>
      <div className="thrisus-product-card__media-wrap">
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
                  stroke="#795905"
                  strokeOpacity="0.45"
                  strokeWidth="1.5"
                />
                <path
                  d="M52 78C60 104 70 116 80 116C90 116 100 104 108 78"
                  stroke="#3B1A5A"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
                <circle cx="80" cy="126" r="8" fill="#FDD177" stroke="#795905" strokeWidth="1.75" />
                <circle cx="80" cy="126" r="2.75" fill="#250045" />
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

        <Link
          href="/wishlist"
          className="thrisus-product-card__wish"
          aria-label={`View wishlist for ${product.title}`}
        >
          <HeartIcon width={16} height={16} />
        </Link>
      </div>

      <div className="thrisus-product-card__body">
        <p className="thrisus-product-card__meta">
          <span className="thrisus-product-card__star" aria-hidden="true">
            ★
          </span>{" "}
          <span>{product.categoryName ?? "Royal Edit"}</span>
        </p>

        <h3 className="thrisus-product-card__title">
          <Link href={productHref} className="thrisus-product-card__title-link">
            {product.title}
          </Link>
        </h3>

        <div className="thrisus-product-card__pricing">
          <span
            className="thrisus-product-card__price thrisus-tabular"
            data-testid={priceTestId}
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
            type="button"
            variant={product.inStock ? "primary" : "secondary"}
            size="sm"
            fullWidth
            disabled={!product.inStock}
            onClick={handleQuickAdd}
            aria-label={
              product.inStock
                ? `Add ${product.title} to bag`
                : `${product.title} is currently out of stock`
            }
            data-testid={addTestId}
          >
            <BagIcon width={15} height={15} aria-hidden="true" />
            <span>
              {!product.inStock
                ? "Out of Stock"
                : justAdded
                  ? "Added to Bag ✓"
                  : "Add to Bag"}
            </span>
          </Button>
        </div>
      </div>
    </article>
  );
}
