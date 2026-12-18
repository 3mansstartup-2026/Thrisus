"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Footer } from "@/components/layout/Footer";
import { formatProductBadgeLabel } from "@/components/catalog/formatters";
import { MediaGallery } from "@/components/pdp/MediaGallery";
import { OutfitMatcher } from "@/components/pdp/OutfitMatcher";
import { PdpTopBar } from "@/components/pdp/PdpTopBar";
import { ProductAccordions } from "@/components/pdp/ProductAccordions";
import { SpecPillsGrid } from "@/components/pdp/SpecPillsGrid";
import { StickyBuyBar } from "@/components/pdp/StickyBuyBar";
import { VariantSwatches } from "@/components/pdp/VariantSwatches";
import { WishlistToggleButton } from "@/components/pdp/WishlistToggleButton";
import { Badge } from "@/components/ui/Badge";
import { resolveProductCutoutImageUrl } from "@/lib/catalog/fallback-media";
import type { PublicProductDetailDTO } from "@/lib/catalog/types";

export interface ProductDetailViewProps {
  product: PublicProductDetailDTO;
  isPreviewFallback: boolean;
  initialWishlisted?: boolean;
}

/**
 * Interactive PDP shell coordinating gallery, variant pricing/availability,
 * spec disclosures, outfit fabric tone matching, accordions, and sticky buy bar.
 */
function buildPdpIdemKey(): string {
  return `pdp-${globalThis.crypto.randomUUID()}`;
}

export function ProductDetailView({
  product,
  isPreviewFallback,
  initialWishlisted = false,
}: ProductDetailViewProps) {
  const firstAvailable =
    product.variants.find((v) => v.inStock) ?? product.variants[0] ?? null;

  const router = useRouter();
  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(
    firstAvailable?.id ?? null
  );
  const [justAdded, setJustAdded] = useState(false);
  const [buyingNow, setBuyingNow] = useState(false);
  const [bagNotice, setBagNotice] = useState("");
  const [bagSynced, setBagSynced] = useState(false);

  const activeVariant =
    product.variants.find((v) => v.id === selectedVariantId) ?? firstAvailable;

  const effectivePricePaise =
    activeVariant?.effectivePricePaise ?? product.pricePaise;
  const effectiveInStock = activeVariant
    ? activeVariant.inStock
    : product.inStock;
  const effectiveSku = activeVariant?.sku ?? product.sku;
  const badgeText = formatProductBadgeLabel(product.badgeLabel);

  const backHref = product.categorySlug
    ? `/collections/${encodeURIComponent(product.categorySlug)}`
    : "/collections";

  const handleAddToBag = () => {
    if (!effectiveInStock || !activeVariant) return;
    setJustAdded(true);
    setBagSynced(false);
    setBagNotice(`${product.title} (${effectiveSku}) added to bag.`);
    window.setTimeout(() => setJustAdded(false), 1800);

    fetch("/api/cart/items", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        variantId: activeVariant.id,
        quantity: 1,
        idempotencyKey: buildPdpIdemKey(),
      }),
    })
      .then(async (res) => {
        const data = (await res.json().catch(() => null)) as {
          ok?: boolean;
          cart?: { totalQuantity?: number };
          error?: { message?: string };
        } | null;
        if (res.ok && data?.ok && data.cart) {
          setBagSynced(true);
          window.dispatchEvent(
            new CustomEvent("thrisus:cart-updated", {
              detail: { totalQuantity: data.cart.totalQuantity },
            })
          );
        } else if (data?.error?.message) {
          setBagSynced(false);
          setBagNotice(data.error.message);
        }
      })
      .catch(() => {});
  };

  const handleBuyNow = async () => {
    if (!effectiveInStock || !activeVariant || buyingNow) return;
    setBuyingNow(true);
    try {
      await fetch("/api/cart/items", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          variantId: activeVariant.id,
          quantity: 1,
          idempotencyKey: buildPdpIdemKey(),
        }),
      });
    } catch {
      // Navigate cleanly even in offline preview mode
    } finally {
      router.push("/checkout");
      setBuyingNow(false);
    }
  };

  return (
    <div className="thrisus-pdp-shell">
      <a href="#main-content" className="thrisus-skip-link">
        Skip to main content
      </a>

      <PdpTopBar backHref={backHref} productTitle={product.title} />

      <div className="thrisus-sr-only" aria-live="polite" role="status">
        {bagNotice}
      </div>

      <main id="main-content" className="thrisus-pdp-main" tabIndex={-1}>
        <div className="thrisus-container">
          {isPreviewFallback ? (
            <p className="thrisus-catalog-notice thrisus-pdp__notice" role="status">
              Preview Catalog Mode: displaying synthetic seed product details while
              live Supabase catalog credentials are unconfigured.
            </p>
          ) : null}

          <div className="thrisus-pdp-layout">
            <div className="thrisus-pdp-layout__media">
              <MediaGallery
                title={product.title}
                slug={product.slug}
                categorySlug={product.categorySlug}
                categoryName={product.categoryName}
                images={product.images}
                badgeText={badgeText}
                sparkleVideoUrl={product.sparkleVideoUrl ?? null}
                cutoutImageUrl={
                  product.cutoutImageUrl ||
                  resolveProductCutoutImageUrl({
                    slug: product.slug,
                    categorySlug: product.categorySlug,
                  })
                }
                pricePaise={effectivePricePaise}
                inStock={effectiveInStock}
                onAddToBag={handleAddToBag}
              />
            </div>

            <div className="thrisus-pdp-layout__info">
              <section
                className="thrisus-pdp-header"
                aria-labelledby="pdp-product-title"
              >
                <p className="thrisus-pdp-header__kicker">THRISHU’S HERITAGE</p>
                <h1 id="pdp-product-title" className="thrisus-pdp-header__title">
                  {product.title}
                </h1>

                <div className="thrisus-pdp-header__meta">
                  <Badge tone="lavender">★ 4.9 Editorial Preview</Badge>
                  <Badge tone={effectiveInStock ? "gold" : "neutral"}>
                    {effectiveInStock ? "In Stock" : "Currently Out of Stock"}
                  </Badge>
                  <span className="thrisus-pdp-header__dispatch">
                    Check PIN below for delivery estimate
                  </span>
                </div>

                {product.description ? (
                  <p className="thrisus-pdp-header__desc">{product.description}</p>
                ) : null}
              </section>

              <VariantSwatches
                variants={product.variants}
                selectedVariantId={selectedVariantId}
                onSelectVariant={setSelectedVariantId}
              />

              <StickyBuyBar
                productTitle={product.title}
                pricePaise={effectivePricePaise}
                mrpPaise={product.mrpPaise}
                inStock={effectiveInStock}
                justAdded={justAdded}
                buyingNow={buyingNow}
                onAddToBag={handleAddToBag}
                onBuyNow={() => void handleBuyNow()}
              />

              <WishlistToggleButton
                productId={product.id}
                productSlug={product.slug}
                productTitle={product.title}
                initialSaved={initialWishlisted}
              />

              {bagNotice ? (
                <p
                  className="thrisus-pdp-bag-feedback"
                  role="status"
                  data-testid="pdp-bag-feedback"
                >
                  {bagNotice}{" "}
                  {bagSynced ? (
                    <Link
                      href="/cart"
                      className="thrisus-pdp-bag-link"
                      data-testid="pdp-view-bag-link"
                    >
                      View Bag &amp; Checkout
                    </Link>
                  ) : null}
                </p>
              ) : null}

              <SpecPillsGrid
                weightGrams={product.weightGrams}
                platingDisclosure={product.platingDisclosure}
                materialDisclosure={product.materialDisclosure}
              />

              <OutfitMatcher productTitle={product.title} />

              <ProductAccordions
                sku={effectiveSku}
                weightGrams={product.weightGrams}
                dimensionsText={product.dimensionsText}
                materialDisclosure={product.materialDisclosure}
                platingDisclosure={product.platingDisclosure}
                careInstructions={product.careInstructions}
              />
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
