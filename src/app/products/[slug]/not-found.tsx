import { StorefrontShell } from "@/components/layout/StorefrontShell";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";

/**
 * Luxury THRISUS 404 fallback when a product slug is invalid, unpublished,
 * or unavailable.
 */
export default function ProductNotFoundPage() {
  return (
    <StorefrontShell>
      <section
        className="thrisus-empty-state"
        aria-labelledby="pdp-not-found-heading"
        data-testid="pdp-not-found"
      >
        <Badge tone="gold">404 • Adornment Unavailable</Badge>
        <h1 id="pdp-not-found-heading" className="thrisus-empty-state__title">
          This piece could not be found
        </h1>
        <p className="thrisus-empty-state__copy">
          The adornment you are looking for may be archived, out of season, or
          available under an updated collection.
        </p>
        <div className="thrisus-plp__empty-actions">
          <Button href="/collections" variant="primary">
            Browse All Collections
          </Button>
          <Button href="/" variant="outline">
            Return Home
          </Button>
        </div>
      </section>
    </StorefrontShell>
  );
}
