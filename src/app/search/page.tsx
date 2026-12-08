import type { Metadata } from "next";
import { CatalogListingView } from "@/components/catalog/CatalogListingView";
import { loadCatalogListing } from "@/components/catalog/load-listing";
import { StorefrontShell } from "@/components/layout/StorefrontShell";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Search Jewelry — THRISUS Royal Adornments",
  description:
    "Search THRISUS Royal Adornments by silhouette, finish, occasion, or price range.",
};

/**
 * Public catalog search results route (`/search?q=...`) with URL-backed filters and sort.
 */
export default async function SearchResultsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const result = await loadCatalogListing(params);
  const queryLabel = result.filterState.q;

  return (
    <StorefrontShell>
      <CatalogListingView
        basePath="/search"
        eyebrow="Catalog Search"
        title={
          queryLabel ? `Results for “${queryLabel}”` : "Search Royal Adornments"
        }
        description={
          queryLabel
            ? "Refine matching pieces by category, occasion, finish tone, or price."
            : "Search bridal chokers, temple harams, jhumkas, or bangles across published collections."
        }
        data={result.data}
        filterState={result.filterState}
        isPreviewFallback={result.isPreviewFallback}
        validationError={result.validationError}
        showSearchForm
      />
    </StorefrontShell>
  );
}
