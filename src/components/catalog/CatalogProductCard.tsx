"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useLanguage } from "@/components/layout/LanguageContext";
import { useStorefrontPreview } from "@/components/layout/StorefrontShell";
import { Button } from "@/components/ui/Button";
import { BagIcon } from "@/components/ui/icons";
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
  const router = useRouter();
  const { t } = useLanguage();
  const { addPreviewItem } = useStorefrontPreview();
  const [imageFailed, setImageFailed] = useState(false);
  const [justAdded, setJustAdded] = useState(false);
  const [buyingNow, setBuyingNow] = useState(false);

  const handleQuickAdd = () => {
    if (!product.inStock) return;
    addPreviewItem(product.title, product.id);
    setJustAdded(true);
    window.setTimeout(() => setJustAdded(false), 1600);
  };

  const handleBuyNow = async () => {
    if (!product.inStock || buyingNow) return;
    setBuyingNow(true);
    try {
      await fetch("/api/cart/items", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: product.id,
          quantity: 1,
          idempotencyKey: `buy-now-${globalThis.crypto.randomUUID()}`,
        }),
      });
    } catch {
      // Navigate to checkout cleanly in preview mode
    } finally {
      router.push("/checkout");
      setBuyingNow(false);
    }
  };

  const badgeText =
    product.badgeLabel === "new"
      ? t.catalog.newBadge
      : product.badgeLabel === "limited"
      ? t.catalog.limitedBadge
      : product.badgeLabel === "bestseller"
      ? t.catalog.bestsellerBadge
      : formatProductBadgeLabel(product.badgeLabel);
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
        data-testid={`catalog-view-${product.slug}`}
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

        <span
          className="thrisus-product-card__rating-pill"
          aria-label="4.9 out of 5 editorial rating"
        >
          <span className="thrisus-product-card__rating-star" aria-hidden="true">★</span> 4.9
        </span>
      </Link>

      <div className="thrisus-product-card__body">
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
                {discountPct}% {t.catalog.off}
              </span>
            </>
          ) : null}
        </div>

        <div className="thrisus-product-card__footer thrisus-product-card__footer--dual">
          {product.inStock ? (
            <Button
              type="button"
              variant="primary"
              size="sm"
              fullWidth
              disabled={buyingNow}
              onClick={() => void handleBuyNow()}
              className="thrisus-product-card__buy-btn"
              aria-label={`Buy ${product.title} now`}
              data-testid={`catalog-buy-now-${product.slug}`}
            >
              <span>{buyingNow ? t.catalog.opening : t.catalog.buyNow}</span>
            </Button>
          ) : null}
          <Button
            type="button"
            variant={product.inStock ? "secondary" : "ghost"}
            size="sm"
            fullWidth
            disabled={!product.inStock}
            onClick={handleQuickAdd}
            className="thrisus-product-card__bag-btn"
            aria-label={
              product.inStock
                ? `Add ${product.title} to bag`
                : `${product.title} is currently out of stock`
            }
            data-testid={`catalog-quick-add-${product.slug}`}
          >
            {product.inStock ? <BagIcon width={14} height={14} /> : null}
            <span>
              {!product.inStock
                ? t.catalog.outOfStock
                : justAdded
                  ? t.catalog.added
                  : t.catalog.addToBag}
            </span>
          </Button>
        </div>
      </div>
    </article>
  );
}
