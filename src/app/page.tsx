import type { Metadata } from "next";
import { Suspense } from "react";
import { StorefrontShell } from "@/components/layout/StorefrontShell";
import { BridalStylistBanner } from "@/components/home/BridalStylistBanner";
import { CategoryScroller } from "@/components/home/CategoryScroller";
import { FeaturedProductsSection } from "@/components/home/FeaturedProductsSection";
import { HomeCatalogSkeleton } from "@/components/home/HomeSkeletons";
import { HeroBanner } from "@/components/home/HeroBanner";
import { OccasionBentoGrid } from "@/components/home/OccasionBentoGrid";
import { SparkleReelSection } from "@/components/home/SparkleReelSection";
import { TestimonialsSection } from "@/components/home/TestimonialsSection";
import { TrustRibbon } from "@/components/home/TrustRibbon";
import {
  PREVIEW_CATEGORIES,
  PREVIEW_PRODUCTS,
} from "@/components/home/formatters";
import {
  CatalogUnavailableError,
  listPublishedCatalog,
} from "@/lib/catalog/service";
import type {
  PublicCategoryDTO,
  PublicProductCardDTO,
} from "@/lib/catalog/types";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "THRISUS Royal Adornments — Bridal & Festive Imitation Jewelry",
  description:
    "Explore handcrafted royal imitation jewelry—bridal kundan chokers, temple harams, pearl jhumkas, and festive bangles crafted for modern celebrations.",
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
  const { categories, products, isPreviewFallback } = await loadHomeCatalog();

  return (
    <>
      <CategoryScroller categories={categories} />
      <FeaturedProductsSection
        products={products}
        isPreviewFallback={isPreviewFallback}
      />
      <BridalStylistBanner />
      <OccasionBentoGrid />
      <SparkleReelSection products={products} />
    </>
  );
}

/**
 * THRISUS Royal Adornments home storefront page aligned with the mobile-first
 * editorial sequence (Hero -> Floating Trust Bar -> Circular Categories ->
 * Bestsellers -> Promo & Budget Edits -> Lookbook Reels -> Testimonials).
 */
export default function StorefrontHomePage() {
  return (
    <StorefrontShell>
      <HeroBanner />
      <TrustRibbon />

      <Suspense fallback={<HomeCatalogSkeleton />}>
        <HomeCatalogSections />
      </Suspense>

      <TestimonialsSection />
    </StorefrontShell>
  );
}
