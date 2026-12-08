import type { Metadata } from "next";
import { CatalogListingView } from "@/components/catalog/CatalogListingView";
import { loadCatalogListing } from "@/components/catalog/load-listing";
import { StorefrontShell } from "@/components/layout/StorefrontShell";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Collections — THRISUS Royal Adornments",
  description:
    "Browse handcrafted bridal chokers, temple harams, pearl jhumkas, and festive bangles with occasion, finish, and price filters.",
};

/**
 * General catalog listing route (`/collections`) with URL-backed filtering and sorting.
 */
export default async function CollectionsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const result = await loadCatalogListing(params);

  return (
    <StorefrontShell>
      <CatalogListingView
        basePath="/collections"
        eyebrow="All Collections"
        title="Curated Royal Adornments"
        description="Filter by category, occasion, finish tone, or price in INR to discover your signature piece."
        data={result.data}
        filterState={result.filterState}
        isPreviewFallback={result.isPreviewFallback}
        validationError={result.validationError}
      />
    </StorefrontShell>
  );
}
