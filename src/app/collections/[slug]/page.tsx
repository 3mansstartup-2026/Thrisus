import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CatalogListingView } from "@/components/catalog/CatalogListingView";
import { loadCatalogListing } from "@/components/catalog/load-listing";
import { StorefrontShell } from "@/components/layout/StorefrontShell";
import { productSlugSchema } from "@/lib/catalog/schemas";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const label = slug
    .split("-")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");

  return {
    title: `${label} — THRISUS Royal Adornments`,
    description: `Explore THRISUS ${label} jewelry with transparent INR pricing and mobile-first filtering.`,
  };
}

/**
 * Category landing listing route (`/collections/[slug]`).
 * Supports all active database categories as well as the curated `new-arrivals` view.
 */
export default async function CategoryCollectionPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { slug } = await params;
  const slugParsed = productSlugSchema.safeParse(slug);
  if (!slugParsed.success) {
    notFound();
  }

  const validSlug = slugParsed.data;
  const rawSearch = await searchParams;
  const isNewArrivals = validSlug === "new-arrivals";

  const result = await loadCatalogListing(rawSearch, {
    lockedCategory: isNewArrivals ? undefined : validSlug,
    defaultSort: isNewArrivals ? "newest" : "featured",
  });

  const matchedCategory = result.data.categories.find(
    (cat) => cat.slug === validSlug
  );

  if (!isNewArrivals && !matchedCategory) {
    notFound();
  }

  const title = isNewArrivals
    ? "New Arrivals"
    : matchedCategory?.name ?? validSlug;
  const description = isNewArrivals
    ? "Recently curated royal imitation pieces ordered from newest additions."
    : matchedCategory?.description ??
      `Explore our curated ${title.toLowerCase()} collection.`;

  return (
    <StorefrontShell>
      <CatalogListingView
        basePath={`/collections/${encodeURIComponent(validSlug)}`}
        eyebrow={isNewArrivals ? "Latest Edit" : "Category Collection"}
        title={title}
        description={description}
        data={result.data}
        filterState={result.filterState}
        lockCategory={!isNewArrivals}
        defaultSort={isNewArrivals ? "newest" : "featured"}
        isPreviewFallback={result.isPreviewFallback}
        validationError={result.validationError}
      />
    </StorefrontShell>
  );
}
