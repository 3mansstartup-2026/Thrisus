import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { ProductCard } from "@/components/home/ProductCard";
import type { PublicProductCardDTO } from "@/lib/catalog/types";

export interface FeaturedProductsSectionProps {
  products: readonly PublicProductCardDTO[];
  isPreviewFallback: boolean;
}

/**
 * Bestsellers & Featured Adornments grid: crisp 2-column mobile layout
 * scaling to 3 columns on tablet and 4 columns on desktop, aligned with the
 * AI Studio card hierarchy.
 */
export function FeaturedProductsSection({
  products,
  isPreviewFallback,
}: FeaturedProductsSectionProps) {
  return (
    <section
      id="featured-adornments"
      className="thrisus-home-section"
      aria-labelledby="featured-adornments-heading"
      data-testid="home-featured-products"
    >
      <SectionHeading
        id="featured-adornments-heading"
        title="Bestsellers & Featured Adornments"
        subtitle="Transparent INR pricing, curated finishes, and ready-to-style silhouettes."
        action={
          <Link href="/collections" className="thrisus-inline-view-all">
            <span>View all</span>
            <span aria-hidden="true">→</span>
          </Link>
        }
      />

      {isPreviewFallback ? (
        <p className="thrisus-catalog-notice" role="status">
          Preview Catalog Mode: displaying synthetic seed fixtures while live
          Supabase catalog credentials are not configured in this environment.
        </p>
      ) : null}

      {products.length === 0 ? (
        <div
          className="thrisus-empty-state"
          role="status"
          data-testid="catalog-empty-state"
        >
          <h3 className="thrisus-empty-state__title">
            No published pieces are featured right now
          </h3>
          <p className="thrisus-empty-state__copy">
            New bridal and festive adornments are curated regularly. Browse our
            collection directory or check back shortly.
          </p>
          <Button href="/collections" variant="primary">
            Explore Collections
          </Button>
        </div>
      ) : (
        <div className="thrisus-product-grid">
          {products.map((product, idx) => (
            <ProductCard
              key={product.id}
              product={product}
              priorityImage={idx < 2}
            />
          ))}
        </div>
      )}
    </section>
  );
}
