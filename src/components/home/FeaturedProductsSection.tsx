import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { ChevronRightIcon } from "@/components/ui/icons";
import { ProductCard } from "@/components/home/ProductCard";
import type { PublicProductCardDTO } from "@/lib/catalog/types";

export interface FeaturedProductsSectionProps {
  products: readonly PublicProductCardDTO[];
  isPreviewFallback: boolean;
  id?: string;
  headingId?: string;
  testId?: string;
  title?: string;
  subtitle?: string;
  viewAllHref?: string;
  showNotice?: boolean;
  cardTestIdPrefix?: string;
}

/**
 * Reusable 2-column mobile -> 3-col tablet -> 4-col desktop showcase grid for
 * Bestsellers and New Arrivals matching the reference section anatomy.
 */
export function FeaturedProductsSection({
  products,
  isPreviewFallback,
  id = "featured-adornments",
  headingId = "featured-adornments-heading",
  testId = "home-featured-products",
  title = "Bestsellers",
  subtitle = "Curated THRISHU’S ornaments with transparent INR pricing",
  viewAllHref = "/collections",
  showNotice = true,
  cardTestIdPrefix = "",
}: FeaturedProductsSectionProps) {
  return (
    <section
      id={id}
      className="thrisus-home-section"
      aria-labelledby={headingId}
      data-testid={testId}
    >
      <SectionHeading
        id={headingId}
        title={title}
        subtitle={subtitle}
        action={
          <Link href={viewAllHref} className="thrisus-section-action-link">
            <span>View all</span>
            <ChevronRightIcon width={16} height={16} />
          </Link>
        }
      />

      {showNotice && isPreviewFallback ? (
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
              key={`${testId}-${product.id}`}
              product={product}
              priorityImage={idx < 2 && showNotice}
              testIdPrefix={cardTestIdPrefix}
            />
          ))}
        </div>
      )}
    </section>
  );
}
