import { StorefrontShell } from "@/components/layout/StorefrontShell";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";

/**
 * Branded global 404 page for THRISUS Royal Adornments keeping public
 * navigation accessible without exposing internal routes or raw stack details.
 */
export default function GlobalNotFoundPage() {
  return (
    <StorefrontShell>
      <section
        className="thrisus-empty-state"
        aria-labelledby="global-not-found-heading"
        data-testid="storefront-not-found"
      >
        <Badge tone="gold">404 • Page Not Found</Badge>
        <h1 id="global-not-found-heading" className="thrisus-empty-state__title">
          This royal page could not be found
        </h1>
        <p className="thrisus-empty-state__copy">
          The page you requested may have moved or is not available yet. Explore
          our curated collections or return to the THRISHU’S ORNAMENTS home page.
        </p>
        <div className="thrisus-plp__empty-actions">
          <Button href="/collections" variant="primary">
            Browse Collections
          </Button>
          <Button href="/" variant="outline">
            Return Home
          </Button>
        </div>
      </section>
    </StorefrontShell>
  );
}
