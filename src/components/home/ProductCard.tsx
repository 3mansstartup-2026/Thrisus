"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useStorefrontPreview } from "@/components/layout/StorefrontShell";
import { Button } from "@/components/ui/Button";
import { BagIcon, HeartIcon } from "@/components/ui/icons";
import {
  computeDiscountPercent,
  formatInrFromPaise,
  formatProductBadgeLabel,
} from "@/components/home/formatters";
import { resolveProductFallbackImage } from "@/lib/catalog/fallback-media";
import type { PublicProductCardDTO } from "@/lib/catalog/types";

export interface ProductCardProps {
  product: PublicProductCardDTO;
  priorityImage?: boolean;
  /** Optional prefix overriding `product-card-`/`quick-add-`/`product-price-` when reused in secondary homepage grids. */
  testIdPrefix?: string;
}

/**
 * 4:5 portrait product card featuring circular top-right wishlist shortcut,
 * dark Royal Plum badge pill, curated studio photography fallback,
 * deterministic INR paise pricing with % OFF pill, and >= 44x44 CSS px CTA.
 */
export function ProductCard({
  product,
  priorityImage = false,
  testIdPrefix = "",
}: ProductCardProps) {
  const router = useRouter();
  const { addPreviewItem } = useStorefrontPreview();
  const [imageFailed, setImageFailed] = useState(false);
  const [justAdded, setJustAdded] = useState(false);
  const [buyingNow, setBuyingNow] = useState(false);

  const badgeText =
    product.badgeLabel === "new"
      ? "NEW"
      : product.badgeLabel === "limited"
      ? "LIMITED"
      : product.badgeLabel === "bestseller"
      ? "BESTSELLER"
      : formatProductBadgeLabel(product.badgeLabel);
  const discountPct = computeDiscountPercent(product.mrpPaise, product.pricePaise);
  const productHref = `/products/${encodeURIComponent(product.slug)}`;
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

  const cardTestId = testIdPrefix
    ? `${testIdPrefix}card-${product.slug}`
    : `product-card-${product.slug}`;
  const priceTestId = testIdPrefix
    ? `${testIdPrefix}price-${product.slug}`
    : `product-price-${product.slug}`;
  const addTestId = testIdPrefix
    ? `${testIdPrefix}quick-add-${product.slug}`
    : `quick-add-${product.slug}`;
  const buyNowTestId = testIdPrefix
    ? `${testIdPrefix}buy-now-${product.slug}`
    : `buy-now-${product.slug}`;

  const handleQuickAdd = () => {
    if (!product.inStock) {
      return;
    }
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
      // Navigate to checkout cleanly even in offline preview mode
    } finally {
      router.push("/checkout");
      setBuyingNow(false);
    }
  };

  return (
    <article className="thrisus-product-card" data-testid={cardTestId}>
      <div className="thrisus-product-card__media-wrap">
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

          <span
            className="thrisus-product-card__rating-pill"
            aria-label="4.9 out of 5 editorial rating"
          >
            <span className="thrisus-product-card__rating-star" aria-hidden="true">
              ★
            </span>{" "}
            4.9
          </span>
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
              data-testid={buyNowTestId}
            >
              <span>{buyingNow ? "Opening..." : "Buy Now"}</span>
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
            data-testid={addTestId}
          >
            {product.inStock ? <BagIcon width={14} height={14} /> : null}
            <span>
              {!product.inStock
                ? "Out of Stock"
                : justAdded
                  ? "Added ✓"
                  : "Add to Bag"}
            </span>
          </Button>
        </div>
      </div>
    </article>
  );
}
