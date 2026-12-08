"use client";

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
export function ProductDetailView({
  product,
  isPreviewFallback,
  initialWishlisted = false,
}: ProductDetailViewProps) {
  const firstAvailable =
    product.variants.find((v) => v.inStock) ?? product.variants[0] ?? null;

  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(
    firstAvailable?.id ?? null
  );
  const [justAdded, setJustAdded] = useState(false);
  const [bagNotice, setBagNotice] = useState("");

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
    if (!effectiveInStock) return;
    setJustAdded(true);
    setBagNotice(
      `${product.title} (${effectiveSku}) added to bag preview. Full cart sync opens in the cart milestone.`
    );
    window.setTimeout(() => setJustAdded(false), 1800);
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
                categoryName={product.categoryName}
                images={product.images}
                badgeText={badgeText}
              />
            </div>

            <div className="thrisus-pdp-layout__info">
              <section
                className="thrisus-pdp-header"
                aria-labelledby="pdp-product-title"
              >
                <p className="thrisus-pdp-header__kicker">THRISUS HERITAGE</p>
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
                onAddToBag={handleAddToBag}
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
                  {bagNotice}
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
