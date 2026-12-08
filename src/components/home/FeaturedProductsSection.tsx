import { Button } from "@/components/ui/Button";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { ProductCard } from "@/components/home/ProductCard";
import type { PublicProductCardDTO } from "@/lib/catalog/types";

export interface FeaturedProductsSectionProps {
  products: readonly PublicProductCardDTO[];
  isPreviewFallback: boolean;
}

/**
 * Bestsellers & Featured Adornments grid: 2 columns on 360px/390px mobile,
 * 3 columns on tablet, 4 columns on desktop. Handles empty and unavailable
 * catalog states cleanly without crashing SSR.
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
        eyebrow="Curated Selection"
        title="Bestsellers & Featured Adornments"
        subtitle="Transparent INR pricing, curated finishes, and ready-to-style silhouettes."
        action={
          <Button href="/collections" variant="outline" size="sm">
            View All
          </Button>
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
