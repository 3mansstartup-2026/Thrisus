import type { Metadata } from "next";
import { Suspense } from "react";
import { StorefrontShell } from "@/components/layout/StorefrontShell";
import { Container } from "@/components/ui/Container";
import { BridalStylistBanner } from "@/components/home/BridalStylistBanner";
import { CategoryScroller } from "@/components/home/CategoryScroller";
import { FeaturedProductsSection } from "@/components/home/FeaturedProductsSection";
import { HomeCatalogSkeleton } from "@/components/home/HomeSkeletons";
import { HeroBanner } from "@/components/home/HeroBanner";
import { OccasionBentoGrid } from "@/components/home/OccasionBentoGrid";
import { OffersShowcaseStrip } from "@/components/home/OffersShowcaseStrip";
import { SparkleReelSection } from "@/components/home/SparkleReelSection";
import { TestimonialsSection } from "@/components/home/TestimonialsSection";
import { ThrisusPromiseSection } from "@/components/home/ThrisusPromiseSection";
import { TrustRibbon } from "@/components/home/TrustRibbon";
import {
  PREVIEW_CATEGORIES,
  PREVIEW_PRODUCTS,
} from "@/components/home/formatters";
import {
  CatalogUnavailableError,
  getHomeSparkleReelProducts,
  listActiveStorefrontOffers,
  listPublishedCatalog,
} from "@/lib/catalog/service";
import type {
  PublicCategoryDTO,
  PublicProductCardDTO,
} from "@/lib/catalog/types";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "THRISHU’S ORNAMENTS — Bridal & Festive Imitation Jewelry",
  description:
    "Explore handcrafted imitation jewelry by THRISHU’S ORNAMENTS — bridal kundan chokers, temple harams, pearl jhumkas, and festive bangles crafted for modern celebrations.",
};

async function loadHomeCatalog(): Promise<{
  categories: readonly PublicCategoryDTO[];
  products: readonly PublicProductCardDTO[];
  isPreviewFallback: boolean;
}> {
  try {
    const catalog = await listPublishedCatalog({
      sort: "featured",
      page: 1,
      pageSize: 8,
    });
    return {
      categories: catalog.categories,
      products: catalog.items,
      isPreviewFallback: false,
    };
  } catch (error) {
    if (error instanceof CatalogUnavailableError) {
      return {
        categories: PREVIEW_CATEGORIES,
        products: PREVIEW_PRODUCTS,
        isPreviewFallback: true,
      };
    }
    return {
      categories: PREVIEW_CATEGORIES,
      products: [],
      isPreviewFallback: true,
    };
  }
}

async function HomeCatalogSections() {
  const [{ categories, products, isPreviewFallback }, reelProducts, offers] =
    await Promise.all([
      loadHomeCatalog(),
      getHomeSparkleReelProducts().catch(() => [] as PublicProductCardDTO[]),
      listActiveStorefrontOffers().catch(() => []),
    ]);
  const newArrivals = [...products].reverse().slice(0, 4);

  return (
    <>
      <CategoryScroller categories={categories} />
      <OffersShowcaseStrip offers={offers} />
      <FeaturedProductsSection
        products={products}
        isPreviewFallback={isPreviewFallback}
        title="Bestsellers"
        subtitle="Curated THRISHU’S ornaments with transparent INR pricing"
      />
      <BridalStylistBanner />
      <OccasionBentoGrid />
      <FeaturedProductsSection
        id="new-arrivals"
        headingId="new-arrivals-heading"
        testId="home-new-arrivals"
        title="New Arrivals"
        subtitle="Fresh from our artisan curation"
        viewAllHref="/collections/new-arrivals"
        products={newArrivals}
        isPreviewFallback={isPreviewFallback}
        showNotice={false}
        cardTestIdPrefix="new-arrival-"
      />
      <TestimonialsSection />
      <SparkleReelSection
        products={reelProducts.length > 0 ? reelProducts : products}
      />
      <ThrisusPromiseSection />
    </>
  );
}

/**
 * THRISUS Royal Adornments home storefront page combining the full-bleed hero,
 * floating trust strip, catalog sections, lookbook reels, and Thrisus Promise.
 */
export default function StorefrontHomePage() {
  return (
    <StorefrontShell fullBleed>
      <HeroBanner />

      <Container>
        <TrustRibbon />

        <Suspense fallback={<HomeCatalogSkeleton />}>
          <HomeCatalogSections />
        </Suspense>
      </Container>
    </StorefrontShell>
  );
}
